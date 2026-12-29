#!/usr/bin/env bash
# Deploys one environment's API stack. Runs ON THE BOX, as root.
#
#   /opt/kidlearn/deploy/deploy.sh prod <image-tag> [--migrate]
#   /opt/kidlearn/deploy/deploy.sh dev  <image-tag> [--migrate]
#
# <image-tag> is the bare commit SHA both images were built and pushed under.
# Both images are environment-agnostic — configured entirely at runtime — so one
# tag serves both environments and a rollback is the same command with an older
# SHA. GitHub Actions runs it on every merge into `dev`, always with --migrate
# (.github/scripts/deploy-over-ssm.sh); the same command works by hand.
#
# A release that fails its health checks is replaced by the last good one. A
# rollback never passes --migrate. See MIGRATIONS at the bottom.

set -euo pipefail

ENV_NAME="${1:-}"
IMAGE_TAG="${2:-}"
MIGRATE_FLAG="${3:-}"

if [[ "${ENV_NAME}" != "prod" && "${ENV_NAME}" != "dev" ]]; then
  echo "usage: $0 <prod|dev> <image-tag> [--migrate]" >&2
  exit 64
fi
if [[ -z "${IMAGE_TAG}" ]]; then
  echo "usage: $0 ${ENV_NAME} <image-tag> [--migrate]   (the bare commit SHA)" >&2
  exit 64
fi
# The tag is written into compose.env, so anything beyond a hex SHA could inject Compose variables.
if [[ ! "${IMAGE_TAG}" =~ ^[0-9a-f]{7,40}$ ]]; then
  echo "invalid image tag: expected a bare commit SHA (7–40 lowercase hex characters)" >&2
  exit 64
fi
if [[ -n "${MIGRATE_FLAG}" && "${MIGRATE_FLAG}" != "--migrate" ]]; then
  echo "usage: $0 ${ENV_NAME} ${IMAGE_TAG} [--migrate]   (unknown option: ${MIGRATE_FLAG})" >&2
  exit 64
fi

# One deploy at a time on the box, whoever started it. The reverting child below is
# part of its parent's deploy, and would wait for ever on the parent's lock.
if [[ -z "${KIDLEARN_REVERTING:-}" ]]; then
  exec 9>/var/lock/kidlearn-deploy.lock
  flock -w 900 9 || {
    echo "another deploy has held the lock for 15 minutes — giving up" >&2
    exit 75
  }
fi

AWS_REGION="${AWS_REGION:-ap-south-1}"
ACCOUNT_ID="$(aws sts get-caller-identity --region "${AWS_REGION}" --query Account --output text)"
ECR_REGISTRY="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
ENV_DIR="/opt/kidlearn/${ENV_NAME}"
COMPOSE_DIR="/opt/kidlearn/deploy/app"
PROJECT="kidlearn-${ENV_NAME}"

log() { echo "[deploy:${ENV_NAME}] $*"; }

# --- 1. Secrets: SSM Parameter Store → the env file -------------------------
# Every value is a SecureString under /kidlearn/<env>/. Written root-owned and
# mode 0600, and umask is set BEFORE the file is created rather than chmod'd
# after — otherwise the secrets are world-readable for the length of the write.
log "fetching /kidlearn/${ENV_NAME}/ from SSM Parameter Store"
umask 077
TMP_ENV="$(mktemp "${ENV_DIR}/app.env.XXXXXX")"
trap 'rm -f "${TMP_ENV}"' EXIT

