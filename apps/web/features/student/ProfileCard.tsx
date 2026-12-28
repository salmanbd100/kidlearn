"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import type {
  AvatarCharacterResponse,
  ChildProfileResponse,
} from "@kidlearn/types";
import { cn, useIsMotionReduced } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { motion } from "motion/react";
import Image from "next/image";
import { useTranslation } from "react-i18next";
import {
  avatarArtFor,
  FALLBACK_AVATAR_ART,
} from "@/features/children/profile/avatars";

const profileCardVariants = cva(
  "flex min-h-40 w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-border bg-card p-3 text-card-foreground shadow-md transition-[border-color,box-shadow] touch-manipulation focus-ring sm:p-4 disabled:pointer-events-none disabled:opacity-50",
);

/** Big enough to recognise across a room; the tap target is the card around it. */
const AVATAR_PX = 120;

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

  const character = avatars.find(
    (avatar) => avatar.id === child.avatarCharacterId,
  );
  // A retired character leaves the (nullable) column pointing at nothing renderable; fall back rather than render a hole where a child expects their face.
  const art = character ? avatarArtFor(character.slug) : FALLBACK_AVATAR_ART;
  const hasImage = character?.imageUrl != null;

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
      <span
        className={cn(
          "flex size-24 items-center justify-center rounded-xl text-6xl sm:size-32 short:size-24",
          hasImage ? "bg-muted" : art.tileClassName,
        )}
      >
        {hasImage && character?.imageUrl != null ? (
          <Image
            src={character.imageUrl}
            alt=""
            width={AVATAR_PX}
            height={AVATAR_PX}
            className="size-full rounded-xl object-cover"
          />
        ) : (
          <span aria-hidden="true">{art.glyph}</span>
        )}
      </span>

      {/* text-xl clears the 18px floor for anything a child reads (design.md §3.2). */}
      <span className="w-full text-center font-display text-xl leading-tight wrap-anywhere">
        {child.firstName}
      </span>
    </motion.button>
  );
}
