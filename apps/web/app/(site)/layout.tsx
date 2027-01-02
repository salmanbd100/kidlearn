import { ThemeScope } from "@kidlearn/ui";
import type { ReactNode } from "react";
import { SiteFooter } from "@/features/site/SiteFooter";
import { SiteHeader } from "@/features/site/SiteHeader";
import { SiteSessionProvider } from "@/features/site/SiteSession";

// Public and unauthenticated. Kid-themed, but not the Student Portal: it carries external links (NFR-SAFE-07).
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <ThemeScope
      theme="kid"
      className="flex min-h-dvh flex-1 flex-col bg-background text-foreground pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    >
      <SiteSessionProvider>
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </SiteSessionProvider>
    </ThemeScope>
  );
}
