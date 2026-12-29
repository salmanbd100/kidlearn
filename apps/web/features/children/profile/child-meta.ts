import type { ChildProfileResponse, GradeLevelValue } from "@kidlearn/types";
import type { TFunction } from "i18next";

/** Every grade the API can return, not every grade this app's form offers. */
const GRADE_LABEL_KEYS: Record<GradeLevelValue, string> = {
  CLASS_1: "form.gradeClass1",
  CLASS_2: "form.gradeClass2",
  CLASS_3: "form.gradeClass3",
  CLASS_4: "form.gradeClass4",
  CLASS_5: "form.gradeClass5",
};

/** "Age 7 · Class 2 · English". `t` must be bound to the parent namespace. */
export function childMeta(child: ChildProfileResponse, t: TFunction): string {
  return t("children.meta", {
    age: child.age,
    grade: t(GRADE_LABEL_KEYS[child.gradeLevel]),
    language: t(
      child.preferredLanguage === "bn" ? "form.languageBn" : "form.languageEn",
    ),
  });
}
