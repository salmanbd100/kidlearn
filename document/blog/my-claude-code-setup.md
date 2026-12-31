# My Claude Code Setup for a Real Project: Rules, Skills and Hooks

I am building [KidLearn](https://github.com/salmanbd100/kidlearn), a free English and Bangla learning platform for primary-school children in Bangladesh. It has a student portal, a parent dashboard and an admin CMS. It is a pnpm and Turborepo monorepo with Next.js 16, Express 5, Prisma and PostgreSQL.

I am the only developer, and I use Claude Code for most of the work. Of the 432 commits on my current branch, 298 have Claude as a co-author.

That only works because of the setup around it. In a new session, Claude does not know that my pull requests go to `dev`, that a draft lesson must never reach a child, or that one CSS file is partly generated. This post shows how I teach it those things, with the real files.

## The main idea

Every rule in my project lives in one of four places:

| Layer | What it does | Can Claude ignore it? |
| --- | --- | --- |
| `CLAUDE.md` | Facts and rules loaded in every session | Yes, it is only text |
| Skills | Step-by-step workflows, loaded when needed | Yes, but it is less likely |
| Hooks and permissions | Code that runs before or after a tool call | Not for the calls they match |
| CI | Lint, build, types and tests on every pull request | No, unless I bypass it as admin |

I start with text. When a text rule keeps getting broken, or breaking it once would be expensive, I move it down the table.

Here is how the files are laid out:

```text
~/.claude/                      # my machine, every project
├── CLAUDE.md                   # how I like to work
├── settings.json               # deny rules, hooks, plugins, status line
├── hooks/
│   ├── deny-secret-reads.py
│   └── format-edited-file.py
└── skills/                     # smart-commit, pr, pr-description, ...

kidlearn/                       # in the repository
├── CLAUDE.md                   # how this project works
├── .claude/
│   ├── settings.json           # allowed commands, project hooks
│   ├── hooks/
│   │   ├── pr-base-guard.sh
│   │   ├── generated-file-guard.mjs
│   │   └── biome-format.sh
│   └── skills/                 # 9 project skills
└── document/
    ├── standards/              # general, frontend, backend
    ├── design.md
    └── implementation/         # one spec per feature
```

## 1. Two CLAUDE.md files

### The global one: how I work

My global `CLAUDE.md` is 56 lines, and it is about me rather than any project. The most useful part is this:

```markdown
## Verification

Do not claim a build, test, lint, or type-check passed without having run it
and seen the output. "Should work", "this will fix it", and "the tests should
pass now" are not verification.

If something is unverified, say which part and why.
```

It also says to use British English, search before adding a new utility, and lead with the answer. It ends the argument about conflicts early: if a project's rules disagree with mine, the project wins.

### The project one: how KidLearn works

The project `CLAUDE.md` is 198 lines. It covers:

- the commands, including odd ones (`pnpm test --force` fails because pnpm takes the flag for itself)
- the branch rules
- what CI runs, and in what order
- the architecture, and the reason behind each big decision
- where the detailed documents are

I try to write down what Claude cannot learn by reading the code. "We use React" is not worth a line. This is:

> `typecheck` depends on `^build`: `packages/db` must be built before `apps/server` can typecheck.

## 2. Standards that load only when needed

The full engineering standards are more than 1,000 lines. Loading all of them for every task would fill the context with rules that do not apply, so I split them by role:

| Document | When Claude reads it |
| --- | --- |
| `standards/general.md` | Always |
| `standards/frontend.md` and `design.md` | The task touches the UI |
| `standards/backend.md` | The task touches the API, database or shared types |

Each rule also has a tag that says who enforces it: `[BIOME]`, `[TS]`, `[CI]` or `[REVIEW]`. The first three are automatic. `[REVIEW]` means that no tool can catch it, so the reviewer must.

Those tags tell my review skill what to look for, and what to leave to the tools.

## 3. Skills: my workflow as commands

A skill is a Markdown file with instructions for one kind of task. Claude sees the short description and loads the full text only when it needs it. KidLearn has nine:

| Skill | Job |
| --- | --- |
| `/start-implementation` | Build one feature from its spec |
| `/code-review` | Review the branch before I push |
| `/sync-docs` | Fix documents that the code has made untrue |
| `/pr` | Run the checks, commit, push, open the pull request |
| `create-component` | Follow the design system when building UI |
| `responsive-design` | Make screens work on phones and tablets |
| `create-content` | Write a lesson or story as a local draft |
| `/upgrade-dependency` | Do one major upgrade, on its own branch |
| `/explain` | Explain a concept using this codebase |

Four of them (`start-implementation`, `sync-docs`, `pr` and `explain`) set `model: sonnet` in their frontmatter. My default model is Opus, but these skills follow clear steps and do not need it.

### From spec to pull request

Larger features start as a numbered file in `document/implementation/`. It says why the feature exists, which approaches I considered, and what is out of scope. Then the flow is:

```text
write the spec
   → /start-implementation 53-student-home-next-lesson
   → I read the diff
   → /code-review
   → /sync-docs
   → /pr
   → CI is green, then merge
```

`/start-implementation` checks four things before it writes any code: the spec exists, I am on `dev`, the working tree is clean, and the last CI run on `dev` passed.

That last check has a detail I learnt the hard way:

> **An empty result from step 4 is not a pass.** `gh run list` prints nothing when the workflow has never run on the branch [...] and it is how three pull requests merged unchecked.

The skill also **stops before committing**. The changes stay in my working tree, with a short report that has a "Needs you" section for anything Claude could not verify. I read the code before it becomes a commit.

### A review with twelve reviewers

`/code-review` is my longest skill, at 602 lines. It splits the review between sub-agents, each with its own context and one subject. There are twelve subjects. Eight always run, including spec fidelity, content safety, correctness, security and test quality. The other four run only when the diff touches their area, such as migrations or deployment.

A review that lists thirty "maybe" problems is worse than no review, so most of the skill is about reducing noise:

- **No quote, no finding.** A standards problem must quote the exact sentence it breaks.
- **Bugs need a failure path.** The reviewer must give the input and the wrong result.
- **Eight findings at most** from each sub-agent.
- **A finding is only a lead.** The main agent checks each one against the real code before I see it.
- **Never report what a tool catches.** Biome, TypeScript and the tests already do that.

It also remembers old bugs. For example, a published lesson once pointed to a draft activity, and the draft was sent to the child. The skill now describes that bug, names the commit that fixed it, and tells the reviewer to check every related row. I think this is the best use of a review skill: each bug that gets through makes the next review better.

### Keeping the documents true

Claude believes my documents, so a wrong document produces wrong code. At one point, nine statements in `CLAUDE.md` and the standards had become false. One said that no test runner was configured, in a repository with 2,526 tests.

`/sync-docs` was my answer. It reads the diff, finds the documents it affects, and changes only the sentences that are no longer true. "Nothing to update" is an accepted result. It never edits old specs, because those record what I asked for at the time.

## 4. Hooks: rules that do not depend on memory

A hook is a script that Claude Code runs at a fixed moment, such as before a command or after an edit. A `PreToolUse` hook can stop the action and tell Claude why.

### Pull requests must target `dev`

Feature pull requests kept landing on `main`, because `gh` uses the repository's default branch when you do not give one. I changed the default branch, wrote the rule in `CLAUDE.md`, and added a hook. This is the heart of it, shortened:

```bash
input=$(cat)
cmd=$(jq -r '.tool_input.command // empty' <<<"$input")

# ...exit 0 unless this is `gh pr create` or `gh pr edit`,
# then read --base into $base...

[[ "$base" == "dev" ]] && exit 0

if [[ -z "$base" ]]; then
  echo "Blocked: \`gh pr create\` without \`--base\` leaves the target to the repo default. Feature PRs in kidlearn target \`dev\` — add \`--base dev\`." >&2
  exit 2
fi
```

Exit code 2 blocks the command, and Claude reads the message. So **write the error message as an instruction.** "Blocked" alone makes Claude guess. "Add `--base dev`" tells it what to do next.

It is connected in `.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/pr-base-guard.sh"
          }
        ]
      }
    ]
  }
}
```

### Generated files are not edited by hand

This is one of my newest hooks. It blocks edits to three things:

- `pnpm-lock.yaml`, which belongs to pnpm
- a database migration that is already on `dev`, because a database may have run it
- the `@generated` parts of `tokens.css`, which come from a TypeScript file

The rest of `tokens.css` can still be edited. The hook compares the generated parts before and after the change, and blocks only if one of them is different.

### Formatting after every edit

The other new hook runs Biome on each file Claude edits. It formats and sorts imports, but **lint fixes are turned off**. Claude often makes two related edits in a row. If the linter runs between them, it can change a `let` to `const` just before the second edit reassigns it. `pnpm lint` still reports those problems later.

I also have a global formatting hook for Prettier. It runs only when a repository has its own Prettier installed, so it does nothing in KidLearn.

### Secrets stay out of the conversation

I protect secrets in two ways. The first is a list of deny rules in my global settings:

```json
{
  "permissions": {
    "deny": [
      "Read(**/.env)",
      "Read(**/.env.local)",
      "Read(**/*.pem)",
      "Read(**/id_rsa*)"
    ]
  }
}
```

The second is a Python hook that checks shell commands as well as file reads. It works like this:

| Command | Result |
| --- | --- |
| `cat .env` | Blocked |
| `cat .env.example` | Allowed, it is only a template |
| `ls -la .env` | Allowed, it shows no content |

The hook does not keep a list of dangerous commands. It keeps a short list of safe ones, and any other command that names a secret file is blocked.

It makes mistakes, too. While preparing this post, Claude tried to read my settings with a `jq` filter that contained `.env`, meaning a JSON key and not a file. The hook blocked it, so Claude selected only the keys it needed. I accept that kind of mistake: a false alarm costs a few seconds, and a leaked key costs much more.

This is a guard against accidents, not a complete security boundary. A script that opens the file in some other way could still get past it.

## 5. Permissions: fewer questions, clear limits

If Claude asks me about every `git status`, I stop reading the questions. So the project has 85 allow rules for routine work, such as reading files, running tests, local Git commands and `gh pr view`.

Four commands are always denied:

```json
"deny": [
  "Bash(git push --force:*)",
  "Bash(git push -f:*)",
  "Bash(rm -rf:*)",
  "Bash(pnpm db:push:*)"
]
```

These rules match the start of a command, so they are not perfect. `git push origin my-branch --force` begins differently. For `main` and `dev`, a GitHub ruleset also forbids force pushes.

I use auto mode, where an automated check reviews actions instead of asking me each time. To help it, I describe the project in plain English under `autoMode.environment` in my user settings (Claude Code ignores that block in a project's own file): what is routine, what needs my confirmation (pushes, migrations, deployments) and which data is sensitive.

## 6. Plugins and small comforts

These are the plugins I would mention first:

- **superpowers** for planning, debugging and test-driven workflows
- **context7** for current library documentation, which matters with something as new as Next.js 16
- **typescript-lsp** for real type information
- **frontend-design** for UI work
- **claude-security** for security scans
- **claude-mem** for memory between sessions, which I have only just installed

I also have a status line showing the folder, Git branch, model and context use, and a `Stop` hook that plays a sound when Claude finishes. The sound is one line, and it means I do not have to watch the terminal:

```bash
osascript -e 'display notification "Turn finished" with title "Claude Code" sound name "Glass"'
```

## 7. Where Claude must stop

KidLearn is for children, so some steps belong to a person.

Claude writes lessons through the `create-content` skill, but only as JSON files that load into my **local** database as drafts:

```bash
pnpm content:load content/drafts/my-lesson.json   # Claude can run this
pnpm content:push                                 # preview the changes
pnpm content:push --apply                         # only I run this
```

The skill says it directly: never publish, never run `--apply`, and never ask for the production database address. The loader helps as well, because it checks every file against the schemas and class rules, and it can only write drafts to a local database.

The website itself has no AI in it. I built an AI layer with several providers, then removed it. It needed keys and a budget I did not have, and it was too much for one person to keep safe. Now AI helps me write, and I approve everything a child sees.

## What went stale

This setup needs maintenance like any other code. While checking the files for this post, I found three things that were out of date:

- The review skill told the reviewer to look for a parent PIN gate, a feature I removed months ago.
- The responsive design skill said to design for "a 3-year-old's finger", but the app is now for ages 6 to 10.
- One permission rule pointed to a folder where the project no longer lives.

I have fixed all three, but only because I happened to reread the files. `/sync-docs` checks my documents, and nothing checks the skills themselves. That is the next gap to close.

## If you want to start

You do not need all of this on the first day. I would go in this order:

1. **Write a short `CLAUDE.md`.** Add your commands, your branch rules, and things the code does not show.
2. **Block secrets.** Add the deny rules before you need them.
3. **Allow the safe commands,** so the questions you do get are worth reading.
4. **Turn a repeated prompt into a skill.** If you have typed the same instructions three times, save them.
5. **Turn a repeated mistake into a hook,** with a message that says how to fix it.
6. **Make CI the final check.** It should not matter who wrote the code.

The model will keep changing. The rules, the specs and the record of past mistakes are the part that belongs to your project, and they are useful to a human teammate too.

The repository is public, so you can read the real files: [github.com/salmanbd100/kidlearn](https://github.com/salmanbd100/kidlearn). Start with `CLAUDE.md` and the `.claude` folder.
