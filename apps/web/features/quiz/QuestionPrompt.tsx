import { cn } from "@kidlearn/ui";
import type { Ref } from "react";
import { EMOJI_BASE } from "@/shared/components/kid/CardLabel";
import { KeyText } from "@/shared/components/kid/KeyText";
import { splitPromptPicture } from "./question-picture";

export interface QuestionPromptProps {
  prompt: string;
  ref: Ref<HTMLDivElement>;
}

const PANEL =
  "rounded-xl bg-primary/15 in-[.high-contrast]:border-2 in-[.high-contrast]:border-border in-[.high-contrast]:bg-card";

/** The question, with what it asks about drawn large under it (beside it on a sideways phone). */
export function QuestionPrompt({ prompt, ref }: QuestionPromptProps) {
  const { question, picture, groups } = splitPromptPicture(prompt);

  return (
    <div
      ref={ref}
      // Where focus lands when the answered question's cards go away.
      tabIndex={-1}
      className="flex min-w-0 flex-col items-center gap-3 text-center font-display text-foreground outline-none short:flex-row"
    >
      {question === "" ? null : (
        <p className="text-2xl leading-tight sm:text-3xl roomy:text-4xl">
          <KeyText text={question} isQuestion />
        </p>
      )}
      {picture === undefined ? null : (
        <p
          data-testid="question-picture"
          className={cn(
            PANEL,
            "flex items-center gap-4 px-6 py-3 roomy:min-w-56 roomy:flex-col roomy:gap-2 roomy:py-5 short:gap-3 short:px-4 short:py-2",
          )}
        >
          {/* Hidden beside its name, which already says it; alone, it is all there is to say. */}
          <span
            aria-hidden={picture.name === "" ? undefined : true}
            className={cn(
              EMOJI_BASE,
              // `leading-none` again: `cn` drops one that comes before a font size.
              "text-[5rem] roomy:text-[8rem] short:text-5xl leading-none",
            )}
          >
            {picture.emoji}
          </span>
          {picture.name === "" ? null : (
            <span className="text-2xl leading-tight roomy:text-3xl">
              {picture.name}
            </span>
          )}
        </p>
      )}
      {groups === undefined ? null : <CountGroups groups={groups} />}
    </div>
  );
}

/** Left as text with no total for a screen reader: a label such as "5" would answer the question. */
function CountGroups({ groups }: { groups: string[][] }) {
  return (
    <div
      data-testid="question-groups"
      className="flex flex-wrap items-center justify-center gap-3 roomy:gap-5 short:flex-nowrap short:gap-2"
    >
      {groups.map((group, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity and never reorder.
        <div key={index} className="flex items-center gap-3 roomy:gap-5">
          {index === 0 ? null : (
            <span className="text-4xl leading-none roomy:text-5xl">+</span>
          )}
          <p
            className={cn(
              PANEL,
              EMOJI_BASE,
              // Rows of five, so a big group can be counted at a glance.
              "grid gap-1.5 p-3 text-4xl leading-none roomy:gap-3 roomy:p-5 roomy:text-6xl short:p-2 short:text-2xl",
            )}
            style={{
              gridTemplateColumns: `repeat(${Math.min(group.length, 5)}, auto)`,
            }}
          >
            {group.map((emoji, position) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: identical things, told apart only by place.
              <span key={position}>{emoji}</span>
            ))}
          </p>
        </div>
      ))}
    </div>
  );
}
