"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import type {
  DashboardActivityItem,
  DashboardActivityType,
} from "@kidlearn/types";
import { Button, cn } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { Award, BookOpen, BookText, Sprout } from "lucide-react";
import { type ComponentType, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { pickLabel } from "@/features/children/localized-label";
import {
  formatAbsolute,
  formatClock,
  formatDay,
  formatRelative,
  isSameDay,
} from "@/shared/lib/relative-time";

const ACTIVITY_ICONS: Record<
  DashboardActivityType,
  ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  lesson_completed: BookOpen,
  story_completed: BookText,
  badge_earned: Award,
};

const ACTIVITY_LABEL_KEYS: Record<DashboardActivityType, string> = {
  lesson_completed: "dashboard.activityLesson",
  story_completed: "dashboard.activityStory",
  badge_earned: "dashboard.activityBadge",
};

const iconVariants = cva(
  "flex size-9 shrink-0 items-center justify-center rounded-full",
  {
    variants: {
      type: {
        lesson_completed: "bg-primary/10 text-primary",
        story_completed: "bg-success/10 text-success",
        // Ink on the tint: amber on white is below the 3:1 a glyph needs (design.md §2.3).
        badge_earned: "bg-warning/20 text-warning-foreground",
      },
    },
  },
);

/** Enough to show what happened lately without pushing the page past the other cards. */
const COLLAPSED_COUNT = 6;

type ActivityDay = { date: Date; items: DashboardActivityItem[] };

/** Relies on the server's newest-first order, so a day's entries are always adjacent. */
function groupByDay(items: readonly DashboardActivityItem[]): ActivityDay[] {
  const days: ActivityDay[] = [];
  for (const item of items) {
    const date = new Date(item.occurredAt);
    const current = days.at(-1);
    if (current !== undefined && isSameDay(current.date, date)) {
      current.items.push(item);
    } else {
      days.push({ date, items: [item] });
    }
  }
  return days;
}

export interface ActivityTimelineProps {
  items: readonly DashboardActivityItem[];
  childName: string;
  now: Date;
}

export function ActivityTimeline({
  items,
  childName,
  now,
}: ActivityTimelineProps) {
  const { t, i18n } = useTranslation(PARENT_NAMESPACE);
  const [isExpanded, setIsExpanded] = useState(false);
  const listId = useId();

  const days = groupByDay(isExpanded ? items : items.slice(0, COLLAPSED_COUNT));

  return (
    <section className="flex flex-col gap-4 rounded-(--radius) border border-border bg-card p-4 shadow-sm sm:p-5">
      <h2 className="font-semibold text-card-foreground text-lg">
        {t("dashboard.activityTitle")}
      </h2>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          {/* Lucide, not an emoji: an emoji ignores `currentColor` and redraws per OS (design.md §9). */}
          <span
            aria-hidden="true"
            className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground"
          >
            <Sprout className="size-6" />
          </span>
          <p className="text-muted-foreground text-sm">
            {t("dashboard.activityEmpty", { name: childName })}
          </p>
        </div>
      ) : (
        <>
          <div id={listId} className="flex flex-col gap-5">
            {days.map(({ date, items: dayItems }) => (
              <div key={date.toISOString()} className="flex flex-col gap-3">
                <h3 className="font-medium text-muted-foreground text-sm first-letter:uppercase">
                  {formatDay(date, i18n.language, now)}
                </h3>
                <ol className="flex flex-col gap-3">
                  {dayItems.map((item) => (
                    <ActivityRow
                      key={`${item.type}:${item.refId}:${item.occurredAt}`}
                      item={item}
                      now={now}
                    />
                  ))}
                </ol>
              </div>
            ))}
          </div>

          {items.length > COLLAPSED_COUNT ? (
            <Button
              type="button"
              variant="outline"
              aria-expanded={isExpanded}
              aria-controls={listId}
              onClick={() => setIsExpanded((current) => !current)}
            >
              {isExpanded
                ? t("dashboard.activityShowLess")
                : t("dashboard.activityShowAll", { count: items.length })}
            </Button>
          ) : null}
        </>
      )}
    </section>
  );
}

function ActivityRow({
  item,
  now,
}: {
  item: DashboardActivityItem;
  now: Date;
}) {
  const { t, i18n } = useTranslation(PARENT_NAMESPACE);
  const Icon = ACTIVITY_ICONS[item.type];
  const occurredAt = new Date(item.occurredAt);

  return (
    <li className="flex items-center gap-3">
      <span className={cn(iconVariants({ type: item.type }))}>
        <Icon aria-hidden className="size-4" />
      </span>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Wrapped, not truncated: a Bangla title gets ~180px on a 360px phone (design.md §1). */}
        <p className="line-clamp-2 font-medium text-card-foreground text-sm">
          {pickLabel(item.title, i18n.language)}
        </p>
        <p className="text-muted-foreground text-xs">
          {t(ACTIVITY_LABEL_KEYS[item.type])}
        </p>
      </div>

      <time
        dateTime={item.occurredAt}
        title={formatAbsolute(occurredAt, i18n.language)}
        className="shrink-0 text-muted-foreground text-xs tabular-nums"
      >
        {/* The day heading already dates older entries. */}
        {isSameDay(occurredAt, now)
          ? formatRelative(occurredAt, i18n.language, now)
          : formatClock(occurredAt, i18n.language)}
      </time>
    </li>
  );
}
