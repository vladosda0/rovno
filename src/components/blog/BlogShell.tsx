// Shared chrome for public knowledge-base pages (the blog moved to SitePage in
// site-redesign slice 2): the auth-aware
// wrapper around BlogShellView (the markup itself, also drawn at build time by
// src/ssr/public-pages). useLandingCta stays the one auth-aware wiring of the
// CTAs.

import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { seedProjects } from "@/data/seed";
import { enterDemoSession } from "@/lib/auth-state";
import { useRuntimeAuth } from "@/hooks/use-runtime-auth";
import { useSiteCta } from "@/components/site/use-site-cta";
import { BlogShellView } from "./BlogShellView";

export function useLandingCta() {
  const navigate = useNavigate();
  const { status } = useRuntimeAuth();
  const startPath = status === "authenticated" ? "/home" : "/auth/signup";
  const demoProjectId = seedProjects[0]?.id;
  const onDemo = () => {
    if (!demoProjectId) return;
    enterDemoSession(demoProjectId);
    navigate(`/project/${demoProjectId}/dashboard`);
  };
  return { startPath, onDemo, authStatus: status };
}

/** Knowledge-base pages: new header and footer around the .rv-landing body. */
export function BlogShell({ children }: { children: ReactNode }) {
  return <BlogShellView cta={useSiteCta()}>{children}</BlogShellView>;
}
