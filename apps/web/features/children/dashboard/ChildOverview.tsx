"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import type {
  AvatarCharacterResponse,
  ChildProfileResponse,
} from "@kidlearn/types";
import { Button } from "@kidlearn/ui";
import { Award, CalendarRange, Flame, Star } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { childMeta } from "@/features/children/profile/child-meta";
import { PARENT_ROUTES } from "@/features/parent/parent-redirect";
import { ChildAvatar } from "@/features/student/ChildAvatar";

export interface ChildOverviewProps {
  child: ChildProfileResponse;
  avatars: readonly AvatarCharacterResponse[];
}

export function ChildOverview({ child, avatars }: ChildOverviewProps) {
  const { t } = useTranslation(PARENT_NAMESPACE);
  const { currentStreak, stars, badges } = child.stats;

  // Reward icons keep their brand hues on either theme (design.md §2.2).
  const earned = [
    {
      key: "streak",
      count: currentStreak,
      icon: <Flame className="fill-coral text-coral" />,
    },
    {
      key: "stars",
      count: stars,
      icon: <Star className="fill-sunshine text-sunshine" />,
    },
    { key: "badges", count: badges, icon: <Award className="text-grape" /> },
  ].filter(({ count }) => count > 0);

  return (
    <header className="flex flex-col gap-4 rounded-(--radius) border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <ChildAvatar child={child} avatars={avatars} size="sm" />

        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="wrap-anywhere font-semibold text-2xl text-card-foreground">
            {t("dashboard.title", { name: child.firstName })}
          </h1>
          <p className="text-muted-foreground text-sm">{childMeta(child, t)}</p>

          {/* A child who has earned nothing yet gets no row of zeros. */}
          {earned.length === 0 ? null : (
            <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {earned.map(({ key, count, icon }) => (
                <li
                  key={key}
                  className="inline-flex items-center gap-1.5 font-medium text-card-foreground text-sm"
                >
                  <span aria-hidden="true" className="[&_svg]:size-4">
                    {icon}
                  </span>
                  {t(`dashboard.${key}`, { count })}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Carries the child across so the report opens for whoever is on screen, not the first profile. */}
      <Button asChild variant="outline">
        <Link
          href={`${PARENT_ROUTES.reports}?child=${encodeURIComponent(child.id)}`}
        >
          <CalendarRange aria-hidden="true" />
          {t("reports.open")}
        </Link>
      </Button>
    </header>
  );
}
