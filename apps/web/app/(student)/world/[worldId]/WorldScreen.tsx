"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReadAloud } from "@/features/children/active-child";
import {
  listWorldLessons,
  type WorldLessons,
} from "@/features/content/content-api";
import { LessonTile } from "@/features/content/LessonTile";
import { WorldBanner } from "@/features/content/WorldBanner";
import { BigButton } from "@/shared/components/kid/BigButton";
import { Retryable } from "@/shared/components/kid/Retryable";
import { StudentStatus } from "@/shared/components/kid/StudentStatus";
import { useScreenNarration } from "@/shared/hooks/use-screen-narration";

export function WorldScreen({ worldId }: { worldId: string }) {
  return (
    <Retryable>
      {(retry) => <WorldContent worldId={worldId} onRetry={retry} />}
    </Retryable>
  );
}

function WorldContent({
  worldId,
  onRetry,
}: {
  worldId: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation(STUDENT_NAMESPACE);
  const router = useRouter();
  const [content, setContent] = useState<WorldLessons>();
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "gone">(
    "loading",
  );
  const [isWakingUp, setIsWakingUp] = useState(false);

  useScreenNarration("world", useReadAloud());

  useEffect(() => {
    let isCurrent = true;
    void listWorldLessons(worldId, {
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
      // A world unpublished while the child looked at home is a `404`: a closed door, not a failure to apologise for.
      setStatus(result.error.code === "NOT_FOUND" ? "gone" : "error");
    });
    return () => {
      isCurrent = false;
    };
  }, [worldId]);

  const topics = content?.topics ?? [];
  const hasLessons = topics.some((topic) => topic.lessons.length > 0);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6">
      {/* Back at top-left, opposite the parent lock, so the two exits can't be mis-tapped. */}
      <div className="flex flex-col gap-4 short:flex-row short:items-center short:pr-14">
        <div className="pr-14 short:pr-0">
          <BigButton
            variant="secondary"
            icon={<ArrowLeft aria-hidden="true" />}
            onPress={() => router.push("/home")}
          >
            {t("world.back")}
          </BigButton>
        </div>
        {/* `world` is missing while the web app is live ahead of the API: lose the banner, not the lessons. */}
        {content?.world === undefined ? null : (
          <WorldBanner world={content.world} />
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
        <StudentStatus tone="status">{t("world.notFound")}</StudentStatus>
      ) : !hasLessons ? (
        <StudentStatus tone="status">{t("world.empty")}</StudentStatus>
      ) : (
        topics.map((topic) => (
          <section key={topic.id} className="flex flex-col gap-4">
            <h2 className="font-display text-foreground text-xl">
              {topic.name}
            </h2>
            {/* Square tiles scale without any dropping below 64px. */}
            <ul className="grid grid-cols-2 gap-4 landscape:grid-cols-3 sm:grid-cols-3 lg:grid-cols-4">
              {topic.lessons.map((lesson) => (
                <li key={lesson.id} className="contents">
                  <LessonTile
                    lesson={lesson}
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
