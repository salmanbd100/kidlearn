import type {
  AdminIdentity,
  ClassProgressReport,
  PlatformOverview,
} from "@kidlearn/types";
import { Router } from "express";
import type { SuccessEnvelope } from "../../shared/errors/errors.js";
import {
  adminContext,
  requireAdmin,
} from "../../shared/middleware/require-admin.js";
import { getPlatformOverview } from "./analytics.service.js";
import { getClassProgressReport } from "./class-progress.service.js";
import { adminContentRouter } from "./content/content.routes.js";
import { adminContentDeleteRouter } from "./content-delete/content-delete.routes.js";
import { adminContentEditorsRouter } from "./content-editors/content-editors.routes.js";
import { adminMediaRouter } from "./media/media.routes.js";
import { adminParentsRouter } from "./parents/parents.routes.js";

export const adminRouter = Router();

adminRouter.use(requireAdmin);

adminRouter.use("/content", adminContentRouter);

adminRouter.use("/content", adminContentEditorsRouter);

adminRouter.use("/content", adminContentDeleteRouter);

adminRouter.use("/media", adminMediaRouter);

adminRouter.use("/parents", adminParentsRouter);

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

adminRouter.get("/analytics/progress", async (_req, res, next) => {
  try {
    const payload: SuccessEnvelope<ClassProgressReport> = {
      data: await getClassProgressReport(),
    };
    res.json(payload);
  } catch (error) {
    next(error);
  }
});
