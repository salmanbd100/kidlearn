"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import type {
  AvatarCharacterResponse,
  ChildProfileResponse,
} from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { PARENT_ROUTES } from "@/features/parent/parent-redirect";
import { ChildAvatar } from "@/features/student/ChildAvatar";

export interface ChildSwitcherProps {
  profiles: readonly ChildProfileResponse[];
  selectedChildId: string;
  avatars: readonly AvatarCharacterResponse[];
}

export function ChildSwitcher({
  profiles,
  selectedChildId,
  avatars,
}: ChildSwitcherProps) {
  const { t } = useTranslation(PARENT_NAMESPACE);

  // One child is not a choice; the name is already in the heading above.
  if (profiles.length < 2) return null;

  return (
    <nav aria-label={t("dashboard.switcherLabel")}>
      <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {profiles.map((child) => {
          const isSelected = child.id === selectedChildId;

          return (
            <li key={child.id}>
              <Link
                href={`${PARENT_ROUTES.dashboard}?child=${encodeURIComponent(child.id)}`}
                aria-current={isSelected ? "page" : undefined}
                className={cn(
                  // 44px minimum touch target on a parent surface (design.md §7).
                  "flex min-h-11 items-center gap-2 rounded-(--radius) border px-3 py-2 font-medium text-sm transition-colors",
                  "focus-ring",
                  isSelected
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <ChildAvatar child={child} avatars={avatars} size="xs" />
                <span className="whitespace-nowrap">{child.firstName}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
