import { z } from "zod";
import { LocaleSchema } from "../primitives.js";
import { IsoDateTimeSchema, ok } from "./envelope.js";

/**
 * `/api/children` — the parent's learner profiles (FR-PROF-01..07). Grades are the NCTB primary
 * classes (FR-PROF-02, requirements §12 resolution 9); the parent form offers Class 1–3 at MVP.
 */
export const GRADE_LEVELS = [
  "CLASS_1",
  "CLASS_2",
  "CLASS_3",
  "CLASS_4",
  "CLASS_5",
] as const;
export const GradeLevelSchema = z.enum(GRADE_LEVELS);
export type GradeLevelValue = z.infer<typeof GradeLevelSchema>;

/**
 * What this child has earned (FR-PROF-04, FR-GAM-06), summed from the ledger by the same rules
 * as `getRewardSummary` so the two endpoints cannot disagree.
 */
export const ChildStatsSchema = z
  .object({
    stars: z.number().int().nonnegative(),
    coins: z.number().int().nonnegative(),
    badges: z.number().int().nonnegative(),
    currentStreak: z.number().int().nonnegative(),
  })
  .strict();

/**
 * The subset of a child profile that goes over HTTP. `parentId` is absent by design (NFR-SAFE-02);
 * new model columns stay hidden until listed here.
 */
export const ChildProfileSchema = z
  .object({
    id: z.string(),
    firstName: z.string(),
    age: z.number().int(),
    gradeLevel: GradeLevelSchema,
    preferredLanguage: LocaleSchema,
    /** Narration plays as text appears (FR-PROF-08); off, the child taps the speaker instead. */
    readAloud: z.boolean(),
    avatarCharacterId: z.string().nullable(),
    createdAt: IsoDateTimeSchema,
    stats: ChildStatsSchema,
  })
  .strict();

export type ChildProfileResponse = z.infer<typeof ChildProfileSchema>;

export const ActiveChildSchema = z
  .object({ activeChildProfileId: z.string() })
  .strict();

/** An avatar a brand-new profile may wear, as listed by `GET /api/characters`. */
export const AvatarCharacterSchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    imageUrl: z.string().nullable(),
  })
  .strict();

export type AvatarCharacterResponse = z.infer<typeof AvatarCharacterSchema>;

/** A character as one particular child sees it (FR-GAM-05). */
export const CharacterUnlockSchema = AvatarCharacterSchema.extend({
  isDefault: z.boolean(),
  isUnlocked: z.boolean(),
}).strict();

export type CharacterUnlockResponse = z.infer<typeof CharacterUnlockSchema>;

/**
 * Youngest and oldest learner the platform is designed for (FR-PROF-02). Not cross-checked
 * against the class: NCTB children repeat and skip classes.
 */
export const MIN_CHILD_AGE = 6;
export const MAX_CHILD_AGE = 10;
export const MAX_CHILD_FIRST_NAME_LENGTH = 50;

export const ChildProfileCreateSchema = z
  .object({
    firstName: z.string().trim().min(1).max(MAX_CHILD_FIRST_NAME_LENGTH),
    age: z.number().int().min(MIN_CHILD_AGE).max(MAX_CHILD_AGE),
    gradeLevel: GradeLevelSchema,
    preferredLanguage: LocaleSchema,
    // Omitted, the server derives it from the class (`defaultReadAloud`). A later class change
    // never rewrites it: the parent may have chosen it (spec 43 D2).
    readAloud: z.boolean().optional(),
    // Nullable in the database so the column survives a character being retired, but required
    // here: a profile with no avatar has no valid rendering on the student home screen (FR-PROF-02).
    avatarCharacterId: z.string().min(1),
  })
  // `.strict()` rather than Zod's default key-stripping: silently discarding
  // `parentId` would make a reassignment attempt look like it succeeded.
  .strict();

export type ChildProfileCreate = z.infer<typeof ChildProfileCreateSchema>;

export const ChildProfileUpdateSchema =
  ChildProfileCreateSchema.partial().refine(
    (body) => Object.keys(body).length > 0,
    { message: "At least one field required" },
  );

export type ChildProfileUpdate = z.infer<typeof ChildProfileUpdateSchema>;

export const ChildProfileResponseSchema = ok(ChildProfileSchema);
/** Oldest profile first. */
export const ChildProfileListResponseSchema = ok(z.array(ChildProfileSchema));
export const ActiveChildResponseSchema = ok(ActiveChildSchema);
export const AvatarCharacterListResponseSchema = ok(
  z.array(AvatarCharacterSchema),
);
/** Alphabetical by name, so the picker's order is stable as characters unlock. */
export const CharacterUnlockListResponseSchema = ok(
  z.object({ characters: z.array(CharacterUnlockSchema) }).strict(),
);
