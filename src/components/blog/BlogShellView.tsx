// The pure half of BlogShell: the new site header and footer (site-redesign
// 1.5) around a body that keeps the .rv-landing look until slice 2. Takes the
// calls to action as a prop, so the build-time renderer (src/ssr/public-pages)
// can draw it for an anonymous visitor without the auth runtime.

import type { ReactNode } from "react";
import { SiteChrome } from "@/components/site/SiteChrome";
import { ANONYMOUS_CTA, type SiteCta } from "@/components/site/site-links";
import "@/components/landing/landing.css";
import "./blog.css";

export function BlogShellView({ cta = ANONYMOUS_CTA, children }: { cta?: SiteCta; children: ReactNode }) {
  return (
    <SiteChrome cta={cta}>
      <div className="rv-landing">{children}</div>
    </SiteChrome>
  );
}
