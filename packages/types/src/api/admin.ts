import { z } from "zod";
import { IsoDateTimeSchema, ok } from "./envelope.js";

// The administrator surface (spec §4.3, FR-CMS-01/07).

/** The signed-in admin, as the sidebar footer and `AdminGuard` see them. */
export const AdminIdentitySchema = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
    email: z.string().email(),
  })
  .strict();

export type AdminIdentity = z.infer<typeof AdminIdentitySchema>;

export const AdminIdentityResponseSchema = ok(AdminIdentitySchema);
export type AdminIdentityResponse = z.infer<typeof AdminIdentityResponseSchema>;

/** The four numbers the admin analytics page renders (FR-CMS-07, basic tier). */
export const PlatformOverviewSchema = z
  .object({
    totalParents: z.number().int().min(0),
    totalChildren: z.number().int().min(0),
    /** Completions whose `completedAt` falls in the current local Monday-start week. */
    lessonsCompletedThisWeek: z.number().int().min(0),
    /** Distinct children with at least one session event today, locally. */
    dauToday: z.number().int().min(0),
    /** When the counters were read. */
    generatedAt: IsoDateTimeSchema,
  })
  .strict();

export type PlatformOverview = z.infer<typeof PlatformOverviewSchema>;

export const PlatformOverviewResponseSchema = ok(PlatformOverviewSchema);
export type PlatformOverviewResponse = z.infer<
  typeof PlatformOverviewResponseSchema
>;

export const AI_USAGE_WINDOWS = [7, 30] as const;

/** `?days=7|30` — the only two windows the card offers, so a caller cannot widen the scan. */
export const AiUsageQuerySchema = z
  .object({
    days: z.coerce
      .number()
      .refine(
        (value): value is (typeof AI_USAGE_WINDOWS)[number] =>
          (AI_USAGE_WINDOWS as readonly number[]).includes(value),
        "days must be 7 or 30",
      )
      .default(7),
  })
  .strict();

export type AiUsageQuery = z.infer<typeof AiUsageQuerySchema>;

const RateSchema = z.number().min(0).max(1);

/** USD at list price, from `providers/pricing.ts`; `null` when no call in the group had a price. */
const EstimatedCostSchema = z.number().min(0).nullable();

/** AI calls, tokens and estimated cost from the `AIProviderCall` ledger (FR-AI-14). */
export const AiUsageSchema = z
  .object({
    window: z
      .object({
        days: z.number().int(),
        from: IsoDateTimeSchema,
        to: IsoDateTimeSchema,
      })
      .strict(),
    byProvider: z.array(
      z
        .object({
          provider: z.string(),
          calls: z.number().int().min(0),
          /** Tokens for text; characters for TTS; images for image calls. */
          inputTokens: z.number().int().min(0),
          outputTokens: z.number().int().min(0),
          estimatedCostUsd: EstimatedCostSchema,
          /** Share of calls whose outcome is not `ok`. */
          failureRate: RateSchema,
          /** Share of calls made because an earlier provider in the route failed. */
          fallbackRate: RateSchema,
        })
        .strict(),
    ),
    byTask: z.array(
      z
        .object({
          task: z.string(),
          provider: z.string(),
          calls: z.number().int().min(0),
          estimatedCostUsd: EstimatedCostSchema,
          p50LatencyMs: z.number().min(0),
          p95LatencyMs: z.number().min(0),
        })
        .strict(),
    ),
    /** Today's per-provider cap use, in `APP_TIMEZONE`. */
    capsToday: z.array(
      z
        .object({
          provider: z.string(),
          bucket: z.enum(["text", "image", "audio"]),
          used: z.number().int().min(0),
          cap: z.number().int().min(0),
        })
        .strict(),
    ),
    /** The weekly parent note's own cap, across every provider (spec 49 D5). */
    parentNotesToday: z
      .object({ used: z.number().int().min(0), cap: z.number().int().min(0) })
      .strict(),
    /** `provider:model` pairs with calls in the window and no price: their cost is unknown, never 0. */
    unpricedModels: z.array(z.string()),
    generatedAt: IsoDateTimeSchema,
  })
  .strict();

export type AiUsage = z.infer<typeof AiUsageSchema>;

export const AiUsageResponseSchema = ok(AiUsageSchema);
export type AiUsageResponse = z.infer<typeof AiUsageResponseSchema>;
