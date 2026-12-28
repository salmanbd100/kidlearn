"use client";

import type { ActivityType } from "@kidlearn/types";
import { Button } from "@kidlearn/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { updateContent } from "@/features/admin/api/content-api";
import {
  createActivity,
  updateActivity,
} from "@/features/admin/api/editors-api";
import { ActivityEditor } from "@/features/admin/editors/ActivityEditor";
import { emptyActivityDraft } from "@/features/admin/editors/activity-draft";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";

export function NewActivityScreen({ lessonId }: { lessonId?: string }) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string>();
  // Set once the row exists, so saving again after a failed link does not create a second activity.
  const [createdId, setCreatedId] = useState<string>();

  async function handleSubmit(payload: {
    type: ActivityType;
    definition: unknown;
  }) {
    setIsBusy(true);
    setError(undefined);

    const result =
      createdId === undefined
        ? await createActivity(payload)
        : await updateActivity(createdId, payload);
    if (!result.ok) {
      setError(result.error.message);
      setIsBusy(false);
      return;
    }

    if (lessonId !== undefined) {
      setCreatedId(result.data.id);
      const linked = await updateContent("lessons", lessonId, {
        activityId: result.data.id,
      });
      if (!linked.ok) {
        setError(
          `The activity was saved but could not be linked to the lesson: ${linked.error.message}`,
        );
        setIsBusy(false);
        return;
      }
    }

    router.replace(`${ADMIN_ROUTES.curriculum}/activity/${result.data.id}`);
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-semibold text-foreground text-xl">
            New activity
          </h1>
          <p className="text-muted-foreground text-xs">
            {lessonId === undefined
              ? "Saved as a draft. Point a lesson at its id to use it."
              : "Saved as a draft and linked to the lesson you came from."}
          </p>
        </div>
        <Button asChild variant="ghost">
          <Link href={ADMIN_ROUTES.curriculum}>Back</Link>
        </Button>
      </header>

      <ActivityEditor
        initial={emptyActivityDraft("drag_drop")}
        isBusy={isBusy}
        // Saving is the only thing this screen does, and `isBusy` stays on through the redirect.
        isSaving={isBusy}
        error={error}
        onCancel={() => router.push(ADMIN_ROUTES.curriculum)}
        onSubmit={(payload) => void handleSubmit(payload)}
      />
    </div>
  );
}
