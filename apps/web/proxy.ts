import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  isLocale,
  LOCALE_COOKIE_MAX_AGE_SECONDS,
  LOCALE_COOKIE_NAME,
} from "@/shared/lib/locale";

/** `?lang=bn`, for links in Bangla posts: most phones here are set to English, so the browser's language cannot tell. */
const LANGUAGE_PARAM = "lang";

/**
 * Basic-auth gate for the dev deployment. Caddy fronts only the API hostnames and Vercel Password
 * Protection is paid; set only in the dev project, so production returns immediately.
 * Not `NEXT_PUBLIC_`: that would inline the credential into the client bundle.
 * The comparison is not constant-time on purpose: this is a speed bump, not a boundary (dev holds no production data).
 */
const CREDENTIAL = process.env.DEV_SITE_BASIC_AUTH;

// Buffer, not btoa: btoa throws outside Latin-1, which would 500 every dev request for such a password.
const EXPECTED_AUTHORIZATION = CREDENTIAL
  ? `Basic ${Buffer.from(CREDENTIAL, "utf8").toString("base64")}`
  : undefined;

/** Turns `?lang=` into the language cookie and drops it from the address. A language the visitor already chose wins. */
function applyLinkLanguage(request: NextRequest): NextResponse {
  const language = request.nextUrl.searchParams.get(LANGUAGE_PARAM);
  // An admin preview plays in the language its link names, whatever the admin's own, so the page needs it kept.
  const isPreview = request.nextUrl.searchParams.get("preview") === "1";
  if (request.method !== "GET" || isPreview || !isLocale(language)) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.searchParams.delete(LANGUAGE_PARAM);
  const response = NextResponse.redirect(url);
  if (!isLocale(request.cookies.get(LOCALE_COOKIE_NAME)?.value)) {
    response.cookies.set(LOCALE_COOKIE_NAME, language, {
      maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
      path: "/",
      sameSite: "lax",
    });
  }
  return response;
}

export function proxy(request: NextRequest): NextResponse {
  if (
    !EXPECTED_AUTHORIZATION ||
    request.headers.get("authorization") === EXPECTED_AUTHORIZATION
  ) {
    return applyLinkLanguage(request);
  }

  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="kidlearn dev"' },
  });
}

// Assets are excluded so the browser is not re-prompted per asset; their JS/CSS is fetchable without the gate, acceptable for a speed bump.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
