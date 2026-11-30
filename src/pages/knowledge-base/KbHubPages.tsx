// Public hubs of the knowledge base: rovno.ai/baza/ (every folder) and
// /baza/razdel/<folder>/[<page>/] (the folder's documents as links). Since
// site-redesign 2.10 in the new site look like the blog list: crumbs, heading
// and lead, the folders as tiles (3/2/1 columns), a folder as rows with the
// label, the same pager for big folders, the final CTA at the bottom.
// CollectionPage JSON-LD and the crumbs match the BreadcrumbList markup.
// Prerendered by scripts/prerender-kb.mjs, so a crawler reaches every document
// page through links, not only through the sitemap.

import { Link, useLocation, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { KbHubFrame, KbHubLabel, KbHubNotFound, KbHubStatus } from "@/components/knowledge-base/KbHubLayout";
import { useDocumentHead } from "@/lib/blog/seo";
import { useKbDocumentPage, useKbFolderCounts, useKbSolutions, useKbSpFullText } from "@/hooks/use-knowledge-base";
import { KB_FOLDERS, type KbFolder } from "@/lib/knowledge-base/kbConfig.mjs";
import {
  KB_FOLDER_PAGE_SIZE,
  KB_INDEX_PATH,
  kbBreadcrumbTrail,
  kbCollectionJsonLd,
  kbFolderDescription,
  kbFolderItem,
  kbFolderPageCount,
  kbFolderPath,
  kbFolderTitle,
  kbIndexDescription,
  kbIndexItems,
  kbIndexTitle,
  kbSolutionsIndexItem,
  solutionsCountText,
} from "@/lib/knowledge-base/kbSeo.mjs";

// Landmark names of the list sections, as in the approved mockup (the blog's
// own section names are Russian literals too).
const SECTIONS_LABEL = "Разделы";
const DOCUMENTS_LABEL = "Документы";

function useTr() {
  const { t } = useTranslation();
  return (key: string, vars?: Record<string, unknown>) => t(key, vars) as string;
}

export function KbIndexPage() {
  const t = useTr();
  const counts = useKbFolderCounts();
  // «Решения» leads the list while a card is published (slice 4, frame 1).
  const solutions = useKbSolutions();
  const solutionsItem = kbSolutionsIndexItem(solutions.data?.length ?? 0, t);
  const items = kbIndexItems(counts.data, t);
  const total = items.reduce((n, i) => n + i.count, 0);
  const title = kbIndexTitle();
  const description = kbIndexDescription(total);

  useDocumentHead({
    title,
    description,
    canonicalPath: KB_INDEX_PATH,
    ogType: "website",
    jsonLd: counts.data
      ? kbCollectionJsonLd(t, { items: solutionsItem ? [solutionsItem, ...items] : items, name: title, description })
      : null,
  });

  const lead = `${t(solutionsItem ? "home.knowledgeBase.subtitleWithSolutions" : "home.knowledgeBase.subtitle")}${
    total > 0 ? ` ${t("home.knowledgeBase.public.total", { count: total })}` : ""
  }`;

  return (
    <KbHubFrame trail={kbBreadcrumbTrail(t)} heading={t("home.knowledgeBase.title")} lead={lead} finalCta={!counts.isLoading}>
      {counts.isLoading ? (
        <KbHubStatus label={SECTIONS_LABEL} busy>
          {t("home.knowledgeBase.public.loading")}
        </KbHubStatus>
      ) : counts.isError ? (
        <KbHubStatus label={SECTIONS_LABEL}>{t("home.knowledgeBase.loadError")}</KbHubStatus>
      ) : (
        <section className="kb-section" aria-label={SECTIONS_LABEL}>
          <div className="kb-tiles">
            {solutionsItem && (
              <Link className="kb-tile" to={solutionsItem.path}>
                <strong>{solutionsItem.name}</strong>
                <span>
                  {solutionsItem.description} · {solutionsCountText(t, solutionsItem.count)}
                </span>
              </Link>
            )}
            {items.map((item) => (
              <Link key={item.folder} className="kb-tile" to={item.path}>
                <strong>{item.name}</strong>
                <span>
                  {item.description} · {t("home.knowledgeBase.documentsCount", { count: item.count })}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </KbHubFrame>
  );
}

export function KbFolderPage() {
  const t = useTr();
  const params = useParams<{ folder: string; page?: string }>();
  const location = useLocation();
  const folder = (KB_FOLDERS as string[]).includes(params.folder ?? "") ? (params.folder as KbFolder) : null;
  const page = Math.max(1, Number(params.page ?? 1) || 1);
  const sp = useKbSpFullText();
  const docs = useKbDocumentPage(
    { folder, search: "", page: page - 1, pageSize: KB_FOLDER_PAGE_SIZE },
    folder !== null,
  );
  const total = docs.data?.total ?? 0;
  const pages = kbFolderPageCount(total);
  const items = (docs.data?.rows ?? []).map((d) => kbFolderItem(d, t, { spFullText: sp.data }));
  const title = folder ? kbFolderTitle(folder, t, page) : t("home.knowledgeBase.public.notFoundTitle");
  const description = folder ? kbFolderDescription(folder, t, total) : "";

  useDocumentHead(
    folder
      ? {
          title,
          description,
          canonicalPath: kbFolderPath(folder, page),
          ogType: "website",
          jsonLd: docs.data ? kbCollectionJsonLd(t, { folder, page, items, name: title, description }) : null,
        }
      : { title, robots: "noindex, follow" },
  );

  if (!folder) {
    return (
      <KbHubNotFound
        trail={[...kbBreadcrumbTrail(t), { name: title, path: location.pathname }]}
        title={title}
        indexLabel={t("home.knowledgeBase.title")}
      />
    );
  }

  const lead = `${t(`home.knowledgeBase.folders.${folder}.description`)}${
    total > 0 ? ` · ${t("home.knowledgeBase.documentsCount", { count: total })}` : ""
  }${pages > 1 ? ` · ${t("home.knowledgeBase.public.page", { page, pages })}` : ""}`;

  return (
    <KbHubFrame
      trail={kbBreadcrumbTrail(t, { folder })}
      heading={t(`home.knowledgeBase.folders.${folder}.title`)}
      lead={lead}
      finalCta={!docs.isLoading}
    >
      {docs.isLoading ? (
        <KbHubStatus label={DOCUMENTS_LABEL} busy>
          {t("home.knowledgeBase.public.loading")}
        </KbHubStatus>
      ) : docs.isError ? (
        <KbHubStatus label={DOCUMENTS_LABEL}>{t("home.knowledgeBase.loadError")}</KbHubStatus>
      ) : (
        <section className="kb-section" aria-label={DOCUMENTS_LABEL}>
          <ul className="kb-list">
            {items.map((item) => (
              <li key={item.path} className="kb-row">
                <Link to={item.path}>{item.name}</Link>
                {(item.label || item.note) && (
                  <p>
                    {item.label && <KbHubLabel kind={item.label.kind} text={item.label.text} />}
                    {item.label && item.note ? " " : null}
                    {item.note}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <nav className="blog-topics kb-pager" aria-label={t("home.knowledgeBase.public.pages")}>
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) =>
                p === page ? (
                  <span key={p} className="blog-topic" aria-current="page">
                    {p}
                  </span>
                ) : (
                  <Link key={p} className="blog-topic" to={kbFolderPath(folder, p)}>
                    {p}
                  </Link>
                ),
              )}
            </nav>
          )}
        </section>
      )}
    </KbHubFrame>
  );
}
