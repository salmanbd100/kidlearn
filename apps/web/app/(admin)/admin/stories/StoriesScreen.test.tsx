import type { AdminStory, MediaAsset } from "@kidlearn/types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MediaPickerProps } from "@/features/admin/media/MediaPicker";
import { Providers } from "@/shared/components/Providers";

const PICTURE = {
  id: "cccccccc-0000-4000-8000-000000000001",
  url: "https://res.cloudinary.com/kidlearn/shell.png",
} as MediaAsset; // Cast: the form reads only these two fields.

const api = vi.hoisted(() => ({
  fetchStories: vi.fn(),
  fetchStory: vi.fn(),
  createStory: vi.fn(),
  updateStory: vi.fn(),
  transitionStory: vi.fn(),
  fetchDeleteImpact: vi.fn(),
  deleteContent: vi.fn(),
}));

vi.mock("@/features/admin/api/content-api", () => api);
// The picker has its own tests; here it only has to hand back an asset.
vi.mock("@/features/admin/media/MediaPicker", () => ({
  MediaPicker: ({ id, onChange }: MediaPickerProps) => (
    <button type="button" onClick={() => onChange(PICTURE)}>
      Pick {id}
    </button>
  ),
}));

const { StoriesScreen } = await import("./StoriesScreen");

const STORY: AdminStory = {
  id: "aaaaaaaa-0000-4000-8000-000000000001",
  slug: "the-kind-crab",
  title: "The kind crab",
  theme: "sharing",
  gradeLevels: ["CLASS_1"],
  status: "draft",
  translations: { en: "The kind crab", bn: "দয়ালু কাঁকড়া" },
  pageCount: 1,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  moral: { en: "Sharing is fun.", bn: "ভাগ করে নেওয়া মজার।" },
  coverAssetId: null,
  coverImageUrl: null,
  pages: [
    {
      id: "bbbbbbbb-0000-4000-8000-000000000001",
      pageNumber: 1,
      illustrationAssetId: null,
      illustrationUrl: null,
      text: { en: "Crab has a shell.", bn: "কাঁকড়ার একটি খোলস আছে।" },
    },
  ],
  quiz: [],
};

const QUESTION: AdminStory["quiz"][number] = {
  schemaVersion: 1,
  type: "mcq",
  prompt: { en: "Who shared?", bn: "কে ভাগ করল?" },
  options: ["crab", "fish", "crow"].map((id) => ({
    id,
    text: { en: id, bn: id },
  })),
  correctOptionId: "crab",
};

const {
  moral: _moral,
  coverAssetId: _coverId,
  coverImageUrl: _cover,
  pages: _pages,
  quiz: _quiz,
  ...SUMMARY
} = STORY;

beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset();
  api.fetchStories.mockResolvedValue({ ok: true, data: [SUMMARY] });
  api.fetchStory.mockResolvedValue({ ok: true, data: STORY });
});

async function openStory() {
  // The question editor previews with the quiz engine, which needs the audio channel.
  render(
    <Providers locale="en">
      <StoriesScreen />
    </Providers>,
  );
  fireEvent.click(await screen.findByRole("button", { name: /kind crab/i }));
  await screen.findByText("Crab has a shell.");
}

