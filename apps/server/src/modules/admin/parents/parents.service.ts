import type { Prisma } from "@kidlearn/db";
import {
  type AdminParentPage,
  CONSENT_VERSION,
  hasCurrentConsent,
} from "@kidlearn/types";
import { prisma } from "../../../config/prisma.js";
import type { ParentListQuery } from "./parents.schema.js";

/** `hasCurrentConsent` as a filter. Consent to an older text was given on the promise that only the parent sees the child. */
const consentedParent = {
  consentGivenAt: { not: null },
  consentVersion: CONSENT_VERSION,
} as const satisfies Prisma.ParentWhereInput;

function matching(q: string | undefined): Prisma.ParentWhereInput {
  if (!q) return {};
  const contains = { contains: q, mode: "insensitive" } as const;
  return {
    OR: [
      { name: contains },
      { email: contains },
      // Gated too: a match on a withheld child would confirm that they exist.
      { ...consentedParent, children: { some: { firstName: contains } } },
    ],
  };
}

export async function listParents(
  query: ParentListQuery,
): Promise<AdminParentPage> {
  const where = matching(query.q);

  const [total, rows] = await Promise.all([
    prisma.parent.count({ where }),
    prisma.parent.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      // One extra row says whether there is a next page.
      take: query.limit + 1,
      ...(query.before ? { cursor: { id: query.before }, skip: 1 } : {}),
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        consentGivenAt: true,
        consentVersion: true,
        _count: { select: { children: true } },
        children: {
          where: { parent: { is: consentedParent } },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { id: true, firstName: true, gradeLevel: true },
        },
      },
    }),
  ]);

  const page = rows.slice(0, query.limit);

  return {
    parents: page.map((parent) => ({
      id: parent.id,
      name: parent.name,
      email: parent.email,
      joinedAt: parent.createdAt.toISOString(),
      hasCurrentConsent: hasCurrentConsent(parent),
      childCount: parent._count.children,
      children: parent.children,
    })),
    total,
    nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
  };
}
