import {
  type LessonDetailResponse,
  validDragDrop,
  validExplainer,
} from "@kidlearn/types";
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { usePreloadNextStep } from "./use-preload-next-step";

const ACTIVITY_ID = "activity_letter_a";
// From the canonical drag-drop fixture: image URLs prove the walk against the real payload shape;
// its audio URLs must be left alone.
const ITEM_IMAGE = "https://cdn.kidlearn.test/images/cow.png";
const TARGET_IMAGE = "https://cdn.kidlearn.test/images/farm.png";

function lessonDetail(
  overrides: Partial<LessonDetailResponse> = {},
): LessonDetailResponse {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    slug: "letter-a-sounds",
    title: "The Letter A",
    subject: {
      id: "subject_bangla",
      slug: "bangla",
      name: "Bangla",
      sortOrder: 0,
      icon: "bangla",
      palette: { primary: "#2E7D32" },
      mascot: null,
    },
    locale: "en",
    introScript: "Hello!",
    introAudioUrl: null,
    assetFallbacks: {
      introAudioUrl: false,
    },
    explainer: validExplainer,
    activity: {
      id: ACTIVITY_ID,
      type: "drag_drop",
      schemaVersion: 1,
      definition: validDragDrop,
    },
    quiz: null,
    progress: null,
    ...overrides,
  };
}

/**
 * `new Image()` is the point of the hook and jsdom would try to fetch, so the constructor is a
 * recorder.
 */
let requestedUrls: string[] = [];
const RealImage = globalThis.Image;

describe("usePreloadNextStep", () => {
  beforeEach(() => {
    requestedUrls = [];
    class RecordingImage {
      set src(value: string) {
        requestedUrls.push(value);
      }
    }
    // The stub needs only the one setter the hook touches, which no structural type can express
    // against `Image`.
    globalThis.Image = RecordingImage as unknown as typeof Image;
  });

  afterEach(() => {
    globalThis.Image = RealImage;
  });

  it("does nothing until the step asks for it", () => {
    renderHook(() => usePreloadNextStep(lessonDetail(), "activity", false));

    expect(requestedUrls).toEqual([]);
  });

  it("warms every image the activity definition points at", () => {
    renderHook(() => usePreloadNextStep(lessonDetail(), "activity", true));

    expect(requestedUrls).toContain(ITEM_IMAGE);
    expect(requestedUrls).toContain(TARGET_IMAGE);
  });

  it("leaves narration alone — an Image cannot use it", () => {
    const lesson = lessonDetail();
    renderHook(() => usePreloadNextStep(lesson, "activity", true));

    const audio = requestedUrls.filter((url) =>
      /\.(mp3|wav|ogg|m4a|aac)(\?|$)/i.test(url),
    );
    expect(audio).toEqual([]);
  });

  it("warms no more than a handful of images however large the activity", () => {
    const manyItems = Array.from({ length: 30 }, (_, index) => ({
      ...validDragDrop.items[0],
      id: `piece-${index}`,
      image: {
        kind: "image" as const,
        url: `https://cdn.kidlearn.test/images/piece-${index}.png`,
        alt: { en: "A piece", bn: "একটি টুকরো" },
      },
    }));
    const lesson = lessonDetail({
      activity: {
        id: ACTIVITY_ID,
        type: "drag_drop",
        schemaVersion: 1,
        definition: { ...validDragDrop, items: manyItems },
      },
    });

    renderHook(() => usePreloadNextStep(lesson, "activity", true));

    expect(requestedUrls).toHaveLength(8);
  });

  it("ignores strings that are not asset urls", () => {
    renderHook(() => usePreloadNextStep(lessonDetail(), "activity", true));

    // The definition is full of ids and labels; warming those would fire a request per word of
    // copy.
    expect(requestedUrls).not.toContain("drag_drop");
    expect(requestedUrls).not.toContain("Cow");
    expect(requestedUrls).not.toContain("cow");
  });

  it("warms each url once however often the step toggles it", () => {
    const lesson = lessonDetail();
    const { rerender } = renderHook(
      ({ isActive }) => usePreloadNextStep(lesson, "activity", isActive),
      { initialProps: { isActive: true } },
    );

    rerender({ isActive: false });
    rerender({ isActive: true });

    expect(requestedUrls.filter((url) => url === ITEM_IMAGE)).toHaveLength(1);
  });

  it("is a no-op for a lesson with no activity", () => {
    renderHook(() =>
      usePreloadNextStep(lessonDetail({ activity: null }), "activity", true),
    );

    expect(requestedUrls).toEqual([]);
  });

  it("warms the explainer's card pictures, not its narration, while the intro plays", () => {
    renderHook(() => usePreloadNextStep(lessonDetail(), "explain", true));

    expect(requestedUrls).toEqual([
      "https://cdn.kidlearn.test/images/counting-fish.png",
    ]);
  });

  it("is a no-op for a lesson with no explainer", () => {
    renderHook(() =>
      usePreloadNextStep(lessonDetail({ explainer: null }), "explain", true),
    );

    expect(requestedUrls).toEqual([]);
  });
});
