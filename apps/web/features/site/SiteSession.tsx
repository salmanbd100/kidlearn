"use client";

import { createContext, type ReactNode, useContext } from "react";
import { type SignedIn, useSignedIn } from "./use-signed-in";

const SiteSessionContext = createContext<SignedIn>({
  parent: "unknown",
  admin: "unknown",
});

/** One session check for the header, the page and the footer, which all change with who is signed in. */
export function SiteSessionProvider({ children }: { children: ReactNode }) {
  return (
    <SiteSessionContext.Provider value={useSignedIn()}>
      {children}
    </SiteSessionContext.Provider>
  );
}

export function useSiteSession(): SignedIn {
  return useContext(SiteSessionContext);
}
