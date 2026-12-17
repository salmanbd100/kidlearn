import { AI_PROVIDERS, type AiCapabilities } from "@kidlearn/types";
import { type Env, isProviderConfigured } from "../../../config/env.js";
import type { Router } from "./providers/router.js";

export function readCapabilities(
  config: Pick<
    Env,
    | "ANTHROPIC_API_KEY"
    | "GEMINI_API_KEY"
    | "GOOGLE_TTS_API_KEY"
    | "OPENAI_API_KEY"
    | "MCP_ENABLED"
    | "MCP_RESOURCE_URL"
    | "MCP_DRAFTS_PER_DAY"
  >,
  providers: Pick<Router, "isTaskConfigured">,
): AiCapabilities {
  return {
    text: {
      lesson: providers.isTaskConfigured("lesson"),
      story: providers.isTaskConfigured("story"),
      quiz: providers.isTaskConfigured("quiz"),
    },
    image: providers.isTaskConfigured("image"),
    // Cloud TTS's key is required at boot (`env.ts`, spec 45 D10), so a running server can always narrate.
    narration: true,
    providers: AI_PROVIDERS.map((id) => ({
      id,
      configured: isProviderConfigured(id, config),
    })),
    mcp: {
      enabled: config.MCP_ENABLED,
      // OAuth connectors are Phase C of file 41; access tokens are the only credential until then.
      oauth: false,
      url: config.MCP_ENABLED ? config.MCP_RESOURCE_URL : null,
      draftsPerDay: config.MCP_DRAFTS_PER_DAY,
    },
  };
}
