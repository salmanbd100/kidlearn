import { env, isGeminiConfigured } from "../../../../config/env.js";
import { generateIllustration } from "./gemini-image.js";
import { generateStructured } from "./gemini-text.js";
import type { ImageProvider, TextProvider } from "./types.js";

export const geminiTextProvider: TextProvider = {
  id: "gemini",
  isConfigured: () => isGeminiConfigured(env),
  defaultModel: () => env.GEMINI_TEXT_MODEL,
  generateStructured: (request) =>
    generateStructured({
      system: request.system,
      // Retry feedback is a second user message, not a replayed model turn: replaying the rejected answer doubles the retry's tokens.
      messages:
        request.feedback === undefined
          ? [{ role: "user", content: request.user }]
          : [
              { role: "user", content: request.user },
              { role: "user", content: request.feedback },
            ],
      outputSchema: request.schema,
      model: request.model,
    }),
};

export const geminiImageProvider: ImageProvider = {
  id: "gemini",
  isConfigured: () => isGeminiConfigured(env),
  defaultModel: () => env.GEMINI_IMAGE_MODEL,
  generate: async ({ prompt, model }) => ({
    bytes: await generateIllustration(prompt, model),
    mimeType: "image/png",
  }),
};
