import { generateNarration } from "./google-tts.js";
import type { TtsProvider } from "./types.js";

/** Cloud TTS bills by voice tier, not model; the ledger records this name so pricing.ts can price it. */
export const GOOGLE_TTS_MODEL = "cloud-tts-standard";

export const googleTtsProvider: TtsProvider = {
  id: "google_tts",
  // Required at boot (config/env.ts), so a running server always has it (spec 45 D10).
  isConfigured: () => true,
  defaultModel: () => GOOGLE_TTS_MODEL,
  supports: () => true,
  synthesize: async ({ text, locale }) => ({
    audio: await generateNarration(text, locale),
    mimeType: "audio/mpeg",
  }),
};
