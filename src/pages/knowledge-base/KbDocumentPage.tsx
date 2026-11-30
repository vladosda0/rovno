// Public knowledge-base document page — rovno.ai/baza/:slug/ (docs-library 1.5).
//
// Works for a guest without login. Since site-redesign 2.11 the page is in the
// new site look «в виде статьи» (approved mockup): crumbs, the title in the
// article column, the passport as a plaque of captions and values, the site's
// buttons, and «Попробуйте Rovno бесплатно» at the bottom, like the blog
// article (BlogPostPage). Prerendered at build time by scripts/prerender-kb.mjs for crawlers;
// the SPA reads the inlined row as initialData. The facts and source buttons are
// the same as in the in-app document window (kbConfig.buildKbDocumentView).

import { Fragment, useMemo } from "react";
import { Navigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { SiteBreadcrumbs, SitePage } from "@/components/site/SitePage";
import { SiteButtonLink } from "@/components/site/SiteButton";
import { SiteFinalCta } from "@/components/site/SiteSections";
import { useSiteCta } from "@/components/site/use-site-cta";
import { useDocumentHead } from "@/lib/blog/seo";
import { useKbArticleTarget, useKbClauses, useKbDocument, useKbSpFullText } from "@/hooks/use-knowledge-base";
import { kbArticleReason } from "@/lib/knowledge-base/kbArticleRecord.mjs";
import { useRuntimeAuth } from "@/hooks/use-runtime-auth";
import { useKbDocumentView } from "@/components/knowledge-base/kb-view";
import { readPrerenderedKbDocument } from "@/lib/knowledge-base/prerendered-data";
import { KbReader } from "@/components/knowledge-base/KbReader";
import { KbWatchButton } from "@/components/knowledge-base/KbWatchButton";
import { KbSiteButton } from "@/components/knowledge-base/KbDocSiteButton";
import { kbDocPath } from "@/lib/knowledge-base/kbConfig.mjs";
import {
  KB_INDEX_PATH,
  kbBreadcrumbTrail,
  kbDocumentDescription,
  kbDocumentJsonLd,
  kbDocumentTitle,
  kbFirstText,
} from "@/lib/knowledge-base/kbSeo.mjs";

/** Sign-up, the same target as the landing and blog CTA for a guest (useLandingCta). */
const SIGN_UP_PATH = "/auth/signup";

export default function KbDocumentPage() {
  const { t } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  // useMemo keyed on slug, not useState: the element is reused across a :slug change
  // (same trap BlogPostPage documents).
  const initialDoc = useMemo(() => (slug ? readPrerenderedKbDocument(slug) : undefined), [slug]);
  const { data: doc, isLoading, isError, refetch, isFetching } = useKbDocument(slug, initialDoc);
  const sp = useKbSpFullText();
  const ownView = useKbDocumentView(doc ?? null, { spFullText: sp.data });
  // 9.9: a record about one article or chapter of a code opens the code at that
  // place; when it cannot, the reason line (frame 5 A) replaces «появится позже».
  const articleQuery = useKbArticleTarget(doc ?? null, !!ownView && !ownView.readable);
  const article = articleQuery.data ?? null;
  const articleReason = kbArticleReason(article, (key, vars) => t(key, vars) as string);
  const view = useKbDocumentView(doc && articleReason ? { ...doc, textUnavailableReason: articleReason } : doc ?? null, {
    spFullText: sp.data,
  });
  // Slice 2: the full text under the card (frame 6). The SP switch off reads as
  // slice 1: no text, the «full text later» line, a #p-… link stays on the card.
  const clauses = useKbClauses(doc?.docId, !!view?.readable);
  // «Спросить Шурика» is for guests only (step 1.6): a signed-in user gets it with
  // slice 4, when Shurik answers from the base. Hidden while auth is still loading.
  const { status: authStatus } = useRuntimeAuth();
  const showAskShurik = authStatus === "guest";
  const cta = useSiteCta();

  const tr = (key: string, vars?: Record<string, unknown>) => t(key, vars) as string;
  const clauseList = clauses.data ?? [];
  const description = doc
    ? kbDocumentDescription(doc, tr, { spFullText: sp.data, firstText: kbFirstText(clauseList) })
    : "";
  useDocumentHead(
    doc
      ? {
          title: kbDocumentTitle(doc, { spFullText: sp.data }),
          description,
          canonicalPath: kbDocPath(doc.slug),
          ogType: "article",
          jsonLd: kbDocumentJsonLd(doc, tr, { clauses: clauseList, spFullText: sp.data, description }),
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

  if (isLoading) {
    return page(
      <section className="article-missing">
        <p role="status">{t("home.knowledgeBase.public.loading")}</p>
      </section>,
    );
  }

  // A failed read is not a missing document: say so, and offer a retry.
  if (isError && !doc) {
    return page(
      <section className="article-missing">
        <p>{t("home.knowledgeBase.loadError")}</p>
        <KbSiteButton label={t("common.retry")} onClick={() => void refetch()} disabled={isFetching} />
      </section>,
    );
  }

  if (!doc || !view) {
    return page(
      <section className="article-missing">
        <h1>{t("home.knowledgeBase.public.notFoundTitle")}</h1>
        <p>{t("home.knowledgeBase.public.notFoundBody")}</p>
        <SiteButtonLink href={KB_INDEX_PATH} variant="secondary">
          {t("home.knowledgeBase.title")}
        </SiteButtonLink>
      </section>,
    );
  }

  if (article?.kind === "open") return <Navigate replace to={`${kbDocPath(article.slug)}#${article.anchor}`} />;

  // A readable document: the reader carries the title, the site icon and the
  // label (slice 7); the passport and buttons are for records without a text.
  const readingHere = view.readable && !!clauses.data && clauses.data.length > 0;

  // Mockup: the first source is the primary button; «Спросить Шурика» is primary
  // only when there is no source (the reader's header), «Следить» is transparent.
  const askShurik = showAskShurik && (
    <SiteButtonLink href={SIGN_UP_PATH} variant={!readingHere && view.buttons.length > 0 ? "secondary" : "primary"}>
      {t("home.knowledgeBase.askShurik")}
    </SiteButtonLink>
  );
  const watch = <KbWatchButton slug={doc.slug} appearance="article" />;

  return page(
    <>
      <SiteBreadcrumbs trail={kbBreadcrumbTrail(tr, { doc })} className="blog-breadcrumbs article-breadcrumbs" />
      {readingHere ? (
        <KbReader
          doc={doc}
          clauses={clauses.data!}
          source={view.buttons[0] ?? null}
          variant="guest"
          headerExtra={
            <>
              {askShurik}
              {watch}
            </>
          }
        />
      ) : (
        <article aria-labelledby="kb-doc-title">
          <header className="article-intro kb-intro">
            <h1 id="kb-doc-title">{view.heading}</h1>
            {doc.category && <p>{doc.category}</p>}
          </header>
          <div className="kb-doc">
            {view.copyNotice && (
              <p className="kb-note" data-kb-copy-notice>
                {view.copyNotice}
              </p>
            )}
            {view.rows.length > 0 && (
              <dl className="kb-facts">
                {view.rows.map((row) => (
                  <Fragment key={row.key}>
                    <dt>{row.label}</dt>
                    <dd>{row.badge ? <span className={`kb-label kb-label--${row.badge}`}>{row.value}</span> : row.value}</dd>
                  </Fragment>
                ))}
              </dl>
            )}
            {view.fullTextNote && !articleQuery.isLoading && <p className="kb-note">{view.fullTextNote}</p>}
            <div className="kb-actions">
              {view.buttons.map((button, index) => (
                <SiteButtonLink
                  key={button.href}
                  variant={index === 0 ? "primary" : "secondary"}
                  href={button.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {button.label}
                </SiteButtonLink>
              ))}
              {askShurik}
              {watch}
            </div>
          </div>
        </article>
      )}
      <SiteFinalCta cta={cta} />
    </>,
  );
}
