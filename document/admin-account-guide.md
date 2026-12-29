# KidLearn — Admin Account Guide

How to create an admin, reset a password, and what an admin does in the CMS.
The full admin narrative is [`user-journey-manual.md §6`](./user-journey-manual.md#6-admin-journey).

Every command is marked 💻 **Mac** (a normal Terminal window, prompt like
`salman@MacBook kidlearn %`) — **none of them runs on the server**. If your prompt
is `sh-5.2$` or `[root@ip-…]#`, type `exit` until you are back on the Mac. More
on telling the two apart: [`runbook.md` §0](./runbook.md#0-before-you-type-anything).

---

## 1. What an admin account actually is

There is **no admin sign-up page** and **no password-reset flow**. A script
creates an admin and resets a password, and it is the only way to do either. Run
it as `admin:account`, which asks for each value, or as `seed:admin`, which reads
them from `ADMIN_*` variables.

The script writes three rows: `user` (identity), `account` (password hash) and
`AdminUser` (permission). The first two let you sign in, and `AdminUser` lets you
into `/api/admin/*`. Admins sign in with a password only; parents with Google
only — so an admin needs an email that is **not** also a parent's Google account.

---

## 2. Local development

**Before you start** (💻, once): `pnpm install`, fill in `apps/server/.env` and
`packages/db/.env` from their `.env.example` templates, then
`pnpm db:generate && pnpm --filter @kidlearn/db build && pnpm db:migrate`.

**Create an admin or reset a password** — the command is the same for both. 💻
Mac, from the repo root:

```bash
pnpm admin:account
```

It prints the database it will write to, asks for the email, says whether that
creates an admin or resets a password, then asks for the password twice (hidden)
and for a final `y`. The password never reaches your shell history. Ctrl+C at any
prompt changes nothing.

**Without prompts**, for a script or an unattended run:

```bash
ADMIN_EMAIL=salman.admin@example.com \
ADMIN_PASSWORD='plum-ferry-orbit-2026' \
ADMIN_NAME='Salman Rahman' \
  pnpm --filter server seed:admin
```

✅ It prints `Created admin salman.admin@example.com (…)` for a new email, or
`Updated admin …` when it replaced an existing password. Either line means the
password has been re-read and verified the way sign-in checks it.

- The password must be **at least 12 characters**.
- A reset also signs that admin out everywhere.
- The admin is written to the database in **`apps/server/.env`** (`DATABASE_URL`),
  not the one in `packages/db/.env`.
- The script validates the whole server env, so every variable must be set.
  Placeholders are fine for the ones it does not use (`CLOUDINARY_*`,
  `GOOGLE_CLIENT_ID`, …).

**Sign in:** `pnpm dev`, open http://localhost:3000 and choose **Admin sign-in**.

---

## 3. kidlearn.net and dev.kidlearn.net

Run `admin:account` **from your Mac, inside the repo**, against the deployed database —
you do not go on the server. Never store `ADMIN_*` in SSM, Vercel or `app.env`;
nothing in the running app reads them.

**Production (https://kidlearn.net).** Needs `pnpm install` done and the AWS CLI
signed in ([deployment Step 3](./deployment/02-accounts.md) — check with
`aws sts get-caller-identity`). 💻 Mac, anywhere inside the repo — paste the whole
block as one piece. There is nothing to edit in it; the script asks for the email,
name and password.

```bash
(
  set -a
  eval "$(aws ssm get-parameters-by-path --path /kidlearn/prod/ --with-decryption \
    --recursive --region ap-south-1 --query 'Parameters[].[Name,Value]' --output text \
    | while IFS=$'\t' read -r n v; do printf '%s=%q\n' "${n##*/}" "$v"; done)"
  set +a
  : "${DATABASE_URL:?not loaded - is the AWS CLI signed in?}" && pnpm -w admin:account
)
```

*What it does:* the outer `( … )` is a separate, short-lived shell. It loads every
`/kidlearn/prod/*` parameter from SSM as an environment variable, runs the script,
and exits — taking the secrets with it. If nothing loads it stops, rather than
falling back to your local database. Line-by-line explanation:
[deployment Step 14](./deployment/05-aws-storage-secrets-images.md).

✅ It looks like this (the password never appears):

```
Database: postgres.abcdefghijklmnop@aws-1-ap-south-1.pooler.supabase.com:6543/postgres
Admin email: salman.admin@example.com
salman.admin@example.com is not an admin yet. This creates the account.
Admin name: Salman Rahman
Password (at least 12 characters, hidden):
Repeat the password:
Create this admin? (y/N) y
Created admin salman.admin@example.com.
```

**Check the `Database:` line before typing anything.** It must be the
**production** Supabase project (`ap-south-1`); if not, press Ctrl+C.
Then sign in on https://kidlearn.net with **Admin sign-in** — type the password;
do not let the browser fill in an old saved one.

**Development (https://dev.kidlearn.net)** — only if the optional dev environment is running. Changing `--path` to `/kidlearn/dev/`
is **not** enough: dev's `DATABASE_URL` points at `dev-postgres`, a name that
exists only inside Docker on the server. The script goes through an SSH tunnel to
`localhost:15432` instead — follow [deployment Step 32c](./deployment/11-dev-environment.md),
which has the full block.

- Each environment has its own database, so each needs its own admin.

### Other tasks

| To… | Do this |
|---|---|
| Add another admin | Run `admin:account` with a different email |
| Reset a forgotten password | Run `admin:account` again with the same email and a new password |
| Remove an admin | Delete their `AdminUser` row — production: 🌐 Supabase → **Table Editor** → `AdminUser`. (`pnpm db:studio` opens your *local* database, not production.) |

An admin session lasts **12 hours** from sign-in and is not extended by activity.

The admin and a parent can be signed in to the same browser at once, and signing out of one leaves the other signed in.

---

## 4. Using the CMS

### 4.1 The workspace

Signing in lands you on **Analytics**. The sidebar has **Curriculum**,
**Stories**, **Badges**, **Analytics**, **Parents** and the **Curriculum guide** (`/admin/guide`). Read the guide before you create content.

### 4.2 The one rule behind every screen

```
draft ⇄ published
```

Children only ever see `published` content. **Publish** and **Back to draft** move a row between the two; a published
row must go back to draft before you can edit it.

**Delete** removes a row for good, whatever its status. The dialog first says what goes with it (a subject takes its
topics and lessons, a lesson its quiz and activity) and how many children lose their progress or answers. The stars and
coins they earned stay. To hide something for a while, use **Back to draft** instead.

### 4.3 Flow A — authoring by hand

Create a Subject, then a Topic, then a Lesson. Fill in the English and Bangla
tabs, upload each picture where the form asks for it, build the activity and quiz (each with a live preview), then
publish.

### 4.4 Flow B — reviewing content written with Claude Code

Lessons and stories are written and reviewed on your own computer, then sent to production. In the **local** CMS they
arrive as drafts: read them, play them, and publish them there. The steps are in the
[content authoring playbook](./content-authoring-playbook.md). An edit made in the production CMS is overwritten by the
next push of that item, so make it locally.

A story can also be created or edited by hand under **Stories**, with the text in both languages, a picture for each
page and a quiz for the end. It needs 6 to 8 pages, and a quiz of 3 to 5 questions or none, before it can be published.

### 4.5 What an admin cannot do

An admin cannot see any child's personal data, sign in with Google, create
another admin from the UI or reset their own password.

---

## 5. Troubleshooting

The sign-in dialog says *"Those details did not match an administrator account"*
for **every** failure. Find the real reason first: 💻 test the account directly
(keep the leading space; replace email and password):

```bash
 curl -s -o /dev/null -w '%{http_code}\n' -X POST https://api.kidlearn.net/api/admin-auth/sign-in/email \
  -H 'Origin: https://kidlearn.net' -H 'Content-Type: application/json' \
  -d '{"email":"salman.admin@example.com","password":"plum-ferry-orbit-2026"}'
```

`200` means the account is fine — clear the browser's saved password. Anything
else: read the API log ([`runbook.md` §2b](./runbook.md#2b-logs-and-health-at-a-glance))
for a `better auth` line and match it below. For dev, use
`api.dev.kidlearn.net` and `Origin: https://dev.kidlearn.net`.

| Symptom | Fix |
|---|---|
| `Cannot seed an admin. Fix these variables:` | An `ADMIN_*` value is missing or still `CHANGE-ME`, or the password is under 12 characters |
| Seed fails naming `CRON_SECRET`, `CLOUDINARY_*`, … | Set those variables in the server env. Placeholders are fine locally; in production, the parameter is missing from SSM |
| Seed fails: *"…already belongs to a Google sign-in"* | That email is a parent account. Use a different email for the admin |
| API log: `User not found` | The seed wrote to a different database. 💻 compare the user and host in the script's `Database:` line with the deployed one: `aws ssm get-parameter --name /kidlearn/prod/DATABASE_URL --with-decryption --region ap-south-1 --query Parameter.Value --output text \| sed -E 's#(//[^:]*):[^@]*@#\1:***@#'` |
| API log: `Invalid password` | Run the seed again and type exactly that password |
| API log: `Credential account not found` | The user exists without a password row (an interrupted seed). Run the seed again — it adds the missing row |
| Seed fails: *"…does not hold the new password"* | The account has stale duplicate rows. Delete them (production: 🌐 Supabase → **SQL Editor**), then run the seed again: `delete from account a using "user" u where a."userId" = u.id and u.email = 'salman.admin@example.com' and a."providerId" = 'credential' and a."updatedAt" < now() - interval '1 minute';` |
| Login works but the CMS bounces you out | The `AdminUser` row is missing. Running the seed again restores it |
| `401` on `/api/admin/*` | The session is over 12 hours old (sign in again), or `WEB_ORIGIN` / `NEXT_PUBLIC_API_URL` is wrong ([`runbook.md` §4](./runbook.md#4-where-every-value-lives)) |

**Key files:** `apps/server/src/scripts/seed-admin.ts` (the seed),
`apps/server/src/scripts/admin-account.ts` (the prompts around it),
`apps/server/src/config/auth.ts` (auth setup),
`apps/server/src/shared/middleware/require-admin.ts` (the admin gate).
