# M30 — App Identity, Store Assets & Compliance

> **Estimated effort:** 4–5 hours
> **Depends on:** M28
> **Requirement IDs:** plan §12, NFR-SAFE-01..07
> **Status tracking:** update `M00-progress-tracker.md` when starting/finishing

## Goal

Everything the two stores ask for that is not code: final app identity (icon, splash, adaptive icon, names), screenshots in EN and BN, store listings, a published privacy policy, the Apple Kids Category answers, Google's Families declarations, the Data Safety form, and the IARC content rating. This is the file most likely to be underestimated and the one most likely to cause a rejection if it is rushed.

## Context & Current State

- Neither developer account exists yet (plan §12). **Start enrolment before this file's work, not after** — Apple's Developer Program ($99/year) and Google Play Console ($25 one-off) both involve identity verification that takes days, and Google adds the 12-tester/14-day closed-test rule for personal accounts created after 13 November 2023, which M32 absorbs.
- App identity from M01: `name: "KidLearn"`, `slug: "kidlearn"`, `scheme: "kidlearn"`, bundle ID and Android package `net.kidlearn.app`. **These are permanent after first submission** — this is the last moment to change them.
- The compliance shape of this app (plan §12.2):
  - **Apple Kids Category** (guidelines 1.3, 5.1.4): no third-party advertising; no third-party analytics unless it collects or transmits nothing identifiable about the child, their location or their device, and no personal or device information sent to any third party; links out and purchases only in a designated area behind a parental gate; a privacy policy. Kids Category rules keep applying to later updates even if the category is deselected. The app ships no external link, purchase or browser sheet, so the gate is not yet needed — see requirement 13 for what must exist the moment one does. The parent area is reached through `ParentCorner`'s counterpart with **no PIN** (FR-AUTH-04 retired 2026-09-09; `document/project-requirement-details.md` records the cost) — that is a product decision, not a gate this file adds (D10). The "no ads, no analytics" position must be *true*, which is what M29's observability decision determines.
  - **Guideline 4.8** — an app whose primary sign-in is a third-party social login must also offer an equivalent option that limits data to name and email, lets the user hide their email, and does not track for advertising. Sign in with Apple is the option chosen (plan §2), already implemented in M06/M07 because Google is otherwise the only sign-in.
  - **Google Play Families / Designed for Families**: target age group declaration, Data Safety form, IARC rating questionnaire, ads policy (none).
  - **Account deletion**: both stores require in-app deletion **and** a public web URL. M08 ships the in-app flow over `POST /api/parent/account/delete-request` (→ `{ confirmationToken, expiresAt }`, 15 min, single use) and `DELETE /api/parent/account`. **Web has no deletion screen and no privacy page** — the endpoints are all there is. The closest public text is the "Deleting your account and data" section of `/guide/parents` (`site` namespace, `parents.delete.*`), which explains the two-step deletion and says outright that the web page for it does not exist yet; it is not a substitute for a deletion URL. The URL is a **missing web requirement**, not mobile code: raise it as a web FR before submission (requirement 6).
- Data actually collected, which is what the declarations must say: the parent's Google/Apple account identity (email, name) for authentication; a **child's first name, age, class (Class 1–5), language and read-aloud preference**; learning progress and time. A child's first name is personal data and must be declared. M29's `notes/observability.md` states whether any third-party SDK receives anything — the Data Safety form must match it exactly.
- `document/implementation/notes/compliance-consent-deletion.md` already records the project's consent and deletion posture; read it and keep the store answers consistent with it rather than writing a second, subtly different account.
- **Public site and NFR-SAFE-07.** Web's `(site)` group (`/`, `/guide/parents`, `/guide/admins`, `/guide/engineering`, FR-SITE-01..03) is the unauthenticated public surface, and it links out to GitHub. Mobile has no homepage and never imports `@kidlearn/i18n/site`. **No student screen may link to a `(site)` route or anything else off-platform** (NFR-SAFE-07; web enforces it with `app/(student)/no-external-links.test.tsx`). A guide or policy link from a *parent* screen is an external link, so it triggers requirement 13.
- **Brand assets exist** (design.md §9.1). The square **brand avatar** — the wordmark's K and sunshine underline on a cream disc over a full-bleed sky square, everything inside the inscribed circle — is the official square logo and the source for the app icon: `document/assets/branding/general/avatar-1024.svg` / `.png` (1024×1024), the same artwork as web's `apps/web/app/icon.svg`, `favicon.ico` and `apple-icon.png`. The wordmark is `apps/web/public/logo.svg` (the `Logo` component on web) with transparent PNG exports in `general/wordmark-{ink,cream}-transparent`, and `general/og-image-1200x630` exists for link previews. `assets/branding/README.md` lists every export; keep the app icon's artwork identical to the web icons, and follow §9.1's rules (no recolouring, stretching or outlining).
- **Audience and age band (decided 2026-12-16, plan §12.2).** The product now serves **Class 1–5, ages 6–10**, on the Bangladesh NCTB curriculum, with MVP content for Class 1–3 (requirements v2.0). Apple's Kids Category takes one band: list in **6–8** at MVP, and revisit **9–11** when Class 4–5 content ships (plan §17 question 8). Google Play's target audience declares **6–8 and 9–12**. The earlier "5 and under" option, which the 3–6 audience implied, is no longer correct for any part of the app.
- **AI, as the stores will see it.** Every child-facing text, hint, image and narration clip was generated ahead of time and approved by a human admin (FR-AI-16); the weekly parent note is AI-written from aggregate figures only (FR-AI-15); no child or parent personal data reaches an AI provider (NFR-SAFE-08). The app itself calls no model and embeds no AI SDK. Store questionnaires that ask about generative AI or user-generated content get answers consistent with that, and the privacy policy names the AI providers as processors of curriculum text only (spec 45 lists them).
- Localisation: the app ships EN and BN, so listings and screenshots should exist in both. Bangladesh/Bengali is a real target market, not an afterthought.

