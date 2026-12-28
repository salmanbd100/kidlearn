import { CopyBlock } from "./CopyBlock";
import { GuideCallout } from "./GuideCallout";
import { type GuideStep, GuideSteps } from "./GuideSteps";

const STEPS: GuideStep[] = [
  {
    title: "Ask Claude Code for the content",
    body: "In the kidlearn folder on your own computer, say what you want: “Create a Class 2 lesson on adding within 20.” The create-content skill knows the file format and the limits for each class.",
  },
  {
    title: "Load it into your local database",
    body: "Claude runs content:load. It checks every card, question and picture first, lists anything wrong, and saves nothing until it is all right. What it saves is a draft.",
  },
  {
    title: "Read it and play it",
    body: "Start the site on your computer, open the draft in Curriculum or Stories, and preview it in both languages. A fluent reader should read the Bangla.",
  },
  {
    title: "Publish it locally",
    body: "Submit for review → Approve & publish. Only published content is ever sent to the live site.",
  },
  {
    title: "Preview the push, then push",
    body: "content:push shows what would change on the live site and changes nothing. Run it again with --apply when the list is right.",
  },
];

const COMMANDS = `pnpm content:load content/drafts/<file>.json
pnpm content:push
pnpm content:push --apply`;

export function LocalContent() {
  return (
    <div className="flex flex-col gap-6">
      <GuideSteps steps={STEPS} />
      <CopyBlock label="The commands" text={COMMANDS} />
      <GuideCallout tone="warning" title="Your local copy wins.">
        <p>
          A push overwrites the same lesson or story on the live site. If you
          fixed something there by hand, the preview says so: make the same fix
          on your computer first.
        </p>
      </GuideCallout>
      <GuideCallout tone="info" title="You are the review step.">
        <p>
          Claude writes drafts and never publishes or pushes them. Only publish
          material you have the right to use, and never upload a photo that
          identifies a real child.
        </p>
      </GuideCallout>
    </div>
  );
}
