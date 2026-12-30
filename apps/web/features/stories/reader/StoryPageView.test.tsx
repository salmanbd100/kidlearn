import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";

const motion = vi.hoisted(() => ({ isReduced: false }));
vi.mock("@kidlearn/ui", async (importActual) => ({
  ...(await importActual<typeof import("@kidlearn/ui")>()),
  useIsMotionReduced: () => motion.isReduced,
}));

const { StoryPageView } = await import("./StoryPageView");

const MOVING = "https://res.cloudinary.com/demo/image/upload/v1/kid/crab.webp";
const STILL =
  "https://res.cloudinary.com/demo/image/upload/pg_1/v1/kid/crab.webp";
const DRAWING = "https://res.cloudinary.com/demo/image/upload/v1/kid/crab.png";

function pictureFor(illustrationUrl: string) {
  const { container } = render(
    <Providers locale="en">
      <StoryPageView
        elapsedMs={0}
        page={{
          pageNumber: 1,
          illustrationUrl,
          text: "It was a little crab.",
          narrationUrl: null,
          narrationTimings: null,
        }}
      />
    </Providers>,
  );
  return container.querySelector("img")?.getAttribute("src") ?? "";
}

describe("StoryPageView picture", () => {
  beforeEach(() => {
    motion.isReduced = false;
  });

  it("plays a moving picture as it was uploaded", () => {
    expect(pictureFor(MOVING)).toBe(MOVING);
  });

  it("shows only the first frame when motion is reduced", () => {
    motion.isReduced = true;
    expect(pictureFor(MOVING)).toBe(STILL);
  });

  it("leaves a still picture alone when motion is reduced", () => {
    motion.isReduced = true;
    expect(decodeURIComponent(pictureFor(DRAWING))).toContain(DRAWING);
  });
});
