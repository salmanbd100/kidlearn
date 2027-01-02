"use client";

import { ShieldCheck } from "lucide-react";
import { ExternalLink } from "@/features/site/ExternalLink";
import { GuideFacts } from "@/features/site/guide/GuideFacts";
import {
  GuideLayout,
  type GuideSection,
} from "@/features/site/guide/GuideLayout";
import { GuideText } from "@/features/site/guide/GuideText";
import { CREATOR_CONTACT_URL } from "@/features/site/site-routes";
import { useSiteTranslation } from "@/features/site/use-site-translation";

function facts(group: string, keys: readonly string[]) {
  return (
    <GuideFacts
      items={keys.map((key) => ({
        termKey: `privacy.${group}.${key}.term`,
        detailKey: `privacy.${group}.${key}.detail`,
      }))}
    />
  );
}

function ContactLink() {
  const { t } = useSiteTranslation();
  return (
    <ExternalLink href={CREATOR_CONTACT_URL}>
      {t("privacy.contact.link")}
    </ExternalLink>
  );
}

// Every sentence states what the software does today: a change to what is stored, to a service or to the backup rule changes this copy.
export const PRIVACY_SECTIONS: readonly GuideSection[] = [
  {
    id: "what-we-keep",
    titleKey: "privacy.keep.title",
    content: facts("keep", ["child", "learning", "parent", "signIn", "trying"]),
  },
  {
    id: "why-we-keep-it",
    titleKey: "privacy.why.title",
    content: (
      <>
        <GuideText i18nKey="privacy.why.p1" />
        <GuideText i18nKey="privacy.why.p2" />
      </>
    ),
  },
  {
    id: "who-can-see-it",
    titleKey: "privacy.who.title",
    content: (
      <>
        <GuideText i18nKey="privacy.who.p1" />
        <GuideText i18nKey="privacy.who.p2" />
      </>
    ),
  },
  {
    id: "services",
    titleKey: "privacy.services.title",
    content: (
      <>
        <GuideText i18nKey="privacy.services.intro" />
        {facts("services", ["google", "hosting", "media", "visits"])}
      </>
    ),
  },
  {
    id: "cookies",
    titleKey: "privacy.cookies.title",
    content: (
      <>
        <GuideText i18nKey="privacy.cookies.p1" />
        <GuideText i18nKey="privacy.cookies.p2" />
      </>
    ),
  },
  {
    id: "deleting",
    titleKey: "privacy.delete.title",
    content: (
      <>
        <GuideText i18nKey="privacy.delete.p1" />
        <GuideText i18nKey="privacy.delete.p2" />
      </>
    ),
  },
  {
    id: "changes-and-contact",
    titleKey: "privacy.contact.title",
    content: (
      <>
        <GuideText i18nKey="privacy.contact.p1" />
        <GuideText i18nKey="privacy.contact.p2" />
        <p>
          <ContactLink />
        </p>
      </>
    ),
  },
];

export function PrivacyScreen() {
  return (
    <GuideLayout
      tone="sunshine"
      Icon={ShieldCheck}
      noteKey="privacy.updated"
      titleKey="privacy.title"
      leadKey="privacy.lead"
      sections={PRIVACY_SECTIONS}
    />
  );
}
