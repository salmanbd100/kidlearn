import { Button } from "@kidlearn/ui";
import {
  ArrowRight,
  Hammer,
  type LucideIcon,
  Sparkles,
  Terminal,
} from "lucide-react";
import Link from "next/link";
import { ContentTreeDiagram } from "@/features/admin/guide/ContentTreeDiagram";
import { FirstLesson } from "@/features/admin/guide/FirstLesson";
import { FormatGallery } from "@/features/admin/guide/FormatGallery";
import { GuideCallout } from "@/features/admin/guide/GuideCallout";
import { GuideContents } from "@/features/admin/guide/GuideContents";
import { GuideSection } from "@/features/admin/guide/GuideSection";
import type { GuideSectionId } from "@/features/admin/guide/guide-sections";
import { LessonStepper } from "@/features/admin/guide/LessonStepper";
import { LocalContent } from "@/features/admin/guide/LocalContent";
import { ScreenMap } from "@/features/admin/guide/ScreenMap";
import { StatusSimulator } from "@/features/admin/guide/StatusSimulator";
import { TroubleshootingFinder } from "@/features/admin/guide/TroubleshootingFinder";
import { VisibilityChecker } from "@/features/admin/guide/VisibilityChecker";
import { WritingTips } from "@/features/admin/guide/WritingTips";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";
import { AdminPageHeader } from "@/features/admin/ui/AdminPageHeader";

const ROUTES_IN = [
  {
    icon: Sparkles,
    title: "New here?",
    body: "Section 1 builds one Class 1 lesson from start to finish. Sections 2–5 explain why it works.",
    href: "#first-lesson",
  },
  {
    icon: Hammer,
    title: "Building a lesson today?",
    body: "Follow the step-by-step builder in section 6.",
    href: "#build-a-lesson",
  },
  {
    icon: Terminal,
    title: "Writing with Claude Code?",
    body: "Section 8: write and test on your own computer, then push to the live site.",
    href: "#local-content",
  },
] as const satisfies readonly {
  icon: LucideIcon;
  title: string;
  body: string;
  href: `#${GuideSectionId}`;
}[];

export function CurriculumGuideScreen() {
  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader
        title="Curriculum guide"
        description="How the curriculum CMS works, how a lesson is put together, and how content reaches children. Every example below is a sandbox — nothing you click here is saved."
        actions={
          <Button asChild>
            <Link href={ADMIN_ROUTES.curriculum}>
              Open curriculum
              <ArrowRight aria-hidden="true" className="size-4!" />
            </Link>
          </Button>
        }
      />

      <ul className="grid gap-3 md:grid-cols-3">
        {ROUTES_IN.map((route) => (
          <li key={route.href}>
            <a
              href={route.href}
              className="focus-ring flex h-full min-h-11 flex-col gap-1.5 rounded-(--radius) border border-border bg-card p-4 transition-colors hover:border-primary hover:bg-primary/5"
            >
              <span className="flex items-center gap-2 font-medium text-foreground text-sm">
                <route.icon
                  aria-hidden="true"
                  className="size-4 text-primary"
                />
                {route.title}
              </span>
              <span className="text-muted-foreground text-sm">
                {route.body}
              </span>
            </a>
          </li>
        ))}
      </ul>

      <details className="rounded-(--radius) border border-border bg-card p-2 lg:hidden">
        <summary className="focus-ring flex min-h-11 cursor-pointer items-center rounded-(--radius) px-2 font-medium text-foreground text-sm">
          Contents
        </summary>
        <GuideContents className="pt-2" />
      </details>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="flex min-w-0 flex-col gap-10">
          <GuideSection
            id="first-lesson"
            lead="One real Class 1 lesson, Count 1 to 5, from an empty topic to a child's screen. Follow it once with these values, then swap in your own."
          >
            <FirstLesson />
          </GuideSection>

          <GuideSection
            id="mental-model"
            lead="The curriculum is a tree. Choose any part to see what it is for and where it is made."
          >
            <ContentTreeDiagram />
            <GuideCallout
              tone="info"
              title="Three rules that follow from the tree"
            >
              <p>
                Every row has its own status — publishing a lesson does not
                publish its topic, activity or quiz.
              </p>
              <p>
                Everything a child reads exists in English and Bangla. The forms
                will not save with either empty.
              </p>
              <p>
                Content is data: adding a lesson never needs a developer — only
                a new kind of activity does.
              </p>
            </GuideCallout>
          </GuideSection>

          <GuideSection
            id="the-screen"
            lead="The Curriculum page is three columns and a detail panel. Choose a numbered part to see what it does."
          >
            <ScreenMap />
          </GuideSection>

          <GuideSection
            id="status-workflow"
            lead="Every subject, topic, lesson, activity and quiz moves through the same statuses. The buttons below are the real ones from the CMS — try them."
          >
            <StatusSimulator />
            <GuideCallout
              tone="warning"
              title="Changing something that is live"
            >
              <p>
                Published content cannot be edited. Back to draft → Edit →
                Publish. Between the first and last click it is hidden from
                children, so do it at a quiet time.
              </p>
              <p>
                Slugs never change once created — they are part of the URL of
                anything published.
              </p>
            </GuideCallout>
            <GuideCallout tone="warning" title="Deleting something">
              <p>
                Delete works on a draft or a published row, and there is no way
                to get it back. The dialog first says what goes with it, and how
                many children lose their progress or answers. The stars and
                coins they earned stay.
              </p>
              <p>
                To hide something for a while, use Back to draft instead. If you
                write content on your own computer, delete it there too, or the
                next push puts it back on the live site.
              </p>
            </GuideCallout>
          </GuideSection>

          <GuideSection
            id="child-visibility"
            lead="Publishing the lesson is not enough. Three conditions must all hold — toggle them to see the result."
          >
            <VisibilityChecker />
            <p className="max-w-prose text-muted-foreground text-sm">
              <span className="font-medium text-foreground">Preview</span>, on a
              selected lesson, shows it with every part whatever that part's
              status — it does not apply these three conditions. A quiz you can
              preview is not live until the quiz itself is published.
            </p>
          </GuideSection>

          <GuideSection
            id="build-a-lesson"
            lead="The full path, typed in by hand. Each step needs the one before it."
          >
            <LessonStepper />
          </GuideSection>

          <GuideSection
            id="activities-and-quizzes"
            lead="Both editors validate as you type and preview with the exact component a child sees. Spoken audio in both languages is expected for Class 1–2, whose children are still learning to read, and optional for Class 3–5."
          >
            <FormatGallery />
          </GuideSection>

          <GuideSection
            id="local-content"
            lead="New lessons and stories are written and tested on your own computer, then pushed to the live site."
          >
            <LocalContent />
          </GuideSection>

          <GuideSection
            id="writing-for-kids"
            lead="The children are six to ten. They read short text and hear it on request, and all of them are using a phone or tablet."
          >
            <WritingTips />
          </GuideSection>

          <GuideSection
            id="troubleshooting"
            lead="Error messages and surprises, with what they mean and what to do."
          >
            <TroubleshootingFinder />
          </GuideSection>
        </div>

        <aside className="hidden lg:block">
          <GuideContents className="sticky top-6" />
        </aside>
      </div>
    </div>
  );
}
