"use client";

import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import { Button } from "@kidlearn/ui";
import { Play, Star } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { PARENT_ROUTES } from "@/features/parent/parent-redirect";
import { BigButton } from "@/shared/components/kid/BigButton";

/** The end of a lesson played without an account (FR-SITE-06). It never says this lesson's stars were kept. */
export function SampleFinished({ onTryAnother }: { onTryAnother: () => void }) {
  const { t } = useTranslation(LESSON_NAMESPACE);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center short:gap-3">
      <Star
        aria-hidden="true"
        className="size-24 fill-accent text-foreground short:size-14"
        strokeWidth={1.25}
      />
      <div className="flex max-w-md flex-col gap-3">
        <h1 className="font-display text-4xl text-foreground sm:text-5xl">
          {t("sample.title")}
        </h1>
        <p className="text-xl">{t("sample.intro")}</p>
        <p className="text-lg text-muted-foreground">{t("sample.keep")}</p>
      </div>
      <BigButton
        size="lg"
        icon={<Play aria-hidden="true" className="fill-current" />}
        onPress={onTryAnother}
      >
        {t("sample.another")}
      </BigButton>
      <Button asChild size="kid" variant="outline">
        <Link href={PARENT_ROUTES.login}>{t("sample.signIn")}</Link>
      </Button>
    </main>
  );
}
