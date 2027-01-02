import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadOpenLessons } from "./load-open-lessons";

const fetchMock = vi.fn();

describe("loadOpenLessons", () => {
  beforeEach(() => vi.stubGlobal("fetch", fetchMock.mockReset()));
  afterEach(() => vi.unstubAllGlobals());

  it("asks for the page's language, and lets Next keep the answer for a minute", async () => {
    fetchMock.mockResolvedValue(Response.json({ data: { classes: [] } }));

    expect(await loadOpenLessons("bn")).toEqual({
      language: "bn",
      classes: [],
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/open-lessons?lang=bn"),
      expect.objectContaining({ next: { revalidate: 60 } }),
    );
  });

  it("gives up after one try, leaving the browser to ask again", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));

    expect(await loadOpenLessons("en")).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
