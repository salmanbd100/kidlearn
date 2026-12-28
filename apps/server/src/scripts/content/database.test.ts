import { describe, expect, it } from "vitest";
import { assertDifferentDatabase, assertLocalDatabase } from "./database.js";

const LOCAL = "postgresql://me:hunter2@localhost:5433/kidlearn";

describe("assertLocalDatabase", () => {
  it("accepts this computer", () => {
    expect(() => assertLocalDatabase(LOCAL)).not.toThrow();
  });

  it("refuses anywhere else, without repeating the password", () => {
    const read = () =>
      assertLocalDatabase("postgresql://me:hunter2@db.example.com/kidlearn");
    expect(read).toThrow(/db\.example\.com/);
    expect(read).not.toThrow(/hunter2/);
  });
});

describe("assertDifferentDatabase", () => {
  it("sees through another spelling of the same address", () => {
    expect(() =>
      assertDifferentDatabase(
        LOCAL,
        "postgresql://other@127.0.0.1:5433/kidlearn?schema=public",
      ),
    ).toThrow(/local database itself/);
  });

  it("accepts a different database", () => {
    expect(() =>
      assertDifferentDatabase(LOCAL, "postgresql://me@db.example.com/kidlearn"),
    ).not.toThrow();
  });
});
