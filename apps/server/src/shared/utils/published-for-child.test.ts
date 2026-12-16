import type { ChildProfile, ContentStatus } from "@kidlearn/db";
import { describe, expect, it } from "vitest";
import {
  isPublished,
  publishedForChild,
  publishedOnly,
  publishedRelation,
} from "./published-for-child.js";

function child(gradeLevel: ChildProfile["gradeLevel"]): ChildProfile {
  return {
    id: "child_1",
    firstName: "Ava",
    age: 7,
    gradeLevel,
    preferredLanguage: "en",
    readAloud: true,
    avatarCharacterId: null,
    parentId: "parent_1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  };
}

describe("publishedForChild", () => {
  it("restricts to published content tagged for the child's own grade", () => {
    expect(publishedForChild(child("CLASS_2"))).toEqual({
      status: "published",
      gradeLevels: { has: "CLASS_2" },
    });
  });

  it("tracks the grade of whichever child is asking", () => {
    expect(publishedForChild(child("CLASS_3")).gradeLevels.has).toBe("CLASS_3");
  });

  it("never widens beyond published, whatever the grade", () => {
    for (const grade of ["CLASS_2", "CLASS_1", "CLASS_3"] as const) {
      expect(publishedForChild(child(grade)).status).toBe("published");
    }
  });
});

describe("publishedOnly", () => {
  it("restricts to published content without a grade condition", () => {
    expect(publishedOnly).toEqual({ status: "published" });
  });
});

describe("publishedRelation", () => {
  it("wraps the status gate as a to-one relation filter", () => {
    // Prisma cannot filter an `include`, so a relation's own status belongs in `where`.
    expect(publishedRelation).toEqual({ is: { status: "published" } });
  });
});

describe("isPublished", () => {
  const HIDDEN: ContentStatus[] = [
    "draft",
    "in_review",
    "approved",
    "rejected",
    "archived",
  ];

  it("accepts a published row", () => {
    expect(isPublished({ status: "published" })).toBe(true);
  });

  it.each(HIDDEN)("rejects a row in %s", (status) => {
    // `approved` has cleared review but is not published, so a child still may not see it.
    expect(isPublished({ status })).toBe(false);
  });

  it("treats an absent row as not published, so a missing relation fails closed", () => {
    expect(isPublished(null)).toBe(false);
    expect(isPublished(undefined)).toBe(false);
  });
});
