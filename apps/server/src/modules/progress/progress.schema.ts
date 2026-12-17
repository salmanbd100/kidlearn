import {
  LessonStepReportSchema,
  QuizResponsesSubmitSchema,
  SessionEventReportSchema,
} from "@kidlearn/types";
import { z } from "zod";

export { QuizResponsesSubmitSchema as QuizResponsesBodySchema };

/**
 * Spec 44 D8, added 2026-12-17: a web bundle from before the deploy, still open on a tablet, reports
 * the Explain step under its old name. Accepted as `explain` for one release so that child does not
 * lose progress mid-lesson — remove it then (tracker follow-up on spec 44).
 */
function acceptLegacyVideoStep(body: unknown): unknown {
  if (
    typeof body === "object" &&
    body !== null &&
    "step" in body &&
    body.step === "video"
  ) {
    return { ...body, step: "explain" };
  }
  return body;
}

export const LessonStepBodySchema = z.preprocess(
  acceptLegacyVideoStep,
  LessonStepReportSchema,
);
export const SessionEventBodySchema = z.preprocess(
  acceptLegacyVideoStep,
  SessionEventReportSchema,
);

/** A uuid matching `/api/content/lessons/:id`: an id this router rejects while content accepts would be openable but unrecordable. */
export const LessonIdParamsSchema = z.object({ id: z.string().uuid() });

/** `quizId` not `id`: the quiz is not the resource this router is otherwise about, and two `id`s invites reading the wrong one. */
export const QuizIdParamsSchema = z.object({ quizId: z.string().uuid() });

/** Identical to `LessonIdParamsSchema` but declared separately so a change to one cannot silently change the other; must match `/api/content/stories/:id`. */
export const StoryIdParamsSchema = z.object({ id: z.string().uuid() });

export type LessonStepBody = z.infer<typeof LessonStepReportSchema>;
export type SessionEventBody = z.infer<typeof SessionEventReportSchema>;
export type QuizResponsesBody = z.infer<typeof QuizResponsesSubmitSchema>;
