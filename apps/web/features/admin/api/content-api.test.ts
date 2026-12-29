import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteContent, reorderContent } from "./content-api";

function stubFetch() {
  const fetchMock = vi.fn((_url: string, _init?: RequestInit) =>
    Promise.resolve(
      new Response(JSON.stringify({ data: { orderedIds: [] } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const bodyOf = (fetchMock: ReturnType<typeof stubFetch>): unknown =>
  JSON.parse(String(fetchMock.mock.calls[0][1]?.body));

const IDS = ["a", "b", "c"];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("reorderContent", () => {
  it("sends the siblings and their parent", async () => {
    const fetchMock = stubFetch();

    await reorderContent("topics", IDS, "subject-1");

    expect(bodyOf(fetchMock)).toEqual({
      orderedIds: IDS,
      parentId: "subject-1",
    });
  });

  it("omits parentId for subjects, which have none", async () => {
    const fetchMock = stubFetch();

    await reorderContent("subjects", IDS);

    expect(bodyOf(fetchMock)).toEqual({ orderedIds: IDS });
  });

  it("does not retry — a reorder is a write, not a read", async () => {
    const fetchMock = stubFetch();

    await reorderContent("subjects", IDS);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("deleteContent", () => {
  it("sends one DELETE and never replays it", async () => {
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) =>
      Promise.reject(new TypeError("offline")),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await deleteContent("lessons", "lesson-1");

    expect(result.ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toMatch(
      /\/api\/admin\/content\/lessons\/lesson-1$/,
    );
    expect(fetchMock.mock.calls[0][1]?.method).toBe("DELETE");
  });
});
