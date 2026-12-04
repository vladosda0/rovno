// The auth-aware half of the public pages' calls to action: where «Начать
// бесплатно» and «Войти» lead for the current visitor. Depends on the auth
// runtime only, so the blog and legal routes do not pull in the old landing's
// styles (BlogShellView) with it.
import type { ReactNode } from "react";
import { useRuntimeAuth } from "@/hooks/use-runtime-auth";
import { SiteCtaContext } from "./site-cta-context";
import type { SiteCta } from "./site-links";

export function useSiteCta(): SiteCta {
  const { status } = useRuntimeAuth();
  const signedIn = status === "authenticated";
  return {
    startPath: signedIn ? "/home" : "/auth/signup",
    loginPath: signedIn ? "/home" : "/auth/login",
    signedIn,
  };
}

/** Hands the visitor's CTA targets to pure public pages (the legal documents). */
export function SiteCtaProvider({ children }: { children: ReactNode }) {
  return <SiteCtaContext.Provider value={useSiteCta()}>{children}</SiteCtaContext.Provider>;
}
