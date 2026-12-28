"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useActiveChild } from "@/features/children/active-child";
import { ParentSignInGate } from "@/features/parent/ParentSignInDialog";
import { PARENT_ROUTES } from "@/features/parent/parent-redirect";
import { ProfileCard } from "@/features/student/ProfileCard";
import { StudentStatus } from "@/shared/components/kid/StudentStatus";
import { useScreenNarration } from "@/shared/hooks/use-screen-narration";

export function SelectProfileScreen() {
  const { t } = useTranslation(STUDENT_NAMESPACE);
  const router = useRouter();
  const { status, parent, profiles, avatars, isWakingUp, activate, refresh } =
    useActiveChild();
  const [pendingId, setPendingId] = useState<string | undefined>();
  const [hasFailed, setHasFailed] = useState(false);

  // Not `useReadAloud()`: a family switching back here still has the previous child active, and the
  // picker speaks for whichever child is about to choose.
  useScreenNarration(
    "selectProfile",
    profiles.some((profile) => profile.readAloud),
  );

  const redirectTo =
    status === "ready" && parent?.hasCurrentConsent === false
      ? PARENT_ROUTES.consent
      : undefined;

  useEffect(() => {
    if (redirectTo !== undefined) router.replace(redirectTo);
  }, [redirectTo, router]);

  const handleSelect = async (childId: string) => {
    if (pendingId !== undefined) return;
    setPendingId(childId);
    setHasFailed(false);

    const result = await activate(childId);
    if (result.ok) {
      // Not `replace`: coming back here is how a child switches profiles.
      router.push("/home");
      return;
    }

    setPendingId(undefined);
    setHasFailed(true);
  };

  if (status === "signedOut") return <ParentSignInGate />;

  if (status === "error" || hasFailed) {
    return (
      <StudentStatus
        tone="alert"
        onRetry={() => {
          setHasFailed(false);
          void refresh();
        }}
      >
        {t("status.error")}
      </StudentStatus>
    );
  }

  if (status !== "ready" || redirectTo !== undefined) {
    return (
      <StudentStatus tone="loading">
        {isWakingUp ? t("status.waking") : t("selectProfile.loading")}
      </StudentStatus>
    );
  }

  return (
    // Top padding clears the parent chip, which a centred title ran under on a small phone.
    <main className="flex flex-1 flex-col items-center justify-center gap-8 p-6 pt-16 short:gap-4 short:pb-4">
      <h1 className="text-center font-display text-3xl text-foreground sm:text-4xl">
        {t("selectProfile.title")}
      </h1>

      {profiles.length === 0 ? (
        // Written at the child, who is holding the tablet (design.md §10).
        <div className="flex flex-col items-center gap-3">
          <span aria-hidden="true" className="text-7xl">
            🦉
          </span>
          <p className="text-center font-display text-foreground text-xl">
            {t("selectProfile.emptyTitle")}
          </p>
          <p className="max-w-xs text-center text-lg text-muted-foreground">
            {t("selectProfile.emptyHint")}
          </p>
        </div>
      ) : (
        // Wrapping flex, not a grid: a grid's unused columns keep their width and left two children off-centre.
        // Widths match the column counts: two up on the smallest phone, three from `sm`, whatever the orientation.
        <ul className="flex w-full max-w-3xl flex-wrap justify-center gap-6">
          {profiles.map((child) => (
            <li
              key={child.id}
              className="w-[calc(50%-0.75rem)] sm:w-[calc((100%-3rem)/3)] short:w-[calc((100%-4.5rem)/4)]"
            >
              <ProfileCard
                child={child}
                avatars={avatars}
                isDisabled={pendingId !== undefined}
                onSelect={() => {
                  void handleSelect(child.id);
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