describe("StoriesScreen", () => {
  it("lists each story with its class and length", async () => {
    render(<StoriesScreen />);

    expect(await screen.findByText("Class 1 · 1 page")).toBeInTheDocument();
  });

  it("shows every page in both languages before anything is published", async () => {
    await openStory();

    expect(screen.getByText("কাঁকড়ার একটি খোলস আছে।")).toBeInTheDocument();
    expect(screen.getByText("Sharing is fun.")).toBeInTheDocument();
  });

  it("publishes a draft from one button", async () => {
    api.transitionStory.mockImplementation((_id, to) =>
      Promise.resolve({ ok: true, data: { ...STORY, status: to } }),
    );
    await openStory();

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Published.");
    expect(api.transitionStory).toHaveBeenCalledExactlyOnceWith(
      STORY.id,
      "published",
    );
  });

  it("says why a publish was refused", async () => {
    api.transitionStory.mockResolvedValue({
      ok: false,
      error: { code: "UNREGISTERED_ASSET", message: "A picture is missing." },
    });
    await openStory();

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A picture is missing.",
    );
  });

  it("deletes the open story and closes it", async () => {
    api.fetchDeleteImpact.mockResolvedValue({
      ok: true,
      data: { topicCount: 0, lessonCount: 0, childCount: 0 },
    });
    api.deleteContent.mockResolvedValue({ ok: true, data: { id: STORY.id } });
    await openStory();
    api.fetchStories.mockResolvedValue({ ok: true, data: [] });

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = screen.getByRole("button", { name: "Delete for good" });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);

    expect(await screen.findByText("No stories yet.")).toBeInTheDocument();
    expect(api.deleteContent).toHaveBeenCalledExactlyOnceWith(
      "stories",
      STORY.id,
    );
    expect(screen.queryByText("Crab has a shell.")).toBeNull();
  });

  it("says how a story gets here when there are none", async () => {
    api.fetchStories.mockResolvedValue({ ok: true, data: [] });
    render(<StoriesScreen />);

    expect(await screen.findByText(/content:load/)).toBeInTheDocument();
  });

  const type = (label: string | RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const click = (name: string | RegExp) =>
    fireEvent.click(screen.getByRole("button", { name }));

  it("creates a draft, with a slug made from the English title", async () => {
    api.createStory.mockResolvedValue({ ok: true, data: STORY });
    render(<StoriesScreen />);
    fireEvent.click(await screen.findByRole("button", { name: "New story" }));

    expect(screen.getByRole("button", { name: "Create draft" })).toBeDisabled();
    type("Title (English)", "Mina’s big day!");
    type("Title (Bangla)", "মিনার দিন");
    type("Theme", "Courage");
    type("Moral (English)", "Try.");
    type("Moral (Bangla)", "চেষ্টা করো।");
    type("Text (English)", "One.");
    type("Text (Bangla)", "এক।");
    click("Class 1");
    click(/^Pick story-page-.*-picture$/);
    click("Create draft");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Created as a draft.",
    );
    expect(api.createStory).toHaveBeenCalledExactlyOnceWith({
      slug: "minas-big-day",
      theme: "Courage",
      gradeLevels: ["CLASS_1"],
      title: { en: "Mina’s big day!", bn: "মিনার দিন" },
      moral: { en: "Try.", bn: "চেষ্টা করো।" },
      coverAssetId: null,
      pages: [
        {
          illustrationAssetId: PICTURE.id,
          text: { en: "One.", bn: "এক।" },
        },
      ],
      quiz: [],
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("edits a draft: adds a page, moves it first and keeps the saved page's id", async () => {
    api.updateStory.mockResolvedValue({ ok: true, data: STORY });
    await openStory();
    click("Edit");

    expect(screen.getByLabelText("Slug")).toBeDisabled();
    click("Add page");
    const [, english] = screen.getAllByLabelText("Text (English)");
    const [, bangla] = screen.getAllByLabelText("Text (Bangla)");
    fireEvent.change(english, { target: { value: "New." } });
    fireEvent.change(bangla, { target: { value: "নতুন।" } });
    click("Move page 2 up");
    click("Save");

    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    const [id, body] = api.updateStory.mock.calls[0];
    expect(id).toBe(STORY.id);
    expect(body).not.toHaveProperty("slug");
    expect(body.pages).toEqual([
      { illustrationAssetId: null, text: { en: "New.", bn: "নতুন।" } },
      {
        id: STORY.pages[0].id,
        illustrationAssetId: null,
        text: STORY.pages[0].text,
      },
    ]);
  });

  it("removes a page only after a confirmation, and never the last one", async () => {
    await openStory();
    click("Edit");
    expect(
      screen.getByRole("button", { name: "Remove page 1" }),
    ).toBeDisabled();

    click("Add page");
    click("Remove page 1");
    expect(screen.getAllByLabelText("Text (English)")).toHaveLength(2);
    click("Remove page");

    expect(screen.getByLabelText("Text (English)")).toHaveValue("");
  });

  it("saves an edited question with the story, and not before", async () => {
    api.fetchStory.mockResolvedValue({
      ok: true,
      data: { ...STORY, quiz: [QUESTION] },
    });
    api.updateStory.mockResolvedValue({ ok: true, data: STORY });
    await openStory();
    click("Edit");
    click("Edit question 1");
    type("Prompt (English)", "Who was kind?");
    click("Save question");

    expect(await screen.findByText("1. Who was kind?")).toBeInTheDocument();
    expect(api.updateStory).not.toHaveBeenCalled();
    click("Save");

    await screen.findByRole("status");
    expect(api.updateStory.mock.calls[0][1].quiz).toMatchObject([
      { ...QUESTION, prompt: { ...QUESTION.prompt, en: "Who was kind?" } },
    ]);
  });

  it("stops at eight pages and says when there are too few to publish", async () => {
    await openStory();
    click("Edit");
    expect(screen.getByText(/publishing needs 6 to 8/)).toBeInTheDocument();

    for (let page = 2; page <= 8; page += 1) click("Add page");

    expect(screen.getByRole("button", { name: "Add page" })).toBeDisabled();
    expect(screen.queryByText(/publishing needs/)).toBeNull();
  });

  it("keeps the form and its text when a save is refused", async () => {
    api.updateStory.mockResolvedValue({
      ok: false,
      error: { code: "CONFLICT", message: "Move it back to draft first." },
    });
    await openStory();
    click("Edit");
    type("Theme", "Kindness");
    click("Save");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Move it back to draft first.",
    );
    expect(screen.getByLabelText("Theme")).toHaveValue("Kindness");
  });

  it("keeps an unsaved story and question when Escape is pressed", async () => {
    render(<StoriesScreen />);
    fireEvent.click(await screen.findByRole("button", { name: "New story" }));
    type("Title (English)", "Half written");

    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.getByLabelText("Title (English)")).toHaveValue(
      "Half written",
    );

    click("Add question");
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(
      screen.getByRole("heading", { name: "New question" }),
    ).toBeInTheDocument();
  });

  it("does not offer to edit a published story", async () => {
    api.fetchStory.mockResolvedValue({
      ok: true,
      data: { ...STORY, status: "published" },
    });
    await openStory();

    expect(screen.getByRole("button", { name: "Edit" })).toBeDisabled();
    expect(screen.getByText(/cannot be edited/)).toBeInTheDocument();
  });
});
