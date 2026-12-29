import { z } from "zod";
import { QuizQuestionSchema } from "./schemas.js";

/** Questions in a story's quiz. A draft may be saved with fewer than `min`; publishing needs `min` or none, and a story with none ends after its last page. */
export const STORY_QUIZ_BOUNDS = { min: 3, max: 5 } as const;

/** `Story.quiz`: about what the story said, in the order asked. It is practice, so no answer is recorded or rewarded. */
export const StoryQuizSchema = z
  .array(QuizQuestionSchema)
  .max(STORY_QUIZ_BOUNDS.max);
export type StoryQuiz = z.infer<typeof StoryQuizSchema>;