aws ssm get-parameters-by-path \
  --path "/kidlearn/${ENV_NAME}/" \
  --with-decryption \
  --recursive \
  --region "${AWS_REGION}" \
  --query 'Parameters[].[Name,Value]' \
  --output text |
  while IFS=$'\t' read -r name value; do
    # An env file cannot carry a multi-line value, and `--output text` turns one
    # into extra lines that start with no parameter name. Refuse rather than
    # write a truncated secret that the DB-free health gate below would pass.
    if [[ "${name}" != /kidlearn/"${ENV_NAME}"/* ]]; then
      echo "unexpected SSM output — a parameter value spans more than one line" >&2
      exit 1
    fi
    # `$` IS DOUBLED BECAUSE COMPOSE INTERPOLATES env_file, and that is not
    # obvious from either end. A value of `s3cr$tastic` reaches the process as
    # `s3cr`; `abc${NOPE}def` reaches it as `abcdef`. Measured, both ways.
    #
    # The failure that makes it worth the expansion: the container still starts,
    # and the health gate below polls /health, which is DB-free — so a truncated
    # DATABASE_URL password deploys "successfully" and every query then fails
    # authentication. The base64 secrets are safe by accident; a Supabase or
    # Google credential pasted in later is not.
    printf '%s=%s\n' "${name##*/}" "${value//\$/\$\$}"
  done >"${TMP_ENV}"

if [[ ! -s "${TMP_ENV}" ]]; then
  echo "no parameters found under /kidlearn/${ENV_NAME}/ — refusing to deploy" >&2
  exit 1
fi

install -m 0600 -o root -g root "${TMP_ENV}" "${ENV_DIR}/app.env"
log "wrote ${ENV_DIR}/app.env ($(wc -l <"${ENV_DIR}/app.env") variables)"

# --- 1b. The Compose INTERPOLATION file -------------------------------------
# Two different jobs, deliberately two different files. app.env above is handed
# to the container as `env_file:`; this one supplies the `${...}` substitutions
# the Compose files themselves contain, and never reaches a process.
#
# It exists so that the hand-run commands work. `docker compose` with no
# --env-file has no ENV_NAME, ECR_REGISTRY or IMAGE_TAG, so `container_name:
# ${ENV_NAME}-migrate` becomes `-migrate` and `env_file: /opt/kidlearn//app.env`
# does not exist — the migration and wipe-and-reseed procedures in
# document/runbook.md both failed that way before this file existed. Exporting
# these into deploy.sh's own shell was not enough: that process is gone by the
# time anyone runs a migration.
#
# Same `$$` escaping as app.env — --env-file is interpolated too, and `$$`
# round-trips to a literal `$`. Measured.
#
# 0600 root: for dev it carries POSTGRES_PASSWORD.
COMPOSE_ENV="${ENV_DIR}/compose.env"
# The release the failure path puts back. Not compose.env's IMAGE_TAG:
# that is written below, before the health gate, so after one failed deploy it
# names the broken image, and a second failure would offer it as the way back.
# last-good-tag is written only once a deploy passes the gate. compose.env is
# the fallback for a box deployed before that file existed. Empty on a first
# deploy, where there is nothing to roll back to.
LAST_GOOD_TAG_FILE="${ENV_DIR}/last-good-tag"
PREVIOUS_TAG=""
if [[ -s "${LAST_GOOD_TAG_FILE}" ]]; then
  PREVIOUS_TAG="$(head -n 1 "${LAST_GOOD_TAG_FILE}")"
elif [[ -f "${COMPOSE_ENV}" ]]; then
  PREVIOUS_TAG="$(sed -n 's/^IMAGE_TAG=//p' "${COMPOSE_ENV}" | head -n 1)"
fi
TMP_COMPOSE_ENV="$(mktemp "${ENV_DIR}/compose.env.XXXXXX")"
trap 'rm -f "${TMP_ENV}" "${TMP_COMPOSE_ENV}"' EXIT

{
  printf 'ENV_NAME=%s\n' "${ENV_NAME}"
  printf 'ECR_REGISTRY=%s\n' "${ECR_REGISTRY}"
  printf 'IMAGE_TAG=%s\n' "${IMAGE_TAG}"
  if [[ "${ENV_NAME}" == "dev" ]]; then
    printf 'LOG_LEVEL=debug\nENABLE_API_DOCS=true\n'
    # Copied through already-escaped rather than re-read and re-escaped, so the
    # dev-postgres password and the one inside DATABASE_URL cannot drift.
    grep '^POSTGRES_PASSWORD=' "${TMP_ENV}" || {
      echo "/kidlearn/dev/POSTGRES_PASSWORD is not set in SSM — the dev stack cannot start" >&2
      exit 1
    }
  else
    printf 'LOG_LEVEL=info\nENABLE_API_DOCS=false\n'
  fi
} >"${TMP_COMPOSE_ENV}"

install -m 0600 -o root -g root "${TMP_COMPOSE_ENV}" "${COMPOSE_ENV}"
log "wrote ${COMPOSE_ENV}"

# --- 2. Pull ----------------------------------------------------------------
log "authenticating to ECR"
aws ecr get-login-password --region "${AWS_REGION}" |
  docker login --username AWS --password-stdin "${ECR_REGISTRY}"

# Every variable these files interpolate comes from compose.env, and nothing
# comes from this shell — so the commands below and the ones an operator types
# by hand resolve identically. That is the whole point of writing the file.
COMPOSE_FILES=(--env-file "${COMPOSE_ENV}" -f "${COMPOSE_DIR}/compose.yml")
if [[ "${ENV_NAME}" == "dev" ]]; then
  COMPOSE_FILES+=(-f "${COMPOSE_DIR}/compose.dev.yml")
fi

log "pulling ${IMAGE_TAG}"
docker compose -p "${PROJECT}" "${COMPOSE_FILES[@]}" pull api

# --- 2b. Migrate (only with --migrate) --------------------------------------
# Here, not as a hand-run step beforehand: the migrations are baked into the
# image, and only now does compose.env name the NEW tag. Run any earlier and
# `kidlearn-migrate:${IMAGE_TAG}` resolves to the release already serving, which
# reports "No pending migrations" and lets the new API boot on the old schema.
if [[ "${MIGRATE_FLAG}" == "--migrate" ]]; then
  log "applying migrations from kidlearn-migrate:${IMAGE_TAG}"
  docker compose -p "${PROJECT}" "${COMPOSE_FILES[@]}" --profile migrate pull migrate
  # `migrate status` exits non-zero when anything is pending. Migrations only go
  # forward and Supabase's free tier has no point-in-time recovery, so a dump taken
  # now is the only way back from one that loses data. No dump, no migration.
  if [[ "${ENV_NAME}" == "prod" ]] &&
    ! docker compose -p "${PROJECT}" "${COMPOSE_FILES[@]}" --profile migrate run --rm migrate \
      /app/node_modules/.bin/prisma migrate status; then
    log "migrations are pending — backing up production first"
    if ! "$(dirname "$0")/backup.sh"; then
      echo "[deploy:${ENV_NAME}] backup failed — nothing was migrated or restarted; the previous release is still serving" >&2
      exit 1
    fi
  fi
  if ! docker compose -p "${PROJECT}" "${COMPOSE_FILES[@]}" --profile migrate run --rm migrate; then
    echo "[deploy:${ENV_NAME}] migration failed — nothing was restarted; the previous release is still serving" >&2
    exit 1
  fi
fi

# --- 3. Up ------------------------------------------------------------------
log "starting the stack"
docker compose -p "${PROJECT}" "${COMPOSE_FILES[@]}" up -d --remove-orphans

# --- 4. Health gate ---------------------------------------------------------
# Poll the container's own healthcheck rather than the public hostname: a failure
# here should mean the API is broken, not that Caddy or DNS is. `/health` is
# DB-free and cheap; `/ready` (checked once it passes) is not.
#
# `.State.Status` as well as `.State.Health.Status`, and both are checked every
# pass, because the two ways this fails look identical from `starting` alone: a
# container that exited on an env-validation error, and one whose healthcheck
# has already given up. Waiting the full 150 seconds for either is 150 seconds
# not spent reading the logs the failure path prints.
log "waiting for ${ENV_NAME}-api to report healthy"
for _ in $(seq 1 30); do
  state="$(docker inspect -f '{{.State.Status}}/{{.State.Health.Status}}' "${ENV_NAME}-api" 2>/dev/null || echo missing/starting)"
  case "${state}" in
  */healthy)
    # `/health` is DB-free, so "healthy" above says the process is up and nothing
    # about whether it can reach the database — a wrong DATABASE_URL or a paused
    # Supabase project passes it. `/ready` runs one query. Retried briefly because
    # the pool may still be warming.
    for _ in $(seq 1 6); do
      if docker exec "${ENV_NAME}-api" node -e "fetch('http://localhost:4000/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
        printf '%s\n' "${IMAGE_TAG}" >"${LAST_GOOD_TAG_FILE}"
        # Every merge leaves two images behind and the disk is 20 GB, so the weekly
        # prune (bootstrap.sh) also runs here. Its failure is not the deploy's.
        /etc/cron.weekly/kidlearn-docker-prune >/dev/null 2>&1 || true
        log "healthy and database reachable — deploy complete at ${IMAGE_TAG}"
        exit 0
      fi
      sleep 5
    done
    # /ready's one query also fails against a database that is reachable but has
    # no schema — the first deploy against an empty dev-postgres without --migrate.
    echo "[deploy:${ENV_NAME}] ${ENV_NAME}-api is up but /ready failed — it cannot reach the database, or the database has no schema yet (a first deploy needs --migrate)" >&2
    break
    ;;
  */unhealthy)
    echo "[deploy:${ENV_NAME}] ${ENV_NAME}-api reported unhealthy" >&2
    break
    ;;
  exited/* | dead/*)
    echo "[deploy:${ENV_NAME}] ${ENV_NAME}-api exited (${state%%/*}) — it did not get as far as a healthcheck" >&2
    break
    ;;
  esac
  sleep 5
done

echo "[deploy:${ENV_NAME}] ${ENV_NAME}-api did not become healthy at ${IMAGE_TAG}" >&2
docker compose -p "${PROJECT}" "${COMPOSE_FILES[@]}" logs --tail 50 api >&2

if [[ -n "${KIDLEARN_REVERTING:-}" ]]; then
  exit 1
fi

# Nobody is watching a deploy a merge started, so the last good release goes back
# by itself; the logs above are the evidence. It runs against the new schema, which
# is why a migration must stay safe for the release before it. Still exits 1: the
# release asked for is not live.
if [[ -n "${PREVIOUS_TAG}" && "${PREVIOUS_TAG}" != "${IMAGE_TAG}" ]]; then
  log "putting ${PREVIOUS_TAG} back"
  if KIDLEARN_REVERTING=1 "$0" "${ENV_NAME}" "${PREVIOUS_TAG}"; then
    echo "[deploy:${ENV_NAME}] ${IMAGE_TAG} FAILED — ${PREVIOUS_TAG} is serving again" >&2
  else
    echo "[deploy:${ENV_NAME}] ${IMAGE_TAG} FAILED and so did ${PREVIOUS_TAG} — the ${ENV_NAME} API is DOWN" >&2
  fi
else
  echo "[deploy:${ENV_NAME}] no earlier release recorded to go back to — the ${ENV_NAME} API is DOWN; check the logs above" >&2
fi
exit 1

# --- MIGRATIONS -------------------------------------------------------------
# --migrate applies whatever is pending, and nothing when nothing is. The pipeline
# always passes it; the decision to change the schema is the merge itself. By hand:
#
#   /opt/kidlearn/deploy/deploy.sh <env> <new-sha> --migrate
#
# To re-run the migrations of the release ALREADY deployed (compose.env's tag),
# for example after a failed --migrate was fixed in the database by hand:
#
#   cd /opt/kidlearn/deploy/app
#   docker compose --env-file /opt/kidlearn/<env>/compose.env \
#     -p kidlearn-<env> -f compose.yml [-f compose.dev.yml] \
#     --profile migrate run --rm migrate
#
# That command cannot ship a new release's migrations: IMAGE_TAG comes from
# compose.env, which names the deployed SHA until deploy.sh rewrites it.
#
# THE --env-file IS NOT OPTIONAL. Without it Compose has no ENV_NAME, no
# ECR_REGISTRY and no IMAGE_TAG, so it looks for `/opt/kidlearn//app.env`, fails
# to find it, and would have named the container `-migrate` if it had. That file
# is written by this script; run a deploy before the first migration.
#
# It uses DIRECT_URL (port 5432, unpooled) from the same env file and applies
# committed migrations only. Never `migrate dev` against a deployed database.
# Migrations are FORWARD-ONLY: a bad one is fixed by a new forward migration,
# never by editing an applied one.
