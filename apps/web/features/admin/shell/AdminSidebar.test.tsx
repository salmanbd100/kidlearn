import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";
import { AdminSidebar } from "./AdminSidebar";

describe("AdminSidebar", () => {
  it("renders exactly the seven CMS sections, in order", () => {
    render(<AdminSidebar pathname={ADMIN_ROUTES.analytics} />);

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Curriculum",
      "Stories",
      "Media",
      "Badges",
      "Analytics",
      "Parents",
      "Curriculum guide",
    ]);
  });

  it("points each section at its own route", () => {
    render(<AdminSidebar pathname={ADMIN_ROUTES.analytics} />);

    expect(screen.getByRole("link", { name: "Curriculum" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.curriculum,
    );
    expect(screen.getByRole("link", { name: "Stories" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.stories,
    );
    expect(
      screen.getByRole("link", { name: "Curriculum guide" }),
    ).toHaveAttribute("href", ADMIN_ROUTES.guide);
  });

  it("files the guide under its own Help heading and marks it current", () => {
    render(<AdminSidebar pathname={ADMIN_ROUTES.guide} />);

    expect(screen.getByText("Help")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Curriculum guide" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("link", { name: "Curriculum" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("marks the current section with aria-current, not colour alone", () => {
    render(<AdminSidebar pathname={ADMIN_ROUTES.curriculum} />);

    // Meaning is never carried by colour alone; the active item must be announced.
    expect(screen.getByRole("link", { name: "Curriculum" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Analytics" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("keeps a section active on its detail pages", () => {
    // Routes under a section must keep the rail lit.
    render(<AdminSidebar pathname={`${ADMIN_ROUTES.curriculum}/lesson/abc`} />);

    expect(screen.getByRole("link", { name: "Curriculum" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("does not treat a sibling route as a section match", () => {
    render(<AdminSidebar pathname="/admin/media-library" />);

    // `startsWith` without the boundary check would light up Media here.
    expect(
      screen.queryByRole("link", { current: "page" }),
    ).not.toBeInTheDocument();
  });

  it("renders the signed-in admin's footer when one is given", () => {
    render(
      <AdminSidebar
        pathname={ADMIN_ROUTES.analytics}
        footer={<span>Reviewer One</span>}
      />,
    );

    expect(screen.getByText("Reviewer One")).toBeInTheDocument();
  });
});
