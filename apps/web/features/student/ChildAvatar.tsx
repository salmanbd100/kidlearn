import type {
  AvatarCharacterResponse,
  ChildProfileResponse,
} from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import { cva, type VariantProps } from "class-variance-authority";
import Image from "next/image";
import {
  avatarArtFor,
  FALLBACK_AVATAR_ART,
} from "@/features/children/profile/avatars";

const childAvatarVariants = cva(
  "flex shrink-0 items-center justify-center overflow-hidden",
  {
    variants: {
      size: {
        xs: "size-8 rounded-pill text-lg",
        sm: "size-16 rounded-pill text-4xl",
        // Big enough to recognise across a room.
        lg: "size-24 rounded-xl text-6xl sm:size-32 short:size-24",
      },
    },
    defaultVariants: { size: "lg" },
  },
);

const AVATAR_PX = 120;

export interface ChildAvatarProps
  extends VariantProps<typeof childAvatarVariants> {
  child: ChildProfileResponse;
  avatars: readonly AvatarCharacterResponse[];
}

/** Decorative: whatever holds it carries the child's name. */
export function ChildAvatar({ child, avatars, size }: ChildAvatarProps) {
  const character = avatars.find(
    (avatar) => avatar.id === child.avatarCharacterId,
  );
  // A retired character leaves the (nullable) column pointing at nothing renderable; fall back rather than render a hole where a child expects their face.
  const art = character ? avatarArtFor(character.slug) : FALLBACK_AVATAR_ART;
  const imageUrl = character?.imageUrl;

  return (
    <span
      className={cn(
        childAvatarVariants({ size }),
        imageUrl == null ? art.tileClassName : "bg-muted",
      )}
    >
      {imageUrl == null ? (
        <span aria-hidden="true">{art.glyph}</span>
      ) : (
        <Image
          src={imageUrl}
          alt=""
          width={AVATAR_PX}
          height={AVATAR_PX}
          className="size-full object-cover"
        />
      )}
    </span>
  );
}
