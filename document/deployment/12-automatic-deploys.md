# Part 12 — Automatic deploys: merge to `dev`, and it is live

[← Previous](11-dev-environment.md) · [Guide index](README.md) · [Next →](troubleshooting.md)

> **Where you work:** 🌐 AWS, GitHub, Vercel, 💻 Mac. Steps 37–43.  
> **You finish with:** every merge into `dev` updating the website, the API and the database on `kidlearn.net` by itself.  
> **Before you start:** Parts 1–8 — production is live, you have deployed by hand once, and a backup has reached S3. You do **not** need Part 11.

The code is already in the repository. It stays **switched off** until Step 41,
so merging pull requests before then changes nothing in production.

```
 feature branch ──pull request──► dev
                                   │ merge
          ┌────────────────────────┴───────────────────────┐
          ▼ GitHub Actions                                 ▼ Vercel
   1. gates    lint, build, types, tests            builds the website…
   2. deploy   build 2 images → ECR                        │
               back up the database *                       │ …and waits
               apply new migrations                        │
               restart the API, check its health           │
          │                                                │
          └────────────── deploy is green ────────────────►│
                                                           ▼
                                              kidlearn.net shows the new site

   * only when this release has new migrations
```

**What updates, and what does not**

| | On a merge into `dev` |
|---|---|
| Website (`kidlearn.net`) | ✅ Vercel, once `deploy` is green |
| API (`api.kidlearn.net`) | ✅ the `deploy` job |
| Database **structure** (new tables, new columns) | ✅ the `deploy` job, from `packages/db/prisma/migrations/` |
| Scripts in `deploy/` on the server | ✅ copied from the merged commit before each deploy |
| Lessons and stories you wrote locally | ❌ still `pnpm content:push --apply` ([playbook](../content-authoring-playbook.md)) |
| Caddy (`deploy/edge/`) | ❌ the file is copied, but you restart Caddy ([runbook §6](../runbook.md)) |
| Secrets in Parameter Store | ❌ you edit them; the next deploy reads them |

> ⚠️ **There is no rehearsal step.** A merge goes straight to real families.
> `gates` and your review are the only checks in front of it, so try a change
> locally first — above all one with a migration.

**When something fails, production keeps working:**

| What fails | What happens |
|---|---|
| `gates` | Nothing is deployed. The website is not updated either |
| The backup, or a migration | It stops before the restart; the old API keeps serving |
| The new API does not become healthy | `deploy.sh` puts the previous release back by itself; the job goes red |

In all three cases Vercel keeps the old website, because `deploy` never went green.

**Cost:** $0. The repository is public, so GitHub's runners are free.

## Step 37 · 🌐 Let AWS trust GitHub — the OIDC identity provider

**Why:** GitHub Actions needs to act in your AWS account. The old way is to
paste an access key into GitHub as a secret — a key that never expires and
works from anywhere if it leaks. **OIDC** (OpenID Connect) replaces it: GitHub
vouches for each job with a short-lived signed token, and AWS swaps that for
temporary credentials:

```
 GitHub Actions job                         AWS
 ──────────────────                         ───
 1. "I am repo salmanbd100/kidlearn,
     running in environment production"
     — a signed token, made fresh by GitHub
                          ──────────────────► 2. IAM checks the signature against
                                                 token.actions.githubusercontent.com
                                                 and the role's trust policy
                          ◄────────────────── 3. temporary credentials, valid ~1 hour
 4. push images, send the deploy command
```

Nothing in GitHub can be stolen and reused later, because nothing is stored.

1. IAM (region says **Global** — correct) → **Identity providers** → **Add
   provider**.
2. Provider type **OpenID Connect**.
3. Provider URL `https://token.actions.githubusercontent.com`.
4. Audience `sts.amazonaws.com`.
5. **Add provider.** (No thumbprint step — AWS manages that itself now.)

✅ **Check:** **Identity providers** lists `token.actions.githubusercontent.com`.

## Step 38 · 🌐 The deploy role

**Why:** the role is what the pipeline becomes inside AWS. It trusts only jobs
running in the GitHub Environment `production`, which you create in Step 39.

1. IAM → **Roles → Create role** → Trusted entity **Web identity**.
2. Identity provider `token.actions.githubusercontent.com`, Audience
   `sts.amazonaws.com`.
