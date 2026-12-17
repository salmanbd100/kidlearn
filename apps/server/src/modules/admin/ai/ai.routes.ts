import type {
  AiCapabilities,
  AiJobCount,
  BatchGenerationRef,
  GenerationJobRef,
} from "@kidlearn/types";
import { type Request, Router } from "express";
import { env } from "../../../config/env.js";
import type { SuccessEnvelope } from "../../../shared/errors/errors.js";
import { adminContext } from "../../../shared/middleware/require-admin.js";
import {
  validate,
  validatedQuery,
} from "../../../shared/middleware/validate.js";
import {
  AiJobIdParamsSchema,
  type AiJobListQuery,
  AiJobListQuerySchema,
  GenerateIllustrationsSchema,
  GenerateLessonSchema,
  GenerateNarrationSchema,
  GenerateQuizSchema,
  GenerateStorySchema,
  RejectJobSchema,
} from "../admin-ai.schema.js";
import { readCapabilities } from "./capabilities.js";
import { generateIllustrationBatch } from "./generators/illustration.js";
import { generateLesson } from "./generators/lesson.js";
import { generateNarrationBatch } from "./generators/narration.js";
import { generateQuiz } from "./generators/quiz.js";
import { generateStory } from "./generators/story.js";
import { router } from "./providers/router.js";
import { requireGenerationBudget } from "./require-generation-budget.middleware.js";
import { requireProvider } from "./require-provider.middleware.js";
import { approveJob, rejectJob } from "./review/decide.js";
import type {
  AiJobDetailDto,
  AiJobListDto,
  AiReviewResultDto,
} from "./review/job.js";
import { countAwaitingReview, getJob, listJobs } from "./review/queue.js";

export const adminAiRouter = Router();

adminAiRouter.get("/capabilities", (_req, res) => {
  const payload: SuccessEnvelope<AiCapabilities> = {
    data: readCapabilities(env, router),
  };
  res.json(payload);
});

adminAiRouter.post(
  "/generate/lesson",
  requireProvider("lesson"),
  requireGenerationBudget("lesson"),
  validate({ body: GenerateLessonSchema }),
  async (req, res, next) => {
    try {
      const result = await generateLesson(req.body, {
        requestedById: adminContext(req).id,
      });

      const payload: SuccessEnvelope<GenerationJobRef> = { data: result };
      res.status(202).json(payload);
    } catch (error) {
      next(error);
    }
  },
);

adminAiRouter.post(
  "/generate/story",
  requireProvider("story"),
  requireGenerationBudget("story"),
  validate({ body: GenerateStorySchema }),
  async (req, res, next) => {
    try {
      const result = await generateStory(req.body, {
        requestedById: adminContext(req).id,
      });

      const payload: SuccessEnvelope<GenerationJobRef> = { data: result };
      res.status(202).json(payload);
    } catch (error) {
      next(error);
    }
  },
);

adminAiRouter.post(
  "/generate/quiz",
  requireProvider("quiz"),
  requireGenerationBudget("quiz"),
  validate({ body: GenerateQuizSchema }),
  async (req, res, next) => {
    try {
      const result = await generateQuiz(req.body, {
        requestedById: adminContext(req).id,
      });

      const payload: SuccessEnvelope<GenerationJobRef> = { data: result };
      res.status(202).json(payload);
    } catch (error) {
      next(error);
    }
  },
);

adminAiRouter.post(
  "/generate/narration",
  requireGenerationBudget("audio"),
  validate({ body: GenerateNarrationSchema }),
  async (req, res, next) => {
    try {
      const result = await generateNarrationBatch(req.body, {
        requestedById: adminContext(req).id,
      });

      const payload: SuccessEnvelope<BatchGenerationRef> = { data: result };
      res.status(202).json(payload);
    } catch (error) {
      next(error);
    }
  },
);

adminAiRouter.post(
  "/generate/illustrations",
  requireProvider("image"),
  requireGenerationBudget("image"),
  validate({ body: GenerateIllustrationsSchema }),
  async (req, res, next) => {
    try {
      const result = await generateIllustrationBatch(req.body, {
        requestedById: adminContext(req).id,
      });

      const payload: SuccessEnvelope<BatchGenerationRef> = { data: result };
      res.status(202).json(payload);
    } catch (error) {
      next(error);
    }
  },
);

function jobIdParam(req: Request): string {
  return req.params.id as string;
}

// The human gate: everything above creates drafts; nothing above can publish one.
adminAiRouter.get(
  "/jobs",
  validate({ query: AiJobListQuerySchema }),
  async (_req, res, next) => {
    try {
      const query = validatedQuery<AiJobListQuery>(res);

      const payload: SuccessEnvelope<AiJobListDto> = {
        data: await listJobs(query),
      };
      res.json(payload);
    } catch (error) {
      next(error);
    }
  },
);

adminAiRouter.get("/jobs/count", async (_req, res, next) => {
  try {
    const payload: SuccessEnvelope<AiJobCount> = {
      data: await countAwaitingReview(),
    };
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

adminAiRouter.get(
  "/jobs/:id",
  validate({ params: AiJobIdParamsSchema }),
  async (req, res, next) => {
    try {
      const payload: SuccessEnvelope<AiJobDetailDto> = {
        data: await getJob(jobIdParam(req)),
      };
      res.json(payload);
    } catch (error) {
      next(error);
    }
  },
);

adminAiRouter.post(
  "/jobs/:id/approve",
  validate({ params: AiJobIdParamsSchema }),
  async (req, res, next) => {
    try {
      const admin = adminContext(req);

      const payload: SuccessEnvelope<AiReviewResultDto> = {
        data: await approveJob(jobIdParam(req), admin.id),
      };
      res.json(payload);
    } catch (error) {
      next(error);
    }
  },
);

adminAiRouter.post(
  "/jobs/:id/reject",
  validate({ params: AiJobIdParamsSchema, body: RejectJobSchema }),
  async (req, res, next) => {
    try {
      const admin = adminContext(req);

      const payload: SuccessEnvelope<AiReviewResultDto> = {
        data: await rejectJob(jobIdParam(req), admin.id, req.body.reason),
      };
      res.json(payload);
    } catch (error) {
      next(error);
    }
  },
);
