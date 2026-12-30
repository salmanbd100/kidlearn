import { Button } from "@kidlearn/ui";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ContentTreeDiagram } from "@/features/admin/guide/ContentTreeDiagram";
import { GuideCallout } from "@/features/admin/guide/GuideCallout";
import { GuideContents } from "@/features/admin/guide/GuideContents";
import { GuideSection } from "@/features/admin/guide/GuideSection";
import { LessonStepper } from "@/features/admin/guide/LessonStepper";
import { LocalContent } from "@/features/admin/guide/LocalContent";
import { StatusSimulator } from "@/features/admin/guide/StatusSimulator";
import { TroubleshootingFinder } from "@/features/admin/guide/TroubleshootingFinder";
import { VisibilityChecker } from "@/features/admin/guide/VisibilityChecker";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";
import { AdminPageHeader } from "@/features/admin/ui/AdminPageHeader";

export function CurriculumGuideScreen() {
  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader
        title="Curriculum guide"
        description="How to create and update content, and how it reaches children. The examples are a sandbox: nothing you click here is saved."
        actions={
          <Button asChild>
            <Link href={ADMIN_ROUTES.curriculum}>
              Open curriculum
              <ArrowRight aria-hidden="true" className="size-4!" />
            </Link>
          </Button>
        }
      />

      <details className="rounded-(--radius) border border-border bg-card p-2 lg:hidden">
        <summary className="focus-ring flex min-h-11 cursor-pointer items-center rounded-(--radius) px-2 font-medium text-foreground text-sm">
          Contents
        </summary>
        <GuideContents className="pt-2" />
      </details>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="flex min-w-0 flex-col gap-10">
          <GuideSection
            id="local-content"
            lead="Make and change every lesson and story on your own computer with Claude Code, then send it to the live site. Claude never publishes or sends anything: you do."
          >
            <LocalContent />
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
            id="status-workflow"
            lead="Every subject, topic, lesson, activity and quiz moves through the same statuses. The buttons below are the real ones from the CMS — try them."
          >
            <StatusSimulator />
            <GuideCallout
              tone="warning"
              title="Changing something that is live"
            >
              <p>
                Published content cannot be edited. Take it back to draft, edit
                it, then publish it again. Do this on your computer: children on
                the live site keep the old version until you push.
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
              <p>To hide something for a while, use Back to draft instead.</p>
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
            lead="Without Claude Code. Do this in the admin panel on your computer, publish it there, then send it with steps 6 and 7 of section 1."
          >
            <LessonStepper />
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
