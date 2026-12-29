import type { SubjectIcon } from "@kidlearn/types";
import type { GradeLevel } from "@prisma/client";

/**
 * The NCTB subjects and KidLearn's own General Knowledge, with their classes (FR-CURR-01) and the starter topics for
 * Class 1–3 (FR-CURR-02).
 */

export interface TopicSeed {
  slug: string;
  en: string;
  bn: string;
  gradeLevels: GradeLevel[];
}

export interface SubjectSeed {
  slug: string;
  en: string;
  bn: string;
  /** A `SUBJECT_ICONS` key. */
  icon: SubjectIcon;
  palette: { primary: string; secondary: string };
  /** A class added here needs a card drawn and a line in `TAUGHT_IN`, `apps/web/features/content/subject-art/SubjectArt.test.tsx`. */
  gradeLevels: GradeLevel[];
  topics: TopicSeed[];
}

const CLASS_1_TO_5: GradeLevel[] = [
  "CLASS_1",
  "CLASS_2",
  "CLASS_3",
  "CLASS_4",
  "CLASS_5",
];
const CLASS_3_TO_5: GradeLevel[] = ["CLASS_3", "CLASS_4", "CLASS_5"];

const CLASS_1_TO_3: GradeLevel[] = ["CLASS_1", "CLASS_2", "CLASS_3"];
const CLASS_2_AND_3: GradeLevel[] = ["CLASS_2", "CLASS_3"];
const CLASS_3: GradeLevel[] = ["CLASS_3"];

/**
 * Topics mirror `document/content-authoring-playbook.md` §3 — same slugs, names and classes, so its lesson plan lands on
 * seeded rows. They group NCTB chapters rather than quote them: check each name against the class's current textbook
 * before publishing lessons under it. Class 4–5 topics are Phase 2 data (FR-CURR-03).
 */
export const SUBJECTS: SubjectSeed[] = [
  {
    slug: "bangla",
    en: "Bangla",
    bn: "বাংলা",
    icon: "bangla",
    palette: { primary: "#2E7D32", secondary: "#A5D6A7" },
    gradeLevels: CLASS_1_TO_5,
    topics: [
      {
        slug: "bangla-letters",
        en: "Letters and vowel signs",
        bn: "বর্ণ ও কার-চিহ্ন",
        gradeLevels: CLASS_1_TO_3,
      },
      {
        slug: "bangla-words",
        en: "Words and meanings",
        bn: "শব্দ ও অর্থ",
        gradeLevels: CLASS_1_TO_3,
      },
      {
        slug: "bangla-reading",
        en: "Reading and understanding",
        bn: "পড়ি ও বুঝি",
        gradeLevels: CLASS_1_TO_3,
      },
    ],
  },
  {
    slug: "english",
    en: "English",
    bn: "ইংরেজি",
    icon: "english",
    palette: { primary: "#0277BD", secondary: "#80DEEA" },
    gradeLevels: CLASS_1_TO_5,
    topics: [
      {
        slug: "english-letters-sounds",
        en: "Letters and sounds",
        bn: "বর্ণ ও ধ্বনি",
        gradeLevels: CLASS_1_TO_3,
      },
      {
        slug: "english-words",
        en: "Words",
        bn: "শব্দ",
        gradeLevels: CLASS_1_TO_3,
      },
      {
        slug: "english-sentences",
        en: "Sentences",
        bn: "বাক্য",
        gradeLevels: CLASS_1_TO_3,
      },
    ],
  },
  {
    slug: "mathematics",
    en: "Mathematics",
    bn: "গণিত",
    icon: "numbers",
    palette: { primary: "#E65100", secondary: "#FFCC80" },
    gradeLevels: CLASS_1_TO_5,
    topics: [
      {
        slug: "math-numbers",
        en: "Numbers",
        bn: "সংখ্যা",
        gradeLevels: CLASS_1_TO_3,
      },
      {
        slug: "math-add-subtract",
        en: "Addition and subtraction",
        bn: "যোগ ও বিয়োগ",
        gradeLevels: CLASS_1_TO_3,
      },
      {
        slug: "math-multiply-divide",
        en: "Multiplication and division",
        bn: "গুণ ও ভাগ",
        gradeLevels: CLASS_2_AND_3,
      },
      {
        slug: "math-shapes-measure",
        en: "Shapes and measurement",
        bn: "আকৃতি ও পরিমাপ",
        gradeLevels: CLASS_1_TO_3,
      },
    ],
  },
  {
    slug: "science",
    en: "Primary Science",
    bn: "প্রাথমিক বিজ্ঞান",
    icon: "science",
    palette: { primary: "#6A1B9A", secondary: "#CE93D8" },
    gradeLevels: CLASS_3_TO_5,
    topics: [
      {
        slug: "science-living-things",
        en: "Living and non-living things",
        bn: "জীব ও জড়",
        gradeLevels: CLASS_3,
      },
      {
        slug: "science-plants",
        en: "Plants",
        bn: "উদ্ভিদ",
        gradeLevels: CLASS_3,
      },
      {
        slug: "science-health",
        en: "Food, water and health",
        bn: "খাদ্য, পানি ও স্বাস্থ্য",
        gradeLevels: CLASS_3,
      },
    ],
  },
  {
    slug: "bangladesh-global-studies",
    en: "Bangladesh & Global Studies",
    bn: "বাংলাদেশ ও বিশ্বপরিচয়",
    icon: "globe",
    palette: { primary: "#C62828", secondary: "#FFAB91" },
    gradeLevels: CLASS_3_TO_5,
    topics: [
      {
        slug: "bgs-family",
        en: "Me and my family",
        bn: "আমি ও আমার পরিবার",
        gradeLevels: CLASS_3,
      },
      {
        slug: "bgs-school",
        en: "Our school and its rules",
        bn: "আমাদের বিদ্যালয়",
        gradeLevels: CLASS_3,
      },
      {
        slug: "bgs-our-country",
        en: "Our country",
        bn: "আমাদের দেশ",
        gradeLevels: CLASS_3,
      },
    ],
  },
  {
    // Not an NCTB subject: KidLearn's own, so it has no textbook chapters to match.
    slug: "general-knowledge",
    en: "General Knowledge",
    bn: "সাধারণ জ্ঞান",
    icon: "idea",
    palette: { primary: "#F9A825", secondary: "#FFF59D" },
    gradeLevels: CLASS_1_TO_5,
    topics: [
      {
        slug: "gk-around-us",
        en: "Things around us",
        bn: "আমাদের চারপাশ",
        gradeLevels: CLASS_1_TO_3,
      },
      {
        slug: "gk-animals-birds",
        en: "Animals and birds",
        bn: "পশুপাখি",
        gradeLevels: CLASS_1_TO_3,
      },
      {
        slug: "gk-bangladesh",
        en: "Know Bangladesh",
        bn: "বাংলাদেশকে জানি",
        gradeLevels: CLASS_1_TO_3,
      },
      {
        slug: "gk-our-world",
        en: "Our world",
        bn: "আমাদের পৃথিবী",
        gradeLevels: CLASS_2_AND_3,
      },
    ],
  },
];

/** Archived, never deleted: lessons and the reward ledger may still reference them (spec 42 D8). */
export const RETIRED_SUBJECT_SLUGS = ["language", "social-skills"];
export const RETIRED_BADGE_SLUGS = ["alphabet-hero", "animal-expert"];