## Detailed Requirements

1. **Final identity check.** Confirm the app name (store display name may differ from the on-device name), bundle ID and package, scheme, and version/build numbering. Set `version` in `app.config.ts` and use EAS's remote `appVersionSource` (M01's `eas.json`) so build numbers auto-increment. Decide the launch version explicitly (`1.0.0`).
2. **Icon set.** Derived from the brand avatar, not drawn afresh. A 1024×1024 master icon with no transparency and no rounded corners (both platforms apply their own masking) — `avatar-1024.png` is visually opaque but saved as RGBA, so re-export it without an alpha channel before it becomes `icon.png`; an **Android adaptive icon** (separate foreground and background layers, with the critical content inside the safe circle — a full-bleed icon will be cropped): the sky square becomes the background colour, and the disc, K and dots go on the foreground scaled down, because the avatar's disc fills about 72% of the width and the adaptive safe zone is a circle about 61% across; and a monochrome layer for Android 13+ themed icons (the K and underline alone). Test on a real launcher: adaptive icons look wrong surprisingly often.
3. **Splash screen.** `expo-splash-screen` configured through its config plugin (Expo's recommended method; the top-level `splash` key is legacy) with a background colour from `@kidlearn/tokens` and a centred mark that survives every aspect ratio. Verify on a tall phone, a short phone and a tablet — a splash that is fine on a 19.5:9 phone can crop badly on a 4:3 tablet.
4. **Screenshots.** For each required device size on both stores, in **EN and BN**: the student home, an explainer card, a lesson activity, the reward celebration, a story page, and the parent dashboard. Captured from the app on a real device or simulator at the required resolutions. **No fabricated data** — use the seeded child, and use a plausible child's first name that is not a real child's.
5. **Listings, written in both languages.** App name, subtitle/short description, full description, keywords (iOS), category (Education; Apple's Kids Category age band **6–8** at MVP — Class 1–3 — and record that the band is revisited for 9–11 when Class 4–5 ship), support URL, marketing URL if any, and the privacy policy URL. Parent-facing tone (design.md §10): clear, calm, no dark patterns, no claims about learning outcomes that are not evidenced. Copy speaks to parents of **6–10-year-olds in Class 1–5** following the NCTB curriculum (Bangla, English, Mathematics, Primary Science, Bangladesh & Global Studies), and names what MVP covers (Class 1–3). It makes **no "for pre-readers", "no reading needed", toddler or preschool claim** — the app expects a child to read, with read-aloud as support — and no claim that content is generated live by AI. Screenshots show explainer cards and readable text, not a lesson video (there is none).
6. **Privacy policy — written and published.** Must cover: what is collected (the list above), why, the legal basis, retention, that children have profiles rather than accounts, that consent is recorded, how a parent deletes everything (naming the in-app path and the web URL), third-party processors (Supabase — database; AWS — the API host in `ap-south-1` and S3 backups; Vercel — the web app and its Web Analytics, cookieless page views with child identifiers redacted from URLs (`apps/web/shared/lib/analytics.ts`) — web only, the app sends none; Cloudinary — media; Google/Apple — sign-in; Cloudflare — DNS; plus any crash reporter M29 chose — check `document/deployment/00-understand.md` for the current list), and a contact address. Published at a stable public URL on `https://kidlearn.net` — the domain already serves the web app from Vercel, though web **38 · provisioning** (the API behind it) is still in progress. `apps/web` has no privacy or delete-account route today: both pages are **web work**, and the natural home is the public `(site)` group (unauthenticated, `site` namespace) — e.g. `/privacy` and `/delete-account`. Raise them as web requirements; this file depends on them. **The policy must match reality**, not aspiration: if M29 chose a crash reporter, it is named here.
7. **Account deletion URL.** A public page describing how to delete the account, with the in-app path and a contact route for someone who has lost device access. Google requires the URL specifically; Apple requires the in-app path. The in-app path is M08's; the URL is the web page from requirement 6 and **does not exist yet** — submission blocks on it.
8. **Apple App Store Connect setup.** App record, bundle ID registration, Kids Category selection, age rating questionnaire, App Privacy ("Data Types" answers matching the collection list, with **"Data Used to Track You: No"**), Sign in with Apple capability confirmed, and the review notes: a demo Google account or a documented sign-in path, plus a note that the parent area is reached through the signed-in account and that the app contains no external links or purchases.
9. **Google Play Console setup.** App record, package registration, store listing, Data Safety form (matching the collection list and M29's decision), **Families policy declarations** and target age groups (**6–8 and 9–12**), IARC content-rating questionnaire, ads declaration (none), and the app-access instructions for the reviewer including the demo account and the same note.
10. **Reviewer access is a first-class deliverable.** Both stores need a working way in: a test Google account with a seeded child profile, and — because the app depends on a live API — `https://api.kidlearn.net` must be up during review (M31's dependency on web 38 · provisioning). Write the instructions as if for someone who has never seen the product, because that is exactly who reads them.
11. **Consistency audit.** The privacy policy, App Privacy answers, Data Safety form, in-app consent copy (M08) and `document/implementation/notes/compliance-consent-deletion.md` must all say the same thing. Read them side by side and fix the drift — an inconsistency here is what turns a routine review into a correspondence.
12. **Deliverable: a record.** `document/implementation-mobile/notes/store-submission.md` — every answer given on both consoles, the URLs, the reviewer credentials location (**not** the credentials themselves; those belong in a password manager, never in the repo), and the asset inventory. Resubmissions and the next release both need this.
13. **Apple parental gate — the only adult-verification item in the app (D10).** Kids Category requires a parental gate before any external link, purchase or browser sheet. None ships at launch, so verify the app has none — port web's `no-external-links` test to `apps/mobile` (grep student screens for `Linking.openURL`, `WebBrowser`, `<Link href="http…">` and `(site)` paths) — and record that in `notes/store-submission.md`. Build the gate only once an external link ships (a support link, the privacy policy or a `(site)` guide opened in a browser, an upgrade prompt): a simple adult-verification challenge in front of it — e.g. typing a spelled-out number such as "seven" — scoped to that single action. It has nothing to set up or remember and is not a parent-area lock.

## Technical Approach & Suggestions

```
document/implementation-mobile/notes/store-submission.md   # every answer, every URL, the asset inventory
apps/mobile/assets/icon.png                                # 1024x1024 master
apps/mobile/assets/adaptive-icon-foreground.png
apps/mobile/assets/adaptive-icon-monochrome.png
apps/mobile/assets/splash.png
apps/mobile/app.config.ts                                  # icon, splash, version, category metadata
apps/mobile/app/(student)/no-external-links.test.ts         # port of web's NFR-SAFE-07 guard
# Web work this file depends on (raise as web requirements, not built here):
#   apps/web/app/(site)/privacy/page.tsx
#   apps/web/app/(site)/delete-account/page.tsx
```

Identity and assets in `app.config.ts`, all in one place:

```ts
export default {
  expo: {
    name: "KidLearn",
    slug: "kidlearn",
    scheme: "kidlearn",
    version: "1.0.0",
    orientation: "default",
    icon: "./assets/icon.png",          // the brand avatar, flattened (no alpha)
    plugins: [
      [
        "expo-splash-screen",
        {
          image: "./assets/splash.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#FFFDF7",   // kid `--background` (brand cream) from @kidlearn/tokens
        },
      ],
    ],
    ios: {
      bundleIdentifier: "net.kidlearn.app",
      supportsTablet: true,
      usesAppleSignIn: true,
      infoPlist: {
        // No tracking, so no ATT prompt — and the absence must be true, not just declared.
        NSUserTrackingUsageDescription: undefined,
      },
    },
    android: {
      package: "net.kidlearn.app",
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon-foreground.png",
        monochromeImage: "./assets/adaptive-icon-monochrome.png",
        backgroundColor: "#36B3F5",     // brand sky — the avatar's full-bleed square
      },
    },
  },
};
```

Screenshots are least painful captured from simulators at the exact required sizes, scripted so a re-capture after a UI change is cheap:

```bash
# iOS: boot the required simulator sizes, set the language, capture.
xcrun simctl boot "iPhone 15 Pro Max"
xcrun simctl status_bar booted override --time "9:41" --batteryLevel 100
xcrun simctl io booted screenshot student-home-en.png
# Repeat with the app language switched to Bengali for the -bn set.
```

Hosting the policy in the web app keeps one deploy and one domain (`kidlearn.net`, on Vercel), and means the URL survives a mobile-only release. `(site)` is already the unauthenticated public group, so both pages belong there rather than in a new group — a reviewer and a prospective parent both need them signed out.

For the Data Safety and App Privacy answers, write the collection list once in the notes file and copy from it into both consoles. Answering the two forms independently from memory is how they end up disagreeing.

## Step-by-Step Plan

1. Enrol in both developer programmes if not already started, and note the expected verification dates. (~30 min of work, days of waiting)
2. Final identity decision: app name, bundle ID, package, launch version. Record them; they are permanent. (~20 min)
3. Produce the icon master, Android adaptive layers and monochrome layer from the brand avatar SVG; test on a real launcher and in the iOS app library. (~50 min)
4. Configure and verify the splash on a tall phone, a short phone and a tablet. (~30 min)
5. Capture screenshots for both stores' required sizes in EN and BN from the seeded content. (~60 min)
6. Write both listings in EN and BN. (~45 min)
7. Draft the privacy policy and account-deletion copy, cross-checking `notes/observability.md` and `document/implementation/notes/compliance-consent-deletion.md`; hand them to the web requirement that publishes them in `(site)`, and confirm both URLs are live on `kidlearn.net`. Port the no-external-links test. (~60 min)
8. Create the App Store Connect record: Kids Category, age rating, App Privacy answers, Sign in with Apple, reviewer notes with the demo account. (~45 min)
9. Create the Play Console record: listing, Data Safety, Families declarations, target age group, IARC questionnaire, app-access instructions. (~45 min)
10. Run the consistency audit across policy, both console forms, in-app consent copy and the existing compliance note; fix drift. (~30 min)
11. Write `notes/store-submission.md` with every answer, URL and asset; commit (credentials to the password manager, never the repo). (~30 min)

## Acceptance Criteria

- [ ] App name, bundle ID (`net.kidlearn.app`), package and launch version (`1.0.0`) are final and recorded; the scheme still matches M06's `trustedOrigins` and M07's client.
- [ ] Icon renders correctly as an iOS icon, an Android adaptive icon (content inside the safe circle) and an Android 13+ themed icon, checked on a real launcher.
- [ ] The splash renders correctly on a tall phone, a short phone and a tablet, with the token background colour.
- [ ] Screenshots exist for every required size on both stores, in EN **and** BN, captured from real seeded content with no fabricated data.
- [ ] Store listings are written in both languages, parent-facing in tone, aimed at ages 6–10 / Class 1–5, with no unevidenced learning claims and no pre-reader, preschool or live-AI claims.
- [ ] A privacy policy is **published at a public URL** and accurately describes what is collected — including a child's first name — and names every third-party processor, matching `notes/observability.md`.
- [ ] A public account-deletion page exists, and the in-app deletion path (M08) is reachable in two taps from the parent area.
- [ ] Apple: Kids Category selected in the **6–8** band (revisit noted for Class 4–5), age rating completed, App Privacy answers match the collection list, "Data Used to Track You" is **No**, Sign in with Apple is present.
- [ ] Google: Data Safety form, Families declarations, target age groups 6–8 and 9–12, and IARC rating all completed and consistent with Apple's answers.
- [ ] Reviewer instructions on both stores include a working demo account and a seeded child — a reviewer can reach every screen.
- [ ] The app contains no external link, purchase or browser sheet, enforced by a mobile port of the `no-external-links` test; no student screen links to a `(site)` route; if an external link is added, an adult-verification challenge guards it.
- [ ] The privacy policy, both console forms, the in-app consent copy and `document/implementation/notes/compliance-consent-deletion.md` all agree.
- [ ] `notes/store-submission.md` records every answer, URL and asset; no credential is committed to the repo.

## Out of Scope

- Building the web privacy and deletion pages — web requirements this file depends on.
- A PIN or parent-area lock — FR-AUTH-04 is retired (D10).
- Producing the builds and uploading them — M31.
- The closed test and the production release — M32.
- Marketing beyond the store listing: a website, social accounts, press.
- Localising the app into a third language for market reach. FR-I18N covers EN and BN.
- In-app purchases, subscriptions or ads. None exists, and their absence is what keeps the Kids Category answers simple.
