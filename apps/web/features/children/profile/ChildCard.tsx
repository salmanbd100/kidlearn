"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import type {
  AvatarCharacterResponse,
  ChildProfileResponse,
} from "@kidlearn/types";
import { Button, cn } from "@kidlearn/ui";
import { Pencil, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import {
  avatarArtFor,
  FALLBACK_AVATAR_ART,
} from "@/features/children/profile/avatars";
import { childMeta } from "@/features/children/profile/child-meta";

export interface ChildCardProps {
  child: ChildProfileResponse;
  avatars: readonly AvatarCharacterResponse[];
  editHref: string;
  onDeleteRequest: () => void;
}

export function ChildCard({
  child,
  avatars,
  editHref,
  onDeleteRequest,
}: ChildCardProps) {
  const { t } = useTranslation(PARENT_NAMESPACE);

  const character = avatars.find(
    (avatar) => avatar.id === child.avatarCharacterId,
  );
  // A retired character leaves the (nullable) column pointing at nothing renderable; fall back.
  const art = character ? avatarArtFor(character.slug) : FALLBACK_AVATAR_ART;

  return (
    <li className="flex items-center gap-4 rounded-(--radius) border border-border bg-card p-4 shadow-sm">
      <span
        className={cn(
          "flex size-14 shrink-0 items-center justify-center rounded-lg text-3xl",
          character?.imageUrl == null ? art.tileClassName : "bg-muted",
        )}
      >
        {character?.imageUrl == null ? (
          <span aria-hidden="true">{art.glyph}</span>
        ) : (
          <Image
            src={character.imageUrl}
            alt=""
            width={56}
            height={56}
            className="size-12 rounded-lg object-cover"
          />
        )}
      </span>

      <div className="flex min-w-0 flex-1 flex-col">
        <p className="truncate font-semibold text-card-foreground">
          {child.firstName}
        </p>
        <p className="text-muted-foreground text-sm">{childMeta(child, t)}</p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button
          asChild
          variant="ghost"
          size="icon"
          aria-label={t("children.edit", { name: child.firstName })}
        >
          <Link href={editHref}>
            <Pencil aria-hidden="true" />
          </Link>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("children.delete", { name: child.firstName })}
          onClick={onDeleteRequest}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}
