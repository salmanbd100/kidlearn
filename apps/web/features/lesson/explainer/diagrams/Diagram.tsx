"use client";

import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import type { DiagramSpec, Locale } from "@kidlearn/types";
import { useTranslation } from "react-i18next";
import { describeDiagram } from "../describe-diagram";
import { BarChart } from "./BarChart";
import { FractionBar } from "./FractionBar";
import { LabelledImage } from "./LabelledImage";
import { NumberLine } from "./NumberLine";
import { TenFrame } from "./TenFrame";

/** The closed family of `DiagramSpec` kinds: a kind the schema adds without a case here fails to compile. */
export function Diagram({
  spec,
  locale,
}: {
  spec: DiagramSpec;
  locale: Locale;
}) {
  const { t } = useTranslation(LESSON_NAMESPACE);
  const label = describeDiagram(spec, locale, t);

  switch (spec.kind) {
    case "number-line":
      return <NumberLine spec={spec} locale={locale} label={label} />;
    case "ten-frame":
      return <TenFrame spec={spec} locale={locale} label={label} />;
    case "fraction-bar":
      return <FractionBar spec={spec} locale={locale} label={label} />;
    case "labelled-image":
      return <LabelledImage spec={spec} locale={locale} label={label} />;
    case "bar-chart":
      return <BarChart spec={spec} locale={locale} label={label} />;
  }
}
