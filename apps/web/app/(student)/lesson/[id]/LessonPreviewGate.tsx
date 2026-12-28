"use client";

import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import type { Locale } from "@kidlearn/types";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StudentGuard } from "@/app/(student)/StudentGuard";
import { fetchAdminMe } from "@/features/admin/api/admin-api";
import { ReadAloudPreview } from "@/features/children/active-child";
import { LessonPlayer } from "@/features/lesson/LessonPlayer";
import { StudentStatus } from "@/shared/components/kid/StudentStatus";

export function LessonPreviewGate({
  lessonId,
  previewLanguage,
}: {
  lessonId: string;
  previewLanguage: Locale;
}) {
  const { t, i18n } = useTranslation(LESSON_NAMESPACE);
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
  // `ActiveChildProvider` puts it back when the portal unmounts.
  useEffect(() => {
    if (isAdmin && i18n.resolvedLanguage !== previewLanguage) {
      void i18n.changeLanguage(previewLanguage);
    }
  }, [isAdmin, previewLanguage, i18n]);

  // Starting in either mode and switching would record a step the preview shouldn't have or drop one the child is owed.
  if (isAdmin === undefined) {
    return <StudentStatus tone="loading">{t("loading")}</StudentStatus>;
  }

  if (isAdmin) {
    return (
      <ReadAloudPreview>
        <LessonPlayer
          lessonId={lessonId}
          isPreview
          previewLanguage={previewLanguage}
        />
      </ReadAloudPreview>
    );
  }

  return (
    <StudentGuard>
      <LessonPlayer lessonId={lessonId} />
    </StudentGuard>
  );
}
