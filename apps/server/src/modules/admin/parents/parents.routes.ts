import type { AdminParentPage } from "@kidlearn/types";
import { Router } from "express";
import type { SuccessEnvelope } from "../../../shared/errors/errors.js";
import {
  validate,
  validatedQuery,
} from "../../../shared/middleware/validate.js";
import {
  type ParentListQuery,
  ParentListQuerySchema,
} from "./parents.schema.js";
import { listParents } from "./parents.service.js";

export const adminParentsRouter = Router();

adminParentsRouter.get(
  "/",
  validate({ query: ParentListQuerySchema }),
  async (_req, res, next) => {
    try {
      const payload: SuccessEnvelope<AdminParentPage> = {
        data: await listParents(validatedQuery<ParentListQuery>(res)),
      };
      res.json(payload);
    } catch (error) {
      next(error);
    }
  },
);
