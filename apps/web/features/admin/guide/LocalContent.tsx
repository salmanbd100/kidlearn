import { GuideCallout } from "./GuideCallout";
import { type GuideStep, GuideSteps } from "./GuideSteps";

const STEPS: GuideStep[] = [
  {
    title: "Start the site on your computer",
    body: "Run these in the kidlearn folder, then sign in to the local admin panel.",
    copy: {
      label: "Terminal",
      text: "docker compose up -d postgres\npnpm dev",
    },
  },
  {
    title: "Tell Claude Code what you want",
    body: "A few words are enough. For a new textbook, attach the book and ask for a plan: Claude reads every page and lists the topics and lessons in the book’s folder in content-doc, and you approve it first. After that, ask it to continue the book: it finds what is done and makes what comes next. For a story, give a topic and a class: Claude looks for the best one, tells you why it chose it, and writes it with pictures and a quiz. Class 1 has its own plan of stories: ask for the next Class 1 story. To change something, name the lesson or story and say only what should change. If a topic is missing, Claude creates it as a draft in your local Curriculum page; you publish it with its lessons.",
    copy: {
      label: "Examples, use one",
      text: "Use the plan-content skill. Make a plan for this Class 2 English book.\nUse the create-content skill. Continue the Class 1 maths book.\nUse the create-content skill. Write a Class 2 lesson on adding with carrying.\nUse the create-content skill. Make an Aesop story for Class 2.\nUse the create-content skill. Update the story “The lost little crab”: make page 3 shorter.",
    },
  },
  {
    title: "Claude writes it and loads a draft",
    body: "Every card, question and picture is checked first, in English and in Bangla, and nothing is saved until all of it is right. A lesson from a Bangla or English textbook is in that one language only. Before changing existing content, Claude compares its file with your database, so your own edits are not lost.",
  },
  {
    title: "Check it yourself",
    body: "Preview it at phone size, in English and in Bangla. Work out every answer again, and look at every picture. If something is wrong, tell Claude and check again. For a second opinion at any time, send Claude a link or a name: it lists mistakes and improvements, and changes only the ones you choose.",
    copy: {
      label: "Example",
      text: "Review this lesson and tell me what to improve: http://localhost:3000/lesson/…",
    },
  },
  {
    title: "Publish it on your computer",
    body: "Only published content is sent to the live site. With no file name, this publishes everything Claude took back to draft to change. For new content, name its file. The Publish buttons in the admin panel work too. The first two published lessons of each class and subject are open to everyone on the homepage, without signing in.",
    copy: {
      label: "Terminal",
      text: "pnpm content:publish\npnpm content:publish content/drafts/<file>.json",
    },
  },
  {
    title: "Preview what the live site would get",
    body: "Paste the production database address (DIRECT_URL, port 5432) when asked. It is not shown or saved. The list shows what is new (+), changed (~) or skipped. Nothing is sent yet.",
    copy: { label: "Terminal", text: "pnpm content:push" },
  },
  {
    title: "Send it",
    body: "When the list is right, run it with --apply and type the database host name to confirm. If anything fails, the live site stays as it was.",
    copy: { label: "Terminal", text: "pnpm content:push --apply" },
  },
];

const COMMANDS: { command: string; does: string; who: string }[] = [
  {
    command: "node .claude/skills/create-content/status.mjs",
    does: "Shows which textbook lessons are done and what is next. Add --save to write it to each book’s PROGRESS.md in content-doc.",
    who: "Either",
  },
  {
    command: "node .claude/skills/plan-content/check-plan.mjs <plan.md>",
    does: "Checks that a book’s plan has the usual shape and covers every page. Changes nothing.",
    who: "Claude",
  },
  {
    command: "pnpm content:diff <file>",
    does: "Lists what differs between a file and your database. Changes nothing.",
    who: "Either",
  },
  {
    command: "pnpm content:load <file>",
    does: "Checks a new file and saves it as a draft.",
    who: "Claude",
  },
  {
    command: "pnpm content:load --replace <file>",
    does: "Overwrites a draft, including edits made in the admin panel.",
    who: "Claude",
  },
  {
    command: "pnpm content:load --to-draft <file>",
    does: "Takes published content back to draft and loads the changed file.",
    who: "Claude",
  },
  {
    command: "pnpm content:publish [file]",
    does: "Publishes on your computer only.",
    who: "You",
  },
  {
    command: "pnpm content:push",
    does: "Previews the changes to the live site. Sends nothing.",
    who: "You",
  },
  {
    command: "pnpm content:push --apply",
    does: "Sends the changes to the live site.",
    who: "You",
  },
];

const HEAD_CELL = "px-3 py-2 font-medium text-foreground";
const CELL = "px-3 py-2 text-muted-foreground";

export function LocalContent() {
  return (
    <div className="flex flex-col gap-6">
      <GuideSteps steps={STEPS} />

      <div className="flex flex-col gap-3">
        <h3 className="font-semibold text-base text-foreground">
          All the commands
        </h3>
        <div className="overflow-x-auto rounded-(--radius) border border-border">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <thead className="bg-muted">
              <tr>
                <th scope="col" className={HEAD_CELL}>
                  Command
                </th>
                <th scope="col" className={HEAD_CELL}>
                  What it does
                </th>
                <th scope="col" className={HEAD_CELL}>
                  Who runs it
                </th>
              </tr>
            </thead>
            <tbody>
              {COMMANDS.map(({ command, does, who }) => (
                <tr key={command} className="border-border border-t">
                  <th scope="row" className={HEAD_CELL}>
                    <code className="font-mono text-xs">{command}</code>
                  </th>
                  <td className={CELL}>{does}</td>
                  <td className={CELL}>{who}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <GuideCallout tone="warning" title="Your computer has the original">
        <p>
          A push overwrites the same lesson or story on the live site, so make
          every change on your computer. An edit made on the live site is
          usually marked (!) in the preview.
        </p>
        <p>
          A push never deletes or hides a lesson or story. To remove one, do it
          on the live site and on your computer, or the next push puts it back.
        </p>
        <p>
          Changing the words of a story or a lesson&rsquo;s intro removes their
          narration, here or in the admin panel. Loading a file says which.
        </p>
        <p>
          Unpublished work is only on your computer. Back up the database and
          the content/drafts folder.
        </p>
      </GuideCallout>
    </div>
  );
}