3. GitHub organization `salmanbd100`, GitHub repository `kidlearn`, branch
   **empty** → Next.
4. Skip permissions → Next → Role name `kidlearn-deploy-prod` → **Create role**.
5. Open the role → **Trust relationships → Edit trust policy** → replace
   everything with this. Replace `<ACCOUNT_ID>`, brackets included, with your
   12 digits:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<ACCOUNT_ID>:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:salmanbd100/kidlearn:environment:production"
        }
      }
    }
  ]
}
```

*Reading the `sub` line:* "only a job in repository `salmanbd100/kidlearn`
**running in the GitHub Environment named `production`**".

6. **Permissions → Add permissions → Create inline policy → JSON** → paste the
   policy below, replacing `<ACCOUNT_ID>` and `<INSTANCE_ID>` (from your sheet,
   e.g. `i-0a1b2c3d4e5f67890`) → name `kidlearn-deploy` → **Create policy**.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "EcrLogin",
      "Effect": "Allow",
      "Action": "ecr:GetAuthorizationToken",
      "Resource": "*" },
    { "Sid": "PushAndPullTheTwoImagesOnly",
      "Effect": "Allow",
      "Action": [
        "ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer",
        "ecr:InitiateLayerUpload", "ecr:UploadLayerPart", "ecr:CompleteLayerUpload", "ecr:PutImage"
      ],
      "Resource": [
        "arn:aws:ecr:ap-south-1:<ACCOUNT_ID>:repository/kidlearn-api",
        "arn:aws:ecr:ap-south-1:<ACCOUNT_ID>:repository/kidlearn-migrate"
      ] },
    { "Sid": "RunDeployShOnTheOneBox",
      "Effect": "Allow",
      "Action": "ssm:SendCommand",
      "Resource": [
        "arn:aws:ec2:ap-south-1:<ACCOUNT_ID>:instance/<INSTANCE_ID>",
        "arn:aws:ssm:ap-south-1::document/AWS-RunShellScript"
      ] },
    { "Sid": "ReadTheDeployResult",
      "Effect": "Allow",
      "Action": ["ssm:GetCommandInvocation", "ssm:ListCommandInvocations"],
      "Resource": "*" }
  ]
}
```

In plain words:

| Statement | Lets the pipeline… | Does **not** let it… |
|---|---|---|
| `EcrLogin` + `PushAndPull…` | upload and download **our two** images | touch any other repository |
| `RunDeploySh…` | run a shell command on **this one** server | run anything on any other server |
| `ReadTheDeployResult` | read what that command printed | — |
| *(absent)* `ssm:StartSession` | — | open an interactive shell on the box |
| *(absent)* `ssm:GetParameter*` | — | read **any** secret. `deploy.sh` reads them on the box, under the **server's** role |

✅ **Check:** the role's **Trust relationships** ends in
`environment:production`. Copy its **ARN** (top of the page, e.g.
`arn:aws:iam::123456789012:role/kidlearn-deploy-prod`) into your sheet.

## Step 39 · 🌐 The GitHub Environment

GitHub → repo → **Settings → Environments → New environment** → `production` →
**Configure environment**:

1. **Deployment branches and tags** → **Selected branches and tags** → add the
   rule `dev`. *Why:* without it, a workflow edited on any branch could ask for
   the production role.
2. **Required reviewers:** none — a merge should go live without another click.
3. **Environment variables → Add variable**, four times:

| Variable | Value |
|---|---|
| `AWS_REGION` | `ap-south-1` |
| `AWS_ROLE_ARN` | the ARN from Step 38 |
| `ECR_REGISTRY` | `<ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com` |
| `EC2_INSTANCE_ID` | `i-0…`, from your sheet |

*Why variables, not secrets?* None of these is a credential: they are useless
without the trust from Step 38. **The pipeline uses no GitHub secret at all.**

✅ **Check** — 💻: `gh variable list --env production` prints the four names.

## Step 40 · 🌐 Point Vercel at `dev`

Vercel → project **`kidlearn`** → **Settings → Environments → Production →
Branch Tracking** → Branch: **`dev`** → Save. Skip this if you followed
[Step 25](07-website-vercel.md) after it was updated to say `dev`.

