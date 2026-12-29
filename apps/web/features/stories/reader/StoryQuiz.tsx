"use client";

import { STUDENT_NAMESPACE, toLocale } from "@kidlearn/i18n";
import type { StoryDetailResponse } from "@kidlearn/types";
import { Home } from "lucide-react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { QuizEngine } from "@/features/quiz/QuizEngine";
import { QuizScoreScreen } from "@/features/quiz/QuizScoreScreen";
import type { QuizAnswerRecord } from "@/features/quiz/types";
import { IconControl } from "@/shared/components/kid/IconControl";
import { SoundToggle } from "@/shared/components/kid/SoundToggle";

/** Questions about the story just read. Practice only: nothing is sent to the server, and nothing is earned. */
export function StoryQuiz({
  storyId,
  questions,
  onDone,
}: {
  storyId: string;
  questions: StoryDetailResponse["quiz"];
  onDone: () => void;
}) {
  const { t, i18n } = useTranslation(STUDENT_NAMESPACE);
  const [records, setRecords] = useState<readonly QuizAnswerRecord[]>();

  const handleFinish = useCallback(
    (finished: readonly QuizAnswerRecord[]) => {
      // Nothing could be asked, so there is nothing to congratulate the child for.
      if (finished.length === 0) onDone();
      else setRecords(finished);
    },
    [onDone],
  );

  return (
    <section
      data-testid="story-quiz"
      className="flex flex-1 flex-col bg-background"
    >
      <header className="flex items-start justify-between gap-4 p-4 short:py-1">
        <IconControl label={t("reader.exit")} onPress={onDone}>
          <Home aria-hidden="true" className="size-8" />
        </IconControl>
        <SoundToggle />
      </header>
      <div className="flex min-h-0 flex-1 flex-col px-6 pb-6 short:pb-2">
        {records === undefined ? (
          <QuizEngine
            quizId={storyId}
            questions={questions}
            locale={toLocale(i18n.resolvedLanguage)}
            onFinish={handleFinish}
          />
        ) : (
          <QuizScoreScreen records={records} onDone={onDone} />
        )}
      </div>
    </section>
  );
}
