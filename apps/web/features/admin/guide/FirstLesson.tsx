import {
  EXPLAINER_CARD_BOUNDS,
  GRADE_LEVELS,
  type GradeLevelValue,
  QUIZ_POOL_BY_CLASS,
  QUIZ_SERVED_BY_CLASS,
} from "@kidlearn/types";
import { Check } from "lucide-react";
import { GRADE_LABELS } from "@/features/admin/ui/admin-labels";
import { GuideCallout } from "./GuideCallout";

interface ExampleStep {
  title: string;
  where: string;
  /** What to do, in order. */
  actions: string[];
  /** Field and value pairs to type in as shown. */
  values?: [field: string, value: string][];
}

const STEPS: ExampleStep[] = [
  {
    title: "Pick the place",
    where: "Curriculum → Mathematics → Numbers",
    actions: [
      "Click the subject, then the topic. The NCTB subjects and topics are already there, so you rarely need a new one.",
      "Check that both say Published.",
    ],
  },
  {
    title: "Create the lesson",
    where: "Lessons column → New",
    actions: ["Fill in the top of the form. Tick one class only."],
    values: [
      ["Slug", "count-1-to-5 (lowercase, hyphens, permanent)"],
      ["Internal title", "Count 1 to 5"],
      ["World", "Ocean World for Mathematics, Jungle World for languages"],
      ["Classes", "Class 1"],
      ["Title a child sees", "Count 1 to 5 / ১ থেকে ৫ গুনি"],
      [
        "Intro script",
        "Hello, friend! Today we will count. / হ্যালো, বন্ধু! আজ আমরা গুনব।",
      ],
      ["Concepts introduced", "number:1, number:2, number:3"],
    ],
  },
  {
    title: "Add the explainer cards",
    where: "Same form → Explainer cards → Add card",
    actions: [
      "Teach one small thing per card, in English and Bangla.",
      "Give each card a picture or a diagram. A diagram needs no upload, so it is the quickest choice for maths.",
      "Click Create draft.",
    ],
    values: [
      ["Card 1", "Ten-frame, 3 filled: Touch each counter once."],
      ["Card 2", "Ten-frame, 5 filled: Four and one more make five."],
      ["Card 3", "Number line, 0 to 5: Each hop is one more."],
      ["Card 4", "Example, text only: Count your fingers."],
    ],
  },
  {
    title: "Add the activity",
    where: "Select the lesson → New activity",
    actions: [
      "Choose a type, write the instruction in both languages and add the items.",
      "Save. It links itself to the lesson.",
      "Submit for review → Approve & publish, on the activity's own page.",
    ],
    values: [
      ["Type", "match"],
      ["Instruction", "Match each number to its dots."],
      ["Pairs", "2 and ● ●, 3 and ● ● ●, 5 and ● ● ● ● ●"],
    ],
  },
  {
    title: "Add the quiz",
    where: "Select the lesson → Create quiz → Edit quiz → Add question",
    actions: [
      `Add ${QUIZ_POOL_BY_CLASS.CLASS_1} questions: 3 easy, 3 medium and 2 hard. A Class 1 child is asked ${QUIZ_SERVED_BY_CLASS.CLASS_1} of them, chosen by how they have been doing.`,
      "Give every question a hint. It shows after a wrong try, so it must not contain the answer.",
      "Submit for review → Approve & publish, on the quiz's own page.",
    ],
    values: [
      ["Easy", "Which number is three? 3, 5 or 2"],
      ["Medium", "Which number comes after 4? 2, 5 or 3"],
      ["Hard", "You have 3 mangoes. You get 1 more. How many now?"],
      ["Hint", "Start at three. Count one more."],
    ],
  },
  {
    title: "Add the voice",
    where: "Media → Upload, then the lesson form or question editor",
    actions: [
      "Optional. Class 1 and 2 children are still learning to read, so audio in both languages helps them.",
      "Record each line (a phone voice memo is fine), upload it as audio, and pick it for the right language.",
    ],
  },
  {
    title: "Preview, then publish",
    where: "Selected lesson → Preview and Preview in Bangla",
    actions: [
      "Play the whole lesson in both languages. Nothing you do there is recorded.",
      "Submit for review → Approve & publish. Children in that class see it at once.",
    ],
  },
];

