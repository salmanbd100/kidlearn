import type { GradeLevelValue } from "@kidlearn/types";
import type { ReactElement } from "react";

/** A subject's objects for each class it is taught in. */
export type ClassDrawings = Partial<
  Record<GradeLevelValue, () => ReactElement>
>;
