import { env } from "../../../../config/env.js";
import { CHILD_SAFETY_SETTINGS, getClient } from "./google-genai-client.js";
import { ContentRefusedError } from "./types.js";

/** `prompt` is already resolved by `buildIllustrationPrompt`; the router passes every image provider the same text. */
export async function generateIllustration(
  prompt: string,
  model: string = env.GEMINI_IMAGE_MODEL,
): Promise<Buffer> {
  const client = await getClient();
  const response = await client.models.generateContent({
    model,
    contents: prompt,
    config: { safetySettings: CHILD_SAFETY_SETTINGS },
  });

  const blockReason = response.promptFeedback?.blockReason;
  if (blockReason !== undefined) {
    throw new ContentRefusedError(
      `Gemini returned no image: prompt blocked: ${blockReason}`,
    );
  }

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const image = parts.find((part) => part.inlineData?.data !== undefined);

  if (!image?.inlineData?.data) {
    const said = parts
      .map((part) => part.text)
      .filter((text): text is string => typeof text === "string" && text !== "")
      .join(" ")
      .trim();
    // The model answered and chose to draw nothing: a content judgement, so no other provider is asked.
    throw new ContentRefusedError(
      `Gemini returned no image${said === "" ? "" : `: ${said}`}`,
    );
  }

  return Buffer.from(image.inlineData.data, "base64");
}
