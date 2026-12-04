// The draft preview behind a review link (pages/share/ShareBlogDraft) only:
// the auth-aware wrapper around BlogShellView. Public blog and knowledge-base
// pages use SitePage since site-redesign slice 2.

import type { ReactNode } from "react";
import { useSiteCta } from "@/components/site/use-site-cta";
import { BlogShellView } from "./BlogShellView";

/** Draft preview: new header and footer around the .rv-landing body. */
export function BlogShell({ children }: { children: ReactNode }) {
  return <BlogShellView cta={useSiteCta()}>{children}</BlogShellView>;
}
