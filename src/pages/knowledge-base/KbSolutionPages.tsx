// Public «Решения» pages (docs-library slice 4, step 4.7, frame 6):
// rovno.ai/baza/resheniya/ (every published card) and /baza/resheniya/<slug>/
// (the card). Since site-redesign 2.10 in the new site look: the list like the
// blog list (crumbs, heading and lead, the cards in two columns, the final CTA
// at the bottom); the card page is components/knowledge-base/
// KbSolutionPublicPage, re-exported here for the route. Breadcrumbs match the
// BreadcrumbList markup, JSON-LD unchanged. Prerendered by
// scripts/prerender-kb.mjs.

import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { KbHubFrame, KbHubLabel, KbHubNotFound, KbHubStatus } from "@/components/knowledge-base/KbHubLayout";
import { useDocumentHead } from "@/lib/blog/seo";
import { useKbSolutions } from "@/hooks/use-knowledge-base";
import {
  KB_SOLUTIONS_PATH,
  kbSolutionCheckedDate,
  kbSolutionPath,
} from "@/lib/knowledge-base/kbSolutions.mjs";
import {
  kbSolutionsDescription,
  kbSolutionsJsonLd,
  kbSolutionsTitle,
  kbSolutionsTrail,
  solutionsCountText,
  type KbCrumb,
} from "@/lib/knowledge-base/kbSeo.mjs";

function useTr() {
  const { t } = useTranslation();
  return (key: string, vars?: Record<string, unknown>) => t(key, vars) as string;
}

/** No published card: «Не найдено» in the list frame, the crumbs ending on the address asked for. */
function NotFound({ title, body }: { title: string; body: string }) {
  const t = useTr();
  const location = useLocation();
  const here = location.pathname.replace(/\/+$/, "");
  // On the list address itself the trail would otherwise end on «Решения» twice.
  const base = kbSolutionsTrail(t).filter((crumb) => crumb.path.replace(/\/+$/, "") !== here);
  const trail: KbCrumb[] = [...base, { name: title, path: location.pathname }];
  return <KbHubNotFound trail={trail} title={title} body={body} indexLabel={t("home.knowledgeBase.title")} />;
}

export function KbSolutionsPage() {
  const t = useTr();
  const query = useKbSolutions();
  const solutions = query.data ?? [];
  const title = kbSolutionsTitle();
  const description = kbSolutionsDescription(t, solutions.length);

  useDocumentHead(
    query.isLoading || solutions.length > 0
      ? {
          title,
          description,
          canonicalPath: KB_SOLUTIONS_PATH,
          ogType: "website",
          jsonLd: solutions.length ? kbSolutionsJsonLd(t, solutions) : null,
        }
      : // No published card: no folder (frame 1), and nothing to index.
        { title, robots: "noindex, follow" },
  );

  if (!query.isLoading && !query.isError && solutions.length === 0) {
    return <NotFound title={t("home.knowledgeBase.solutions.notFoundTitle")} body={t("home.knowledgeBase.public.notFoundBody")} />;
  }

  const lead = `${t("home.knowledgeBase.solutions.description")}${
    solutions.length > 0 ? ` · ${solutionsCountText(t, solutions.length)}` : ""
  }`;
  const listLabel = t("home.knowledgeBase.solutions.title");

  return (
    <KbHubFrame trail={kbSolutionsTrail(t)} heading={listLabel} lead={lead} finalCta={!query.isLoading}>
      {query.isLoading ? (
        <KbHubStatus label={listLabel} busy>
          {t("home.knowledgeBase.solutions.loadingList")}
        </KbHubStatus>
      ) : query.isError ? (
        <KbHubStatus label={listLabel}>{t("home.knowledgeBase.loadError")}</KbHubStatus>
      ) : (
        <section className="kb-section" aria-label={listLabel}>
          <div className="kb-sol-grid">
            {solutions.map((s) => {
              const checked = kbSolutionCheckedDate(s);
              return (
                <Link key={s.slug} className="kb-sol" to={kbSolutionPath(s.slug)}>
                  {s.recheckSince ? (
                    <KbHubLabel kind="checking" text={t("home.knowledgeBase.label.checking")} />
                  ) : (
                    checked && <KbHubLabel kind="verified" text={t("home.knowledgeBase.checkedOn", { date: checked })} />
                  )}
                  <strong>{s.title}</strong>
                  {s.summary && <span>{s.summary}</span>}
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </KbHubFrame>
  );
}

/** The card itself lives with the card components (site-redesign 2.11). */
export { KbSolutionPublicPage } from "@/components/knowledge-base/KbSolutionPublicPage";
