import "dotenv/config";
import type { Locale } from "@kidlearn/types";
import { z } from "zod";

/** Whether the running platform's ICU data recognises the zone name. */
function isKnownTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** A Google Cloud TTS voice name, pinned to the language it may speak. */
function ttsVoice(language: Locale) {
  return z
    .string()
    .regex(
      new RegExp(`^${language}-[A-Z]{2}-[A-Za-z0-9-]+$`),
      `must be a ${language} voice name, e.g. ${language}-XX-Standard-A`,
    );
}

// Empty counts as unset: `.env.example` ships key lines blank, and a blank key must not reach a provider as a credential.
function optionalKey() {
  return z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).optional(),
  );
}

/** Calls a day to one provider for one cost bucket (spec 45 D5); sized below that provider's free quota. */
function providerCap(fallback: number) {
  return z.coerce.number().int().nonnegative().default(fallback);
}

const ROUTE_PROVIDERS = [
  "anthropic",
  "gemini",
  "google_tts",
  "openai",
] as const;

/** `AI_ROUTE_<TASK>=anthropic,gemini`: an ordered chain replacing the default route (providers/router.ts). */
const routeOverride = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() !== ""
      ? value.split(",").map((one) => one.trim())
      : undefined,
  z.array(z.enum(ROUTE_PROVIDERS)).min(1).optional(),
);

const TEXT_PROVIDERS = ["anthropic", "gemini", "openai"] as const;

/** Which providers can serve each route override; mirrors the adapters registered in providers/router.ts. */
const ROUTE_CAPABLE: Record<
  `AI_ROUTE_${string}`,
  readonly (typeof ROUTE_PROVIDERS)[number][]
> = {
  AI_ROUTE_LESSON: TEXT_PROVIDERS,
  AI_ROUTE_EXPLAINER: TEXT_PROVIDERS,
  AI_ROUTE_STORY: TEXT_PROVIDERS,
  AI_ROUTE_QUIZ: TEXT_PROVIDERS,
  AI_ROUTE_HINTS: TEXT_PROVIDERS,
  AI_ROUTE_REVIEW: TEXT_PROVIDERS,
  AI_ROUTE_PARENT_NOTE: TEXT_PROVIDERS,
  AI_ROUTE_IMAGE: ["gemini", "openai"],
  AI_ROUTE_TTS: ["google_tts", "openai"],
  AI_ROUTE_MODERATION: ["openai"],
};

/** Whether a URL points at the machine it is read on — a dev default, never a deploy target. */
export function isLocalUrl(value: string): boolean {
  const { hostname } = new URL(value);
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname.endsWith(".localhost")
  );
}

