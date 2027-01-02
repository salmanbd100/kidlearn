import type { BeforeSendEvent } from "@vercel/analytics/next";
import { campaignTags } from "./campaign";

const CHILD_PROFILE_PATH = /^\/parent\/children\/[^/]+/;

/**
 * NFR-SAFE-04: no child identifier may reach a third party. Dashboard URLs carry one in
 * `?child=<id>` and in `/parent/children/<id>`, so the fragment and all of the query but its `utm_*`
 * tags are dropped, and that segment is replaced by its route pattern.
 */
export function redactAnalyticsUrl(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  url.search = campaignTags(url.search);
  url.hash = "";
  url.pathname = url.pathname.replace(
    CHILD_PROFILE_PATH,
    "/parent/children/[id]",
  );
  return { ...event, url: url.toString() };
}
