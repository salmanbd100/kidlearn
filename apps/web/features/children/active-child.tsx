"use client";

import type {
  AvatarCharacterResponse,
  ChildProfileResponse,
  Locale,
  ParentSummaryResponse,
} from "@kidlearn/types";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  activateChild,
  fetchAuthMe,
  listAvatars,
  listChildren,
  updateChild,
} from "@/features/parent/parent-api";
import {
  type ApiResult,
  onConsentRequired,
  onUnauthorized,
} from "@/shared/api/api-client";
import { readDeviceLocale } from "@/shared/lib/locale";

export type ActiveChildStatus = "loading" | "ready" | "signedOut" | "error";

export interface ActiveChildValue {
  status: ActiveChildStatus;
  /** The grown-up who owns this device; `undefined` until the session loads or while signed out. */
  parent: ParentSummaryResponse | undefined;
  profiles: ChildProfileResponse[];
  avatars: AvatarCharacterResponse[];
  /** The profile the session is scoped to, or `undefined` before one is picked. */
  child: ChildProfileResponse | undefined;
  /** True once a request has been retried — the API is asleep (NFR-PERF-04). */
  isWakingUp: boolean;
  activate: (
    childId: string,
  ) => Promise<ApiResult<{ activeChildProfileId: string }>>;
  /** Saves the active child's language on their profile (FR-I18N-02); false when it was not saved. */
  changeChildLanguage: (language: Locale) => Promise<boolean>;
  /** Reloads from the loading state, so the screen shows something is happening. */
  refresh: () => Promise<void>;
}

const ActiveChildContext = createContext<ActiveChildValue | undefined>(
  undefined,
);

export function useActiveChild(): ActiveChildValue {
  const value = useContext(ActiveChildContext);
  if (value === undefined) {
    throw new Error(
      "useActiveChild must be used inside an ActiveChildProvider",
    );
  }
  return value;
}

const ReadAloudContext = createContext<boolean | undefined>(undefined);

/**
 * Sets read-aloud where no child's profile may: an admin's lesson preview, which renders inside `ActiveChildProvider`
 * with no child or a signed-in parent's, and an open lesson, whose visitor has no profile.
 */
export function ReadAloudOverride({
  isOn,
  children,
}: {
  isOn: boolean;
  children: ReactNode;
}) {
  return (
    <ReadAloudContext.Provider value={isOn}>
      {children}
    </ReadAloudContext.Provider>
  );
}

/**
 * Whether narration should start by itself (FR-PROF-08). Admin previews — the lesson preview under
 * `ReadAloudOverride`, the editors outside the provider — keep the read-aloud behaviour the engines had
 * before the preference existed. Before a child is picked, it is on if any child on the device wants it.
 */
export function useReadAloud(): boolean {
  const override = useContext(ReadAloudContext);
  const value = useContext(ActiveChildContext);
  if (override !== undefined) return override;
  if (value === undefined) return true;
  if (value.child !== undefined) return value.child.readAloud;
  return value.profiles.some((profile) => profile.readAloud);
}

const LanguageOverrideContext = createContext<
  (language: Locale | undefined) => void
>(() => {});

/**
 * Holds the interface in a language other than the active child's: an admin's preview, or the profile picker, where
 * nobody is playing yet. It goes through the provider because a parent can be
 * signed in to the same browser: their active child's language would otherwise fight the preview's.
 */
export function useLanguageOverride(language: Locale | undefined): void {
  const setLanguageOverride = useContext(LanguageOverrideContext);
  useEffect(() => {
    setLanguageOverride(language);
    return () => setLanguageOverride(undefined);
  }, [language, setLanguageOverride]);
}

