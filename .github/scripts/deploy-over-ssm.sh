#!/usr/bin/env bash
# Runs deploy.sh on the production box through SSM and waits for the verdict.
#
#   deploy-over-ssm.sh release  <commit-sha>   refresh deploy/, migrate, restart
#   deploy-over-ssm.sh rollback <image-tag>    restart an older image, no migration
#
# Needs AWS credentials, AWS_REGION and EC2_INSTANCE_ID in the environment.

set -euo pipefail

MODE="${1:-}"
TAG="${2:-}"
: "${AWS_REGION:?}" "${EC2_INSTANCE_ID:?}"

# The tag ends up in a root shell on the box.
if [[ ! "${TAG}" =~ ^[0-9a-f]{7,40}$ ]]; then
  echo "invalid image tag '${TAG}': expected a commit SHA (7–40 lowercase hex characters)" >&2
  exit 64
fi

case "${MODE}" in
release)
  # The box runs its own copy of deploy/, so the copy is refreshed from the commit
  # being released. --remove-destination replaces files rather than rewriting them:
  # bash reads a script as it runs, and cron may be running one of these.
  read -r -d '' REMOTE <<REMOTE || true
set -eu
work=\$(mktemp -d)
trap 'rm -rf "\$work"' EXIT
curl -fsSL --retry 3 -o "\$work/src.tgz" https://codeload.github.com/salmanbd100/kidlearn/tar.gz/${TAG}
tar -xzf "\$work/src.tgz" -C "\$work" --strip-components=1
cp -r --remove-destination "\$work/deploy/." /opt/kidlearn/deploy/
chmod +x /opt/kidlearn/deploy/*.sh
/opt/kidlearn/deploy/deploy.sh prod ${TAG} --migrate
REMOTE
  ;;
rollback)
  REMOTE="/opt/kidlearn/deploy/deploy.sh prod ${TAG}"
  ;;
*)
  echo "usage: $0 <release|rollback> <image-tag>" >&2
  exit 64
  ;;
esac

COMMAND_ID="$(aws ssm send-command \
  --region "${AWS_REGION}" \
  --instance-ids "${EC2_INSTANCE_ID}" \
  --document-name AWS-RunShellScript \
  --comment "${MODE} ${TAG}" \
  --parameters "$(jq -n --arg script "${REMOTE}" '{commands: [$script]}')" \
  --query Command.CommandId --output text)"
echo "SSM command ${COMMAND_ID}"

field() {
  aws ssm get-command-invocation --region "${AWS_REGION}" \
    --command-id "${COMMAND_ID}" --instance-id "${EC2_INSTANCE_ID}" \
    --query "$1" --output text
}

# Not `aws ssm wait command-executed`: it gives up after 100 seconds, and a
# deploy that backs up, migrates and waits for health takes longer. The first
# reads may fail with InvocationDoesNotExist until the box picks the command up.
STATUS=Pending
for _ in $(seq 1 "${POLL_ATTEMPTS:-180}"); do
  sleep "${POLL_SECONDS:-5}"
  STATUS="$(field Status 2>/dev/null || echo Pending)"
  case "${STATUS}" in
  Pending | InProgress | Delayed) ;;
  *) break ;;
  esac
done

field StandardOutputContent || true
field StandardErrorContent >&2 || true

echo "SSM status: ${STATUS}"
[[ "${STATUS}" == "Success" ]]