export const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().url(),
    WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace"])
      .default("info"),
    BETTER_AUTH_URL: z.string().url().default("http://localhost:4000"),
    // Signing key for session tokens and OAuth state. Generate with
    // `openssl rand -base64 32`. Rotating it invalidates every live session.
    BETTER_AUTH_SECRET: z.string().min(32),
    GOOGLE_CLIENT_ID: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    PARENT_POST_LOGIN_PATH: z.string().startsWith("/").default("/parent"),
    /** Timezone every "day" is measured in; reward grant and streak roll-over must agree or coins could be earned twice. */
    APP_TIMEZONE: z
      .string()
      .default("Asia/Dhaka")
      .refine(
        isKnownTimeZone,
        "must be an IANA timezone name, e.g. Asia/Dhaka",
      ),
    CRON_SECRET: z.string().min(16),
    CLOUDINARY_CLOUD_NAME: z.string().min(1),
    CLOUDINARY_API_KEY: z.string().min(1),
    CLOUDINARY_API_SECRET: z.string().min(1),
    /** Optional since admins can author over MCP with their own assistant (FR-AI-10); without it `/generate/*` answers 503. */
    // Empty counts as unset: `.env.example` ships the line blank, and a blank key must not reach Google as a credential.
    GEMINI_API_KEY: optionalKey(),
    GEMINI_TEXT_MODEL: z.string().min(1).default("gemini-3.6-flash"),
    GEMINI_IMAGE_MODEL: z.string().min(1).default("gemini-2.5-flash-image"),
    GOOGLE_TTS_API_KEY: z.string().min(1),
    GOOGLE_TTS_VOICE_EN: ttsVoice("en").default("en-US-Standard-C"),
    GOOGLE_TTS_VOICE_BN: ttsVoice("bn").default("bn-IN-Standard-A"),
    /** Optional, like every text and image provider (FR-AI-11); routing skips a provider without a key. */
    ANTHROPIC_API_KEY: optionalKey(),
    /** Lesson, explainer, story and the review judge (spec 45 D9: a Sonnet-class model). */
    ANTHROPIC_TEXT_MODEL: z.string().min(1).default("claude-sonnet-5-5"),
    OPENAI_API_KEY: optionalKey(),
    OPENAI_TEXT_MODEL: z.string().min(1).default("gpt-5.4-mini"),
    OPENAI_IMAGE_MODEL: z.string().min(1).default("gpt-image-2.5-sunburst"),
    /** English only: OpenAI is the narration fallback for `en` clips, never `bn` (spec 45 D10). */
    OPENAI_TTS_MODEL: z.string().min(1).default("gpt-4o-mini-tts"),
    OPENAI_TTS_VOICE_EN: z.string().min(1).default("coral"),
    OPENAI_MODERATION_MODEL: z
      .string()
      .min(1)
      .default("omni-moderation-latest"),
    AI_ROUTE_LESSON: routeOverride,
    AI_ROUTE_EXPLAINER: routeOverride,
    AI_ROUTE_STORY: routeOverride,
    AI_ROUTE_QUIZ: routeOverride,
    AI_ROUTE_HINTS: routeOverride,
    AI_ROUTE_IMAGE: routeOverride,
    AI_ROUTE_TTS: routeOverride,
    AI_ROUTE_REVIEW: routeOverride,
    AI_ROUTE_MODERATION: routeOverride,
    AI_ROUTE_PARENT_NOTE: routeOverride,
    // Per-provider caps count calls on AIProviderCall, not jobs: a quiz is 6-8 Gemini calls (spec 45 D5).
    // Provisional until ai-integration-guide §16's free-tier table is filled in (spec 45 Requirement 0).
    AI_TEXT_JOBS_PER_DAY_ANTHROPIC: providerCap(40),
    AI_TEXT_JOBS_PER_DAY_GEMINI: providerCap(200),
    AI_TEXT_JOBS_PER_DAY_OPENAI: providerCap(100),
    AI_IMAGE_JOBS_PER_DAY_GEMINI: providerCap(15),
    AI_IMAGE_JOBS_PER_DAY_OPENAI: providerCap(10),
    AI_AUDIO_JOBS_PER_DAY_GOOGLE_TTS: providerCap(100),
    AI_AUDIO_JOBS_PER_DAY_OPENAI: providerCap(50),
    /**
     * Weekly parent-note calls a day, all providers together, outside the text caps above (spec 49 D5). 0 turns the
     * AI note off. Defaults to 0 until the consent text naming the AI-drafted note (spec 42 Phase C) is live.
     */
    AI_PARENT_NOTES_PER_DAY: providerCap(0),
    /** Generation jobs per day per cost bucket, all providers together; a text job is several requests. */
    AI_TEXT_JOBS_PER_DAY: z.coerce.number().int().positive().default(3),
    AI_AUDIO_JOBS_PER_DAY: z.coerce.number().int().positive().default(100),
    AI_IMAGE_JOBS_PER_DAY: z.coerce.number().int().positive().default(15),
    /** How long an MCP submission waits for its AI review before the draft is saved with the review `skipped` (spec 47 D2). */
    AI_REVIEW_TIMEOUT_MS: z.coerce.number().int().positive().default(45_000),
    /** Mounts `/mcp` and the access-token endpoints (FR-AI-10). */
    MCP_ENABLED: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    /** The canonical URL clients are configured with; defaults to `${BETTER_AUTH_URL}/mcp`. */
    MCP_RESOURCE_URL: z.string().url().optional(),
    /** Per admin, per app-timezone day: this protects reviewers from a flooded queue, not a provider quota. */
    MCP_DRAFTS_PER_DAY: z.coerce.number().int().positive().default(30),
    MCP_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(60),
    /** Per-IP requests a minute to `/api/*` — a flood guard; households share one IP behind NAT. */
    API_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(300),
    ENABLE_API_DOCS: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
  })
  // A route naming a provider that cannot do the task would only fail at the first generation; refuse it at boot.
  .superRefine((config, ctx) => {
    for (const [key, capable] of Object.entries(ROUTE_CAPABLE)) {
      // Object.entries widens the key to string; ROUTE_CAPABLE's keys are all AI_ROUTE_* fields of the schema.
      const route = config[key as keyof typeof config];
      if (!Array.isArray(route)) continue;
      for (const provider of route) {
        if (!capable.includes(provider)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: `${provider} cannot serve this task; use ${capable.join(", ")}`,
          });
        }
      }
    }
  })
  // Localhost defaults in production would boot cleanly then break sign-in, so fail at boot naming the variable.
  .superRefine((config, ctx) => {
    if (config.NODE_ENV !== "production") return;

    for (const key of ["WEB_ORIGIN", "BETTER_AUTH_URL"] as const) {
      if (isLocalUrl(config[key])) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: "must be the deployed origin in production, not localhost",
        });
      }
    }

    // The router is mounted at `/mcp`; this URL only names it for the CMS's config snippets (and, in Phase C, the
    // OAuth audience), so any other path hands admins a URL that serves nothing.
    if (
      config.MCP_RESOURCE_URL !== undefined &&
      new URL(config.MCP_RESOURCE_URL).pathname.replace(/\/+$/, "") !== "/mcp"
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["MCP_RESOURCE_URL"],
        message: "must end in /mcp, where the MCP endpoint is mounted",
      });
    }

    // An access token travels in a header on every call, so a plain-HTTP endpoint would leak it.
    if (
      config.MCP_ENABLED &&
      new URL(config.MCP_RESOURCE_URL ?? config.BETTER_AUTH_URL).protocol !==
        "https:"
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["MCP_RESOURCE_URL"],
        message: "must be an https URL in production",
      });
    }
  })
  .transform((config) => ({
    ...config,
    MCP_RESOURCE_URL:
      config.MCP_RESOURCE_URL ??
      `${config.BETTER_AUTH_URL.replace(/\/+$/, "")}/mcp`,
  }));

