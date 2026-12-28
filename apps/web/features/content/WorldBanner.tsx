"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import type { WorldSummaryResponse } from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import { Check } from "lucide-react";
import Image from "next/image";
import { useTranslation } from "react-i18next";
import { worldGradientStyle } from "./worlds";

const MASCOT_PX = 64;

/** The world's name and mascot over its own colours, so the child sees they arrived where they tapped. */
export function WorldBanner({
  world,
  lessonsDone,
  lessonsTotal,
}: {
  world: WorldSummaryResponse;
  lessonsDone: number;
  lessonsTotal: number;
}) {
  const { t } = useTranslation(STUDENT_NAMESPACE);
  const style = worldGradientStyle(world.palette);

  return (
    <header
      className={cn(
        "flex min-w-0 flex-1 items-center gap-2 rounded-xl border-2 border-border p-2 shadow-md sm:gap-4 sm:px-4",
        style === undefined && "bg-card",
      )}
      style={style}
    >
      {/* Not on a narrow phone, where it would wrap the name and make the row tall again. */}
      {world.mascot === null ? null : (
        <Image
          src={world.mascot.url}
          alt=""
          width={MASCOT_PX}
          height={MASCOT_PX}
          className="hidden size-16 shrink-0 rounded-lg object-contain sm:block"
        />
      )}
      {/* On its own plate, as on `WorldCard`: the gradient is content data and may not contrast with text. */}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h1 className="min-w-0 rounded-2xl bg-card px-2 py-1 font-display text-card-foreground text-xl leading-tight sm:px-4 sm:py-2 sm:text-3xl">
          {world.name}
        </h1>
        {lessonsTotal === 0 ? null : (
          <p className="flex items-center gap-1 rounded-2xl bg-card px-2 font-body text-card-foreground text-lg sm:shrink-0 sm:gap-2 sm:px-4 sm:py-2">
            <Check aria-hidden="true" className="size-5 shrink-0" />
            {t("world.progress", { done: lessonsDone, total: lessonsTotal })}
          </p>
        )}
      </div>
    </header>
  );
}
