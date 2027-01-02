const CAMPAIGN_PREFIX = "utm_";

const STORAGE_KEY = "kidlearn_campaign";

/** The `utm_*` tags of a query string, as a query string. Everything else is left out, since it may name a child. */
export function campaignTags(search: string): string {
  return new URLSearchParams(
    [...new URLSearchParams(search)].filter(([name]) =>
      name.startsWith(CAMPAIGN_PREFIX),
    ),
  ).toString();
}

/** Session storage, not a cookie: it ends with the tab, which is what `/privacy` tells parents. */
export function rememberCampaign(): void {
  const tags = campaignTags(window.location.search);
  if (!tags) return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, tags);
  } catch {
    // Storage is blocked. The visit goes unmeasured, which must not stop it.
  }
}

/** The address first: a link straight to the sign-in dialog draws it before `rememberCampaign` has run. */
export function readCampaign(): string {
  if (typeof window === "undefined") return "";
  const tags = campaignTags(window.location.search);
  if (tags) return tags;
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}
