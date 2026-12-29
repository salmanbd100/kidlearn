"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import type {
  AvatarCharacterResponse,
  ChildProfileResponse,
} from "@kidlearn/types";
import { cn, useIsMotionReduced } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ChildAvatar } from "./ChildAvatar";

const profileCardVariants = cva(
  "flex min-h-40 w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-border bg-card p-3 text-card-foreground shadow-md transition-[border-color,box-shadow] touch-manipulation focus-ring sm:p-4 disabled:pointer-events-none disabled:opacity-50",
);

export interface ProfileCardProps {
  child: ChildProfileResponse;
  avatars: readonly AvatarCharacterResponse[];
  onSelect: () => void;
  isDisabled?: boolean;
}

export function ProfileCard({
  child,
  avatars,
  onSelect,
  isDisabled = false,
}: ProfileCardProps) {
  const { t } = useTranslation(STUDENT_NAMESPACE);
  const isMotionReduced = useIsMotionReduced();

  return (
    <motion.button
      type="button"
      disabled={isDisabled}
      aria-label={t("selectProfile.choose", { name: child.firstName })}
      className={cn(profileCardVariants())}
      whileTap={isMotionReduced ? undefined : { scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 15 }}
      onClick={onSelect}
    >
      <ChildAvatar child={child} avatars={avatars} size="lg" />

      {/* text-xl clears the 18px floor for anything a child reads (design.md §3.2). */}
      <span className="w-full text-center font-display text-xl leading-tight wrap-anywhere">
        {child.firstName}
      </span>
    </motion.button>
  );
}
