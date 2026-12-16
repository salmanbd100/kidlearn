# Part 2 — Create your accounts

[← Previous](01-prepare-mac-and-github.md) · [Guide index](README.md) · [Next →](03-dns-cloudflare.md)

> **Where you work:** 🌐 browser. Steps 3–5.  
> **You finish with:** a locked-down AWS account with an admin user, a budget alarm, and the other free accounts.  
> **Before you start:** Steps 1–2.

**Why all of them now:** some take time to activate (AWS can take a few
minutes, DNS can take hours). Making them first means you do not wait later.

## Step 3 · 🌐 AWS account — and keep it safe

**Cost:** $0 to open. AWS holds about $1 on your card to check it and gives it
back. You pay only for what you create in Parts 5–6 (table [0.12](00-understand.md)).

**Why:** AWS runs your API server. The first login ("root user") can do
*anything*, including deleting the whole account, so you protect it and then
make a normal everyday user.

**3a. Sign up**

1. Go to <https://aws.amazon.com> → **Create an AWS account**.
2. Use an email you check often. Give a strong password (save it).
3. Add a payment card. AWS charges a small amount (about $1) to check it, and
   gives it back.
4. If AWS asks you to pick a **Free plan** or **Paid plan**, choose **Paid
   plan**. The free plan expires after 6 months and limits some services; a
   live website should not stop because of that. You still get the
   welcome credits.
5. Support plan: **Basic (free)**.

**3b. Turn on MFA for the root user**

MFA means "a code from your phone is also needed to log in". If someone steals
your password, they still cannot get in.

1. Click your account name (top right) → **Security credentials**.
2. **Assign MFA device** → **Authenticator app** → scan the QR code with Google
   Authenticator, Authy or your password manager → type two codes.

**3c. Make an everyday admin user**

You should not use the root user every day. Make a normal user with admin
rights instead.

1. In the top search bar type **IAM** → open it.
2. Left side → **Users** → **Create user**.
3. User name: `salman-admin`. Tick **Provide user access to the AWS Management
   Console** → **I want to create an IAM user** → choose a password. Untick
   "must create a new password". **Next**.
4. **Attach policies directly** → search and tick **`AdministratorAccess`** →
   **Next** → **Create user**.
5. Copy the **Console sign-in URL** shown on the screen. Save it with the
   password in your values sheet.
6. Open the new user → **Security credentials** → **Assign MFA device** (same
   as 3b).

**3d. Make keys for the AWS CLI on your Mac**

The `aws` command on your Mac needs a key to act as `salman-admin`.

1. Open the `salman-admin` user. If you are still on its page from 3c, skip to
   the next sentence. Otherwise sign in at <https://console.aws.amazon.com>,
   type **IAM** in the top search bar → open it → **Users** on the left → click
   **`salman-admin`**.

   Open the **Security credentials** tab → scroll down to **Access keys** →
   **Create access key** → choose **Command Line Interface (CLI)** → tick the
   confirmation at the bottom → **Next**. Leave the description tag empty (or
   type `my-mac`) → **Create access key**.
2. The next page shows two values:

   | On the AWS page | Looks like | `aws configure` asks for it as |
   |---|---|---|
   | **Access key** | starts with `AKIA`, 20 characters | `AWS Access Key ID` |
   | **Secret access key** | hidden — click **Show**; 40 characters | `AWS Secret Access Key` |

   **The secret is shown only once.** Keep the page open until step 3 works.
   **Download .csv file** saves both as a backup: keep it outside this repo and
   delete it once `aws configure` works.
