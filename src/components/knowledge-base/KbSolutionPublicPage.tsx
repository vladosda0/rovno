// The public «Решения» card — rovno.ai/baza/resheniya/<slug>/ (docs-library
// slice 4, step 4.7) in the new site look «в виде статьи» (site-redesign 2.11,
// approved mockup): crumbs, the card as an article (KbSolutionCard variant
// "site"), and «Попробуйте Rovno бесплатно» at the bottom, like the document
// page. Same data, head and states as before: the prerendered card is read as
// initialData, every case stays in the HTML, a failed read says so, an unknown
// slug says «не найдено». The route module (pages/knowledge-base/KbSolutionPages)
// delegates here.

import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { SiteBreadcrumbs, SitePage } from "@/components/site/SitePage";
import { SiteButtonLink } from "@/components/site/SiteButton";
import { SiteFinalCta } from "@/components/site/SiteSections";
import { useSiteCta } from "@/components/site/use-site-cta";
import { useDocumentHead } from "@/lib/blog/seo";
import { useKbSolution } from "@/hooks/use-knowledge-base";
import { useRuntimeAuth } from "@/hooks/use-runtime-auth";
import { readPrerenderedKbSolution } from "@/lib/knowledge-base/prerendered-data";
import { kbDocPath } from "@/lib/knowledge-base/kbConfig.mjs";
import { kbSolutionPath, type KbFactChip } from "@/lib/knowledge-base/kbSolutions.mjs";
import {
  KB_INDEX_PATH,
  kbSolutionDescription,
  kbSolutionJsonLd,
  kbSolutionTitle,
  kbSolutionsTrail,
} from "@/lib/knowledge-base/kbSeo.mjs";
import { KbSolutionCard } from "./KbSolutionCard";

/** Sign-up, the same target as the document page's guest CTA (decision D6). */
const SIGN_UP_PATH = "/auth/signup";

/** The guest document page on the clause: /baza/<doc>/#p-…  */
function kbGuestClauseHref(chip: KbFactChip): string | null {
  if (!chip.docSlug) return null;
  return `${kbDocPath(chip.docSlug)}${chip.anchor ? `#${chip.anchor}` : ""}`;
}

export function KbSolutionPublicPage() {
  const { t } = useTranslation();
  const tr = (key: string, vars?: Record<string, unknown>) => t(key, vars) as string;
  const { slug } = useParams<{ slug: string }>();
  // useMemo keyed on slug, not useState: the element is reused across a :slug change.
  const initial = useMemo(() => (slug ? readPrerenderedKbSolution(slug) : undefined), [slug]);
  const { data: solution, isLoading, isError } = useKbSolution(slug, initial);
  // «Спросить Шурика» is for guests only (decision D6); hidden while auth is loading.
  const { status: authStatus } = useRuntimeAuth();
  const showAskShurik = authStatus === "guest";
  const cta = useSiteCta();

  useDocumentHead(
    solution
      ? {
          title: kbSolutionTitle(solution),
          description: kbSolutionDescription(solution),
          canonicalPath: kbSolutionPath(solution.slug),
          ogType: "article",
          jsonLd: kbSolutionJsonLd(solution, tr),
        }
      : null,
  );

  const page = (content: React.ReactNode) => (
    <SitePage shell="article-shell" cta={cta}>
      <main className="article-main" id="main-content">
        {content}
      </main>
    </SitePage>
  );

  const missing = (title: string, body: string) =>
    page(
      <section className="article-missing">
        <h1>{title}</h1>
        <p>{body}</p>
        <SiteButtonLink href={KB_INDEX_PATH} variant="secondary">
          {t("home.knowledgeBase.title")}
        </SiteButtonLink>
      </section>,
    );

  if (isLoading) {
    return page(
      <section className="article-missing">
        <p role="status">{t("home.knowledgeBase.solutions.loading")}</p>
      </section>,
    );
  }

  if (isError && !solution) return missing(t("home.knowledgeBase.solutions.title"), t("home.knowledgeBase.loadError"));

  if (!solution) {
    return missing(t("home.knowledgeBase.solutions.notFoundTitle"), t("home.knowledgeBase.public.notFoundBody"));
  }

  return page(
    <>
      <SiteBreadcrumbs trail={kbSolutionsTrail(tr, solution)} className="blog-breadcrumbs article-breadcrumbs" />
      <KbSolutionCard
        variant="site"
        solution={solution}
        clauseHref={kbGuestClauseHref}
        headerExtra={
          showAskShurik ? (
            <SiteButtonLink href={SIGN_UP_PATH} variant="primary">
              {t("home.knowledgeBase.askShurik")}
            </SiteButtonLink>
          ) : null
        }
      />
      <SiteFinalCta cta={cta} />
    </>,
  );
}
