"use client";

import { toLocale } from "@kidlearn/i18n";
import {
  GRADE_LEVELS,
  type GradeLevelValue,
  type OpenLessonClassResponse,
  type OpenLessonResponse,
  type OpenLessonSubjectResponse,
} from "@kidlearn/types";
import { Button, Spinner } from "@kidlearn/ui";
import { Play } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { listOpenLessons } from "@/features/content/content-api";
import { LessonThumbnail } from "@/features/content/LessonThumbnail";
import { SubjectArt } from "@/features/content/subject-art/SubjectArt";
import { subjectTileStyle } from "@/features/content/subject-gradient";
import { formatNumber } from "@/shared/lib/format-number";
import type { InitialOpenLessons } from "../load-open-lessons";
import {
  CLASS_PARAM,
  classFromParam,
  classNumber,
  tryLessonHref,
} from "../open-lesson-links";
import { useIsMotionReducedAfterHydration } from "../use-is-motion-reduced-after-hydration";
import { useSiteTranslation } from "../use-site-translation";

type Load =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; classes: OpenLessonClassResponse[] };

/** The class that shows the site at its best: the first with a lesson in every subject, else the fullest. */
function bestClass(
  classes: readonly OpenLessonClassResponse[],
): GradeLevelValue {
  const ready = (entry: OpenLessonClassResponse) =>
    entry.subjects.filter(({ lessons }) => lessons.length > 0).length;
  const complete = classes.find(
    (entry) =>
      entry.subjects.length > 0 && ready(entry) === entry.subjects.length,
  );
  const fullest = [...classes].sort((a, b) => ready(b) - ready(a))[0];
  return (complete ?? fullest)?.gradeLevel ?? GRADE_LEVELS[0];
}

