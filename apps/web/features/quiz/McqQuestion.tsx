"use client";

import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import type { McqQuestion as McqDefinition } from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import { useTranslation } from "react-i18next";
import { labelSizeOf } from "./label-size";
import { OptionCard } from "./OptionCard";
import type { QuestionProps } from "./types";
import { useOptionChoice } from "./use-option-choice";

export function McqQuestion({
  definition,
  locale,
  feedback,
  onAttempt,
  onCommit,
}: QuestionProps<McqDefinition>) {
  const { t } = useTranslation(LESSON_NAMESPACE);
  const { chosenId, triedIds, choose } = useOptionChoice({
    definition,
    feedback,
    onAttempt,
    onCommit,
  });

  const isShort =
    definition.options.every(({ image }) => image === undefined) &&
    labelSizeOf(definition.options.map(({ text }) => text?.[locale])) ===
      "short";

  return (
    <ul
      data-testid="quiz-mcq"
      className={cn(
        "grid w-full grid-cols-1 gap-4",
        // Three in one row: two and one leaves a hole.
        definition.options.length === 3
          ? "max-w-3xl landscape:grid-cols-3 roomy:max-w-4xl roomy:grid-cols-3"
          : "max-w-2xl landscape:grid-cols-2 roomy:grid-cols-2 roomy:landscape:max-w-5xl roomy:landscape:grid-cols-4",
        // Numbers in one row leave a phone room for the picture above them.
        isShort && definition.options.length === 3 && "grid-cols-3",
      )}
    >
      {definition.options.map((option, index) => (
        <li key={option.id} className="flex">
          <OptionCard
            optionId={option.id}
            shape="text"
            isShortSet={isShort}
            state={
              option.id === chosenId
                ? "correct"
                : triedIds.has(option.id)
                  ? "tried"
                  : "idle"
            }
            label={option.text?.[locale]}
            image={option.image}
            locale={locale}
            triedLabel={t("quiz.optionTried")}
            correctLabel={t("quiz.optionCorrect")}
            pictureLabel={t("quiz.optionPicture", { number: index + 1 })}
            onSelect={() => choose(option.id)}
          />
        </li>
      ))}
    </ul>
  );
}