3. 💻 On your Mac, type `aws configure` and press Enter. It asks four
   questions, one at a time. Paste or type each answer, then press Enter:

   ```
   AWS Access Key ID [None]: <paste the "Access key" from step 2>
   AWS Secret Access Key [None]: <paste the "Secret access key" from step 2>
   Default region name [None]: ap-south-1
   Default output format [None]: json
   ```

   The text before each `:` is the question. For the first two, copy the value
   from the AWS page you kept open in step 2 (the table shows which is which).
   Use the copy icon next to each value instead of selecting it by hand. Type
   the last two answers exactly as shown.

   Never paste either key into a file in this repo, a chat, a screenshot or a
   GitHub secret. If one leaks, open **IAM → Users → `salman-admin` → Security
   credentials**, **Deactivate** and **Delete** that key, and create a new one.
   If you closed the page before copying the secret, do the same: delete the
   key and create a new one, because AWS never shows the secret again.

   **Type `ap-south-1` at the region prompt — do not just press Enter.** If a
   default such as `[us-east-1]` is shown in brackets, Enter keeps it. Every
   `aws` command without `--region` then works in N. Virginia, and in [Step 13](05-aws-storage-secrets-images.md)
   the Mumbai parameters look as if they do not exist.

   This saves the key in `~/.aws/credentials` on your Mac — outside the repo.

4. **Log out** of root. From now on, log in with the **console sign-in URL** as
   `salman-admin`.

✅ **Check** — 💻:

```bash
aws sts get-caller-identity
# "Arn": "arn:aws:iam::123456789012:user/salman-admin"   ← your 12-digit account ID

aws configure get region
# ap-south-1
```

If the region line prints anything else, fix it with
`aws configure set region ap-south-1`. Also run
`echo $AWS_REGION $AWS_DEFAULT_REGION`: it must print an empty line, because
either variable overrides the setting. If one is set, delete its `export` line
from `~/.zshrc` and open a new Terminal window.

Write the 12-digit number in your values sheet as **AWS account ID**.

**Who is who in AWS — you will meet three identities:**

```
 root user            the account owner. Locked away with MFA. Used almost never.
 salman-admin (user)  YOU, every day: console clicks + the aws CLI on your Mac.
 kidlearn-instance    THE SERVER (Step 17). A role, not a user: no password,
 (role)               no key — AWS hands the server short-lived credentials itself.
```

## Step 4 · 🌐 Budget alarm — before you create anything that costs money

**Cost:** $0. A budget that only sends emails is free.

**Why:** if you make a mistake (for example a bigger server than planned), AWS
keeps charging silently. This alarm emails you before the bill grows. (The
server's CPU cannot add to the bill: [Step 18](06-server.md) launches it in
**Standard** credit mode, which slows down under heavy load instead of billing
extra.)

1. Search **Billing and Cost Management** → left side **Budgets** → **Create
   budget**.
2. **Customize (advanced)** → **Cost budget** → Next.
3. Name `kidlearn`. Period **Monthly**. Renewal **Recurring**. Amount **20** USD.
4. **Add an alert threshold:** `80` % of **Actual** cost → your email.
5. **Add alert threshold** again: `100` % of **Forecasted** cost → your email.
6. Create.

✅ **Check:** budget `kidlearn` is in the list. If AWS sends a confirmation
email, click the link in it.

## Step 5 · 🌐 Other free accounts

**Cost:** $0. Every account below is on a free plan; table [0.12](00-understand.md) says what would
move each one onto a paid plan. The two AI accounts are optional, and you set a
spend limit on each before making a key ([Step 10b](04-database-and-services.md)).

Make these now (sign in with Google or GitHub where offered — fewer passwords):

| Service | Link | Why |
|---|---|---|
| Cloudflare | <https://dash.cloudflare.com/sign-up> | DNS for your domain |
| Vercel | <https://vercel.com/signup> → **Continue with GitHub** | Runs the website. Choose the **Hobby** (free) plan |
| Supabase | <https://supabase.com/dashboard> → sign in with GitHub | The database |
| Cloudinary | <https://cloudinary.com/users/register_free> | Stores images and audio |
| healthchecks.io | <https://healthchecks.io> | Emails you if the nightly backup stops working |
| Anthropic Console *(optional)* | <https://console.anthropic.com> | Claude writes lessons, explainer cards and stories — [Step 10b](04-database-and-services.md), once spec 45 ships |
| OpenAI Platform *(optional)* | <https://platform.openai.com> | AI fallback and the moderation check — [Step 10b](04-database-and-services.md), once spec 45 ships |

You already have **Google Cloud** from local development (sign-in with Google).

---

[← Previous](01-prepare-mac-and-github.md) · [Guide index](README.md) · [Next →](03-dns-cloudflare.md)
