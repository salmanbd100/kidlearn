import { describe, expect, it } from "vitest";
import {
  classFromParam,
  classNumber,
  openLessonsHref,
  tryLessonHref,
} from "./open-lesson-links";

describe("open lesson links", () => {
  it("round-trips a class through the address", () => {
    expect(classFromParam(String(classNumber("CLASS_4")))).toBe("CLASS_4");
  });

  it.each([null, "", "0", "6", "CLASS_1", "<script>"])(
    "ignores %j, which is not a class",
    (value) => {
      expect(classFromParam(value)).toBeUndefined();
    },
  );

  it("brings a child back to the class they were playing", () => {
    expect(tryLessonHref("abc", "CLASS_2")).toBe("/try/abc?class=2");
    expect(openLessonsHref("CLASS_2")).toBe("/?class=2#lessons");
  });
});
