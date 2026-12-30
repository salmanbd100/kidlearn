export interface GuideSectionEntry {
  id: string;
  title: string;
}

/** The contents list and the section ids, in reading order. */
export const GUIDE_SECTIONS = [
  { id: "local-content", title: "Create content with Claude Code" },
  { id: "mental-model", title: "How content fits together" },
  { id: "status-workflow", title: "Draft and published" },
  { id: "child-visibility", title: "What a child can see" },
  { id: "build-a-lesson", title: "Build a lesson by hand" },
  { id: "troubleshooting", title: "Troubleshooting" },
] as const satisfies readonly GuideSectionEntry[];

export type GuideSectionId = (typeof GUIDE_SECTIONS)[number]["id"];

export const EASE_STANDARD = [0.2, 0, 0, 1] as const;

/** `--dur-base` with `--ease-standard`, or an instant swap under reduced motion. */
export function swapTransition(isMotionReduced: boolean) {
  return { duration: isMotionReduced ? 0 : 0.22, ease: EASE_STANDARD };
}
