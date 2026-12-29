# Part 10 — Living with it: the release life cycle

[← Previous](09-paperwork.md) · [Guide index](README.md) · [Next →](12-automatic-deploys.md)

> **Where you work:** Read now, use on every release.  
> **You finish with:** how to ship, migrate safely, roll back, and what keeps running without you.  
> **Before you start:** Production is live.

Everything above happens **once**. This part is what you do every week.

## 10.1 · Ship a new version

```
 💻 feature branch ──pull request──► gates ✅ ──merge──► dev ──► live on kidlearn.net
```

1. Open a pull request into `dev`. Wait for `gates` to go green.
2. If it adds a folder under `packages/db/prisma/migrations/`, read 10.2 first.
3. **Merge.** That is the release.
4. ✅ Watch **Actions → CI** until `deploy` is green (`gh run watch`), then click
   through the site.

There is no second branch and no second approval. The pipeline builds the API
images, backs up and migrates the database when there is something to migrate,
restarts the API, and then Vercel publishes the website —
[Part 12](12-automatic-deploys.md) has the whole picture.

**Two merges close together** run one after the other. If a third arrives while
one is waiting, GitHub drops the waiting one: the newest commit contains it.

**A red `deploy`** means the new version is **not** live and the old one still
is, unless the log ends in `API is DOWN`. Read the log, fix it in a new pull
request, merge again. A failed **migration** blocks every later deploy until it is
resolved — [runbook §3](../runbook.md#a-failed-migration-blocks-every-later-deploy).

### By hand — before Part 12 is on, or when GitHub is down

1. 💻 On `dev`, run [Step 16](05-aws-storage-secrets-images.md). It ends with
   `IMAGE TAG = b2c3d4e`.
2. 🖥️ If `deploy/` changed since the last deploy, repeat [Step 20c](06-server.md).
3. 🖥️ As root:

   ```bash
   /opt/kidlearn/deploy/deploy.sh prod b2c3d4e --migrate
   ```

   `--migrate` is safe every time: with nothing new, it applies nothing.

## 10.2 · Database changes safely — "expand, then contract"

During a deploy, and after any rollback, the **old** API runs against the **new**
database shape. So a migration must never break the version before it:

```
 Release 1 (EXPAND)    add the new column (nullable, or with a default)
                       new code writes both / reads the new one
                       ── deploy, wait ──
 Release 2 (CONTRACT)  drop the old column, once nothing running uses it
```

**With automatic deploys this is not optional advice.** The migration runs on
real data minutes after you merge, and if the new API then fails its health
check, `deploy.sh` puts the **old** API back on the **new** structure.

Never edit a migration that has already run, and never `prisma migrate dev`
against production. A bad migration is fixed by a *new* migration. Details:
[`runbook.md` §3](../runbook.md).

## 10.3 · Undo a bad release

A release that **fails its health checks** is undone for you. This is for one that
deployed fine and is wrong. Undo **both** halves — they are separate systems:

```
 API      🌐 GitHub → Actions → Rollback → Run workflow → the previous SHA
 Website  🌐 Vercel → Deployments → the previous one → ⋯ → Instant Rollback
```

Then fix the bug in a new pull request. After it is live, **promote the newest
deployment in Vercel** — an Instant Rollback stops new merges from publishing
until you do ([Step 43](12-automatic-deploys.md)).

**Finding the previous SHA:** the commit of an older green `CI` run on `dev`, or
the ECR console, images sorted by date. ECR keeps the newest 10 images per
repository; anything older has to be rebuilt from its commit first.

**GitHub is down?** 🖥️ `/opt/kidlearn/deploy/deploy.sh prod <previous SHA>`,
without `--migrate`.

## 10.4 · What keeps running without you

| What | How often | Where to look if it stops |
|---|---|---|
| HTTPS renewal for `api.kidlearn.net` | ~every 60 days | 🖥️ `docker logs --tail 50 kidlearn-caddy` |
| HTTPS for `kidlearn.net` | automatic | Vercel → Settings → Domains |
| Database backup → S3 | daily 01:30 | healthchecks.io email; `/var/log/kidlearn-backup.log` |
| Weekly parent reports | Monday 02:00 | healthchecks.io email; `/var/log/kidlearn-weekly-reports.log` |
| Old image clean-up | after every deploy, and weekly | `df -h /` — disk should stay well below 80% |
| Old backup expiry | after 30 days | S3 lifecycle rule `expire-30-days` |
| API restart after a crash or reboot | immediately | `restart: unless-stopped` in Compose |
| Dependency update PRs | weekly | GitHub → Pull requests (Dependabot) |

Things that **do** need you: Supabase pauses a free project after 7 days with
no traffic (only before launch); a secret change needs a deploy
(**Actions → Rollback** with the current SHA does it); a Vercel `NEXT_PUBLIC_*` change needs a redeploy; and security
updates for the server itself (`dnf upgrade` now and then, then reboot during a
quiet hour).

---

[← Previous](09-paperwork.md) · [Guide index](README.md) · [Next →](12-automatic-deploys.md)
