"use client";

import type {
  AiJobAsset,
  AiJobDetail,
  AiJobEntity,
  AiJobQuestion,
  Explainer,
  Locale,
  QuizQuestionDefinition,
} from "@kidlearn/types";
import { DEFAULT_QUIZ_DIFFICULTY, LOCALES } from "@kidlearn/types";
import { Button, cn, ThemeScope } from "@kidlearn/ui";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AI_JOB_STATUS_LABELS,
  AI_JOB_TYPE_LABELS,
  decisionLabel,
  formatRelativeAge,
  provenanceLabel,
} from "@/app/(admin)/admin/ai-queue/job-labels";
import {
  approveAiJob,
  fetchAiJob,
  rejectAiJob,
} from "@/features/admin/api/ai-api";
import { DraftTextPreview } from "@/features/admin/review/DraftTextPreview";
import {
  cardAnchor,
  draftTextFields,
  questionAnchor,
  REVIEW_TARGET_CLASS,
} from "@/features/admin/review/draft-paths";
import { RejectDialog } from "@/features/admin/review/RejectDialog";
import { ReviewPanel } from "@/features/admin/review/ReviewPanel";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";
import { AdminFilterChip } from "@/features/admin/ui/AdminFilterChip";
import {
  DIFFICULTY_LABELS,
  GRADE_LABELS,
  LOCALE_LABELS,
} from "@/features/admin/ui/admin-labels";
import { JsonInspector } from "@/features/admin/ui/JsonInspector";
import { Chip, StatusChip } from "@/features/admin/ui/StatusChip";
import { ExplainerCard } from "@/features/lesson/explainer/ExplainerCard";
import { LoadingState } from "@/shared/components/LoadingState";

