import { describe, expect, it } from "vitest";
import { adminAuth } from "../config/auth.js";
import { prisma } from "../config/prisma.js";
import { describeDatabase, runAdminAccount } from "./admin-account.js";

const EMAIL = "reviewer@kidlearn.test";
const PASSWORD = "a-long-enough-password";
const NEW_PASSWORD = "a-different-long-password";
const DATABASE_URL = "postgresql://operator:db-secret@localhost:5433/kidlearn";

async function run(answers: string[]) {
  const remaining = [...answers];
  const lines: string[] = [];
  const answer = async () => {
    const next = remaining.shift();
    if (next === undefined) throw new Error("Asked more than was answered");
    return next;
  };
  const result = await runAdminAccount(
    { ask: answer, askHidden: answer, log: (line) => lines.push(line) },
    DATABASE_URL,
  );
  return { result, output: lines.join("\n"), remaining };
}

async function canSignIn(password: string): Promise<boolean> {
  try {
    await adminAuth.api.signInEmail({ body: { email: EMAIL, password } });
    return true;
  } catch {
    return false;
  }
}

const create = () => run([EMAIL, "Reviewer", PASSWORD, PASSWORD, "y"]);

describe("admin:account", () => {
  it("creates an admin who can sign in", async () => {
    const { result } = await create();

    expect(result?.isCreated).toBe(true);
    expect(await canSignIn(PASSWORD)).toBe(true);
  });

  it("resets the password of an existing admin without asking for the name", async () => {
    await create();
    const { result, remaining } = await run([
      EMAIL.toUpperCase(),
      NEW_PASSWORD,
      NEW_PASSWORD,
      "y",
    ]);

    expect(result?.isCreated).toBe(false);
    expect(result?.admin.name).toBe("Reviewer");
    expect(remaining).toEqual([]);
    expect(await canSignIn(PASSWORD)).toBe(false);
    expect(await canSignIn(NEW_PASSWORD)).toBe(true);
    expect(await prisma.adminUser.count()).toBe(1);
  });

  it("asks again after an invalid email, an empty name or a short password", async () => {
    const { result } = await run([
      "not-an-email",
      EMAIL,
      " ",
      "Reviewer",
      "short",
      PASSWORD,
      PASSWORD,
      "yes",
    ]);

    expect(result?.isCreated).toBe(true);
  });

  it.each([
    ["the passwords differ", [EMAIL, "Reviewer", PASSWORD, NEW_PASSWORD]],
    ["the operator declines", [EMAIL, "Reviewer", PASSWORD, PASSWORD, ""]],
  ])("writes nothing when %s", async (_case, answers) => {
    const { result } = await run(answers);

    expect(result).toBeNull();
    expect(await prisma.adminUser.count()).toBe(0);
    expect(await prisma.user.count()).toBe(0);
  });

  it("names the target database and never prints a password", async () => {
    const { output } = await create();

    expect(output).toContain("operator@localhost:5433/kidlearn");
    expect(output).not.toContain("db-secret");
    expect(output).not.toContain(PASSWORD);
  });

  it("keeps the Supabase project ref in the database description", () => {
    expect(
      describeDatabase(
        "postgresql://postgres.projectref:s3cret@pooler.supabase.com:6543/postgres?pgbouncer=true",
      ),
    ).toBe("postgres.projectref@pooler.supabase.com:6543/postgres");
  });
});
