import { CopyBlock } from "./CopyBlock";

export interface GuideStep {
  title: string;
  body: string;
  /** Text to copy: a command to run, or words to say to Claude Code. */
  copy?: { label: string; text: string };
}

export function GuideSteps({ steps }: { steps: GuideStep[] }) {
  return (
    <ol className="flex flex-col gap-5">
      {steps.map((step, index) => (
        <li key={step.title} className="flex gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground text-xs">
            {index + 1}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
            <h3 className="font-medium text-foreground text-sm">
              {step.title}
            </h3>
            <p className="max-w-prose text-muted-foreground text-sm">
              {step.body}
            </p>
            {step.copy ? (
              <CopyBlock label={step.copy.label} text={step.copy.text} />
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
