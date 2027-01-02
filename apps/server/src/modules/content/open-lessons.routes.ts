import {
  type OpenLessonClassResponse,
  type OpenLessonsQuery,
  OpenLessonsQuerySchema,
} from "@kidlearn/types";
import { Router } from "express";
import type { SuccessEnvelope } from "../../shared/errors/errors.js";
import { validate, validatedQuery } from "../../shared/middleware/validate.js";
import { ContentIdParamsSchema } from "./content.schema.js";
import type { LessonDetail } from "./content.service.js";
import { cachedOpenLessons, getOpenLesson } from "./open-lessons.service.js";

/** Public on purpose (FR-SITE-06): reads published content only, and no session is looked at. */
export const openLessonsRouter = Router();

openLessonsRouter.get(
  "/",
  validate({ query: OpenLessonsQuerySchema }),
  async (_req, res, next) => {
    try {
      const { lang } = validatedQuery<OpenLessonsQuery>(res);
      const body: SuccessEnvelope<{ classes: OpenLessonClassResponse[] }> = {
        data: { classes: await cachedOpenLessons(lang) },
      };
      res.json(body);
    } catch (error) {
      next(error);
    }
  },
);

openLessonsRouter.get(
  "/:id",
  validate({ params: ContentIdParamsSchema, query: OpenLessonsQuerySchema }),
  async (req, res, next) => {
    try {
      const { lang } = validatedQuery<OpenLessonsQuery>(res);
      const body: SuccessEnvelope<{ lesson: LessonDetail }> = {
        data: {
          // `as`: `validate` guarantees a string; Express 5 types params as `string | string[]`.
          lesson: await getOpenLesson(req.params.id as string, lang, req.log),
        },
      };
      res.json(body);
    } catch (error) {
      next(error);
    }
  },
);
