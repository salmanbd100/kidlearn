import {
  type AiJobDetail,
  LOCALES,
  type Locale,
  REVIEW_SEVERITIES,
  type ReviewIssue,
  type ReviewReport,
  type ReviewReportEnvelope,
  type ReviewScore,
} from "@kidlearn/types";
import {
  anchorForPath,
  issueLocale,
} from "@/features/admin/review/draft-paths";
import {
  AI_PROVIDER_LABELS,
  LOCALE_LABELS,
} from "@/features/admin/ui/admin-labels";
import { Chip } from "@/features/admin/ui/StatusChip";

/** At or below this a draft needs edits: the judge's rubric anchors 3 at "usable after edits". */
export const NEEDS_EDITS_SCORE = 3;

const SEVERITY_LABELS: Record<ReviewIssue["severity"], string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

/** The AI review report (FR-AI-12), read before the draft. It has no buttons: the decision is the reviewer's (FR-AI-07). */
export function ReviewPanel({
  job,
  onFollowIssue,
}: {
  job: Pick<AiJobDetail, "reviewReport" | "rawOutput" | "entities">;
  /** Called with the issue's language, so a preview that shows one at a time can switch to it. */
  onFollowIssue: (locale: Locale | undefined) => void;
}) {
  const review = job.reviewReport;
  return (
    <section
      aria-label="AI review"
      className="flex flex-col gap-3 rounded-(--radius) border border-border bg-card p-4 text-card-foreground text-sm"
    >
      <div className="flex flex-col gap-1">
        <h2 className="font-medium text-foreground text-sm">AI review</h2>
        <p className="text-muted-foreground text-xs">
          Advice from another AI model, not a decision. It can be wrong, and it
          can miss things.
        </p>
      </div>

      {review ? (
        <>
          <p>{verdictSentence(review)}</p>
          <ModerationLine moderation={review.moderation} />
          {review.report === undefined ? null : (
            <>
              <Scores report={review.report} />
              <Issues
                issues={review.report.issues}
                job={job}
                onFollowIssue={onFollowIssue}
              />
            </>
          )}
        </>
      ) : (
        <p>No AI review: this draft has none on record.</p>
      )}
    </section>
  );
}

function verdictSentence({
  status,
  reason,
  judge,
}: ReviewReportEnvelope): string {
  const because = reason === undefined ? "" : `: ${reason}`;
  if (status === "skipped") {
    return `No AI review${because}. No AI has checked this draft.`;
  }
  if (status === "failed") {
    return `The AI review failed${because}. No AI has checked this draft.`;
  }
  return judge === null
    ? "Reviewed."
    : `Reviewed by ${AI_PROVIDER_LABELS[judge.provider]} (${judge.model}) · prompt ${judge.promptVersion}`;
}

function ModerationLine({
  moderation,
}: {
  moderation: ReviewReportEnvelope["moderation"];
}) {
  const { status, flagged, categories, reason } = moderation;
  if (flagged) {
    return (
      <p className="font-medium text-destructive">
        Moderation flagged this draft
        {categories.length === 0 ? "" : `: ${categories.join(", ")}`}.
      </p>
    );
  }
  if (status === "complete") return <p>Moderation flagged nothing.</p>;
  return (
    <p>
      {status === "skipped"
        ? "Moderation did not run"
        : "The moderation check failed"}
      {reason === undefined ? "" : `: ${reason}`}.
    </p>
  );
}

function Scores({ report }: { report: ReviewReport }) {
  const rows: { label: string; value: ReviewScore }[] = [
    { label: "Class fit", value: report.classFit },
    { label: "NCTB alignment", value: report.nctbAlignment },
    { label: "Factual accuracy", value: report.factualAccuracy },
    ...LOCALES.flatMap((locale) => {
      const value = report.languageQuality[locale];
      return value === undefined
        ? []
        : [{ label: `Language — ${LOCALE_LABELS[locale]}`, value }];
    }),
    { label: "Safety", value: report.safety },
  ];
  return (
    <>
      <dl className="flex flex-col gap-2">
        {rows.map(({ label, value }) => (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="flex items-center gap-2 font-medium text-foreground">
              {label}
              <Chip
                tone={value.score <= NEEDS_EDITS_SCORE ? "review" : "quiet"}
              >
                {value.score}/5
              </Chip>
            </dt>
            <dd className="text-muted-foreground">{value.rationale}</dd>
          </div>
        ))}
      </dl>
      {report.safety.concerns.length === 0 ? null : (
        <div>
          <p className="font-medium text-foreground">Safety concerns</p>
          <ul className="list-disc pl-5 text-muted-foreground">
            {report.safety.concerns.map((concern) => (
              <li key={concern}>{concern}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function Issues({
  issues,
  job,
  onFollowIssue,
}: {
  issues: ReviewIssue[];
  job: Pick<AiJobDetail, "rawOutput" | "entities">;
  onFollowIssue: (locale: Locale | undefined) => void;
}) {
  if (issues.length === 0) return <p>It listed no issues.</p>;
  const worstFirst = REVIEW_SEVERITIES.flatMap((severity) =>
    issues.filter((issue) => issue.severity === severity),
  );
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-medium text-foreground">Issues</h3>
      <ul className="flex flex-col gap-3">
        {worstFirst.map((issue, index) => {
          const anchor = anchorForPath(issue.path, job);
          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list, and two issues may read the same.
              key={index}
              className="flex flex-col gap-0.5"
            >
              <span className="flex flex-wrap items-center gap-2">
                <Chip tone={issue.severity === "low" ? "quiet" : "review"}>
                  {SEVERITY_LABELS[issue.severity]}
                </Chip>
                {anchor === undefined ? (
                  <span className="break-all font-mono text-muted-foreground text-xs">
                    {issue.path}
                  </span>
                ) : (
                  <a
                    href={`#${anchor}`}
                    onClick={() => onFollowIssue(issueLocale(issue))}
                    className="focus-ring break-all rounded-(--radius) font-mono text-primary text-xs underline"
                  >
                    {issue.path}
                  </a>
                )}
                {issue.locale === undefined ? null : (
                  <span className="text-muted-foreground text-xs">
                    {LOCALE_LABELS[issue.locale]}
                  </span>
                )}
              </span>
              <p>{issue.message}</p>
              {issue.suggestion === undefined ? null : (
                <p className="text-muted-foreground">
                  Suggested: {issue.suggestion}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
