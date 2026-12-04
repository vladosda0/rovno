// Type surface for the knowledge-base prerender helpers (kbPrerenderConfig.mjs).

export type KbTranslate = (key: string, vars?: Record<string, unknown>) => string;

export declare const SITE_ORIGIN: string;
export declare const KB_DOC_DATA_ID: string;
export declare function isSafeSlug(slug: unknown): boolean;
export declare function escapeHtml(value: unknown): string;
export declare function createTranslator(dict: Record<string, string>): KbTranslate;

/** One family of the site chrome, from renderSiteChrome (src/ssr/public-pages.tsx). */
export interface KbSiteChromePart {
  before: string;
  after: string;
  finalCta?: string;
}
/** The site chrome per page family (site-redesign 2.9); null: a bare `.rv-site` shell. */
export interface KbSiteChrome {
  list?: KbSiteChromePart;
  article?: KbSiteChromePart;
}
export declare const KB_SHELLS: { list: string; article: string };
export declare function siteButtonHtml(variant: string, href: string, label: string, extra?: string): string;
export declare function kbClausesHtml(clauses: import("./kbFullText.mjs").KbClause[], t: KbTranslate): string;
export declare function kbTextLabelsHtml(doc: import("./kbConfig.mjs").KbDocumentShape, t: KbTranslate): string;
export declare function kbTocHtml(clauses: import("./kbFullText.mjs").KbClause[], t: KbTranslate): string;
export interface KbPrerenderFullText {
  /** kb_clauses rows of the document, in reading order. */
  clauses?: Array<Record<string, unknown>>;
  /** The SP switch (R-10). */
  spFullText?: boolean;
  /** docs-library 9.9: a record about one article of a code points into the code's page. */
  articleTarget?: { slug: string; anchor: string; codeLabel: string } | null;
  chrome?: KbSiteChrome | null;
}
export declare function kbFullTextHtml(
  doc: import("./kbConfig.mjs").KbDocumentShape,
  clauses: import("./kbFullText.mjs").KbClause[],
  t: KbTranslate,
): string;
export declare function kbDocumentRootHtml(row: Record<string, unknown>, t: KbTranslate, fullText?: KbPrerenderFullText): string;
export declare function stripCanonicalTags(html: string): string;
export declare function kbPageHtml(
  template: string,
  row: Record<string, unknown>,
  t: KbTranslate,
  cssAssets?: string[],
  fullText?: KbPrerenderFullText,
): string;
export declare function kbSitemapUrls(rows: Array<Record<string, unknown>>, today: string): string[];
export declare function mergeIntoSitemap(xml: string | null | undefined, lines: string[]): string;
export declare const SITE_NAME: string;
export declare function fallbackShellWithoutKbPages(indexHtml: string, outcome: { pagesWritten: number; fetchFailed: boolean }): string | null;

export declare function kbBreadcrumbsHtml(trail: Array<{ name: string; path: string }>, className?: string): string;
export declare function withKbHead(
  template: string,
  options: {
    title: string;
    description: string;
    canonicalPath: string;
    ogType?: string;
    jsonLd?: Record<string, unknown> | null;
    robots?: string | null;
    cssAssets?: string[];
  },
): string;
export declare function kbIndexRootHtml(counts: Record<string, number>, t: KbTranslate, solutionsCount?: number, chrome?: KbSiteChrome | null): string;
export declare function kbIndexPageHtml(
  template: string,
  counts: Record<string, number>,
  t: KbTranslate,
  cssAssets?: string[],
  solutionsCount?: number,
  chrome?: KbSiteChrome | null,
): string;
export declare function kbFolderRootHtml(
  folder: string,
  docs: import("./kbConfig.mjs").KbDocumentShape[],
  t: KbTranslate,
  options?: { page?: number; pages?: number; total?: number; spFullText?: boolean; chrome?: KbSiteChrome | null },
): string;
export declare function kbFolderPageHtml(
  template: string,
  folder: string,
  rows: Array<Record<string, unknown>>,
  t: KbTranslate,
  options?: { page?: number; pages?: number; total?: number; spFullText?: boolean; cssAssets?: string[]; chrome?: KbSiteChrome | null },
): string;
export declare function kbHubSitemapUrls(paths: string[], today: string): string[];
export declare const KB_RESERVED_SLUGS: Set<string>;
export declare function sortKbRows<T extends Record<string, unknown>>(rows: T[]): T[];
export declare function documentsCountText(t: KbTranslate, count: number): string;

export declare const KB_SOLUTION_DATA_ID: string;
export declare function kbSolutionCardParts(
  solution: import("./kbSolutions.mjs").KbSolution,
  t: KbTranslate,
): { labels: string; body: string };
export declare function kbSolutionRootHtml(row: Record<string, unknown>, t: KbTranslate, chrome?: KbSiteChrome | null): string;
export declare function kbSolutionPageHtml(
  template: string,
  row: Record<string, unknown>,
  t: KbTranslate,
  cssAssets?: string[],
  chrome?: KbSiteChrome | null,
): string;
export declare function kbSolutionsRootHtml(rows: Array<Record<string, unknown>>, t: KbTranslate, chrome?: KbSiteChrome | null): string;
export declare function kbSolutionsPageHtml(
  template: string,
  rows: Array<Record<string, unknown>>,
  t: KbTranslate,
  cssAssets?: string[],
  chrome?: KbSiteChrome | null,
): string;
export declare function kbSolutionPages(
  template: string,
  rows: Array<Record<string, unknown>>,
  t: KbTranslate,
  cssAssets?: string[],
  chrome?: KbSiteChrome | null,
): Array<{ path: string; html: string }>;
export declare function kbUsableSolutionRows<T extends Record<string, unknown>>(rows: T[]): T[];
export declare function kbSolutionSitemapUrls(rows: Array<Record<string, unknown>>, today: string): string[];
export declare function kbChangesRootHtml(rows: unknown[], t: KbTranslate, chrome?: KbSiteChrome | null): string;
export declare function kbChangesPageHtml(
  template: string,
  rows: unknown[],
  t: KbTranslate,
  cssAssets?: string[],
  chrome?: KbSiteChrome | null,
): string;
export declare function kbChangesSitemapUrls(today: string): string[];