export function AiJobDetailScreen({ jobId }: { jobId: string }) {
  const [job, setJob] = useState<AiJobDetail>();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [isBusy, setIsBusy] = useState(false);
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [cardLocale, setCardLocale] = useState<Locale>("en");
  const [error, setError] = useState<string>();
  const [rejectError, setRejectError] = useState<string>();

  const load = useCallback(
    async (isCurrent: () => boolean = () => true) => {
      const result = await fetchAiJob(jobId);
      if (!isCurrent()) return;

      if (!result.ok) {
        setState("error");
        return;
      }
      setJob(result.data);
      setState("ready");
    },
    [jobId],
  );

  useEffect(() => {
    let isCurrent = true;
    void load(() => isCurrent);
    return () => {
      isCurrent = false;
    };
  }, [load]);

  if (state === "loading") {
    return <LoadingState label="Loading…" />;
  }

  if (state === "error" || job === undefined) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-muted-foreground text-sm">
          That generation job could not be loaded.
        </p>
        <Button type="button" variant="outline" asChild>
          <Link href={ADMIN_ROUTES.aiQueue}>Back to the queue</Link>
        </Button>
      </div>
    );
  }

  const isDecidable = job.status === "awaiting_review";
  const isBlocked = job.blockers.length > 0;
  const subject = job.entityLabel ?? AI_JOB_TYPE_LABELS[job.type];

  async function handleApprove() {
    setIsBusy(true);
    setNotice(undefined);
    setError(undefined);

    const result = await approveAiJob(jobId);
    setIsBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      await load();
      return;
    }

    const published = result.data.publishedEntities.length;
    const attached = result.data.attachedAssetIds.length;
    setJob(result.data.job);
    setNotice(
      published > 0
        ? `Published — ${published} ${published === 1 ? "row is" : "rows are"} now live for children.`
        : attached > 0
          ? "Approved — the clip is now attached to its published parent."
          : "Approved.",
    );
  }

  async function handleReject(reason: string) {
    setIsBusy(true);
    setNotice(undefined);
    setRejectError(undefined);

    const result = await rejectAiJob(jobId, reason);
    setIsBusy(false);

    if (!result.ok) {
      setRejectError(result.error.message);
      return;
    }

    setIsRejectOpen(false);
    setJob(result.data.job);
    setNotice(
      "Rejected. The content stays in the database, unreachable to children, with the reason on record.",
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Link
          href={ADMIN_ROUTES.aiQueue}
          className={cn(
            "inline-flex min-h-11 items-center rounded-(--radius) text-muted-foreground text-sm hover:text-foreground",
            "focus-ring",
          )}
        >
          ← Back to the queue
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-semibold text-foreground text-xl">{subject}</h1>
          <Chip>{AI_JOB_TYPE_LABELS[job.type]}</Chip>
        </div>

        <p className="text-muted-foreground text-xs">
          {AI_JOB_STATUS_LABELS[job.status]} ·{" "}
          {formatRelativeAge(job.createdAt)}
          {job.gradeLevels.length === 0
            ? null
            : ` · ${job.gradeLevels.map((one) => GRADE_LABELS[one]).join(", ")}`}
          {job.languages.length === 0
            ? null
            : ` · ${job.languages.map((one) => LOCALE_LABELS[one]).join(", ")}`}
        </p>

        <p className="text-muted-foreground text-xs">{provenanceLabel(job)}</p>

        {job.decision === null ? null : (
          <p className="text-muted-foreground text-xs">
            Decision: {decisionLabel(job.decision, job.status)}
            {job.reviewedAt === null
              ? null
              : ` · ${formatRelativeAge(job.reviewedAt)}`}
          </p>
        )}

        {job.reviewNote === null ? null : (
          <p className="rounded-(--radius) bg-muted p-3 text-muted-foreground text-sm">
            <span className="font-medium text-foreground">
              Reason for rejection:{" "}
            </span>
            {job.reviewNote}
          </p>
        )}
      </div>

      {notice === undefined ? null : (
        <p className="text-success text-sm" role="status">
          {notice}
        </p>
      )}
      {error === undefined ? null : (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}

      {hasReviewableDraft(job) ? (
        <ReviewPanel
          job={job}
          onFollowIssue={(locale) => {
            if (locale !== undefined) setCardLocale(locale);
          }}
        />
      ) : null}

      {job.assets.length === 0 ? null : (
        <section className="flex flex-col gap-3">
          <h2 className="font-medium text-foreground text-sm">
            {job.type === "image" ? "Illustration" : "Narration"}
          </h2>
          {job.assets.map((asset) => (
            <AssetPreview key={asset.id} asset={asset} />
          ))}
        </section>
      )}

      {job.entities.length === 0 ? null : (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium text-foreground text-sm">
            What it created
          </h2>
          <ul className="flex flex-col gap-2">
            {job.entities.map((entity) => (
              <li key={`${entity.resource}:${entity.id}`}>
                <EntityRow entity={entity} jobId={jobId} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasReviewableDraft(job) ? (
        <DraftTextPreview fields={draftTextFields(job.rawOutput)} />
      ) : null}

      {job.entities.map((entity) =>
        entity.explainer ? (
          <ExplainerPreview
            key={`explainer:${entity.id}`}
            label={entity.label}
            explainer={entity.explainer}
            locale={cardLocale}
            onLocaleChange={setCardLocale}
          />
        ) : null,
      )}

      {job.entities.map((entity) =>
        entity.questions && entity.questions.length > 0 ? (
          <QuestionsPreview
            key={`questions:${entity.id}`}
            label={entity.label}
            questions={entity.questions}
          />
        ) : null,
      )}

      {isBlocked ? (
        <section
          className="flex flex-col gap-1 rounded-(--radius) border border-warning/40 bg-warning/10 p-3"
          role="alert"
        >
          <h2 className="font-medium text-foreground text-sm">
            This cannot be approved yet
          </h2>
          <ul className="list-disc pl-5 text-muted-foreground text-sm">
            {job.blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="font-medium text-foreground text-sm">
          What the model was asked, and what it said
        </h2>
        <JsonInspector title="Request (input)" value={job.input} />
        <JsonInspector
          title="Generation record (rawOutput)"
          value={job.rawOutput}
        />
      </section>

      {isDecidable ? (
        <div className="flex flex-wrap gap-2 border-border border-t pt-4">
          <Button
            type="button"
            disabled={isBlocked}
            isLoading={isBusy}
            onClick={() => void handleApprove()}
          >
            {job.decision === "edit_then_approve"
              ? "Publish edited content"
              : "Approve and publish"}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isBusy}
            onClick={() => {
              setRejectError(undefined);
              setIsRejectOpen(true);
            }}
          >
            Reject
          </Button>
        </div>
      ) : (
        <p className="border-border border-t pt-4 text-muted-foreground text-sm">
          This job has been decided. Content is moved from here on through the
          curriculum screens.
        </p>
      )}

      <RejectDialog
        isOpen={isRejectOpen}
        onOpenChange={setIsRejectOpen}
        subject={subject}
        isBusy={isBusy}
        error={rejectError}
        onConfirm={(reason) => void handleReject(reason)}
      />
    </div>
  );
}

/** Text jobs that got as far as a draft; narration and pictures are covered by their parent's report. */
function hasReviewableDraft(job: AiJobDetail): boolean {
  return (
    job.type !== "audio" &&
    job.type !== "image" &&
    !["pending", "generating", "failed"].includes(job.status)
  );
}

/** The cards as a child will see them, with the same component the Explain step mounts (FR-CMS-05). */
function ExplainerPreview({
  label,
  explainer,
  locale,
  onLocaleChange,
}: {
  label: string;
  explainer: Explainer;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
}) {
  return (
    <section
      aria-label={`Explainer cards for ${label}`}
      className="flex flex-col gap-2"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium text-foreground text-sm">
          Explainer cards — {label}
        </h2>
        <div className="flex gap-1.5">
          {LOCALES.map((one) => (
            <AdminFilterChip
              key={one}
              isSelected={locale === one}
              onClick={() => onLocaleChange(one)}
            >
              {LOCALE_LABELS[one]}
            </AdminFilterChip>
          ))}
        </div>
      </div>
      <ThemeScope
        theme="kid"
        className="flex flex-col gap-3 rounded-(--radius) border border-border bg-background p-3"
      >
        {explainer.cards.map((card, index) => (
          <div
            key={card.id}
            id={cardAnchor(index)}
            className={cn("rounded-(--radius)", REVIEW_TARGET_CLASS)}
          >
            <ExplainerCard card={card} locale={locale} />
          </div>
        ))}
      </ThemeScope>
    </section>
  );
}

/** The correct answer in words; a picture-only option reads as its alt text. */
function correctAnswerText(
  definition: QuizQuestionDefinition,
  locale: Locale,
): string {
  const options =
    definition.type === "match_pair"
      ? [...definition.leftColumn, ...definition.rightColumn]
      : definition.options;
  const textOf = (id: string) => {
    const option = options.find((candidate) => candidate.id === id);
    return option?.text?.[locale] ?? option?.image?.alt?.[locale] ?? id;
  };

  return definition.type === "match_pair"
    ? definition.correctPairs
        .map(({ leftId, rightId }) => `${textOf(leftId)} → ${textOf(rightId)}`)
        .join(", ")
    : textOf(definition.correctOptionId);
}

/** Each question's answer, tier and hints, both languages at once: the reviewer checks that the tag is honest and no hint gives the answer away. */
function QuestionsPreview({
  label,
  questions,
}: {
  label: string;
  questions: AiJobQuestion[];
}) {
  return (
    <section
      aria-label={`Quiz questions for ${label}`}
      className="flex flex-col gap-2"
    >
      <h2 className="font-medium text-foreground text-sm">
        Quiz questions — {label}
      </h2>
      <ol className="flex flex-col gap-2">
        {questions.map(({ id, definition }, index) => (
          <li
            key={id}
            id={questionAnchor(id)}
            className={cn(
              "flex flex-col gap-2 rounded-(--radius) border border-border bg-card p-3",
              REVIEW_TARGET_CLASS,
            )}
          >
            {definition === null ? (
              <p className="text-destructive text-sm">
                {index + 1}. This question would not play — open the quiz to fix
                it.
              </p>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="text-card-foreground text-sm">
                    <p className="font-medium">
                      {index + 1}. {definition.prompt.en}
                    </p>
                    <p lang="bn">{definition.prompt.bn}</p>
                  </div>
                  <Chip>
                    {
                      DIFFICULTY_LABELS[
                        definition.difficulty ?? DEFAULT_QUIZ_DIFFICULTY
                      ]
                    }
                  </Chip>
                </div>
                <div className="text-muted-foreground text-sm">
                  <p className="font-medium text-foreground text-xs">Answer</p>
                  {LOCALES.map((locale) => (
                    <p key={locale} lang={locale}>
                      {correctAnswerText(definition, locale)}
                    </p>
                  ))}
                </div>
                {definition.hints === undefined ? (
                  <p className="text-muted-foreground text-xs">No hints.</p>
                ) : (
                  definition.hints.map((hint, position) => (
                    <div
                      // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list, and two hints may read the same.
                      key={position}
                      className="text-muted-foreground text-sm"
                    >
                      <p className="font-medium text-foreground text-xs">
                        Hint {position + 1}
                      </p>
                      {LOCALES.map((locale) => (
                        <p key={locale} lang={locale}>
                          {hint[locale]}
                        </p>
                      ))}
                    </div>
                  ))
                )}
              </>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function EntityRow({ entity, jobId }: { entity: AiJobEntity; jobId: string }) {
  const editHref =
    entity.resource === "quizzes"
      ? `${ADMIN_ROUTES.curriculum}/quiz/${entity.id}?jobId=${jobId}`
      : undefined;

  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-(--radius) border border-border bg-card p-3">
      <span className="text-muted-foreground text-xs capitalize">
        {entity.resource.replace(/s$/, "")}
      </span>
      <span className="min-w-0 flex-1 truncate font-medium text-foreground text-sm">
        {entity.label}
      </span>
      <StatusChip status={entity.status} />
      {editHref === undefined ? null : (
        <Button type="button" variant="outline" size="sm" asChild>
          <Link href={editHref}>Edit</Link>
        </Button>
      )}
    </div>
  );
}

function AssetPreview({ asset }: { asset: AiJobAsset }) {
  return (
    <div className="flex flex-col gap-2 rounded-(--radius) border border-border bg-card p-3">
      <AssetMedia asset={asset} />

      {asset.sourceText === null ? null : (
        <p className="text-muted-foreground text-sm">
          <span className="font-medium text-foreground">
            {asset.kind === "audio" ? "Reading: " : "Drawn from: "}
          </span>
          {asset.sourceText}
        </p>
      )}

      <p className="text-muted-foreground text-xs">
        {asset.language === null
          ? "No language — a picture has none."
          : LOCALE_LABELS[asset.language]}{" "}
        ·{" "}
        {asset.isAttached
          ? "Attached to its parent."
          : asset.targetTable === null
            ? "Not attached — this job recorded no row to attach it to."
            : `Not attached yet — approving writes it to ${asset.targetTable}.`}
      </p>
    </div>
  );
}

function AssetMedia({ asset }: { asset: AiJobAsset }) {
  if (asset.kind === "audio") {
    // biome-ignore lint/a11y/useMediaCaption: the words are rendered beside the player — this clip *is* the narration of them, so a track file would be the same text twice.
    return <audio className="w-full" controls preload="none" src={asset.url} />;
  }
  return (
    <Image
      // The scene brief is what the picture was drawn from, so it is the closest thing to alt text.
      alt={asset.sourceText ?? "Generated illustration"}
      src={asset.url}
      width={640}
      height={384}
      unoptimized
      className="max-h-96 w-full rounded-(--radius) border border-border object-contain"
    />
  );
}
