import { GRADE_LEVELS, type OpenLessonClassResponse } from "@kidlearn/types";
import { A11Y_PREF_CLASSES } from "@kidlearn/ui";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InitialOpenLessons } from "@/features/site/load-open-lessons";
import { SiteFooter } from "@/features/site/SiteFooter";
import { SiteHeader } from "@/features/site/SiteHeader";
import { SiteSessionProvider } from "@/features/site/SiteSession";
import type { SignedIn } from "@/features/site/use-signed-in";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import type { Locale } from "@/shared/lib/locale";

const navigation = vi.hoisted(() => ({ search: "", pathname: "/" }));
const router = vi.hoisted(() => ({ replace: vi.fn() }));
const session = vi.hoisted(() => ({
  current: { parent: "signedOut", admin: "signedOut" } as SignedIn,
}));
const content = vi.hoisted(() => ({ listOpenLessons: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("@/features/site/use-signed-in", () => ({
  useSignedIn: () => session.current,
}));
vi.mock("@/features/content/content-api", () => content);

const { HomeScreen } = await import("./HomeScreen");
const { LessonPicker } = await import("@/features/site/home/LessonPicker");

function subject(name: string, ...titles: string[]) {
  return {
    id: name.toLowerCase(),
    slug: name.toLowerCase(),
    name,
    sortOrder: 0,
    icon: "numbers" as const,
    palette: { primary: "#E65100" },
    mascot: null,
    lessons: titles.map((title) => ({
      id: `lesson-${title}`,
      title,
      thumbnail: null,
      thumbnailEmoji: "🥭",
    })),
  };
}

// Class 1 has a subject still to come, so Class 2 is the first complete one.
const CLASSES: OpenLessonClassResponse[] = GRADE_LEVELS.map((gradeLevel) => ({
  gradeLevel,
  subjects:
    gradeLevel === "CLASS_1"
      ? [subject("Maths", "Counting"), subject("Science")]
      : gradeLevel === "CLASS_2"
        ? [subject("Maths", "Tens and ones", "Equal groups")]
        : [],
}));

/** The page inside the frame the layout gives it. */
function renderHome(locale: Locale = "en", initial?: InitialOpenLessons) {
  return render(
    <Providers locale={locale}>
      <SiteSessionProvider>
        <SiteHeader />
        <HomeScreen lessons={<LessonPicker initial={initial} />} />
        <SiteFooter />
      </SiteSessionProvider>
    </Providers>,
  );
}

function link(name: string): HTMLElement {
  return screen.getByRole("link", { name });
}

describe("HomeScreen", () => {
  beforeEach(() => {
    resetI18nForTests();
    navigation.search = "";
    navigation.pathname = "/";
    session.current = { parent: "signedOut", admin: "signedOut" };
    router.replace.mockReset();
    content.listOpenLessons
      .mockReset()
      .mockResolvedValue({ ok: true, data: { classes: CLASSES } });
  });

  afterEach(() => {
    document.documentElement.classList.remove(A11Y_PREF_CLASSES.reducedMotion);
    window.history.replaceState(null, "", "/");
  });

  it("renders the headline and every section heading in English", () => {
    renderHome();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Schoolbook lessons, played as short games",
      }),
    ).toBeInTheDocument();
    for (const name of [
      "Which row has more marbles?",
      "Pick a class and play",
      "What happens in a lesson",
      "Parents can see how it is going",
      "Parents often ask",
      "Five minutes together tonight",
    ]) {
      expect(
        screen.getByRole("heading", { level: 2, name }),
      ).toBeInTheDocument();
    }
  });

  it("renders its headline in Bangla, and asks for the lessons in Bangla", () => {
    renderHome("bn");

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "স্কুলের পড়া, এবার ছোট ছোট খেলায়",
      }),
    ).toBeInTheDocument();
    expect(content.listOpenLessons).toHaveBeenCalledWith(
      expect.objectContaining({ language: "bn" }),
    );
  });

  it("lists the five steps of a lesson in order", () => {
    renderHome();

    const section = screen.getByRole("region", {
      name: "What happens in a lesson",
    });
    expect(
      within(section)
        .getAllByRole("heading", { level: 3 })
        .map((step) => step.textContent),
    ).toEqual([
      "1. Say hello",
      "2. Look and learn",
      "3. Play",
      "4. Answer",
      "5. Earn stars",
    ]);
  });

  describe("who is signed in", () => {
    it("sends a visitor to the lessons first, and to the sign-in dialogs", () => {
      renderHome();

      const onPage = screen
        .getAllByRole("link", { name: "Try a lesson" })
        .filter((entry) => entry.closest("header") === null);
      expect(onPage).toHaveLength(2);
      for (const entry of onPage) {
        // No path: with one, `/?class=3` would reload and lose the class.
        expect(entry).toHaveAttribute("href", "#lessons");
      }
      expect(link("Parent sign-in")).toHaveAttribute("href", "/?signin=parent");
      expect(link("Sign in")).toHaveAttribute("href", "/?signin=parent");
      expect(link("Admin sign-in")).toHaveAttribute("href", "/?signin=admin");
    });

    it("sends a signed-in family back to its lessons and dashboard", () => {
      session.current = { parent: "signedIn", admin: "signedOut" };
      renderHome();

      expect(link("Start learning")).toHaveAttribute("href", "/select-profile");
      expect(link("Parent dashboard")).toHaveAttribute("href", "/parent");
      expect(link("Open KidLearn")).toHaveAttribute("href", "/select-profile");
      expect(screen.queryByRole("link", { name: "Parent sign-in" })).toBeNull();
      expect(link("Admin sign-in")).toBeInTheDocument();
    });

    it("offers a signed-in admin the CMS", () => {
      session.current = { parent: "signedOut", admin: "signedIn" };
      renderHome();

      expect(link("Admin dashboard")).toHaveAttribute(
        "href",
        "/admin/analytics",
      );
      expect(screen.queryByRole("link", { name: "Admin sign-in" })).toBeNull();
      expect(link("Parent sign-in")).toBeInTheDocument();
    });

    it("keeps the signed-out actions while the session is unknown", () => {
      session.current = { parent: "unknown", admin: "unknown" };
      renderHome();

      expect(link("Parent sign-in")).toBeInTheDocument();
      expect(link("Admin sign-in")).toBeInTheDocument();
    });
  });

  it("links the guides and the privacy page from the footer", () => {
    renderHome();

    const footer = screen.getByRole("navigation", {
      name: "More about KidLearn",
    });
    for (const [name, href] of [
      ["Parents", "/guide/parents"],
      ["Admins", "/guide/admins"],
      ["Engineering", "/guide/engineering"],
      ["Privacy", "/privacy"],
    ] as const) {
      expect(within(footer).getByRole("link", { name })).toHaveAttribute(
        "href",
        href,
      );
    }
  });

  describe("the lesson picker", () => {
    function classButton(name: string) {
      return screen.getByRole("button", { name });
    }

    it("opens on the first class with a lesson in every subject", async () => {
      renderHome();

      expect(
        await screen.findByRole("link", { name: "Tens and ones" }),
      ).toHaveAttribute("href", "/try/lesson-Tens and ones?class=2");
      expect(classButton("Class 2")).toHaveAttribute("aria-pressed", "true");
    });

    it("opens on the class in the address", async () => {
      navigation.search = "class=1";
      renderHome();

      expect(
        await screen.findByRole("link", { name: "Counting" }),
      ).toBeInTheDocument();
      expect(classButton("Class 1")).toHaveAttribute("aria-pressed", "true");
    });

    it("changes class, keeps it in the address, and says what is still to come", async () => {
      renderHome();
      await screen.findByRole("link", { name: "Tens and ones" });

      fireEvent.click(classButton("Class 1"));

      expect(
        screen.getByRole("link", { name: "Counting" }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Tens and ones" })).toBeNull();
      expect(window.location.search).toBe("?class=1");
      const science = screen
        .getByRole("heading", { name: "Science" })
        .closest("li") as HTMLElement;
      expect(science).toHaveTextContent("Coming soon");
      expect(within(science).queryByRole("link")).toBeNull();
    });

    it("opens on the fullest class when none has a lesson in every subject", async () => {
      content.listOpenLessons.mockResolvedValue({
        ok: true,
        data: {
          classes: CLASSES.map((entry) =>
            entry.gradeLevel === "CLASS_3"
              ? {
                  ...entry,
                  subjects: [
                    subject("Maths", "Fractions"),
                    subject("Bangla", "Poems"),
                    subject("Science"),
                  ],
                }
              : entry.gradeLevel === "CLASS_2"
                ? { ...entry, subjects: [] }
                : entry,
          ),
        },
      });
      renderHome();

      await screen.findByRole("link", { name: "Fractions" });
      expect(classButton("Class 3")).toHaveAttribute("aria-pressed", "true");
    });

    it("shows the list the server sent, and asks again only for another language", async () => {
      renderHome("en", { language: "en", classes: CLASSES });

      expect(
        screen.getByRole("link", { name: "Tens and ones" }),
      ).toBeInTheDocument();
      expect(content.listOpenLessons).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Switch to বাংলা" }));
      await waitFor(() =>
        expect(content.listOpenLessons).toHaveBeenCalledWith(
          expect.objectContaining({ language: "bn" }),
        ),
      );
    });

    it("says so when the lessons cannot be fetched, and tries again", async () => {
      content.listOpenLessons.mockResolvedValueOnce({
        ok: false,
        error: { kind: "network", message: "x" },
      });
      renderHome();

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "We could not get the lessons.",
      );
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      expect(
        await screen.findByRole("link", { name: "Tens and ones" }),
      ).toBeInTheDocument();
    });
  });

  describe("the puzzle", () => {
    it("explains a wrong answer with the pairs, and lets the child try again", () => {
      renderHome();
      expect(screen.queryAllByTestId("marble-pair")).toHaveLength(0);

      fireEvent.click(screen.getByRole("button", { name: "Bottom row" }));
      expect(
        screen.getByText(/Give every marble a partner/),
      ).toBeInTheDocument();
      expect(screen.getAllByTestId("marble-pair")).toHaveLength(6);
      expect(
        screen.queryByRole("link", { name: "Play a whole lesson" }),
      ).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "The same" }));
      expect(
        screen.getByText(/Yes! Every marble has a partner/),
      ).toBeInTheDocument();
      expect(link("Play a whole lesson")).toHaveAttribute("href", "#lessons");
    });

    it("draws the pairs at once under reduced motion (NFR-A11Y-05)", async () => {
      document.documentElement.classList.add(A11Y_PREF_CLASSES.reducedMotion);
      renderHome();
      fireEvent.click(screen.getByRole("button", { name: "Top row" }));

      await waitFor(() => {
        for (const pair of screen.getAllByTestId("marble-pair")) {
          expect(pair.getAttribute("pathLength")).not.toBe("0");
          expect(pair.getAttribute("stroke-dasharray")).not.toMatch(/^0/);
        }
      });
    });
  });

  it("renders the lesson pictures and the chart settled under reduced motion (NFR-A11Y-05)", async () => {
    const undrawnStrokes = () =>
      document.querySelectorAll('ol [stroke-dasharray^="0px "]').length;
    const flatBars = () =>
      document.querySelectorAll('[style*="scaleY(0)"]').length;
    const moving = renderHome();
    expect(undrawnStrokes()).toBe(3);
    expect(flatBars()).toBe(7);
    moving.unmount();

    document.documentElement.classList.add(A11Y_PREF_CLASSES.reducedMotion);
    renderHome();
    await waitFor(() => {
      expect(undrawnStrokes()).toBe(0);
      expect(flatBars()).toBe(0);
    });
  });

  it("hides the dashboard sketch from assistive technology", () => {
    renderHome();

    expect(screen.getByTestId("dashboard-sketch")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  describe("the sign-in dialogs", () => {
    it("stay closed until asked for", () => {
      renderHome();

      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("open for a parent from ?signin=parent, and close back to the page", async () => {
      navigation.search = "signin=parent";
      renderHome();

      const dialog = await screen.findByRole("dialog", {
        name: "Parent sign-in",
      });
      expect(dialog.closest("[data-theme]")).toHaveAttribute(
        "data-theme",
        "parent",
      );
      expect(link("Continue with Google")).toHaveAttribute(
        "href",
        "http://localhost:4000/api/auth/google",
      );

      fireEvent.click(screen.getByRole("button", { name: "Close" }));
      expect(router.replace).toHaveBeenCalledWith("/", { scroll: false });
    });

    it("open for an admin from ?signin=admin, and only that one", async () => {
      navigation.search = "signin=admin";
      renderHome();

      expect(
        await screen.findByRole("dialog", { name: "kidlearn CMS" }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
    });
  });
});
