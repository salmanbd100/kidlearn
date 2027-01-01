# Change content that already exists

For any request to update, fix, reword, redraw or add to a lesson or story that is already in the database. The rules for
what you write are the same as for new content (`SKILL.md`); this page is only about changing it safely.

## 1. Find it and compare it, before you edit anything

The file is `content/drafts/<slug>.json`. Run:

```bash
pnpm content:diff content/drafts/<slug>.json
```

It changes nothing. It prints the status, draft or published, and every place where the file and the database differ. **Run it
before you edit the file:** afterwards you cannot tell your change from the owner's.

- **The same:** go on.
- **Different:** the owner has probably edited it in the admin panel. Copy the database's text into the file, unless the file
  is clearly the newer one, such as a picture you redrew. If you cannot tell which is right, ask, and show both.
- A picture is shown as `picture <name>`. A new picture made in the admin panel has no copy here: put its media-library URL in
  the file.
- **Not in the local database:** it was never loaded, so it is new content. Follow `SKILL.md`.
- **No file:** the content was made in the admin panel. Ask the owner to change it there, or to agree that you write a file for it.

## 2. Change only what was asked

- Leave every other word, question, picture and order as it is. Tell the owner about anything else you find wrong; do not fix it
  unasked.
- Keep the `slug`, `subject` and `topic`. A new slug makes a second copy.
- Change both languages together. In a Bangla or English textbook lesson, put the same text in `en` and `bn` ([`SKILL.md`](SKILL.md), "Bangla and English books: one language"). One made before
  that rule still has a translation: `content:load` refuses it until all of it is in one language, so tell the owner before you start.
- Keep at least as many quiz questions as before: children's answers belong to them. Keep the English prompt of a question
  that does not change, because that is how its answers stay with it.
- A picture: follow [`illustration-guide.md`](illustration-guide.md). For a story, edit its script in
  `content/drafts/pictures/story-art/` and render again. A character looks the same on every page, so a change to one is a
  change to all its pages.

Run `pnpm content:diff` again. It must list what was asked for and nothing else.

## 3. Load it

| Status | Command |
| --- | --- |
| Published | `pnpm content:load --to-draft content/drafts/<slug>.json` |
| Draft | `pnpm content:load --replace content/drafts/<slug>.json` |

Both are allowed once step 1 shows nothing of the owner's would be lost. A published one goes back to draft, so children do
not see it on this computer until it is published again. Production does not change.

## 4. Hand it over

- Do the checks in `SKILL.md` for the parts you changed.
- Say what changed, and give the links or the place to look.
- Give the command to publish, for the owner to run. **Never run it yourself.** `pnpm content:publish` publishes everything
  `--to-draft` took back; a draft that was never published needs its file named.
- If it is already in production, say that `pnpm content:push` sends the change, and that the owner runs `--apply`.