export type Env = z.infer<typeof EnvSchema>;

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  const fieldErrors = parsed.error.flatten().fieldErrors;
  // On the server the values come from SSM via deploy.sh, not a .env file.
  console.error(
    process.env.NODE_ENV === "production"
      ? "Invalid environment configuration. Fix these SSM parameters under /kidlearn/<env>/, then re-run deploy.sh:"
      : "Invalid environment configuration. Fix these variables in apps/server/.env:",
  );
  for (const [key, messages] of Object.entries(fieldErrors)) {
    console.error(`  - ${key}: ${messages?.join(", ")}`);
  }
  process.exit(1);
}

export const env: Readonly<Env> = Object.freeze(parsed.data);

export function isGeminiConfigured(
  config: Pick<Env, "GEMINI_API_KEY">,
): boolean {
  return config.GEMINI_API_KEY !== undefined;
}

export type ProviderKeyConfig = Pick<
  Env,
  | "ANTHROPIC_API_KEY"
  | "GEMINI_API_KEY"
  | "GOOGLE_TTS_API_KEY"
  | "OPENAI_API_KEY"
>;

export function isProviderConfigured(
  id: (typeof ROUTE_PROVIDERS)[number],
  config: ProviderKeyConfig,
): boolean {
  switch (id) {
    case "anthropic":
      return config.ANTHROPIC_API_KEY !== undefined;
    case "gemini":
      return isGeminiConfigured(config);
    case "google_tts":
      return config.GOOGLE_TTS_API_KEY !== "";
    case "openai":
      return config.OPENAI_API_KEY !== undefined;
  }
}

export function isDocsEnabled(
  config: Pick<Env, "NODE_ENV" | "ENABLE_API_DOCS">,
): boolean {
  return config.NODE_ENV !== "production" || config.ENABLE_API_DOCS;
}
