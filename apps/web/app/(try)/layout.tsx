import { ThemeScope } from "@kidlearn/ui";
import type { ReactNode } from "react";
import { TapSounds } from "@/shared/components/SoundEffects";

// A lesson without an account (FR-SITE-06). Apart from `(student)`, whose provider asks for a session, and from
// `(site)`, whose footer links elsewhere: whoever holds the tablet here is a child.
export default function TryLayout({ children }: { children: ReactNode }) {
  return (
    <ThemeScope
      theme="kid"
      className="relative flex min-h-dvh flex-1 flex-col bg-background text-foreground pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    >
      <TapSounds>{children}</TapSounds>
    </ThemeScope>
  );
}
