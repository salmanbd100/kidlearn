"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import type {
  AvatarCharacterResponse,
  ChildProfileResponse,
} from "@kidlearn/types";
import { Button } from "@kidlearn/ui";
import { Award, Flame, Pencil, Star } from "lucide-react";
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
    <header className="flex flex-col gap-4 rounded-(--radius) border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center gap-4">
        <ChildAvatar child={child} avatars={avatars} size="sm" />

        <div className="flex min-w-40 flex-1 flex-col gap-1">
          <h1 className="wrap-anywhere font-semibold text-2xl text-card-foreground">
            {t("dashboard.title", { name: child.firstName })}
          </h1>
          <p className="text-muted-foreground text-sm">{childMeta(child, t)}</p>
        </div>

        <Button asChild variant="outline" className="max-sm:w-full">
          <Link href={`${PARENT_ROUTES.children}/${child.id}/edit`}>
            <Pencil aria-hidden="true" />
            {t("children.edit", { name: child.firstName })}
          </Link>
        </Button>
      </div>

      {/* A child who has earned nothing yet gets no row of zeros. */}
      {earned.length === 0 ? null : (
        <ul className="flex flex-wrap gap-2 border-border border-t pt-4">
          {earned.map(({ key, count, icon }) => (
            <li
              key={key}
              className="inline-flex items-center gap-2 rounded-pill bg-muted px-3 py-2 font-medium text-card-foreground text-sm"
            >
              <span aria-hidden="true" className="[&_svg]:size-5">
                {icon}
              </span>
              {t(`dashboard.${key}`, { count })}
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
