import type { AiJobDetail } from "@kidlearn/types";
import {
  validExplainerWithoutMedia,
  validMatchPair,
  validMcqWithHints,
  validPictureSelect,
} from "@kidlearn/types";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { AiJobDetailScreen } from "./AiJobDetailScreen";

const api = vi.hoisted(() => ({
  fetchAiJob: vi.fn(),
  approveAiJob: vi.fn(),
  rejectAiJob: vi.fn(),
}));

vi.mock("@/features/admin/api/ai-api", () => api);

const JOB_ID = "aaaaaaaa-0000-4000-8000-000000000001";
const QUIZ_ID = "bbbbbbbb-0000-4000-8000-000000000001";

const JOB: AiJobDetail = {
  id: JOB_ID,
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
  review: null,
  reviewReport: null,
  createdAt: "2026-09-01T09:00:00.000Z",
  reviewedAt: null,
  updatedAt: "2026-09-01T09:00:00.000Z",
  input: { lessonFocus: "The letter A" },
  rawOutput: { attempts: [{ attempt: 1 }] },
  reviewerId: null,
  reviewNote: null,
  entities: [
    {
      resource: "lessons",
      id: "cccccccc-0000-4000-8000-000000000001",
      label: "The letter A",
      status: "draft",
    },
    {
      resource: "quizzes",
      id: QUIZ_ID,
      label: "The letter A",
      status: "draft",
    },
  ],
  assets: [],
  blockers: [],
};

function withJob(overrides: Partial<AiJobDetail> = {}): AiJobDetail {
  return { ...JOB, ...overrides };
}

beforeEach(() => {
  api.fetchAiJob.mockReset();
  api.approveAiJob.mockReset();
  api.rejectAiJob.mockReset();
  api.fetchAiJob.mockResolvedValue({ ok: true, data: JOB });
});

