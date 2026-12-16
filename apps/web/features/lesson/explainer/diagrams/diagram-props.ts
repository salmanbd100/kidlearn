import type { DiagramSpec, Locale } from "@kidlearn/types";

export interface DiagramProps<TSpec extends DiagramSpec> {
  spec: TSpec;
  locale: Locale;
  /** The accessible name, from `describeDiagram`. */
  label: string;
}