/**
 * Cards and words per card repeat `CLASS_RULES` in the server's `scripts/content/class-rules.ts`, which the web app cannot
 * import; change them together.
 */
const CARD_RULES: Record<GradeLevelValue, { cards: string; words: number }> = {
  CLASS_1: { cards: "3–4", words: 20 },
  CLASS_2: { cards: "3–4", words: 30 },
  CLASS_3: { cards: "3–5", words: 40 },
  CLASS_4: { cards: "4–5", words: 50 },
  CLASS_5: { cards: "4–6", words: 60 },
};

const CHECKLIST = [
  "The right class is ticked on the lesson, its topic and its subject.",
  `${EXPLAINER_CARD_BOUNDS.min}–${EXPLAINER_CARD_BOUNDS.max} cards, each with a picture or a diagram unless it is a text-only example.`,
  "A fluent reader has read the Bangla.",
  "The activity and the quiz are Published, not only the lesson.",
  "The lesson, topic, subject and world are all Published.",
];

const HEAD_CELL = "px-3 py-2 font-medium text-foreground";
const CELL = "px-3 py-2 text-muted-foreground";

export function FirstLesson() {
  return (
    <div className="flex flex-col gap-6">
      <ol className="flex flex-col gap-3">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="flex gap-3 rounded-(--radius) border border-border bg-card p-4"
          >
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground text-xs"
            >
              {index + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div className="flex flex-col gap-0.5 pt-0.5">
                <h3 className="font-semibold text-base text-foreground">
                  {step.title}
                </h3>
                <p className="text-primary text-sm">{step.where}</p>
              </div>
              <ul className="flex max-w-prose list-disc flex-col gap-1 pl-4 text-foreground text-sm">
                {step.actions.map((action) => (
                  <li key={action}>{action}</li>
                ))}
              </ul>
              {step.values ? (
                <dl className="flex flex-col gap-1.5 rounded-(--radius) bg-muted p-3 text-sm">
                  {step.values.map(([field, value]) => (
                    <div
                      key={field}
                      className="grid gap-x-4 sm:grid-cols-[9rem_minmax(0,1fr)]"
                    >
                      <dt className="text-muted-foreground">{field}</dt>
                      <dd className="text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-3">
        <h3 className="font-semibold text-base text-foreground">
          How much to write for each class
        </h3>
        <div className="overflow-x-auto rounded-(--radius) border border-border">
          <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
            <thead className="bg-muted">
              <tr>
                <th scope="col" className={HEAD_CELL}>
                  Class
                </th>
                <th scope="col" className={HEAD_CELL}>
                  Cards
                </th>
                <th scope="col" className={HEAD_CELL}>
                  Words per card, at most
                </th>
                <th scope="col" className={HEAD_CELL}>
                  Questions to write
                </th>
                <th scope="col" className={HEAD_CELL}>
                  Questions a child is asked
                </th>
              </tr>
            </thead>
            <tbody>
              {GRADE_LEVELS.map((grade) => (
                <tr key={grade} className="border-border border-t">
                  <th scope="row" className={HEAD_CELL}>
                    {GRADE_LABELS[grade]}
                  </th>
                  <td className={CELL}>{CARD_RULES[grade].cards}</td>
                  <td className={CELL}>{CARD_RULES[grade].words}</td>
                  <td className={CELL}>{QUIZ_POOL_BY_CLASS[grade]}</td>
                  <td className={CELL}>{QUIZ_SERVED_BY_CLASS[grade]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <GuideCallout tone="success" title="Before you publish">
        <ul className="flex flex-col gap-1.5">
          {CHECKLIST.map((item) => (
            <li key={item} className="flex gap-2">
              <Check
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-success"
              />
              {item}
            </li>
          ))}
        </ul>
      </GuideCallout>
    </div>
  );
}
