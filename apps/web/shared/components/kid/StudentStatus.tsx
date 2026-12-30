"use client";

import { DEFAULT_NAMESPACE } from "@kidlearn/i18n";
import { Spinner } from "@kidlearn/ui";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BigButton } from "./BigButton";

export function StudentStatus({
  tone,
  onRetry,
  back,
  children,
}: {
  /** `loading` adds a spinner; the narrated line stays, because a bare spinner means nothing to a child who cannot read. */
  tone: "status" | "loading" | "alert";
  /** A way out of a failure: a child on a tablet has no reload button to reach for. */
  onRetry?: () => void;
  /** The way off a full-screen player, which hides every other control. */
  back?: { label: string; onPress: () => void };
  children: ReactNode;
}) {
  const { t } = useTranslation(DEFAULT_NAMESPACE);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
      <span aria-hidden="true" className="text-6xl">
        🦉
      </span>
      {tone === "loading" ? <Spinner size="xl" tone="primary" /> : null}
      <p
        role={tone === "alert" ? "alert" : "status"}
        className="text-center font-display text-foreground text-xl"
      >
        {children}
      </p>
      {onRetry === undefined ? null : (
        <BigButton size="lg" onPress={onRetry}>
          {t("actions.tryAgain")}
        </BigButton>
      )}
      {back === undefined ? null : (
        <BigButton
          size="lg"
          variant={onRetry === undefined ? "primary" : "secondary"}
          icon={<ArrowLeft aria-hidden="true" />}
          onPress={back.onPress}
        >
          {back.label}
        </BigButton>
      )}
    </div>
  );
}
