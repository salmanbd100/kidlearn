const DEFAULT_TEST_DATABASE_URL =
  "postgresql://postgres:password@localhost:5432/kidlearn_test";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL?.trim() || DEFAULT_TEST_DATABASE_URL;

/** A second database beside the first, standing in for production in the `content:push` suite. */
export function pushTargetUrl(url: string): string {
  const target = new URL(url);
  target.pathname = target.pathname.replace(/_test$/, "_push_target_test");
  return target.href;
}

/** Every test truncates every table, so only a database named `*_test` is accepted, checked before any connection opens. */
export function assertIsTestDatabase(url: string): void {
  const name = new URL(url).pathname.replace(/^\//, "");
  if (!name.endsWith("_test")) {
    throw new Error(
      `Refusing to run the database suites against "${name}": the name must end in "_test".`,
    );
  }
}
