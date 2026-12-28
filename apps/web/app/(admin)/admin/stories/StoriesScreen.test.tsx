import type { AdminStory } from "@kidlearn/types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  fetchStories: vi.fn(),
  fetchStory: vi.fn(),
  fetchWorlds: vi.fn(),
  transitionStory: vi.fn(),
}));

vi.mock("@/features/admin/api/content-api", () => api);

const { StoriesScreen } = await import("./StoriesScreen");

const STORY: AdminStory = {
  id: "aaaaaaaa-0000-4000-8000-000000000001",
  slug: "the-kind-crab",
  title: "The kind crab",
  theme: "sharing",
  worldId: "bbbbbbbb-0000-4000-8000-000000000001",
  gradeLevels: ["CLASS_1"],
  status: "in_review",
  translations: { en: "The kind crab", bn: "দয়ালু কাঁকড়া" },
  pageCount: 1,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  moral: { en: "Sharing is fun.", bn: "ভাগ করে নেওয়া মজার।" },
  coverImageUrl: null,
  pages: [
    {
      pageNumber: 1,
      illustrationUrl: null,
      text: { en: "Crab has a shell.", bn: "কাঁকড়ার একটি খোলস আছে।" },
    },
  ],
};

const {
  moral: _moral,
  coverImageUrl: _cover,
  pages: _pages,
  ...SUMMARY
} = STORY;

beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset();
  api.fetchStories.mockResolvedValue({ ok: true, data: [SUMMARY] });
  api.fetchWorlds.mockResolvedValue({
    ok: true,
    data: [{ id: STORY.worldId, name: "Ocean World" }],
  });
  api.fetchStory.mockResolvedValue({ ok: true, data: STORY });
});

async function openStory() {
  render(<StoriesScreen />);
  fireEvent.click(await screen.findByRole("button", { name: /kind crab/i }));
  await screen.findByText("Crab has a shell.");
}

describe("StoriesScreen", () => {
  it("lists each story with its world, class and length", async () => {
    render(<StoriesScreen />);

    expect(
      await screen.findByText("Ocean World · Class 1 · 1 page"),
    ).toBeInTheDocument();
  });

  it("shows every page in both languages before anything is published", async () => {
    await openStory();

    expect(screen.getByText("কাঁকড়ার একটি খোলস আছে।")).toBeInTheDocument();
    expect(screen.getByText("Sharing is fun.")).toBeInTheDocument();
  });

  it("approves, then publishes, from one button", async () => {
    api.transitionStory.mockImplementation((_id, to) =>
      Promise.resolve({ ok: true, data: { ...STORY, status: to } }),
    );
    await openStory();

    fireEvent.click(screen.getByRole("button", { name: "Approve & publish" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Moved to published.",
    );
    expect(api.transitionStory.mock.calls.map(([, to]) => to)).toEqual([
      "approved",
      "published",
    ]);
  });

  it("stops at the first refused hop and says why", async () => {
    api.transitionStory.mockResolvedValue({
      ok: false,
      error: { code: "UNREGISTERED_ASSET", message: "A picture is missing." },
    });
    await openStory();

    fireEvent.click(screen.getByRole("button", { name: "Approve & publish" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A picture is missing.",
    );
    expect(api.transitionStory).toHaveBeenCalledTimes(1);
  });

  it("asks for archived stories only when told to", async () => {
    render(<StoriesScreen />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Show archived" }),
    );

    await waitFor(() =>
      expect(api.fetchStories).toHaveBeenLastCalledWith({
        includeArchived: true,
      }),
    );
  });

  it("says how a story gets here when there are none", async () => {
    api.fetchStories.mockResolvedValue({ ok: true, data: [] });
    render(<StoriesScreen />);

    expect(await screen.findByText(/content:load/)).toBeInTheDocument();
  });
});
