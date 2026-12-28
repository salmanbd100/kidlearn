import {
  type AdminIdentity,
  type AiUsage,
  type AiUsageQuery,
  AiUsageQuerySchema,
  type PlatformOverview,
} from "@kidlearn/types";
import { Router } from "express";
import { env } from "../../config/env.js";
import type { SuccessEnvelope } from "../../shared/errors/errors.js";
import {
  adminContext,
  requireAdmin,
} from "../../shared/middleware/require-admin.js";
import { validate, validatedQuery } from "../../shared/middleware/validate.js";
import { accessTokensRouter } from "./access-tokens/access-tokens.routes.js";
import { adminAiRouter } from "./ai/ai.routes.js";
import { getAiUsage, getPlatformOverview } from "./analytics.service.js";
import { adminContentRouter } from "./content/content.routes.js";
import { adminContentEditorsRouter } from "./content-editors/content-editors.routes.js";
import { adminMediaRouter } from "./media/media.routes.js";

export const adminRouter = Router();

adminRouter.use(requireAdmin);

adminRouter.use("/content", adminContentRouter);

adminRouter.use("/content", adminContentEditorsRouter);

adminRouter.use("/media", adminMediaRouter);

adminRouter.use("/ai", adminAiRouter);

// Behind `requireAdmin` like the rest: a token is minted from a password session, never from another token.
if (env.MCP_ENABLED) {
  adminRouter.use("/access-tokens", accessTokensRouter);
}

adminRouter.get("/me", (req, res) => {
  const admin = adminContext(req);

  const payload: SuccessEnvelope<AdminIdentity> = {
    data: { id: admin.id, name: admin.name, email: admin.email },
  };
  res.json(payload);
});

adminRouter.get("/analytics/overview", async (_req, res, next) => {
  try {
    const overview = await getPlatformOverview();

    const payload: SuccessEnvelope<PlatformOverview> = { data: overview };
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

adminRouter.get(
  "/analytics/ai-usage",
  validate({ query: AiUsageQuerySchema }),
  async (_req, res, next) => {
    try {
      const { days } = validatedQuery<AiUsageQuery>(res);
      const usage = await getAiUsage(days);

      const payload: SuccessEnvelope<AiUsage> = { data: usage };
      res.json(payload);
    } catch (error) {
      next(error);
    }
  },
);
