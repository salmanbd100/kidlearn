import type { z } from "zod";

/** What a model is told when its answer fails Zod: shared by in-app retries, MCP submissions and the review judge. */
export function buildRetryFeedback(flattenedIssues: string): string {
  return [
    "Your previous response failed schema validation. Errors:",
    flattenedIssues,
    "Respond again with corrected JSON. Keep every field that was already valid unchanged.",
  ].join("\n");
}

export function flatten(error: z.ZodError): string {
  return error.issues
    .map((issue) => `- ${issue.path.join(".") || "<root>"}: ${issue.message}`)
    .join("\n");
}
