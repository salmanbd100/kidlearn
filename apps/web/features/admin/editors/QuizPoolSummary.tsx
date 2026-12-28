import {
  type AdminQuizDetail,
  DEFAULT_QUIZ_DIFFICULTY,
  lowestGrade,
  QUIZ_DIFFICULTIES,
  QUIZ_SERVED_BY_CLASS,
  QUIZ_TIER_MINIMUM_BY_CLASS,
} from "@kidlearn/types";
import { TriangleAlert } from "lucide-react";
import { DIFFICULTY_LABELS, GRADE_LABELS } from "../ui/admin-labels";

/**
 * How the pool measures up to what the server serves from it (FR-QUIZ-10). A thin tier is a warning, not a
 * blocker: the server borrows from the next tier, and a hand-authored quiz may be short on purpose.
 */
export function QuizPoolSummary({
  questions,
  gradeLevels,
}: Pick<AdminQuizDetail, "questions" | "gradeLevels">) {
  const tiers = QUIZ_DIFFICULTIES.map((difficulty) => ({
    difficulty,
    count: questions.filter(
      ({ definition }) =>
        (definition.difficulty ?? DEFAULT_QUIZ_DIFFICULTY) === difficulty,
    ).length,
  }));
  const counts = tiers
    .map(({ difficulty, count }) => `${DIFFICULTY_LABELS[difficulty]} ${count}`)
    .join(" · ");

  if (gradeLevels.length === 0) {
    return (
      <p className="text-muted-foreground text-xs">
        {counts}. No lesson uses this quiz yet, so its serve size is not known.
      </p>
    );
  }

  const grade = lowestGrade(gradeLevels, gradeLevels[0]);
  const served = QUIZ_SERVED_BY_CLASS[grade];
  const minimum = QUIZ_TIER_MINIMUM_BY_CLASS[grade];
  const isPool = questions.length > served;
  const thin = tiers.filter(({ count }) => count < minimum);

  return (
    <div className="flex flex-col gap-1">
      <p className="text-muted-foreground text-xs">
        {counts}.{" "}
        {isPool
          ? `A ${GRADE_LABELS[grade]} child is asked ${served} of these, picked by how they have been doing.`
          : `A ${GRADE_LABELS[grade]} child is asked all of these; past ${served}, the server picks a mix.`}
      </p>
      {isPool && thin.length > 0 ? (
        <div className="flex items-start gap-1.5 text-foreground text-xs">
          <TriangleAlert
            aria-hidden="true"
            className="size-4 shrink-0 text-warning"
          />
          <p>
            Fewer than {minimum}{" "}
            {thin
              .map(({ difficulty }) =>
                DIFFICULTY_LABELS[difficulty].toLowerCase(),
              )
              .join(" and ")}{" "}
            questions, so the mix cannot adapt fully. You can still publish.
          </p>
        </div>
      ) : null}
    </div>
  );
}
