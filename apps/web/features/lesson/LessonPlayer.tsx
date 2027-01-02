"use client";

import { DEFAULT_NAMESPACE, LESSON_NAMESPACE, toLocale } from "@kidlearn/i18n";
import type {
  LessonAssetFallbacks,
  LessonDetailResponse,
  LessonStep,
  Locale,
} from "@kidlearn/types";
import { LESSON_STEPS, resumeLessonStep } from "@kidlearn/types";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useReducer, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { getLesson, getOpenLesson } from "@/features/content/content-api";
import { useHeartbeat } from "@/features/events/use-heartbeat";
import { STUDENT_ROUTES } from "@/features/student/student-routes";
import { getLessonProgress, sendSessionEvent } from "@/shared/api/progress-api";
import { useAudio } from "@/shared/components/AudioProvider";
import { BigButton } from "@/shared/components/kid/BigButton";
import { KidLanguageSwitch } from "@/shared/components/kid/KidLanguageSwitch";
import { Retryable } from "@/shared/components/kid/Retryable";
import { StudentStatus } from "@/shared/components/kid/StudentStatus";
import { writeLocaleCookie } from "@/shared/lib/locale";
import { stepAssetFallback } from "./asset-fallback";
import { ExitConfirm } from "./ExitConfirm";
import {
  initialLessonState,
  type LessonPlayerState,
  lessonReducer,
} from "./lesson-machine";
import { createPendingWrites, type PendingWrites } from "./pending-writes";
import { SampleFinished } from "./SampleFinished";
import { StepContainer } from "./StepContainer";
import { createStepReporter } from "./step-reports";
import { ActivityStep } from "./steps/ActivityStep";
import { ExplainStep } from "./steps/ExplainStep";
import { IntroStep } from "./steps/IntroStep";
import type { LessonMode, LessonStepProps } from "./steps/lesson-step-props";
import { QuizStep } from "./steps/QuizStep";
import { RewardStep } from "./steps/RewardStep";

function hasReachedStep(step: LessonStep, target: LessonStep): boolean {
  return LESSON_STEPS.indexOf(step) >= LESSON_STEPS.indexOf(target);
}

const STEP_COMPONENTS: Record<
  LessonStep,
  (props: LessonStepProps) => ReactNode
> = {
  intro: IntroStep,
  explain: ExplainStep,
  activity: ActivityStep,
  quiz: QuizStep,
  reward: RewardStep,
};

type LoadState =
  | { status: "loading" }
  | { status: "ready"; lesson: LessonDetailResponse; resumeAt: LessonStep }
  | { status: "gone" }
  | { status: "error" };

export interface LessonPlayerProps {
  lessonId: string;
  mode?: LessonMode;
  previewLanguage?: Locale;
  /** Where leaving goes instead of the lesson's subject page; a visitor has none. */
  exitHref?: string;
}

export function LessonPlayer(props: LessonPlayerProps) {
  return (
    <Retryable>
      {(retry) => <LessonPlayerContent {...props} onRetry={retry} />}
    </Retryable>
  );
}

