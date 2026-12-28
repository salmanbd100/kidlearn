"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import { useTranslation } from "react-i18next";
import { useParentSession } from "@/app/(parent)/context/parent-session";
import { DeleteAccountSection } from "@/features/parent/DeleteAccountSection";

export function SettingsScreen() {
  const { t } = useTranslation(PARENT_NAMESPACE);
  const { parent, refresh } = useParentSession();

  // `ParentGuard` renders this only once the parent is known.
  if (parent === undefined) return null;

  return (
    <main className="flex max-w-xl flex-1 flex-col gap-6 py-2">
      <header className="flex flex-col gap-1">
        <h1 className="font-semibold text-2xl text-foreground">
          {t("settings.title")}
        </h1>
        <p className="wrap-anywhere text-muted-foreground text-sm">
          {t("settings.signedInAs", { email: parent.email })}
        </p>
      </header>

      <DeleteAccountSection
        email={parent.email}
        onOutcomeUnknown={() => {
          void refresh();
        }}
      />
    </main>
  );
}
