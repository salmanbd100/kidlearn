"use client";

import {
  type ClassProgress,
  type ClassProgressReport,
  type ClassSubjectProgress,
  MIN_CHILDREN_FOR_CLASS_PROGRESS,
} from "@kidlearn/types";
import { Button } from "@kidlearn/ui";
import { TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchClassProgress } from "@/features/admin/api/admin-api";
import { AdminEmptyState } from "@/features/admin/ui/AdminEmptyState";
import { GRADE_LABELS } from "@/features/admin/ui/admin-labels";
import { LoadingState } from "@/shared/components/LoadingState";

const HEAD_CELL = "px-4 py-2.5 font-medium text-muted-foreground";
const CELL = "px-4 py-3 text-card-foreground tabular-nums";

/** Fetched apart from the platform counters, so one failing leaves the other on screen. */
export function ClassProgressSection({ refreshes }: { refreshes: number }) {
  const [report, setReport] = useState<ClassProgressReport>();
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    setStatus("loading");

    const result = await fetchClassProgress();
    if (latestRequest.current !== request) return;
    if (!result.ok) {
      setStatus("error");
      return;
    }
    setReport(result.data);
    setStatus("ready");
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `refreshes` is the page's Refresh button asking for a re-read.
  useEffect(() => {
    void load();
  }, [load, refreshes]);

  return (
    <section
      aria-labelledby="class-progress-title"
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h2
          id="class-progress-title"
          className="font-semibold text-foreground text-lg"
        >
          Progress by class and subject
        </h2>
        <p className="max-w-prose text-muted-foreground text-sm">
          Totals for the children now in each class, over the lessons they can
          open today. A child is counted once their parent has accepted the
          current permission text.
        </p>
      </div>

      {status === "error" ? (
        <AdminEmptyState
          tone="error"
          icon={TriangleAlert}
          title="Could not load progress by class."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void load()}
            >
              Try again
            </Button>
          }
        />
      ) : null}

      {report === undefined ? (
        status === "loading" ? (
          <LoadingState label="Loading progress by class…" />
        ) : null
      ) : (
        report.classes.map((one) => (
          <ClassCard key={one.gradeLevel} progress={one} />
        ))
      )}
    </section>
  );
}

function ClassCard({ progress }: { progress: ClassProgress }) {
  const { gradeLevel, children, isWithheld, subjects } = progress;
  const titleId = `class-progress-${gradeLevel}`;

  return (
    <article
      aria-labelledby={titleId}
      className="overflow-hidden rounded-(--radius) border border-border bg-card shadow-xs"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
        <h3 id={titleId} className="font-semibold text-card-foreground">
          {GRADE_LABELS[gradeLevel]}
        </h3>
        <p className="text-muted-foreground text-sm tabular-nums">
          {children === 1 ? "1 child" : `${children} children`}
        </p>
      </header>

      {subjects.length === 0 ? (
        <p className="border-border border-t px-4 py-3 text-muted-foreground text-sm">
          {isWithheld
            ? `Too few children to show progress. It appears once the class has ${MIN_CHILDREN_FOR_CLASS_PROGRESS}.`
            : "No published lessons for this class yet."}
        </p>
      ) : (
        <div className="overflow-x-auto border-border border-t">
          <table
            aria-labelledby={titleId}
            className="w-full min-w-[42rem] table-fixed border-collapse text-left text-sm"
          >
            <thead className="bg-muted">
              <tr>
                <th scope="col" className={HEAD_CELL}>
                  Subject
                </th>
                <th scope="col" className={HEAD_CELL}>
                  Children started
                </th>
                <th scope="col" className={HEAD_CELL}>
                  Lessons done
                </th>
                <th scope="col" className={HEAD_CELL}>
                  Progress
                </th>
                <th scope="col" className={HEAD_CELL}>
                  Average quiz score
                </th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((subject) => (
                <tr key={subject.subjectId} className="border-border border-t">
                  <th
                    scope="row"
                    className="px-4 py-3 font-medium text-card-foreground"
                  >
                    {subject.name.en}
                  </th>
                  <SubjectFigures progress={progress} subject={subject} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}

function SubjectFigures({
  progress: { gradeLevel, children },
  subject,
}: {
  progress: ClassProgress;
  subject: ClassSubjectProgress;
}) {
  if (subject.isWithheld) {
    return (
      <td colSpan={4} className="px-4 py-3 text-muted-foreground">
        {`Too few children to show progress. It appears once ${MIN_CHILDREN_FOR_CLASS_PROGRESS} have started.`}
      </td>
    );
  }
  return (
    <>
      <td className={CELL}>
        {subject.childrenStarted} of {children}
      </td>
      <td className={CELL}>
        {subject.lessonsCompleted} of {children * subject.lessons}
      </td>
      <td className={CELL}>
        <Percent
          value={subject.percent}
          label={`${GRADE_LABELS[gradeLevel]} ${subject.name.en}`}
        />
      </td>
      <td className={CELL}>{averageScoreText(subject)}</td>
    </>
  );
}

function averageScoreText(subject: ClassSubjectProgress): string {
  if (subject.isAverageScoreWithheld) return "Too few scores to show";
  if (subject.averageScore === null) return "No quizzes yet";
  return `${subject.averageScore}%`;
}

function Percent({ value, label }: { value: number | null; label: string }) {
  if (value === null) {
    return <span className="text-muted-foreground">No children yet</span>;
  }
  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="w-10 text-right">{value}%</span>
    </div>
  );
}
