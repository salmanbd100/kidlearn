import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button, buttonVariants } from "./button";

/** The primitive's geometry is an accessibility contract (design.md §7, NFR-A11Y-02). */

describe("Button sizes", () => {
  it("meets the 44px parent minimum at the default size", () => {
    // `h-11` is 44px, the WCAG target-size floor for the parent dashboard.
    expect(buttonVariants({ size: "default" })).toContain("h-11");
  });

  it("meets the 48px kid floor and is pill-shaped at size=kid", () => {
    // `min-h-12` is 48px, the Student Portal floor for a control a child aged 6–10 taps.
    const classes = buttonVariants({ size: "kid" });
    expect(classes).toContain("min-h-12");
    expect(classes).toContain("min-w-12");
    expect(classes).toContain("rounded-pill");
  });

  it("is 64px at size=kidPrimary, for a child's primary action", () => {
    const classes = buttonVariants({ size: "kidPrimary" });
    expect(classes).toContain("h-16");
    expect(classes).toContain("min-w-16");
    expect(classes).toContain("rounded-pill");
  });

  it("keeps the icon-only button square at the 44px minimum", () => {
    // `size-11`, not `h-11 w-auto`: an unlabelled icon button needs a full-size target in both axes.
    expect(buttonVariants({ size: "icon" })).toContain("size-11");
  });

  it("defaults to the parent size, so a kid surface has to opt in", () => {
    expect(buttonVariants({})).toContain("h-11");
  });
});

describe("Button variants", () => {
  it("uses semantic tokens rather than raw hues", () => {
    // A variant using `bg-sky` instead of `bg-primary` would not follow the active theme.
    for (const variant of [
      "default",
      "secondary",
      "success",
      "destructive",
    ] as const) {
      expect(buttonVariants({ variant })).toMatch(
        /bg-(primary|secondary|success|destructive)/,
      );
    }
  });

  it("pairs every filled variant with its own foreground token", () => {
    // A filled background without its matching foreground gives unreadable text in one theme.
    expect(buttonVariants({ variant: "default" })).toContain(
      "text-primary-foreground",
    );
    expect(buttonVariants({ variant: "destructive" })).toContain(
      "text-destructive-foreground",
    );
  });
});

describe("Button behaviour", () => {
  it("renders a real button element by default", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("renders the child element instead when asChild is set", () => {
    // Without `asChild` a kid button would be a <button> wrapping an <a>: invalid and unfocusable.
    render(
      <Button asChild>
        <a href="/parent">Dashboard</a>
      </Button>,
    );
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("suppresses the 300ms tap delay, which a child reads as a dead button", () => {
    expect(buttonVariants({})).toContain("touch-manipulation");
  });

  it("keeps a visible focus ring for keyboard users", () => {
    expect(buttonVariants({})).toContain("focus-visible:ring-2");
  });

  it("lets a caller add classes without dropping the variant's own", () => {
    render(<Button className="w-full">Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveClass("w-full");
    expect(button).toHaveClass("h-11");
  });
});

describe("Button loading", () => {
  it("disables itself, marks itself busy and keeps its label", () => {
    render(<Button isLoading>Save</Button>);

    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button.querySelector("svg")).toBeInTheDocument();
  });

  it('takes the loading label as its name, as the visible "Saving…" it replaces once did', () => {
    render(
      <Button isLoading loadingLabel="Saving…">
        Save
      </Button>,
    );

    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
  });

  it("keeps the label laid out under the spinner, so the button does not change width", () => {
    render(<Button isLoading>Save</Button>);

    const label = screen.getByText("Save");
    expect(label).toHaveClass("opacity-0");
    expect(label).toBeVisible();
  });

  it("shows no spinner when idle", () => {
    render(<Button>Save</Button>);

    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeEnabled();
    expect(button).not.toHaveAttribute("aria-busy");
    expect(button.querySelector("svg")).not.toBeInTheDocument();
  });
});
