import type { AiJobSummary } from "@kidlearn/types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AiQueueScreen } from "./AiQueueScreen";

const fetchAiJobs = vi.hoisted(() => vi.fn());

vi.mock("@/features/admin/api/ai-api", () => ({ fetchAiJobs }));

const JOB: AiJobSummary = {
  id: "aaaaaaaa-0000-4000-8000-000000000001",
  type: "lesson",
  status: "awaiting_review",
  decision: null,
  source: "mcp",
  requestedBy: "Ayesha",
  client: { name: "claude-code", version: "2.1.0" },
  provider: null,
  model: null,
  gradeLevels: ["CLASS_1"],
  languages: ["en", "bn"],
  entityLabel: "The letter A",
  review: {
    status: "complete",
    minScore: 2,
    flagged: false,
    moderationStatus: "complete",
  },
  createdAt: "2026-09-01T09:00:00.000Z",
  reviewedAt: null,
};

beforeEach(() => {
  fetchAiJobs.mockReset();
  fetchAiJobs.mockResolvedValue({ ok: true, data: { jobs: [JOB], total: 1 } });
});

function lastQuery(): Record<string, unknown> {
  return fetchAiJobs.mock.calls[fetchAiJobs.mock.calls.length - 1][0];
}

describe("AiQueueScreen", () => {
  it("asks for the jobs awaiting review without being told to", async () => {
    render(<AiQueueScreen />);

    await waitFor(() =>
      expect(lastQuery()).toMatchObject({ status: "awaiting_review" }),
    );
  });

  it("ignores a response for filters the admin has already moved off", async () => {
    // Without an in-flight guard the stale first response wins and the chips disagree with the list.
    const rejectedJob: AiJobSummary = {
      ...JOB,
      id: "aaaaaaaa-0000-4000-8000-000000000002",
      status: "rejected",
      entityLabel: "A rejected story",
    };

    const resolvers: Array<(value: unknown) => void> = [];
    fetchAiJobs.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve);
        }),
    );

    render(<AiQueueScreen />);
    await waitFor(() => expect(resolvers).toHaveLength(1));

    fireEvent.click(screen.getByRole("button", { name: "Rejected" }));
    await waitFor(() => expect(resolvers).toHaveLength(2));

    resolvers[1]({ ok: true, data: { jobs: [rejectedJob], total: 1 } });
    resolvers[0]({ ok: true, data: { jobs: [JOB], total: 1 } });

    expect(
      await screen.findByRole("link", { name: /A rejected story/ }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole("link", { name: /The letter A/ }),
      ).not.toBeInTheDocument(),
    );
  });

  it("renders a job with its label, grade and languages", async () => {
    // Scoped to the row: "Class 1" is also a filter chip.
    render(<AiQueueScreen />);
    const row = await screen.findByRole("link", { name: /The letter A/ });

    expect(row).toHaveTextContent("Class 1");
    expect(row).toHaveTextContent("English, Bangla");
    expect(row).toHaveTextContent("Lesson");
    // Req. 7: the list, not only the detail page, names the requester and marks the client name as the client's own claim.
    expect(row).toHaveTextContent(
      "Written by claude-code 2.1.0 (self-reported) via MCP · requested by Ayesha",
    );
  });

  it("shows the AI review's lowest score, a moderation flag, and never lets a missing review look clean", async () => {
    const jobs: AiJobSummary[] = [
      JOB,
      {
        ...JOB,
        id: "flagged",
        entityLabel: "A flagged story",
        review: {
          status: "complete",
          minScore: 5,
          flagged: true,
          moderationStatus: "complete",
        },
      },
      {
        ...JOB,
        id: "skipped",
        entityLabel: "A skipped quiz",
        review: {
          status: "skipped",
          minScore: null,
          flagged: false,
          moderationStatus: "skipped",
        },
      },
      {
        ...JOB,
        id: "unmoderated",
        entityLabel: "An unmoderated lesson",
        review: {
          status: "complete",
          minScore: 5,
          flagged: false,
          moderationStatus: "skipped",
        },
      },
      { ...JOB, id: "old", entityLabel: "An older lesson", review: null },
      {
        ...JOB,
        id: "clip",
        type: "audio",
        entityLabel: "A clip",
        review: null,
      },
    ];
    fetchAiJobs.mockResolvedValue({ ok: true, data: { jobs, total: 6 } });
    render(<AiQueueScreen />);

    const row = (name: RegExp) => screen.getByRole("link", { name });
    await screen.findByRole("link", { name: /The letter A/ });
    expect(row(/The letter A/)).toHaveTextContent("Lowest score 2/5");
    expect(row(/The letter A/)).not.toHaveTextContent("Not moderated");
    expect(row(/An unmoderated lesson/)).toHaveTextContent("Not moderated");
    expect(row(/A flagged story/)).toHaveTextContent("Flagged");
    expect(row(/A flagged story/)).toHaveTextContent("Lowest score 5/5");
    expect(row(/A skipped quiz/)).toHaveTextContent("Not reviewed by AI");
    expect(row(/An older lesson/)).toHaveTextContent("Not reviewed by AI");
    expect(row(/A clip/)).not.toHaveTextContent(/reviewed|score/i);
  });

  it("marks an assistant-written row as such, whatever the client calls itself", async () => {
    fetchAiJobs.mockResolvedValue({
      ok: true,
      data: {
        jobs: [{ ...JOB, client: { name: "Gemini", version: null } }],
        total: 1,
      },
    });
    render(<AiQueueScreen />);
    const row = await screen.findByRole("link", { name: /The letter A/ });

    expect(row).toHaveTextContent("Written by Gemini (self-reported) via MCP");
  });

  it("labels an in-app row with the provider that wrote it", async () => {
    fetchAiJobs.mockResolvedValue({
      ok: true,
      data: {
        jobs: [
          {
            ...JOB,
            source: "in_app",
            client: null,
            requestedBy: null,
            provider: "gemini",
            model: "gemini-3.6-flash",
          },
        ],
        total: 1,
      },
    });
    render(<AiQueueScreen />);
    const row = await screen.findByRole("link", { name: /The letter A/ });

    expect(row).toHaveTextContent(
      "Generated in KidLearn by Gemini (gemini-3.6-flash)",
    );
    expect(row).not.toHaveTextContent("via MCP");
  });

  it("links each row at its detail page", async () => {
    render(<AiQueueScreen />);

    expect(
      await screen.findByRole("link", { name: /The letter A/ }),
    ).toHaveAttribute("href", `/admin/ai-queue/${JOB.id}`);
  });

  it("sends the type filter to the server rather than filtering in the browser", async () => {
    // Client-side filtering would only narrow the current page.
    render(<AiQueueScreen />);
    await screen.findByText("The letter A");

    fireEvent.click(screen.getByRole("button", { name: "Narration" }));

    await waitFor(() => expect(lastQuery()).toMatchObject({ type: "audio" }));
  });

  it("sends the language and grade filters too", async () => {
    render(<AiQueueScreen />);
    await screen.findByText("The letter A");

    fireEvent.click(screen.getByRole("button", { name: "Bangla" }));
    await waitFor(() => expect(lastQuery()).toMatchObject({ language: "bn" }));

    fireEvent.click(screen.getByRole("button", { name: "Class 3" }));
    await waitFor(() =>
      expect(lastQuery()).toMatchObject({ gradeLevel: "CLASS_3" }),
    );
  });

  it("omits a filter entirely when it is set back to Any", async () => {
    // An empty-string parameter is a value the server's enum would reject.
    render(<AiQueueScreen />);
    await screen.findByText("The letter A");

    fireEvent.click(screen.getByRole("button", { name: "Narration" }));
    await waitFor(() => expect(lastQuery()).toMatchObject({ type: "audio" }));

    const anyChips = screen.getAllByRole("button", { name: "Any" });
    fireEvent.click(anyChips[0]);

    await waitFor(() => expect(lastQuery()).not.toHaveProperty("type"));
  });

  it("marks the selected chip with aria-pressed, not colour alone", async () => {
    render(<AiQueueScreen />);
    await screen.findByText("The letter A");

    expect(
      screen.getByRole("button", { name: "Awaiting review" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Rejected" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("says the queue is empty when nothing is waiting", async () => {
    fetchAiJobs.mockResolvedValue({ ok: true, data: { jobs: [], total: 0 } });
    render(<AiQueueScreen />);

    expect(
      await screen.findByText("Nothing is waiting for review."),
    ).toBeInTheDocument();
  });

  it("explains an empty filtered list rather than calling the queue finished", async () => {
    // A grade filter excludes every narration and illustration job by construction.
    render(<AiQueueScreen />);
    await screen.findByText("The letter A");

    fetchAiJobs.mockResolvedValue({ ok: true, data: { jobs: [], total: 0 } });
    fireEvent.click(screen.getByRole("button", { name: "Class 3" }));

    expect(
      await screen.findByText(/audio and illustration jobs carry neither/),
    ).toBeInTheDocument();
  });

  it("offers a retry when the queue could not be loaded", async () => {
    fetchAiJobs.mockResolvedValue({
      ok: false,
      error: { code: "NETWORK_ERROR", message: "no" },
    });
    render(<AiQueueScreen />);

    expect(
      await screen.findByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });

  it("labels a job that produced nothing rather than rendering a blank row", async () => {
    fetchAiJobs.mockResolvedValue({
      ok: true,
      data: {
        jobs: [{ ...JOB, status: "failed", entityLabel: null }],
        total: 1,
      },
    });
    render(<AiQueueScreen />);

    expect(await screen.findByText("Nothing was produced")).toBeInTheDocument();
  });
});