> From this moment the next merge into `dev` publishes the website, whether or
> not the API pipeline is on yet. Do Steps 41 and 42 in the same sitting.

**If you have a second Vercel project, `kidlearn-dev`:** it also builds on every
merge and nothing needs it now. Either disconnect it (**its** Settings → Git →
**Disconnect**) or delete the project.

✅ **Check:** the Environments page says every commit pushed to `dev` creates a
Production Deployment.

## Step 41 · 💻 Switch it on

**First, catch production up by hand, once.** The pipeline applies every waiting
migration at once, and some releases need a manual step it does not know about.
Work through the dated notes in [runbook §3](../runbook.md#3-deploying-the-api) that production has not had
yet, deploy the current `dev` commit
([by hand](10-release-life-cycle.md#by-hand--before-part-12-is-on-or-when-github-is-down)),
and go on only when it ends `deploy complete`. In December 2026 that means
checking for old video files before the deploy, and running the starter data
([Step 8d](04-database-and-services.md)) after it.

Then:

```bash
gh variable set DEPLOY_ENABLED --body true
```

This is a **repository** variable, not one of the four from Step 39. Then merge
a small pull request into `dev` and watch it:

```bash
gh run watch
```

In the `deploy` job's log, look for the AWS login, two images pushed, and near
the end `deploy complete at <the 40-character SHA>`.

✅ **Check:**

```bash
curl -s https://api.kidlearn.net/health      # {"data":{"status":"ok",…}}
```

🖥️ On the server, `cat /opt/kidlearn/prod/last-good-tag` prints the same SHA.
📱 Sign in on `kidlearn.net` and reload — still signed in.

**To pause deploys** later, run the same command with `--body false`. Merges
then stop after `gates`. Check what Vercel does with the website while the
`deploy` check is not running: remove that check (Step 42) if you want website
releases to continue.

## Step 42 · 🌐 Make the website wait for the API

**Why:** Vercel builds in about 3 minutes; the API takes longer. Without this,
the new website talks to the old API for a while — and it would go live even
when `gates` fails.

Do this **after** Step 41: Vercel offers a check once it has seen it run.

Vercel → project `kidlearn` → **Settings → Build and Deployment → Deployment
Checks → Add Checks → GitHub** → choose **`deploy`** → save. Leave **Auto-assign
Custom Production Domains** on (Settings → Environments → Production).

`gates` need not be added: `deploy` runs only after `gates` passes.

✅ **Check:** on the next merge, Vercel → **Deployments** shows the new
production deployment waiting on its check, and it takes over `kidlearn.net`
only after `deploy` turns green.

## Step 43 · 🌐 Rehearse a rollback

Do it once now, while nothing is wrong. There are **two halves**, because the
API and the website are separate systems.

**The API.** Find the previous SHA: the commit of an older green `CI` run on
`dev`. Then GitHub → **Actions → Rollback → Run workflow** → branch `dev`, paste
the SHA **exactly as deployed** → **Run workflow**. An image pushed by the
pipeline has the full 40-character SHA; one you pushed by hand has 7.

✅ The job is green, and `last-good-tag` on the server names that SHA. Run it
again with the newest SHA to go forward.

**The website.** Vercel → `kidlearn` → **Deployments** → the previous production
deployment → **⋯ → Instant Rollback**.

> ⚠️ **After an Instant Rollback, Vercel stops publishing new merges.** To start
> again, open the newest good deployment → **⋯ → Promote to Production**. Forget
> this and every later merge updates the API but not the website.

**The database does not roll back.** Migrations only go forward. The old API
runs on the new structure, which works as long as you follow
[10.2](10-release-life-cycle.md#102--database-changes-safely--expand-then-contract).
If a migration destroyed data, the backup taken just before it is in S3 under
`prod/` ([runbook §8](../runbook.md)).

## Afterwards

- **Your AWS access key** ([Step 3d](02-accounts.md)) no longer deploys anything.
  Deactivate it in IAM and re-activate it when you need `aws` on your Mac.
- **`main`** is not deployed any more. You can leave it as it is.
- `deploy` is deliberately **not** a required check on pull requests: it runs
  after the merge, so a pull request would wait for it for ever.

---

[← Previous](11-dev-environment.md) · [Guide index](README.md) · [Next →](troubleshooting.md)
