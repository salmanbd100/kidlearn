import type { AdminParent } from "@kidlearn/types";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ fetchParents: vi.fn() }));
vi.mock("@/features/admin/api/admin-api", () => api);

const { ParentsScreen } = await import("./ParentsScreen");

const NADIA: AdminParent = {
  id: "aaaaaaaa-0000-4000-8000-000000000001",
  name: "Nadia",
  email: "nadia@example.test",
  joinedAt: "2026-12-01T06:00:00.000Z",
  signUpSource: "facebook",
  signUpCampaign: "reel-pairing",
  hasCurrentConsent: true,
  childCount: 1,
  children: [
    {
      id: "bbbbbbbb-0000-4000-8000-000000000001",
      firstName: "Mina",
      gradeLevel: "CLASS_2",
    },
  ],
};
const KARIM: AdminParent = {
  ...NADIA,
  id: "aaaaaaaa-0000-4000-8000-000000000002",
  name: null,
  email: "karim@example.test",
  signUpSource: null,
  signUpCampaign: null,
  hasCurrentConsent: false,
  childCount: 2,
  children: [],
};

function page(parents: AdminParent[], nextCursor: string | null = null) {
  return { ok: true, data: { parents, total: 2, nextCursor } };
}

function searchFor(text: string) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
}

beforeEach(() => {
  api.fetchParents.mockReset();
  api.fetchParents.mockResolvedValue(page([NADIA, KARIM]));
});

describe("ParentsScreen", () => {
  it("shows a parent with each child's name and class", async () => {
    render(<ParentsScreen />);

    expect(await screen.findByText("nadia@example.test")).toBeInTheDocument();
    expect(screen.getByText("Mina · Class 2")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Showing 2 of 2");
  });

  it("says which post a parent came from, and nothing when none is known", async () => {
    render(<ParentsScreen />);

    expect(
      await screen.findByText(/Came from facebook · reel-pairing/),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Came from/)).toHaveLength(1);
  });

  it("leaves out the post when the link named only its source", async () => {
    api.fetchParents.mockResolvedValue(
      page([{ ...NADIA, signUpCampaign: null }]),
    );
    render(<ParentsScreen />);

    expect(await screen.findByText(/Came from facebook$/)).toBeInTheDocument();
  });

  it("still names the post when the link named no usable source", async () => {
    api.fetchParents.mockResolvedValue(
      page([{ ...NADIA, signUpSource: null }]),
    );
    render(<ParentsScreen />);

    expect(
      await screen.findByText(/Came from reel-pairing$/),
    ).toBeInTheDocument();
  });

  it("says why a parent's children are hidden", async () => {
    render(<ParentsScreen />);

    expect(
      await screen.findByText(/^2 children, hidden until this parent accepts/),
    ).toBeInTheDocument();
    expect(screen.getByText("No name given")).toBeInTheDocument();
  });

  it("searches on submit, not per keystroke, and can be cleared", async () => {
    render(<ParentsScreen />);
    await screen.findByText("nadia@example.test");

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "zed" },
    });
    expect(api.fetchParents).toHaveBeenCalledTimes(1);

    api.fetchParents.mockResolvedValueOnce(page([]));
    searchFor(" zed ");
    expect(
      await screen.findByText("No parent or child matches “zed”."),
    ).toBeInTheDocument();
    expect(api.fetchParents).toHaveBeenLastCalledWith({ q: "zed" });

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(await screen.findByText("nadia@example.test")).toBeInTheDocument();
  });

  it("adds the next page below the first", async () => {
    api.fetchParents
      .mockResolvedValueOnce(page([NADIA], NADIA.id))
      .mockResolvedValueOnce(page([KARIM]));
    render(<ParentsScreen />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Show more parents" }),
    );

    expect(await screen.findByText("karim@example.test")).toBeInTheDocument();
    expect(screen.getByText("nadia@example.test")).toBeInTheDocument();
    expect(api.fetchParents).toHaveBeenLastCalledWith({
      q: undefined,
      before: NADIA.id,
    });
    expect(
      screen.queryByRole("button", { name: "Show more parents" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the first page when the next one fails", async () => {
    api.fetchParents
      .mockResolvedValueOnce(page([NADIA], NADIA.id))
      .mockResolvedValueOnce({ ok: false });
    render(<ParentsScreen />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Show more parents" }),
    );

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("nadia@example.test")).toBeInTheDocument();
  });

  it("drops an answer to a search that has since changed", async () => {
    let answerFirst: (value: unknown) => void = () => {};
    api.fetchParents.mockReturnValueOnce(
      new Promise((resolve) => {
        answerFirst = resolve;
      }),
    );
    render(<ParentsScreen />);
    api.fetchParents.mockResolvedValueOnce(page([KARIM]));
    searchFor("karim");
    await screen.findByText("karim@example.test");

    await act(async () => answerFirst(page([NADIA])));

    expect(screen.queryByText("nadia@example.test")).not.toBeInTheDocument();
    expect(screen.getByText("karim@example.test")).toBeInTheDocument();
  });

  it("offers a retry when the list fails, and an empty state when nobody has joined", async () => {
    api.fetchParents
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce(page([]));
    render(<ParentsScreen />);

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    expect(
      await screen.findByText("No parent has signed up yet."),
    ).toBeInTheDocument();
  });
});