/** A class, its subjects, and the lessons in them anyone may play (FR-SITE-06). */
export function LessonPicker({ initial }: { initial?: InitialOpenLessons }) {
  const { t, i18n } = useSiteTranslation();
  const locale = toLocale(i18n.resolvedLanguage);
  const params = useSearchParams();
  const [load, setLoad] = useState<Load>(
    initial === undefined
      ? { status: "loading" }
      : { status: "ready", classes: initial.classes },
  );
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState(() =>
    classFromParam(params?.get(CLASS_PARAM)),
  );

  // The server sends the list with the page; the browser asks only for another language, or when the server could not.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` is what "Try again" changes.
  useEffect(() => {
    if (initial?.language === locale) {
      setLoad({ status: "ready", classes: initial.classes });
      return;
    }
    let isCurrent = true;
    void listOpenLessons({ language: locale }).then((result) => {
      if (!isCurrent) return;
      setLoad(
        result.ok
          ? { status: "ready", classes: result.data.classes }
          : { status: "error" },
      );
    });
    return () => {
      isCurrent = false;
    };
  }, [initial, locale, attempt]);

  const classes = load.status === "ready" ? load.classes : [];
  const selected =
    picked ?? (load.status === "ready" ? bestClass(classes) : undefined);
  const subjects =
    classes.find(({ gradeLevel }) => gradeLevel === selected)?.subjects ?? [];

  function pick(gradeLevel: GradeLevelValue) {
    setPicked(gradeLevel);
    // In the address, so Back from a lesson and a shared link keep the class. Not a navigation: nothing is refetched.
    window.history.replaceState(
      null,
      "",
      `?${CLASS_PARAM}=${classNumber(gradeLevel)}`,
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for form controls; these are buttons. */}
      <div
        role="group"
        aria-label={t("home.lessons.classLabel")}
        className="grid max-w-xl grid-cols-5 gap-2 sm:gap-4"
      >
        {GRADE_LEVELS.map((gradeLevel) => (
          <button
            key={gradeLevel}
            type="button"
            aria-label={t(`home.lessons.classes.${gradeLevel}`)}
            aria-pressed={gradeLevel === selected}
            onClick={() => pick(gradeLevel)}
            className="focus-ring flex h-16 touch-manipulation items-center justify-center rounded-lg border-2 border-foreground/20 bg-card font-display text-3xl font-bold transition-colors hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground sm:h-20 sm:text-4xl"
          >
            {formatNumber(classNumber(gradeLevel), locale)}
          </button>
        ))}
      </div>

      {load.status === "loading" ? (
        <div className="flex min-h-80 flex-col items-center justify-center gap-4">
          <Spinner size="xl" tone="primary" />
          <p role="status" className="text-lg">
            {t("home.lessons.loading")}
          </p>
        </div>
      ) : null}

      {load.status === "error" ? (
        <div className="flex min-h-80 flex-col items-center justify-center gap-4 text-center">
          <p role="alert" className="max-w-md text-xl">
            {t("home.lessons.error")}
          </p>
          <Button
            type="button"
            size="kid"
            onClick={() => {
              setLoad({ status: "loading" });
              setAttempt((count) => count + 1);
            }}
          >
            {t("home.lessons.retry")}
          </Button>
        </div>
      ) : null}

      {load.status === "ready" && selected !== undefined ? (
        <div className="flex flex-col gap-4">
          <h3
            className="font-display text-2xl font-semibold"
            aria-live="polite"
          >
            {t(`home.lessons.classes.${selected}`)}
          </h3>
          {subjects.length === 0 ? (
            <p className="text-lg">{t("home.lessons.comingSoon")}</p>
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {subjects.map((subject) => (
                <SubjectLessons
                  key={subject.id}
                  subject={subject}
                  gradeLevel={selected}
                />
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

function SubjectLessons({
  subject,
  gradeLevel,
}: {
  subject: OpenLessonSubjectResponse;
  gradeLevel: GradeLevelValue;
}) {
  const { t } = useSiteTranslation();

  return (
    <li
      className="flex flex-col overflow-hidden rounded-xl bg-(--subject-tile,var(--muted)) in-[.high-contrast]:border-2 in-[.high-contrast]:border-border in-[.high-contrast]:bg-card"
      style={subjectTileStyle(subject.palette)}
    >
      <SubjectArt
        icon={subject.icon}
        gradeLevel={gradeLevel}
        palette={subject.palette}
        className="aspect-5/3 w-full shrink-0"
      />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h4 className="font-display text-2xl font-semibold leading-tight">
          {subject.name}
        </h4>
        {subject.lessons.length === 0 ? (
          <p className="text-lg">{t("home.lessons.comingSoon")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {subject.lessons.map((lesson) => (
              <li key={lesson.id}>
                <LessonLink lesson={lesson} gradeLevel={gradeLevel} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

function LessonLink({
  lesson,
  gradeLevel,
}: {
  lesson: OpenLessonResponse;
  gradeLevel: GradeLevelValue;
}) {
  const { i18n } = useSiteTranslation();
  const isMotionReduced = useIsMotionReducedAfterHydration();

  return (
    <Link
      href={tryLessonHref(lesson.id, gradeLevel)}
      // Every class lists several lessons, and most visitors open one.
      prefetch={false}
      className="group focus-ring flex min-h-20 touch-manipulation items-center gap-3 rounded-lg bg-card p-2 pr-3 text-card-foreground shadow-sm transition-shadow hover:shadow-md"
    >
      <span className="size-16 shrink-0 overflow-hidden rounded-md">
        <LessonThumbnail
          thumbnail={lesson.thumbnail}
          emoji={lesson.thumbnailEmoji}
          locale={toLocale(i18n.resolvedLanguage)}
          // The server cannot know the preference, so the picture is drawn again, settled, once it is known.
          replay={isMotionReduced ? 1 : 0}
        />
      </span>
      <span className="min-w-0 flex-1 text-lg font-bold leading-snug wrap-anywhere">
        {lesson.title}
      </span>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
        <Play aria-hidden="true" className="ml-0.5 size-5 fill-current" />
      </span>
    </Link>
  );
}
