import {
  type ContentDeleted,
  DELETABLE_CONTENT_RESOURCES,
  type DeleteImpact,
} from "@kidlearn/types";
import { type Request, Router } from "express";
import type { SuccessEnvelope } from "../../../shared/errors/errors.js";
import { validate } from "../../../shared/middleware/validate.js";
import { AdminContentIdParamsSchema } from "../admin-content.schema.js";
import { QuizIdParamsSchema } from "../content-editors/content-editors.schema.js";
import { deleteContent, readDeleteImpact } from "./content-delete.service.js";

export const adminContentDeleteRouter = Router();

for (const resource of DELETABLE_CONTENT_RESOURCES) {
  // The quiz routes name their parameter `quizId`; one path cannot have two names for it in the API document.
  const idName = resource === "quizzes" ? "quizId" : "id";
  const validateId = validate({
    params:
      resource === "quizzes" ? QuizIdParamsSchema : AdminContentIdParamsSchema,
  });
  // Cast: `validateId` has already checked this uuid.
  const readId = (req: Request) => req.params[idName] as string;

  adminContentDeleteRouter.get(
    `/${resource}/:${idName}/delete-impact`,
    validateId,
    async (req, res, next) => {
      try {
        const payload: SuccessEnvelope<DeleteImpact> = {
          data: await readDeleteImpact(resource, readId(req)),
        };
        res.json(payload);
      } catch (error) {
        next(error);
      }
    },
  );

  adminContentDeleteRouter.delete(
    `/${resource}/:${idName}`,
    validateId,
    async (req, res, next) => {
      try {
        const payload: SuccessEnvelope<ContentDeleted> = {
          data: await deleteContent(resource, readId(req)),
        };
        res.json(payload);
      } catch (error) {
        next(error);
      }
    },
  );
}
