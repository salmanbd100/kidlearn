import type { ParentSummaryResponse } from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import {
  isOnboardingPath,
  PARENT_ROUTES,
  resolveParentRedirect,
} from "./parent-redirect";

function parent(
  overrides: Partial<ParentSummaryResponse> = {},
): ParentSummaryResponse {
  return {
    id: "parent_1",
    email: "parent@example.com",
    name: "Parent One",
    avatarUrl: null,
    consentGivenAt: "2026-06-01T00:00:00.000Z",
    hasCurrentConsent: true,
    ...overrides,
  };
}

const ALL_PATHS = [
  PARENT_ROUTES.consent,
  PARENT_ROUTES.firstChild,
  PARENT_ROUTES.dashboard,
  PARENT_ROUTES.children,
  "/parent/children/new",
  "/parent/children/abc/edit",
] as const;

describe("resolveParentRedirect — signed out", () => {
  const signedOut = { parent: undefined, childCount: undefined };

  it("sends every other parent path to the homepage sign-in dialog, including the onboarding steps", () => {
    for (const path of ALL_PATHS) {
      expect(resolveParentRedirect(signedOut, path)).toBe("/?signin=parent");
    }
  });
});

describe("resolveParentRedirect — consent missing", () => {
  const noConsent = {
    parent: parent({ consentGivenAt: null, hasCurrentConsent: false }),
    childCount: 0,
  };

  it("lets the consent screen render", () => {
    expect(
      resolveParentRedirect(noConsent, PARENT_ROUTES.consent),
    ).toBeUndefined();
  });

  it("sends every other path to consent — no profile UI is reachable first", () => {
    for (const path of ALL_PATHS.filter((p) => p !== PARENT_ROUTES.consent)) {
      expect(resolveParentRedirect(noConsent, path)).toBe(
        PARENT_ROUTES.consent,
      );
    }
  });

  it("is checked before the profile form, so consent is never asked for second", () => {
    // A parent with neither goes to consent, not to the profile form: creating a
    // child profile on an account nobody has agreed to open is the wrong order.
    const neither = {
      parent: parent({ consentGivenAt: null, hasCurrentConsent: false }),
      childCount: 0,
    };
    expect(resolveParentRedirect(neither, PARENT_ROUTES.firstChild)).toBe(
      PARENT_ROUTES.consent,
    );
  });
});

describe("resolveParentRedirect — consent to an older text", () => {
  const outdated = {
    parent: parent({ hasCurrentConsent: false }),
    childCount: 2,
  };

  it("sends a fully onboarded parent back to consent once the version moves on", () => {
    // `consentGivenAt` still holds the old acceptance, so a null check alone would let them through.
    for (const path of ALL_PATHS.filter((p) => p !== PARENT_ROUTES.consent)) {
      expect(resolveParentRedirect(outdated, path)).toBe(PARENT_ROUTES.consent);
    }
  });

  it("lets the consent screen render so the new text can be accepted", () => {
    expect(
      resolveParentRedirect(outdated, PARENT_ROUTES.consent),
    ).toBeUndefined();
  });
});

describe("resolveParentRedirect — no profiles yet", () => {
  const noChildren = { parent: parent(), childCount: 0 };

  it("lets the first-profile form render", () => {
    expect(
      resolveParentRedirect(noChildren, PARENT_ROUTES.firstChild),
    ).toBeUndefined();
  });

  it("sends the profile list to the first-profile form", () => {
    expect(resolveParentRedirect(noChildren, PARENT_ROUTES.children)).toBe(
      PARENT_ROUTES.firstChild,
    );
  });
});

describe("resolveParentRedirect — fully onboarded", () => {
  const onboarded = { parent: parent(), childCount: 2 };

  it("renders the dashboard, the profile list and everything under it", () => {
    expect(
      resolveParentRedirect(onboarded, PARENT_ROUTES.dashboard),
    ).toBeUndefined();
    expect(
      resolveParentRedirect(onboarded, PARENT_ROUTES.children),
    ).toBeUndefined();
    expect(
      resolveParentRedirect(onboarded, "/parent/children/new"),
    ).toBeUndefined();
    expect(
      resolveParentRedirect(onboarded, "/parent/children/abc/edit"),
    ).toBeUndefined();
  });

  it("sends a finished step forward instead of showing it again", () => {
    for (const path of [PARENT_ROUTES.consent, PARENT_ROUTES.firstChild]) {
      // The dashboard, not the profile list: a returning parent wants to see how their child is doing.
      expect(resolveParentRedirect(onboarded, path)).toBe(
        PARENT_ROUTES.dashboard,
      );
    }
  });
});

describe("resolveParentRedirect — settings", () => {
  it("opens for any signed-in parent, so erasure never waits on consent or a child profile", () => {
    const sessions = [
      { parent: parent({ hasCurrentConsent: false }), childCount: 0 },
      { parent: parent({ hasCurrentConsent: false }), childCount: 2 },
      { parent: parent(), childCount: 0 },
      { parent: parent(), childCount: 2 },
    ];
    for (const session of sessions) {
      expect(
        resolveParentRedirect(session, PARENT_ROUTES.settings),
      ).toBeUndefined();
    }
  });

  it("still needs a signed-in parent", () => {
    expect(
      resolveParentRedirect(
        { parent: undefined, childCount: undefined },
        PARENT_ROUTES.settings,
      ),
    ).toBe(PARENT_ROUTES.login);
  });
});

describe("resolveParentRedirect — profiles not loaded yet", () => {
  it("renders rather than guessing that there are none", () => {
    // Guessing "no children" would bounce every returning parent through the
    // onboarding form for as long as the request took.
    const loading = { parent: parent(), childCount: undefined };
    expect(
      resolveParentRedirect(loading, PARENT_ROUTES.children),
    ).toBeUndefined();
  });
});

describe("onboarding paths", () => {
  it("names the two first-run steps and nothing past them", () => {
    expect(isOnboardingPath(PARENT_ROUTES.consent)).toBe(true);
    expect(isOnboardingPath(PARENT_ROUTES.firstChild)).toBe(true);
    expect(isOnboardingPath(PARENT_ROUTES.dashboard)).toBe(false);
    expect(isOnboardingPath(PARENT_ROUTES.children)).toBe(false);
    expect(isOnboardingPath("/parent/children/new")).toBe(false);
  });
});
