"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import type { AvatarCharacterResponse, DashboardData } from "@kidlearn/types";
import { Button } from "@kidlearn/ui";
import { RotateCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParentSession } from "@/app/(parent)/context/parent-session";
import { ChildSwitcher } from "@/features/children/ChildSwitcher";
import { ChildOverview } from "@/features/children/dashboard/ChildOverview";
import { DashboardSummary } from "@/features/children/dashboard/DashboardSummary";
import { getDashboard } from "@/features/children/dashboard/dashboard-api";
import { listAvatars } from "@/features/parent/parent-api";
import { LoadingState } from "@/shared/components/LoadingState";

export function DashboardScreen({
  selectedChildId,
}: {
  selectedChildId: string | undefined;
}) {
  const { t } = useTranslation(PARENT_NAMESPACE);
  const { children: profiles } = useParentSession();

  const [avatars, setAvatars] = useState<AvatarCharacterResponse[]>([]);
  const [loaded, setLoaded] = useState<
    { data: DashboardData; at: Date } | undefined
  >();
  const [status, setStatus] = useState<
    "loading" | "waking" | "ready" | "error"
  >("loading");

  const child =
    profiles?.find((profile) => profile.id === selectedChildId) ??
    profiles?.[0];
  const childId = child?.id;

  useEffect(() => {
    let isCurrent = true;
    void listAvatars().then((result) => {
      if (isCurrent && result.ok) setAvatars(result.data);
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  // Guards against a slow response, or a retry's, landing after the parent has switched child.
  const loadId = useRef(0);

  const load = useCallback(() => {
    if (childId === undefined) return;

    loadId.current += 1;
    const id = loadId.current;
    setStatus("loading");
    // Cleared so switching tabs doesn't show the previous child's figures under the new name.
    setLoaded(undefined);

    void getDashboard(childId, {
      // The API sleeps on its free tier; say so rather than show a spinner that looks broken.
      onColdStart: () => {
        if (id === loadId.current) setStatus("waking");
      },
    }).then((result) => {
      if (id !== loadId.current) return;
      if (result.ok) {
        setLoaded({ data: result.data, at: new Date() });
        setStatus("ready");
        return;
      }
      setStatus("error");
    });
  }, [childId]);

  useEffect(() => {
    load();
    return () => {
      loadId.current += 1;
    };
  }, [load]);

  // The guard ensures a profile exists; this shows briefly after deleting the last one, before the redirect.
  if (profiles === undefined || child === undefined) {
    return <LoadingState label={t("children.loading")} />;
  }

  return (
    <main className="flex flex-1 flex-col gap-5 py-2">
      <ChildSwitcher
        profiles={profiles}
        selectedChildId={child.id}
        avatars={avatars}
      />

      <ChildOverview child={child} avatars={avatars} />

      {status === "error" ? (
        <div className="flex flex-col items-center gap-4 rounded-(--radius) border border-border bg-card p-6 text-center">
          <p role="alert" className="text-destructive text-sm">
            {t("errors.generic")}
          </p>
          <Button type="button" variant="outline" onClick={load}>
            <RotateCw aria-hidden="true" />
            {t("errors.retry")}
          </Button>
        </div>
      ) : loaded === undefined ? (
        <LoadingState
          label={
            status === "waking" ? t("dashboard.waking") : t("dashboard.loading")
          }
          isLabelVisible={status === "waking"}
        />
      ) : (
        <DashboardSummary
          data={loaded.data}
          childName={child.firstName}
          now={loaded.at}
        />
      )}
    </main>
  );
}