describe("AiJobDetailScreen", () => {
  it("shows what the job created and the status each row holds", async () => {
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(await screen.findByText("What it created")).toBeInTheDocument();
    expect(screen.getAllByText("Draft")).toHaveLength(2);
  });

  it("previews a lesson's explainer cards and switches their language", async () => {
    const [lesson, quiz] = JOB.entities;
    if (!lesson || !quiz) throw new Error("fixture entities missing");
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({
        entities: [{ ...lesson, explainer: validExplainerWithoutMedia }, quiz],
      }),
    });
    render(
      <Providers locale="en">
        <AiJobDetailScreen jobId={JOB_ID} />
      </Providers>,
    );

    const preview = await screen.findByRole("region", {
      name: "Explainer cards for The letter A",
    });
    expect(preview.querySelectorAll("article[data-card]")).toHaveLength(3);
    expect(within(preview).getByText("Hop along the line")).toBeInTheDocument();

    fireEvent.click(within(preview).getByRole("button", { name: "Bangla" }));
    expect(within(preview).getByText("রেখা ধরে লাফ দাও")).toBeInTheDocument();
  });

  it("shows the cards in the language of the issue whose link is followed", async () => {
    const [lesson, quiz] = JOB.entities;
    const card = validExplainerWithoutMedia.cards[0];
    if (!lesson || !quiz || !card) throw new Error("fixture entities missing");
    const score = { score: 5, rationale: "a" };
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({
        rawOutput: { parsed: { explainer: { cards: [{ id: card.id }] } } },
        entities: [{ ...lesson, explainer: validExplainerWithoutMedia }, quiz],
        reviewReport: {
          status: "complete",
          judge: null,
          moderation: { status: "complete", flagged: false, categories: [] },
          report: {
            classFit: score,
            nctbAlignment: score,
            factualAccuracy: score,
            languageQuality: {},
            safety: { ...score, concerns: [] },
            issues: [
              {
                severity: "high",
                path: "explainer.cards[0].body.bn",
                message: "x",
              },
            ],
          },
        },
      }),
    });
    render(
      <Providers locale="en">
        <AiJobDetailScreen jobId={JOB_ID} />
      </Providers>,
    );

    const preview = await screen.findByRole("region", {
      name: "Explainer cards for The letter A",
    });
    expect(within(preview).getByText(card.title.en)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("link", { name: "explainer.cards[0].body.bn" }),
    );
    expect(within(preview).getByText(card.title.bn)).toBeInTheDocument();
  });

  it("shows each question's tier and hints in both languages, and names one that would not play", async () => {
    const [lesson, quiz] = JOB.entities;
    if (!lesson || !quiz) throw new Error("fixture entities missing");
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({
        entities: [
          lesson,
          {
            ...quiz,
            questions: [
              { id: "q1", definition: validMcqWithHints },
              { id: "q2", definition: null },
              { id: "q3", definition: validMatchPair },
              { id: "q4", definition: validPictureSelect },
            ],
          },
        ],
      }),
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    const preview = await screen.findByRole("region", {
      name: "Quiz questions for The letter A",
    });
    expect(within(preview).getByText("Easy")).toBeInTheDocument();
    for (const hint of validMcqWithHints.hints ?? []) {
      expect(within(preview).getByText(hint.en)).toBeInTheDocument();
      expect(within(preview).getByText(hint.bn)).toBeInTheDocument();
    }
    expect(within(preview).getByText(/would not play/)).toBeInTheDocument();
    for (const answer of [
      "ball",
      "Dog → Woof, Cat → Meow",
      "A triangle",
      "একটি ত্রিভুজ",
    ]) {
      expect(within(preview).getByText(answer)).toBeInTheDocument();
    }
  });

  it("puts the AI review above the draft, with each issue's link landing on the page", async () => {
    const [lesson, quiz] = JOB.entities;
    if (!lesson || !quiz) throw new Error("fixture entities missing");
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({
        rawOutput: {
          parsed: { introScript: { en: "Hello!", bn: "হ্যালো!" } },
          entities: { questionIds: ["q1"] },
        },
        entities: [
          lesson,
          { ...quiz, questions: [{ id: "q1", definition: validMcqWithHints }] },
        ],
        reviewReport: {
          status: "complete",
          judge: null,
          moderation: { status: "complete", flagged: false, categories: [] },
          report: {
            classFit: { score: 5, rationale: "a" },
            nctbAlignment: { score: 5, rationale: "b" },
            factualAccuracy: { score: 5, rationale: "c" },
            languageQuality: {},
            safety: { score: 5, rationale: "d", concerns: [] },
            issues: [
              {
                severity: "high",
                path: "quizQuestions[0].prompt.en",
                message: "x",
              },
              { severity: "low", path: "introScript.bn", message: "y" },
            ],
          },
        },
      }),
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    const panel = await screen.findByRole("region", { name: "AI review" });
    expect(
      panel.compareDocumentPosition(screen.getByText("What it created")),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    for (const link of within(panel).getAllByRole("link")) {
      const id = link.getAttribute("href")?.slice(1) ?? "";
      expect(document.getElementById(id), id).toBeInTheDocument();
    }
    // Advice only: a review never disables the decision.
    expect(
      screen.getByRole("button", { name: "Approve and publish" }),
    ).toBeEnabled();
  });

  it("shows no AI review panel for a narration job", async () => {
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({ type: "audio", entities: [] }),
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    await screen.findByText("Request (input)");
    expect(
      screen.queryByRole("region", { name: "AI review" }),
    ).not.toBeInTheDocument();
  });

  it("shows no explainer section for a lesson without cards", async () => {
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    await screen.findByText("What it created");
    expect(
      screen.queryByRole("region", { name: /Explainer cards/ }),
    ).not.toBeInTheDocument();
  });

  it("says which assistant claims to have written it, and whose token sent it", async () => {
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(
      await screen.findByText(
        "Written by claude-code 2.1.0 (self-reported) via MCP · requested by Ayesha",
      ),
    ).toBeInTheDocument();
  });

  it("names the provider that wrote an in-app job", async () => {
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({
        source: "in_app",
        client: null,
        requestedBy: null,
        provider: "anthropic",
        model: "claude-sonnet-5-5",
      }),
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(
      await screen.findByText(
        "Generated in KidLearn by Claude (claude-sonnet-5-5)",
      ),
    ).toBeInTheDocument();
  });

  it("puts the audit record on the page, collapsed", async () => {
    // FR-AI-08: show the prompt and response without pushing the content off screen.
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(await screen.findByText("Request (input)")).toBeInTheDocument();
    expect(
      screen.getByText("Generation record (rawOutput)"),
    ).toBeInTheDocument();
  });

  it("carries ?jobId on the Edit deep-link", async () => {
    // The editor's save records the decision on this job in the same request.
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(await screen.findByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      `/admin/curriculum/quiz/${QUIZ_ID}?jobId=${JOB_ID}`,
    );
  });

  it("approves and reports what went live", async () => {
    api.approveAiJob.mockResolvedValue({
      ok: true,
      data: {
        job: withJob({ status: "approved", decision: "approve" }),
        publishedEntities: JOB.entities,
        rejectedEntities: [],
        attachedAssetIds: [],
      },
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Approve and publish" }),
    );

    await waitFor(() => expect(api.approveAiJob).toHaveBeenCalledWith(JOB_ID));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "2 rows are now live",
    );
  });

  it("disables approve on the server's blockers and says what they are", async () => {
    // Same computation the endpoint refuses on, so the button and the 409 agree.
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({
        blockers: ["Question 1 still points at a generated placeholder asset."],
      }),
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(
      await screen.findByRole("button", { name: "Approve and publish" }),
    ).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Question 1");
  });

  it("reads Publish edited content once an edit has been recorded", async () => {
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({ decision: "edit_then_approve" }),
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(
      await screen.findByRole("button", { name: "Publish edited content" }),
    ).toBeInTheDocument();
  });

  it("rejects with the reason from the dialog", async () => {
    api.rejectAiJob.mockResolvedValue({
      ok: true,
      data: {
        job: withJob({
          status: "rejected",
          decision: "reject",
          reviewNote: "The Bangla reads as a translation.",
        }),
        publishedEntities: [],
        rejectedEntities: JOB.entities,
        attachedAssetIds: [],
      },
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));

    // Scoped to the dialog: Radix hides the page behind it from the accessibility tree.
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("What was wrong with it?"), {
      target: { value: "The Bangla reads as a translation." },
    });
    fireEvent.click(dialog.getByRole("button", { name: "Reject" }));

    await waitFor(() =>
      expect(api.rejectAiJob).toHaveBeenCalledWith(
        JOB_ID,
        "The Bangla reads as a translation.",
      ),
    );
  });

  it("does not carry a failed approve's error into the reject dialog", async () => {
    // A shared error slot opened the dialog showing the approve failure.
    api.approveAiJob.mockResolvedValue({
      ok: false,
      error: { message: "This job cannot be approved yet" },
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Approve and publish" }),
    );
    await screen.findByText("This job cannot be approved yet");

    fireEvent.click(screen.getByRole("button", { name: "Reject" }));

    const dialog = within(screen.getByRole("dialog"));
    expect(
      dialog.queryByText("This job cannot be approved yet"),
    ).not.toBeInTheDocument();
  });

  it("announces a failed rejection once, inside the dialog", async () => {
    // The same string in two live `role="alert"` regions is read out twice.
    api.rejectAiJob.mockResolvedValue({
      ok: false,
      error: { message: "This job is not awaiting review" },
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));

    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("What was wrong with it?"), {
      target: { value: "The Bangla reads as a translation." },
    });
    fireEvent.click(dialog.getByRole("button", { name: "Reject" }));

    await waitFor(() =>
      expect(
        screen.getAllByText("This job is not awaiting review"),
      ).toHaveLength(1),
    );
  });

  it("does not claim an edited job was approved before anybody approved it", async () => {
    // Editors write `edit_then_approve` on save, before any approval; "…then approved" would mislead.
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({
        decision: "edit_then_approve",
        status: "awaiting_review",
      }),
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(
      await screen.findByText(/Edited by a reviewer — not yet approved/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/then approved/)).not.toBeInTheDocument();
  });

  it("says so plainly when a clip has no row to attach to", async () => {
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({
        assets: [
          {
            id: "asset-1",
            url: "https://cdn.test/clip.mp3",
            kind: "audio",
            language: "en",
            targetTable: null,
            targetId: null,
            sourceText: "The letter A",
            isAttached: false,
          },
        ],
      }),
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(
      await screen.findByText(/recorded no row to attach it to/),
    ).toBeInTheDocument();
  });

  it("shows the recorded reason on a job that was already rejected", async () => {
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({
        status: "rejected",
        decision: "reject",
        reviewNote: "The Bangla reads as a translation.",
        reviewedAt: "2026-09-02T09:00:00.000Z",
      }),
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(
      await screen.findByText(/The Bangla reads as a translation/),
    ).toBeInTheDocument();
  });

  it("offers no decision buttons on a job that has been decided", async () => {
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({ status: "approved", decision: "approve" }),
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(
      await screen.findByText(/This job has been decided/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve and publish" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reject" }),
    ).not.toBeInTheDocument();
  });

  it("plays an unattached clip and says where approving will put it", async () => {
    // The only place a generated clip can be heard before approval.
    api.fetchAiJob.mockResolvedValue({
      ok: true,
      data: withJob({
        type: "audio",
        entities: [],
        assets: [
          {
            id: "asset-1",
            url: "https://cdn.example.test/clip.mp3",
            kind: "audio",
            language: "bn",
            targetTable: "LessonTranslation",
            targetId: "lesson-9",
            sourceText: "চলো A শিখি",
            isAttached: false,
          },
        ],
      }),
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(await screen.findByText(/চলো A শিখি/)).toBeInTheDocument();
    expect(
      screen.getByText(/approving writes it to LessonTranslation/),
    ).toBeInTheDocument();
  });

  it("offers a way back when the job could not be loaded", async () => {
    api.fetchAiJob.mockResolvedValue({
      ok: false,
      error: { code: "NOT_FOUND", message: "gone" },
    });
    render(<AiJobDetailScreen jobId={JOB_ID} />);

    expect(
      await screen.findByRole("link", { name: "Back to the queue" }),
    ).toBeInTheDocument();
  });
});
