"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import type { DashboardData } from "@kidlearn/types";
import { CalendarDays, CalendarRange, Clock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StatCard } from "@/shared/components/StatCard";
import { formatMinutes } from "@/shared/lib/duration";
import { ActivityTimeline } from "./ActivityTimeline";
import { SubjectProgressCard } from "./SubjectProgressCard";

export interface DashboardSummaryProps {
  data: DashboardData;
  childName: string;
  now: Date;
}

export function DashboardSummary({
  data,
  childName,
  now,
}: DashboardSummaryProps) {
  const { t } = useTranslation(PARENT_NAMESPACE);

  const { today, week, month } = data.learningMinutes;
  // Per window, not "ever learned": Monday morning has a real month and an empty day.
  const nothingYet = t("dashboard.noTimeYet");

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-foreground text-lg">
          {t("dashboard.timeTitle")}
        </h2>
        {/* Today across the top and the two longer windows beneath it on a phone: three stacked cards push the subjects below the fold. */}
        <div className="grid grid-cols-2 gap-3 *:first:col-span-2 sm:grid-cols-3 sm:*:first:col-span-1">
          <StatCard
            tone="featured"
            icon={<Clock aria-hidden className="size-3.5" />}
            label={t("dashboard.today")}
            value={formatMinutes(today, t)}
            hint={today === 0 ? nothingYet : undefined}
          />
          <StatCard
            icon={<CalendarDays aria-hidden className="size-3.5" />}
            label={t("dashboard.week")}
            value={formatMinutes(week, t)}
            hint={week === 0 ? nothingYet : undefined}
          />
          <StatCard
            icon={<CalendarRange aria-hidden className="size-3.5" />}
            label={t("dashboard.month")}
            value={formatMinutes(month, t)}
            hint={month === 0 ? nothingYet : undefined}
          />
        </div>
      </section>

      {/* Subjects first in both layouts: how the child is doing outranks what they did last. */}
      <div className="grid gap-4 lg:grid-cols-[2fr_3fr] lg:items-start">
        <SubjectProgressCard
          subjects={data.subjects}
          strongestSubjectId={data.strongestSubjectId}
          weakestSubjectId={data.weakestSubjectId}
        />

        <ActivityTimeline
          items={data.recentActivity}
          childName={childName}
          now={now}
        />
      </div>
    </div>
  );
}
