"use client";

import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import type { Locale } from "@kidlearn/types";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StudentGuard } from "@/app/(student)/StudentGuard";
import { fetchAdminMe } from "@/features/admin/api/admin-api";
import {
  ReadAloudOverride,
  useLanguageOverride,
} from "@/features/children/active-child";
import { LessonPlayer } from "@/features/lesson/LessonPlayer";
import { StudentStatus } from "@/shared/components/kid/StudentStatus";

export function LessonPreviewGate({
  lessonId,
  previewLanguage,
}: {
  lessonId: string;
  previewLanguage: Locale;
}) {
  const { t } = useTranslation(LESSON_NAMESPACE);
  const [isAdmin, setIsAdmin] = useState<boolean>();

  useEffect(() => {
    let isCurrent = true;
    void fetchAdminMe().then((result) => {
      if (isCurrent) setIsAdmin(result.ok);
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  // An admin has no child profile to set the language, so the buttons would stay in the device's.
  useLanguageOverride(isAdmin ? previewLanguage : undefined);

  // Starting in either mode and switching would record a step the preview shouldn't have or drop one the child is owed.
  if (isAdmin === undefined) {
    return <StudentStatus tone="loading">{t("loading")}</StudentStatus>;
  }

  if (isAdmin) {
    return (
      <ReadAloudOverride isOn>
        <LessonPlayer
          lessonId={lessonId}
          mode="preview"
          previewLanguage={previewLanguage}
        />
      </ReadAloudOverride>
    );
  }

  return (
    <StudentGuard>
      <LessonPlayer lessonId={lessonId} />
    </StudentGuard>
  );
}
