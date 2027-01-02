import type { Prisma } from "@kidlearn/db";
import { type AdminParentPage, hasCurrentConsent } from "@kidlearn/types";
import { prisma } from "../../../config/prisma.js";
import { consentedParent } from "../consented-parent.js";
import {
  encodeParentCursor,
  type ParentCursor,
  type ParentListQuery,
} from "./parents.schema.js";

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

/** By position, not Prisma's row `cursor`: that returns nothing once the row it names is deleted, which ends the list early. */
function joinedBefore(cursor: ParentCursor): Prisma.ParentWhereInput {
  return {
    OR: [
      { createdAt: { lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, id: { lt: cursor.id } },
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
      where: query.before
        ? { AND: [where, joinedBefore(query.before)] }
        : where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      // One extra row says whether there is a next page.
      take: query.limit + 1,
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        consentGivenAt: true,
        consentVersion: true,
        user: { select: { signUpSource: true, signUpCampaign: true } },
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
  const last = page.at(-1);

  return {
    parents: page.map((parent) => ({
      id: parent.id,
      name: parent.name,
      email: parent.email,
      joinedAt: parent.createdAt.toISOString(),
      signUpSource: parent.user.signUpSource,
      signUpCampaign: parent.user.signUpCampaign,
      hasCurrentConsent: hasCurrentConsent(parent),
      childCount: parent._count.children,
      children: parent.children,
    })),
    total,
    nextCursor:
      rows.length > query.limit && last ? encodeParentCursor(last) : null,
  };
}
