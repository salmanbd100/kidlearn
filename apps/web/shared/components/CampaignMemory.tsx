"use client";

import { useEffect } from "react";
import { rememberCampaign } from "@/shared/lib/campaign";

/** In the root layout: a post may link to any page, and the tags leave the address on the first click. */
export function CampaignMemory() {
  useEffect(rememberCampaign, []);
  return null;
}
