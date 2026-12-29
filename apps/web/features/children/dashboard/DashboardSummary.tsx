"use client";

import type { DashboardData } from "@kidlearn/types";
import { ActivityTimeline } from "./ActivityTimeline";
import { LearningTimeCard } from "./LearningTimeCard";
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
  return (
    // Time and subjects first in both layouts: how the child is doing outranks what they did last.
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <div className="flex min-w-0 flex-col gap-5">
        <LearningTimeCard minutes={data.learningMinutes} />
        <SubjectProgressCard
          subjects={data.subjects}
          strongestSubjectId={data.strongestSubjectId}
          weakestSubjectId={data.weakestSubjectId}
        />
      </div>

      <ActivityTimeline
        items={data.recentActivity}
        childName={childName}
        now={now}
      />
    </div>
  );
}
