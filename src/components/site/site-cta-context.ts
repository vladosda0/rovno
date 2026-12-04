// Who is looking at a public page, for its header and final CTA. Pure (no auth
// runtime): the build-time renderer leaves the anonymous default, the app
// wraps the legal routes in SiteCtaProvider (./use-site-cta, src/App.tsx).
import { createContext, useContext } from "react";
import { ANONYMOUS_CTA, type SiteCta } from "./site-links";

export const SiteCtaContext = createContext<SiteCta>(ANONYMOUS_CTA);

export function useSiteCtaContext(): SiteCta {
  return useContext(SiteCtaContext);
}
