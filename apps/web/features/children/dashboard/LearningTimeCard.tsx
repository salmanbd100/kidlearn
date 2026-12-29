"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import type { DashboardLearningMinutes } from "@kidlearn/types";
import { Clock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatMinutes } from "@/shared/lib/duration";

export function LearningTimeCard({
  minutes,
}: {
  minutes: DashboardLearningMinutes;
}) {
  const { t } = useTranslation(PARENT_NAMESPACE);

  return (
    <section className="flex flex-col gap-4 rounded-(--radius) border border-border bg-card p-4 shadow-sm sm:p-5">
      <h2 className="font-semibold text-card-foreground text-lg">
        {t("dashboard.timeTitle")}
      </h2>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
        <div className="col-span-2 flex items-center gap-4 rounded-(--radius) bg-primary/5 p-4">
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
          >
            <Clock className="size-5" />
          </span>
          <TimeWindow
            label={t("dashboard.today")}
            total={minutes.today}
            isLead
          />
        </div>
        <TimeWindow label={t("dashboard.week")} total={minutes.week} />
        <TimeWindow label={t("dashboard.month")} total={minutes.month} />
      </dl>
    </section>
  );
}

function TimeWindow({
  label,
  total,
  isLead = false,
}: {
  label: string;
  total: number;
  isLead?: boolean;
}) {
  const { t } = useTranslation(PARENT_NAMESPACE);

  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd
        className={
          isLead
            ? "font-semibold text-3xl text-card-foreground tabular-nums"
            : "font-semibold text-card-foreground text-xl tabular-nums"
        }
      >
        {formatMinutes(total, t)}
      </dd>
      {/* Per window, not "ever learned": Monday morning has a real month and an empty day. */}
      {total === 0 ? (
        <dd className="text-muted-foreground text-sm">
          {t("dashboard.noTimeYet")}
        </dd>
      ) : null}
    </div>
  );
}
