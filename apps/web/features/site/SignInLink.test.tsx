import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
const link = vi.hoisted(() => ({ render: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));
// jsdom has no router to watch the history of, so what the link asks of Next is what is asserted.
vi.mock("next/link", () => ({
  default: (props: Record<string, unknown>) => {
    link.render(props);
    return null;
  },
}));

const { SignInLink } = await import("./SignInLink");

describe("SignInLink", () => {
  beforeEach(() => link.render.mockReset());

  it.each([
    { pathname: "/", replace: true, scroll: false },
    { pathname: "/guide/parents", replace: false, scroll: true },
  ])(
    "from $pathname, replaces the entry: $replace, and scrolls to the top: $scroll",
    ({ pathname, replace, scroll }) => {
      navigation.pathname = pathname;
      render(<SignInLink href="/?signin=parent">Sign in</SignInLink>);

      expect(link.render).toHaveBeenCalledWith(
        expect.objectContaining({ replace, scroll }),
      );
    },
  );
});
