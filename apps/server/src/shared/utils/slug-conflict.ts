import { Prisma } from "@kidlearn/db";
import { ApiError } from "../errors/errors.js";

/** Foreign keys the CMS sends by id, and what to tell an admin whose linked row was deleted in the meantime. */
const MISSING_LINKS = {
  quizId:
    "The linked quiz no longer exists. Clear its id or enter another, then save again.",
  activityId:
    "The linked activity no longer exists. Clear its id or enter another, then save again.",
  mascotAssetId:
    "The chosen picture is no longer in the media library. Pick it again.",
  iconAssetId:
    "The chosen picture is no longer in the media library. Pick it again.",
} as const;

/** Turns the constraint failures an admin can cause while saving content into a 409 they can act on. */
export async function asContentConflict<T>(
  model: string,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (isQuizLinkConflict(error)) {
      throw ApiError.conflict("That quiz is already linked to another lesson", {
        code: "QUIZ_IN_USE",
      });
    }
    if (isSlugConflict(error)) {
      throw ApiError.conflict(`A ${model} with that slug already exists`, {
        code: "DUPLICATE_SLUG",
      });
    }
    const missingLink = missingLinkMessage(error);
    if (missingLink !== undefined) {
      throw ApiError.conflict(missingLink, { code: "LINK_NOT_FOUND" });
    }
    throw error;
  }
}

/** The key naming the column differs between Prisma versions, so the whole of `meta` is searched. */
function missingLinkMessage(error: unknown): string | undefined {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== "P2003"
  ) {
    return undefined;
  }
  const meta = JSON.stringify(error.meta ?? {});
  return Object.entries(MISSING_LINKS).find(([column]) =>
    meta.includes(`_${column}_`),
  )?.[1];
}

export function isSlugConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

/** `Lesson.quizId` is unique too; a bare `P2002` cannot tell them apart, so the violated columns in `meta` are read. */
function isQuizLinkConflict(error: unknown): boolean {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== "P2002"
  ) {
    return false;
  }
  const target = error.meta?.target;
  return Array.isArray(target)
    ? target.includes("quizId")
    : typeof target === "string" && target.includes("quizId");
}