export function ActiveChildProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const [status, setStatus] = useState<ActiveChildStatus>("loading");
  const [parent, setParent] = useState<ParentSummaryResponse | undefined>();
  const [profiles, setProfiles] = useState<ChildProfileResponse[]>([]);
  const [avatars, setAvatars] = useState<AvatarCharacterResponse[]>([]);
  const [activeChildId, setActiveChildId] = useState<string | undefined>();
  const [isWakingUp, setIsWakingUp] = useState(false);
  const [languageOverride, setLanguageOverride] = useState<
    Locale | undefined
  >();

  // Guards against a response from an unmounted provider writing state, and
  // against a slow first load overwriting a faster refresh.
  const loadId = useRef(0);
  const statusRef = useRef(status);
  statusRef.current = status;
  const isLoadingRef = useRef(false);

  const load = useCallback(async () => {
    loadId.current += 1;
    const id = loadId.current;
    isLoadingRef.current = true;

    // In parallel: all three need only `requireParent`, so none waits on another.
    const [me, list, characters] = await Promise.all([
      fetchAuthMe(),
      listChildren({ onColdStart: () => setIsWakingUp(true) }),
      listAvatars(),
    ]);

    if (id !== loadId.current) return;
    isLoadingRef.current = false;
    setIsWakingUp(false);

    if (!me.ok) {
      // A 401 is the ordinary signed-out case, not a failure to report: the
      // grown-up has to sign in before anyone can play.
      setParent(undefined);
      setStatus(me.error.code === "UNAUTHORIZED" ? "signedOut" : "error");
      return;
    }

    setParent(me.data.parent);

    if (!list.ok) {
      // Unlike the parent dashboard, this list *is* the screen — there is no
      // useful student surface without it.
      setStatus("error");
      return;
    }

    setProfiles(list.data);
    setAvatars(characters.ok ? characters.data : []);
    setActiveChildId(me.data.activeChildProfileId ?? undefined);
    setStatus("ready");
  }, []);

  const refresh = useCallback(async () => {
    setStatus("loading");
    await load();
  }, [load]);

  useEffect(() => {
    void load();
    return () => {
      // Any in-flight response now belongs to a previous generation.
      loadId.current += 1;
    };
  }, [load]);

  // A 401 on any later request means the session may be gone; see the parent
  // session for why this re-reads rather than assumes.
  useEffect(
    () =>
      onUnauthorized(() => {
        if (statusRef.current === "ready" && !isLoadingRef.current) {
          void load();
        }
      }),
    [load],
  );

  // The 403 is the server's verdict, so no re-read: marking the parent is enough for the guards to send them to consent.
  useEffect(
    () =>
      onConsentRequired(() => {
        setParent((current) =>
          current === undefined
            ? current
            : { ...current, hasCurrentConsent: false },
        );
      }),
    [],
  );

  const activate = useCallback(async (childId: string) => {
    const result = await activateChild(childId);
    if (result.ok) setActiveChildId(result.data.activeChildProfileId);
    return result;
  }, []);

  const child = useMemo(
    () =>
      activeChildId === undefined
        ? undefined
        : profiles.find((profile) => profile.id === activeChildId),
    [profiles, activeChildId],
  );

  const childId = child?.id;
  const changeChildLanguage = useCallback(
    async (preferredLanguage: Locale) => {
      if (childId === undefined) return false;
      const result = await updateChild(childId, { preferredLanguage });
      if (!result.ok) return false;
      setProfiles((current) =>
        current.map((profile) =>
          profile.id === childId ? { ...profile, preferredLanguage } : profile,
        ),
      );
      return true;
    },
    [childId],
  );

  /** The child's own language wins over the device cookie, and an override (a preview, the profile picker) over both. */
  const language = languageOverride ?? child?.preferredLanguage;
  useEffect(() => {
    if (language !== undefined && i18n.resolvedLanguage !== language) {
      void i18n.changeLanguage(language);
    }
  }, [language, i18n]);

  // The root i18n instance outlives this provider, so leaving the portal would carry the child's language into the dashboard.
  // A ref: `useTranslation` returns a new `i18n` per language change, which as a dependency would undo each switch.
  const i18nRef = useRef(i18n);
  i18nRef.current = i18n;
  useEffect(
    () => () => {
      void i18nRef.current.changeLanguage(readDeviceLocale());
    },
    [],
  );

  const value = useMemo<ActiveChildValue>(
    () => ({
      status,
      parent,
      profiles,
      avatars,
      child,
      isWakingUp,
      activate,
      changeChildLanguage,
      refresh,
    }),
    [
      status,
      parent,
      profiles,
      avatars,
      child,
      isWakingUp,
      activate,
      changeChildLanguage,
      refresh,
    ],
  );

  return (
    <ActiveChildContext.Provider value={value}>
      <LanguageOverrideContext.Provider value={setLanguageOverride}>
        {children}
      </LanguageOverrideContext.Provider>
    </ActiveChildContext.Provider>
  );
}
