import { z } from "zod";
import { LocaleSchema } from "../primitives.js";
import { GradeLevelSchema } from "./children.js";
import { SubjectLessonSchema, SubjectSummarySchema } from "./content.js";
import { ok } from "./envelope.js";

// `/api/open-lessons` — the lessons a visitor may play without an account (FR-SITE-06).

export const OpenLessonsQuerySchema = z.object({
  lang: LocaleSchema.default("en"),
});
export type OpenLessonsQuery = z.infer<typeof OpenLessonsQuerySchema>;

export const OpenLessonSchema = SubjectLessonSchema.pick({
  id: true,
  title: true,
  thumbnail: true,
  thumbnailEmoji: true,
}).strict();

export const OpenLessonSubjectSchema = SubjectSummarySchema.extend({
  /** Empty when nothing is published for this class and subject yet. */
  lessons: z.array(OpenLessonSchema),
}).strict();

export const OpenLessonClassSchema = z
  .object({
    gradeLevel: GradeLevelSchema,
    subjects: z.array(OpenLessonSubjectSchema),
  })
  .strict();

export const OpenLessonListResponseSchema = ok(
  z.object({ classes: z.array(OpenLessonClassSchema) }).strict(),
);

export type OpenLessonResponse = z.infer<typeof OpenLessonSchema>;
export type OpenLessonSubjectResponse = z.infer<typeof OpenLessonSubjectSchema>;
export type OpenLessonClassResponse = z.infer<typeof OpenLessonClassSchema>;