function LessonPlayerContent({
  lessonId,
  mode = "child",
  previewLanguage,
  exitHref,
  onRetry,
}: LessonPlayerProps & { onRetry: () => void }) {
  const { t, i18n } = useTranslation(LESSON_NAMESPACE);
  const { t: tCommon } = useTranslation(DEFAULT_NAMESPACE);
  const isPreview = mode === "preview";
  const isSample = mode === "sample";
  const isRecorded = mode === "child";
  const contentLocale =
    (isPreview ? previewLanguage : undefined) ??
    toLocale(i18n.resolvedLanguage);
  // A child's lesson comes in the language on their profile; a visitor has only the one on screen.
  const sampleLocale = isSample ? contentLocale : undefined;
  const router = useRouter();
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [isWakingUp, setIsWakingUp] = useState(false);
  const [state, dispatch] = useReducer(lessonReducer, initialLessonState);
  // FR-TIME-06: the presence signal learning time derives from. On the player, not the student
  // layout, as home and profile picker are not learning surfaces.
  useHeartbeat({ enabled: load.status === "ready" && isRecorded });

  useEffect(() => {
    let isCurrent = true;
    const onColdStart = () => {
      if (isCurrent) setIsWakingUp(true);
    };

    // In parallel: the lesson and saved position are independent reads.
    void Promise.all([
      sampleLocale
        ? getOpenLesson(lessonId, { language: sampleLocale, onColdStart })
        : getLesson(lessonId, {
            isPreview,
            ...(previewLanguage ? { language: previewLanguage } : {}),
            onColdStart,
          }),
      isRecorded ? getLessonProgress(lessonId) : Promise.resolve(null),
    ]).then(([lessonResult, progressResult]) => {
      if (!isCurrent) return;
      setIsWakingUp(false);

      if (!lessonResult.ok) {
        // A lesson unpublished mid-session is a `404`: a closed door, not a failure to apologise
        // for.
        const status =
          lessonResult.error.code === "NOT_FOUND" ? "gone" : "error";
        // A visitor who changed the language mid-lesson keeps the copy they have rather than losing their place.
        setLoad((current) =>
          current.status === "ready" && current.lesson.id === lessonId
            ? current
            : { status },
        );
        return;
      }

      // A failed progress read is not fatal: starting over beats refusing to open the lesson.
      const saved = progressResult?.ok ? progressResult.data.progress : null;
      // `currentStep` is the last step finished, so the target is its successor. A finished lesson
      // replays from `intro` (FR-LSN-06); the server's completion record is untouched.
      const resumeAt = resumeLessonStep(saved?.currentStep ?? null);

      // Batched with `setLoad`: resuming in an effect mounted the intro for a commit and restarted
      // its narration.
      dispatch({ type: "RESUME", step: resumeAt });
      setLoad({ status: "ready", lesson: lessonResult.data.lesson, resumeAt });
    });

    return () => {
      isCurrent = false;
    };
  }, [lessonId, isPreview, isRecorded, previewLanguage, sampleLocale]);

  const resumeAt = load.status === "ready" ? load.resumeAt : undefined;

  const [pendingWrites] = useState(createPendingWrites);

  const hasStarted = useRef(false);
  useEffect(() => {
    if (resumeAt === undefined || hasStarted.current) return;
    hasStarted.current = true;

    if (isRecorded) sendSessionEvent({ type: "lesson_start", lessonId });
  }, [resumeAt, lessonId, isRecorded]);

  // The audio provider outlives the player; without this, leaving mid-narration keeps it talking
  // over the subject screen.
  const { stop } = useAudio();
  useEffect(() => stop, [stop]);

  useLessonRecording(
    state,
    lessonId,
    pendingWrites,
    // A preview or a sample never arms the recorder: `undefined` keeps the effect below in its "not
    // started" branch.
    isRecorded ? resumeAt : undefined,
    load.status === "ready" ? load.lesson.assetFallbacks : undefined,
  );

  if (load.status === "loading") {
    return (
      <StudentStatus tone="loading">
        {isWakingUp ? t("waking") : t("loading")}
      </StudentStatus>
    );
  }
  // An admin's preview tab has no child's home to go back to.
  const back = isPreview
    ? undefined
    : {
        label: tCommon("actions.goHome"),
        onPress: () => router.push(exitHref ?? STUDENT_ROUTES.home),
      };
  if (load.status === "gone") {
    return (
      <StudentStatus tone="status" back={back}>
        {t("notFound")}
      </StudentStatus>
    );
  }
  if (load.status === "error") {
    return (
      <StudentStatus tone="alert" onRetry={onRetry} back={back}>
        {t("error")}
      </StudentStatus>
    );
  }

  const { lesson } = load;
  const leave = () => router.push(exitHref ?? `/subject/${lesson.subject.id}`);

  if (state.status === "finished") {
    if (isSample) return <SampleFinished onTryAnother={leave} />;
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-8 p-6 text-center">
        <h1 className="font-display text-3xl text-foreground">
          {t("finished.title")}
        </h1>
        <BigButton
          size="lg"
          icon={<ArrowLeft aria-hidden="true" />}
          onPress={leave}
        >
          {t("finished.back")}
        </BigButton>
      </section>
    );
  }

  const StepComponent = STEP_COMPONENTS[state.step];

  return (
    <>
      {isPreview ? <PreviewBanner /> : null}

      <StepContainer
        step={state.step}
        // Only where the corner is free: the intro and reward already put the mascot centre stage, and
        // the explainer's Next button runs along the bottom.
        mascotUrl={
          state.step === "activity" || state.step === "quiz"
            ? lesson.subject.mascot?.url
            : undefined
        }
        onExit={() => dispatch({ type: "EXIT" })}
        control={
          isSample ? (
            <KidLanguageSwitch
              onSwitch={(language) => {
                stop();
                void i18n.changeLanguage(language);
                writeLocaleCookie(language);
              }}
            />
          ) : undefined
        }
      >
        <StepComponent
          lesson={lesson}
          mode={mode}
          pendingWrites={pendingWrites}
          locale={contentLocale}
          onComplete={() => dispatch({ type: "STEP_COMPLETE" })}
        />
      </StepContainer>

      <ExitConfirm
        isOpen={state.isConfirmingExit}
        isPlaceSaved={!isSample}
        onStay={() => dispatch({ type: "EXIT_CANCEL" })}
        onLeave={() => {
          // Nothing to save: the finished step was reported when it finished.
          dispatch({ type: "EXIT_CONFIRM" });
          leave();
        }}
      />
    </>
  );
}

