"use client";

import type { LessonDetailResponse } from "@kidlearn/types";
import { useEffect, useRef } from "react";

/**
 * Cap on warmed images: a large definition must not open a dozen connections on a phone still
 * loading the step on screen.
 */
const MAX_PRELOADED_IMAGES = 8;

/**
 * Narration shares the payload with pictures; an `Image` handed an mp3 downloads it in full and
 * decodes nothing. Cloudinary files audio under its `video` resource type, hence the path test.
 */
const NON_IMAGE_URL =
  /\.(mp3|wav|ogg|m4a|aac)(\?|#|$)|\/(video|raw)\/upload\//i;

function collectAssetUrls(value: unknown, found: Set<string>): void {
  if (typeof value === "string") {
    if (value.startsWith("https://") && !NON_IMAGE_URL.test(value)) {
      found.add(value);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectAssetUrls(item, found);
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const item of Object.values(value)) collectAssetUrls(item, found);
  }
}

/** The steps whose pictures are worth warming ahead of time. */
export type PreloadableStep = "explain" | "activity";

function payloadFor(
  lesson: LessonDetailResponse,
  step: PreloadableStep,
): unknown {
  return step === "explain" ? lesson.explainer : lesson.activity?.definition;
}

/** Warms the HTTP cache with the next step's pictures while the child is busy with this one. */
export function usePreloadNextStep(
  lesson: LessonDetailResponse,
  next: PreloadableStep,
  isActive: boolean,
): void {
  const hasRun = useRef(false);

  useEffect(() => {
    if (!isActive || hasRun.current) return;
    const payload = payloadFor(lesson, next);
    if (payload === null || payload === undefined) return;
    hasRun.current = true;

    const urls = new Set<string>();
    collectAssetUrls(payload, urls);
    for (const url of [...urls].slice(0, MAX_PRELOADED_IMAGES)) {
      // `new Image()`, not `next/image`: this only fills the HTTP cache, nothing is displayed. Low
      // priority so the step on screen keeps the bandwidth.
      const image = new Image();
      image.fetchPriority = "low";
      image.src = url;
    }
  }, [lesson, next, isActive]);
}
