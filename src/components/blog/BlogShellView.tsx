// The pure half of BlogShell (the draft preview by link, ShareBlogDraft): the
// new site header and footer around a body in the .rv-landing look. Takes the
// calls to action as a prop.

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