function PreviewBanner() {
  const { t } = useTranslation(LESSON_NAMESPACE);
  return (
    <p
      role="status"
      data-theme="parent"
      className="sticky top-0 z-50 bg-foreground px-3 py-1.5 text-center font-ui font-semibold text-background text-xs uppercase tracking-wide"
    >
      {t("preview.banner")}
    </p>
  );
}

function useLessonRecording(
  state: LessonPlayerState,
  lessonId: string,
  pendingWrites: PendingWrites,
  resumeAt: LessonStep | undefined,
  assetFallbacks: LessonAssetFallbacks | undefined,
): void {
  const previous = useRef<LessonPlayerState | undefined>(undefined);
  const reportFinished = useRef<
    ReturnType<typeof createStepReporter> | undefined
  >(undefined);

  useEffect(() => {
    if (previous.current === undefined) {
      if (
        resumeAt === undefined ||
        state.status !== "playing" ||
        !hasReachedStep(state.step, resumeAt)
      ) {
        return;
      }
      previous.current = state;
      reportFinished.current = createStepReporter(lessonId, resumeAt);
      return;
    }

    const before = previous.current;
    previous.current = state;

    if (
      before.status === "playing" &&
      state.status === "playing" &&
      before.step !== state.step
    ) {
      const finished = before.step;
      const report = reportFinished.current;
      if (report !== undefined) pendingWrites.add(() => report(finished));
      // Which asset the step played, for the content-gap report (FR-I18N-01). Analytics only; steps
      // with no locale-resolved media omit the key.
      const fallback =
        assetFallbacks === undefined
          ? undefined
          : stepAssetFallback(finished, assetFallbacks);
      sendSessionEvent({
        type: "step_complete",
        lessonId,
        step: finished,
        ...(fallback === undefined ? {} : { fallback }),
      });
      return;
    }

    if (before.status === "playing" && state.status === "finished") {
      // No `reportStep` here: `RewardStep` calls the completion endpoint on mount, which reports
      // and writes the grants. The two analytics events still belong at the end of the flow.
      sendSessionEvent({ type: "step_complete", lessonId, step: "reward" });
      sendSessionEvent({ type: "lesson_complete", lessonId });
    }
  }, [state, lessonId, pendingWrites, resumeAt, assetFallbacks]);
}
