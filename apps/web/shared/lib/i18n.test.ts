import { resources } from "@kidlearn/i18n";
import { afterEach, describe, expect, it } from "vitest";
import { getI18n, resetI18nForTests } from "./i18n";

afterEach(resetI18nForTests);

describe("getI18n", () => {
  it("keeps a namespace added to one instance out of the shared strings", () => {
    getI18n("en").addResourceBundle("en", "late", { title: "Old" });
    expect(resources.en).not.toHaveProperty("late");

    resetI18nForTests();
    expect(getI18n("en").hasResourceBundle("en", "late")).toBe(false);
  });
});
