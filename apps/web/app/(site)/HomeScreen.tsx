"use client";

import { Button, cn } from "@kidlearn/ui";
import { Ban } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { AdminSignInDialog } from "@/features/admin/shell/AdminSignInDialog";
import { ParentSignInDialog } from "@/features/parent/ParentSignInDialog";
import { PARENT_ROUTES } from "@/features/parent/parent-redirect";
import { HeroPuzzle } from "@/features/site/home/HeroPuzzle";
import { HomeQuestions } from "@/features/site/home/HomeQuestions";
import { LessonPicker } from "@/features/site/home/LessonPicker";
import { LessonSteps } from "@/features/site/home/LessonSteps";
import { ParentPreview } from "@/features/site/home/ParentPreview";
import {
  OPEN_LESSONS_ID,
  openLessonsHref,
} from "@/features/site/open-lesson-links";
import { SignInLink } from "@/features/site/SignInLink";
import { SiteBand } from "@/features/site/SiteBand";
import { useSiteSession } from "@/features/site/SiteSession";
import { useSiteTranslation } from "@/features/site/use-site-translation";
import { STUDENT_ROUTES } from "@/features/student/student-routes";

const PROMISES = ["ads", "chat", "buy"] as const;

const SECTION_TITLE =
  "font-display text-3xl font-semibold leading-tight sm:text-4xl";

export function HomeScreen() {
  const { t } = useSiteTranslation();

  return (
    <>
      {/* The one loud surface on the page. Brand hue as art, with ink text on it (design.md §2.2). */}
      <SiteBand labelledBy="home-title" className="bg-sky md:py-16">
        <div className="grid items-center gap-10 md:grid-cols-2 lg:gap-16">
          <div className="flex flex-col gap-6">
            <h1
              id="home-title"
              className="font-display text-[clamp(2.5rem,7vw,4.5rem)] font-bold leading-[1.08] text-balance"
            >
              {t("home.title")}
            </h1>
            <p className="max-w-[34rem] text-xl leading-relaxed sm:text-2xl">
              {t("home.lead")}
            </p>
            <FrontDoor />
          </div>
          <HeroPuzzle />
        </div>
      </SiteBand>

      <SiteBand id={OPEN_LESSONS_ID} labelledBy="lessons-title">
        <div className="mb-8 flex flex-col gap-2">
          <h2 id="lessons-title" className={SECTION_TITLE}>
            {t("home.lessons.title")}
          </h2>
          <p className="text-xl text-muted-foreground">
            {t("home.lessons.lead")}
          </p>
        </div>
        {/* Reads the query string, so it suspends rather than forcing the page to client-render. */}
        <Suspense fallback={<div className="min-h-96" />}>
          <LessonPicker />
        </Suspense>
      </SiteBand>

      <SiteBand labelledBy="steps-title" className="bg-card">
        <h2 id="steps-title" className={cn(SECTION_TITLE, "mb-8")}>
          {t("home.stepsTitle")}
        </h2>
        <LessonSteps />
      </SiteBand>

      <SiteBand labelledBy="parents-title" className="bg-mint/20">
        <ParentPreview />
        <ul
          aria-label={t("home.promisesLabel")}
          className="mt-12 grid gap-4 border-foreground/15 border-t pt-8 sm:grid-cols-3"
        >
          {PROMISES.map((key) => (
            <li key={key} className="flex items-center gap-3 text-xl font-bold">
              <Ban aria-hidden="true" className="size-7 shrink-0" />
              {t(`home.promises.${key}`)}
            </li>
          ))}
        </ul>
      </SiteBand>

      <SiteBand labelledBy="questions-title">
        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-12">
          <h2 id="questions-title" className={SECTION_TITLE}>
            {t("home.questionsTitle")}
          </h2>
          <HomeQuestions />
        </div>
      </SiteBand>

      <SiteBand labelledBy="closing-title" className="bg-accent">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-12">
          <div className="flex flex-col gap-4">
            <h2 id="closing-title" className={SECTION_TITLE}>
              {t("home.closingTitle")}
            </h2>
            <p className="max-w-[36rem] text-xl leading-relaxed">
              {t("home.closingLead")}
            </p>
          </div>
          <Button asChild size="kidPrimary" variant="secondary">
            <a href={openLessonsHref()}>{t("home.tryLesson")}</a>
          </Button>
        </div>
      </SiteBand>

      {/* Read the query string, so they suspend rather than forcing the page to client-render. */}
      <Suspense fallback={null}>
        <ParentSignInDialog />
        <AdminSignInDialog />
      </Suspense>
    </>
  );
}

/** The two ways in: a family that is signed in goes back to its lessons, and everyone else tries one first. */
function FrontDoor() {
  const { t } = useSiteTranslation();
  const { parent } = useSiteSession();

  if (parent === "signedIn") {
    return (
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
        <Button asChild size="kidPrimary" variant="accent">
          <Link href={STUDENT_ROUTES.selectProfile}>
            {t("home.startLearning")}
          </Link>
        </Button>
        <Button asChild size="kidPrimary" variant="outline">
          <Link href={PARENT_ROUTES.dashboard}>
            {t("home.parentDashboard")}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
        <Button asChild size="kidPrimary" variant="accent">
          <a href={openLessonsHref()}>{t("home.tryLesson")}</a>
        </Button>
        <Button asChild size="kidPrimary" variant="outline">
          <SignInLink href={PARENT_ROUTES.login}>
            {t("home.parentSignIn")}
          </SignInLink>
        </Button>
      </div>
      <p className="text-lg">{t("home.tryNote")}</p>
    </div>
  );
}
