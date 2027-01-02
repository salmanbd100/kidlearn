import { z } from "zod";
import { GradeLevelSchema } from "./children.js";
import { LocalizedLabelSchema } from "./dashboard.js";
import { IsoDateTimeSchema, ok } from "./envelope.js";

// The administrator surface (spec §4.3, FR-CMS-01/07).

/** The signed-in admin, as the sidebar footer and `AdminGuard` see them. */
export const AdminIdentitySchema = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
    email: z.string().email(),
  })
  .strict();

export type AdminIdentity = z.infer<typeof AdminIdentitySchema>;

export const AdminIdentityResponseSchema = ok(AdminIdentitySchema);
export type AdminIdentityResponse = z.infer<typeof AdminIdentityResponseSchema>;

/** The four numbers the admin analytics page renders (FR-CMS-07, basic tier). */
export const PlatformOverviewSchema = z
  .object({
    totalParents: z.number().int().min(0),
    totalChildren: z.number().int().min(0),
    /** Completions whose `completedAt` falls in the current local Monday-start week. */
    lessonsCompletedThisWeek: z.number().int().min(0),
    /** Distinct children with at least one session event today, locally. */
    dauToday: z.number().int().min(0),
    /** When the counters were read. */
    generatedAt: IsoDateTimeSchema,
  })
  .strict();

export type PlatformOverview = z.infer<typeof PlatformOverviewSchema>;

export const PlatformOverviewResponseSchema = ok(PlatformOverviewSchema);
export type PlatformOverviewResponse = z.infer<
  typeof PlatformOverviewResponseSchema
>;

/** Below this many children, in a class or behind one subject's figures, totals say too much about one child, and parents are told the team never sees that (NFR-SAFE-02). */
export const MIN_CHILDREN_FOR_CLASS_PROGRESS = 5;

/** One subject within one class, as totals over every child in it: no child is named (NFR-SAFE-02). */
export const ClassSubjectProgressSchema = z
  .object({
    subjectId: z.string(),
    slug: z.string(),
    name: LocalizedLabelSchema,
    /** Lessons a child in this class can open. */
    lessons: z.number().int().positive(),
    /** `true` when some children have started but too few to total; every figure below is then `null`. */
    isWithheld: z.boolean(),
    childrenStarted: z.number().int().min(0).nullable(),
    lessonsCompleted: z.number().int().min(0).nullable(),
    /** Completions ÷ (children × lessons); `null` when withheld or the class has no children. */
    percent: z.number().int().min(0).max(100).nullable(),
    /** Mean of each child's best score per lesson; `null` when withheld or before any quiz. */
    averageScore: z.number().int().min(0).max(100).nullable(),
    /** `true` when some children have a score but too few to average. */
    isAverageScoreWithheld: z.boolean(),
  })
  .strict();

export type ClassSubjectProgress = z.infer<typeof ClassSubjectProgressSchema>;

export const ClassProgressSchema = z
  .object({
    gradeLevel: GradeLevelSchema,
    /** Only children whose parent has accepted the current consent text. */
    children: z.number().int().min(0),
    /** `true` for a class with children but too few to total; `subjects` is then empty. */
    isWithheld: z.boolean(),
    /** In the curriculum's own order. */
    subjects: z.array(ClassSubjectProgressSchema),
  })
  .strict();

export type ClassProgress = z.infer<typeof ClassProgressSchema>;

export const ClassProgressReportSchema = z
  .object({
    /** Every class, Class 1 first, including the empty ones. */
    classes: z.array(ClassProgressSchema),
    generatedAt: IsoDateTimeSchema,
  })
  .strict();

export type ClassProgressReport = z.infer<typeof ClassProgressReportSchema>;

export const ClassProgressReportResponseSchema = ok(ClassProgressReportSchema);

export const AdminParentChildSchema = z
  .object({
    id: z.string(),
    firstName: z.string(),
    gradeLevel: GradeLevelSchema,
  })
  .strict();

/** One household in the admin list. A child's age, language, avatar and progress are absent by design (NFR-SAFE-02). */
export const AdminParentSchema = z
  .object({
    id: z.string(),
    name: z.string().nullable(),
    email: z.string(),
    joinedAt: IsoDateTimeSchema,
    /** `utm_source` and `utm_campaign` of the link they signed up from; `null` when it named none. */
    signUpSource: z.string().nullable(),
    signUpCampaign: z.string().nullable(),
    /** `false` until the parent accepts the current consent text; `children` is empty while it is. */
    hasCurrentConsent: z.boolean(),
    /** Counts withheld children too. */
    childCount: z.number().int().min(0),
    children: z.array(AdminParentChildSchema),
  })
  .strict();

export type AdminParent = z.infer<typeof AdminParentSchema>;

export const AdminParentPageSchema = z
  .object({
    /** Newest first. */
    parents: z.array(AdminParentSchema),
    /** Every parent matching the search, not only this page. */
    total: z.number().int().min(0),
    /** Pass as `before` for the next page; `null` on the last. */
    nextCursor: z.string().nullable(),
  })
  .strict();

export type AdminParentPage = z.infer<typeof AdminParentPageSchema>;

export const AdminParentPageResponseSchema = ok(AdminParentPageSchema);
