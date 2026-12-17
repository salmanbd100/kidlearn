import type { CharacterSheet } from "@kidlearn/db";

// Provider-neutral so the image fallback receives the identical prompt text (ai-integration-guide §6).
const STYLE_PREFIX =
  "Children's book illustration, soft rounded cartoon style, bright cheerful colors, " +
  "thick outlines, no text in image, friendly expressions, suitable for children aged 6-10.";

export type CharacterSheetRef = Pick<CharacterSheet, "name" | "description">;

export function buildIllustrationPrompt(
  prompt: string,
  sheets: readonly CharacterSheetRef[] = [],
): string {
  const characterBlock =
    sheets.length === 0
      ? ""
      : `Recurring characters (draw EXACTLY as described, identical in every image):\n${sheets
          .map((sheet) => `- ${sheet.name}: ${sheet.description}`)
          .join("\n")}\n`;

  return `${STYLE_PREFIX}\n${characterBlock}Scene: ${prompt}`;
}
