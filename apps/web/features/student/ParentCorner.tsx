"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import { cva } from "class-variance-authority";
import { CircleUserRound } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useActiveChild,
  useLanguageOverride,
} from "@/features/children/active-child";
import { STUDENT_ROUTES } from "@/features/student/student-routes";
import { KidLanguageSwitch } from "@/shared/components/kid/KidLanguageSwitch";
import { ParentAvatar } from "@/shared/components/ParentAvatar";
import {
  type Locale,
  readLocaleCookie,
  writeLocaleCookie,
} from "@/shared/lib/locale";

const PARENT_DESTINATION = "/parent/children";

/** The lesson player and story reader have their own 48px exit X and toggle in the top-right corner; this one would take those taps, so those screens hide it. */
function isFullScreenPlayer(pathname: string): boolean {
  return pathname.startsWith("/lesson/") || /^\/stories\/[^/]+$/.test(pathname);
}

const parentCornerVariants = cva(
  // Small and quiet by design, but still a legal target for the adult hand that
  // needs it (44px, design.md §7 — this is a parent control).
  "inline-flex h-11 items-center rounded-pill text-muted-foreground transition-colors touch-manipulation hover:text-foreground focus-ring",
  {
    variants: {
      appearance: {
        chip: "max-w-[45vw] gap-2 bg-card pr-4 pl-1.5 shadow-sm",
        photo: "w-11 justify-center",
      },
    },
    defaultVariants: { appearance: "photo" },
  },
);

export function ParentCorner() {
  const { t } = useTranslation(STUDENT_NAMESPACE);
  const { t: tCommon } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const { parent, child, changeChildLanguage } = useActiveChild();
  const [pickerLanguage, setPickerLanguage] = useState<Locale | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const isPicker = pathname === STUDENT_ROUTES.selectProfile;

  // The cookie, so the choice outlives a reload: the last child to play is still active here, and would win otherwise.
  useLanguageOverride(
    isPicker ? (pickerLanguage ?? readLocaleCookie()) : undefined,
  );

  // This corner outlives the screen under it, and a failure belongs to the screen it happened on.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setHasFailed(false);
  }

  /** Named on `/select-profile` (no child playing yet); the picture alone elsewhere, small and out of thumb reach, since no PIN stands behind this door. */
  const isNamed = isPicker && parent !== undefined;

  // On the picker nobody is playing yet, so a tap changes this device and no child's profile: brothers and sisters
  // can learn in different languages.
  const handleSwitch = async (language: Locale) => {
    setHasFailed(false);
    if (isPicker) {
      setPickerLanguage(language);
      writeLocaleCookie(language);
      return;
    }
    setIsSaving(true);
    setHasFailed(!(await changeChildLanguage(language)));
    setIsSaving(false);
  };

  if (isFullScreenPlayer(pathname)) return null;

  return (
    <div className="absolute top-2 right-2 z-10 flex items-center gap-2">
      {isNamed || child !== undefined ? (
        <KidLanguageSwitch
          isBusy={isSaving}
          onSwitch={(language) => void handleSwitch(language)}
        />
      ) : null}
      <button
        type="button"
        className={parentCornerVariants({
          appearance: isNamed ? "chip" : "photo",
        })}
        aria-label={t("parentCorner.label")}
        onClick={() => {
          router.push(PARENT_DESTINATION);
        }}
      >
        {parent === undefined ? (
          <CircleUserRound aria-hidden="true" className="size-8" />
        ) : (
          <ParentAvatar parent={parent} size="sm" />
        )}
        {isNamed ? (
          // Truncated, not wrapped: the chip must stay one 44px row against a long Google display name.
          <span className="truncate font-body text-base">
            {parent.name ?? t("parentCorner.chipFallback")}
          </span>
        ) : null}
      </button>
      {hasFailed ? (
        <p
          role="alert"
          className="absolute top-full right-0 mt-2 w-64 rounded-lg bg-card p-3 text-foreground text-lg shadow-md"
        >
          {tCommon("language.failed")}
        </p>
      ) : null}
    </div>
  );
}
