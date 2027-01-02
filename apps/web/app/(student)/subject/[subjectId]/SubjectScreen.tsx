"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReadAloud } from "@/features/children/active-child";
import {
  listSubjectLessons,
  type SubjectLessons,
} from "@/features/content/content-api";
import { LessonTile } from "@/features/content/LessonTile";
import { SubjectBanner } from "@/features/content/SubjectBanner";
import { IconControl } from "@/shared/components/kid/IconControl";
import { Retryable } from "@/shared/components/kid/Retryable";
import { StudentStatus } from "@/shared/components/kid/StudentStatus";
import { useScreenNarration } from "@/shared/hooks/use-screen-narration";

export function SubjectScreen({ subjectId }: { subjectId: string }) {
  return (
    <Retryable>
      {(retry) => <SubjectContent subjectId={subjectId} onRetry={retry} />}
    </Retryable>
  );
}

function SubjectContent({
  subjectId,
  onRetry,
}: {
  subjectId: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation(STUDENT_NAMESPACE);
  const router = useRouter();
  const [content, setContent] = useState<SubjectLessons>();
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "gone">(
    "loading",
  );
  const [isWakingUp, setIsWakingUp] = useState(false);

  useScreenNarration("subject", useReadAloud());

  useEffect(() => {
    let isCurrent = true;
    void listSubjectLessons(subjectId, {
      onColdStart: () => {
        if (isCurrent) setIsWakingUp(true);
      },
    }).then((result) => {
      if (!isCurrent) return;
      setIsWakingUp(false);
      if (result.ok) {
        setContent(result.data);
        setStatus("ready");
        return;
      }
      // A subject unpublished while the child looked at home is a `404`: a closed door, not a failure to apologise for.
      setStatus(result.error.code === "NOT_FOUND" ? "gone" : "error");
    });
    return () => {
      isCurrent = false;
    };
  }, [subjectId]);

  const topics = content?.topics ?? [];
  const lessons = topics.flatMap((topic) => topic.lessons);
  const hasLessons = lessons.length > 0;
  const nextLessonId = lessons.find((lesson) => !lesson.completed)?.id;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6">
      {/* Back at top-left, opposite the parent lock, so the two exits can't be mis-tapped. The lock is pinned to the
          screen's corner, which this row reaches until the page is wider than its content. */}
      <div className="flex min-h-16 items-center gap-3 max-sm:pt-10 sm:gap-4 sm:pr-36 2xl:pr-0">
        <IconControl
          label={t("subject.back")}
          size="primary"
          onPress={() => router.push("/home")}
        >
          <ArrowLeft aria-hidden="true" className="size-8" />
        </IconControl>
        {content === undefined ? null : (
          <SubjectBanner
            subject={content.subject}
            lessonsDone={lessons.filter((lesson) => lesson.completed).length}
            lessonsTotal={lessons.length}
          />
        )}
      </div>

      {status === "loading" ? (
        <StudentStatus tone="loading">
          {isWakingUp ? t("status.waking") : t("selectProfile.loading")}
        </StudentStatus>
      ) : status === "error" ? (
        <StudentStatus tone="alert" onRetry={onRetry}>
          {t("status.error")}
        </StudentStatus>
      ) : status === "gone" ? (
        <StudentStatus tone="status">{t("subject.notFound")}</StudentStatus>
      ) : !hasLessons ? (
        <StudentStatus tone="status">{t("subject.empty")}</StudentStatus>
      ) : (
        topics.map((topic) => (
          <section key={topic.id} className="flex flex-col gap-4">
            <h2 className="font-display text-foreground text-xl">
              {topic.name}
            </h2>
            {/* Capped tracks, so two lessons on a wide screen stay tile-sized instead of stretching. */}
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(10rem,12.5rem))]">
              {topic.lessons.map((lesson) => (
                <li key={lesson.id} className="contents">
                  <LessonTile
                    lesson={lesson}
                    isNext={lesson.id === nextLessonId}
                    mascotUrl={content?.subject.mascot?.url}
                    onOpen={(lessonId) => router.push(`/lesson/${lessonId}`)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </main>
  );
}
