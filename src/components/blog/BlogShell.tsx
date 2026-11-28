// Shared chrome for public blog and knowledge-base pages: the auth-aware
// wrapper around BlogShellView (the markup itself, also drawn at build time by
// src/ssr/public-pages). useLandingCta stays the one auth-aware wiring of the
// CTAs.

import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { seedProjects } from "@/data/seed";
import { enterDemoSession } from "@/lib/auth-state";
import { useRuntimeAuth } from "@/hooks/use-runtime-auth";
import type { SiteCta } from "@/components/site/site-links";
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

export function BlogShell({ children }: { children: ReactNode }) {
  const { authStatus } = useLandingCta();
  const signedIn = authStatus === "authenticated";
  const cta: SiteCta = {
    startPath: signedIn ? "/home" : "/auth/signup",
    loginPath: signedIn ? "/home" : "/auth/login",
    signedIn,
  };
  return <BlogShellView cta={cta}>{children}</BlogShellView>;
}
