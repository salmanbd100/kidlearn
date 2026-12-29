"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import type {
  RewardSummaryResponse,
  StudentHomeResponse,
} from "@kidlearn/types";
import { Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useActiveChild, useReadAloud } from "@/features/children/active-child";
import { listWorlds } from "@/features/content/content-api";
import { NextLessonCard } from "@/features/content/NextLessonCard";
import { WorldCard } from "@/features/content/WorldCard";
import { StoryTimeCard } from "@/features/stories/StoryTimeCard";
import { ChildAvatar } from "@/features/student/ChildAvatar";
import { RewardStrip } from "@/features/student/RewardStrip";
import { STUDENT_ROUTES } from "@/features/student/student-routes";
import { getRewardsSummary } from "@/shared/api/progress-api";
import { Retryable } from "@/shared/components/kid/Retryable";
import { SoundToggle } from "@/shared/components/kid/SoundToggle";
import { StudentStatus } from "@/shared/components/kid/StudentStatus";
import { useScreenNarration } from "@/shared/hooks/use-screen-narration";

export function HomeScreen() {
  return <Retryable>{(retry) => <HomeContent onRetry={retry} />}</Retryable>;
}

function HomeContent({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation(STUDENT_NAMESPACE);
  const router = useRouter();
  const { child, avatars } = useActiveChild();
  const [rewards, setRewards] = useState<RewardSummaryResponse | undefined>(
    undefined,
  );
  const [home, setHome] = useState<StudentHomeResponse>();
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [isWakingUp, setIsWakingUp] = useState(false);

  useScreenNarration("home", useReadAloud());

  useEffect(() => {
    let isCurrent = true;
    void listWorlds({
      onColdStart: () => {
        if (isCurrent) setIsWakingUp(true);
      },
    }).then((result) => {
      if (!isCurrent) return;
      setIsWakingUp(false);
      if (result.ok) {
        setHome(result.data);
        setStatus("ready");
        return;
      }
      setStatus("error");
    });
    void getRewardsSummary().then((result) => {
      if (isCurrent && result.ok) setRewards(result.data);
    });

    return () => {
      isCurrent = false;
    };
  }, []);

  // Covers the frame between a profile switch and the guard's redirect.
  if (child === undefined) return null;

  const stats =
    rewards === undefined
      ? child.stats
      : {
          ...child.stats,
          stars: rewards.stars,
          coins: rewards.coins,
          badges: rewards.badgeCount,
          currentStreak: rewards.currentStreak,
        };

  const worlds = home?.worlds ?? [];
  const nextLesson = home?.nextLesson;
  // An older API sends no count, and its worlds all open.
  const hasOpenWorld = worlds.some(({ lessonsTotal }) => lessonsTotal !== 0);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6">
      {/* Whatever ends the top row is right-padded past the parent-corner lock, until the page is wider than its content. */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 lg:pr-12 xl:pr-0">
        {/* The child's own face is the way to say "that is not me"; the small badge hints that it changes players. */}
        <button
          type="button"
          aria-label={t("home.switchProfile")}
          className="relative shrink-0 rounded-pill touch-manipulation focus-ring"
          onClick={() => router.push(STUDENT_ROUTES.selectProfile)}
        >
          <ChildAvatar child={child} avatars={avatars} size="sm" />
          <span
            aria-hidden="true"
            className="absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-pill bg-secondary text-secondary-foreground"
          >
            <Users className="size-4" />
          </span>
        </button>
        <h1 className="min-w-0 flex-1 pr-12 font-display text-2xl text-foreground leading-tight wrap-anywhere sm:text-4xl lg:pr-0">
          {t("home.greeting", { name: child.firstName })}
        </h1>
        {/* Its own row up to a portrait tablet: beside them, a long name has too little width and breaks mid-word. */}
        <div className="flex w-full items-center justify-between gap-4 lg:w-auto">
          <RewardStrip stats={stats} />
          <SoundToggle />
        </div>
      </header>

      {status === "error" ? (
        <StudentStatus tone="alert" onRetry={onRetry}>
          {t("status.error")}
        </StudentStatus>
      ) : status === "loading" ? (
        <StudentStatus tone="loading">
          {isWakingUp ? t("status.waking") : t("selectProfile.loading")}
        </StudentStatus>
      ) : worlds.length === 0 ? (
        <StudentStatus tone="status">{t("home.empty")}</StudentStatus>
      ) : (
        <>
          {nextLesson ? (
            <NextLessonCard
              lesson={nextLesson}
              mascotUrl={
                worlds.find((world) => world.id === nextLesson.worldId)?.mascot
                  ?.url
              }
              onOpen={(lessonId) => router.push(`/lesson/${lessonId}`)}
            />
          ) : null}
          <h2 className="font-display text-2xl text-foreground">
            {t(hasOpenWorld ? "home.pickWorld" : "home.empty")}
          </h2>
          {/* Two across on a phone, where a last odd world takes the whole row rather than leaving a hole. */}
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6">
            {worlds.map((world) => (
              <li key={world.id} className="flex max-sm:last:odd:col-span-2">
                <WorldCard
                  world={world}
                  onPress={() => router.push(`/world/${world.id}`)}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Outside every status branch: the story library is not part of any lesson flow, so a failed
          curriculum read must not hide it. Only an answer of "no stories" closes it. */}
      <StoryTimeCard
        label={t("stories.title")}
        comingSoonLabel={
          home?.hasStories === false ? t("home.comingSoon") : undefined
        }
        onPress={() => router.push("/stories")}
      />
    </main>
  );
}
