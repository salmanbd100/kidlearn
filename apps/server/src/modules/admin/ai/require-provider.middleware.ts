import type { RequestHandler } from "express";
import { ApiError } from "../../../shared/errors/errors.js";
import { type Router, router } from "./providers/router.js";
import type { AiTask } from "./providers/types.js";

export function providerNotConfigured(task: AiTask): ApiError {
  return new ApiError(
    503,
    "AI_PROVIDER_NOT_CONFIGURED",
    `No AI provider for "${task}" is configured on this server. Author content with your own AI assistant over MCP instead.`,
  );
}

// Ahead of the budget check: a 429 would tell the admin to wait for a quota this server never spends (guide §5.1).
// Only when *no* provider in the route has a key; a spent per-provider cap is the router's to skip.
export function requireProvider(
  task: AiTask,
  providers: Pick<Router, "isTaskConfigured"> = router,
): RequestHandler {
  return (_req, _res, next) => {
    next(
      providers.isTaskConfigured(task)
        ? undefined
        : providerNotConfigured(task),
    );
  };
}
