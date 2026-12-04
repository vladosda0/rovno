// Pure part of the knowledge-base prerenderer (scripts/prerender-kb.mjs):
// static HTML for /baza/<slug>/, head tags, sitemap entries. No I/O here, so it
// is unit-tested (kbPrerender.test.ts). The facts and buttons come from the same
// buildKbDocumentView the SPA renders, so the static snapshot and the hydrated
// page say the same thing.
//
// Site-redesign 2.9: the bodies are the new `.rv-site` kb-* markup of the
// approved mockup (tpl-kb-*.html), and the site header, footer and closing call
// to action around them are React's own (renderSiteChrome in
// src/ssr/public-pages.tsx), passed in as `chrome`. Without it (no SSR bundle)
// a page still gets its body inside a bare `.rv-site` shell.

import { buildKbDocumentView, kbDocPath, normalizeKbRow } from "./kbConfig.mjs";
import {
  KB_SOLUTIONS_PATH,
  kbDefaultChoice,
  kbItemChips,
  kbItemVisible,
  kbMoscowIsoDate,
  kbSolutionCheckedDate,
  kbSolutionDocuments,
  kbSolutionPath,
  normalizeKbSolution,
  sortKbSolutions,
} from "./kbSolutions.mjs";
import { kbBodyPieces, kbCopyNotice, kbEditionLine, kbEditionNote, kbIsLawAnchor, kbIsLawNote, kbTableCell, kbTextLabel, kbToc, normalizeKbClause } from "./kbFullText.mjs";
import { KB_CHANGES_PATH, kbChangeMonths } from "./kbChanges.mjs";
import {
  KB_INDEX_PATH,
  kbBreadcrumbTrail,
  kbChangesDescription,
  kbChangesJsonLd,
  kbChangesTitle,
  kbChangesTrail,
  kbCollectionJsonLd,
  kbDocumentDescription,
  kbDocumentJsonLd,
  kbDocumentTitle,
  kbFirstText,
  kbFolderDescription,
  kbFolderItem,
  kbFolderPath,
  kbFolderTitle,
  kbIndexDescription,
  kbIndexItems,
  kbIndexTitle,
  documentsCountText,
  kbSolutionDescription,
  kbSolutionJsonLd,
  kbSolutionTitle,
  kbSolutionsDescription,
  kbSolutionsIndexItem,
  kbSolutionsItems,
  kbSolutionsTitle,
  kbSolutionsTrail,
  solutionsCountText,
} from "./kbSeo.mjs";

export const SITE_ORIGIN = "https://rovno.ai";
export const KB_DOC_DATA_ID = "__KB_DOC_DATA__";
/** The card inlined on /baza/resheniya/<slug>/ (lib/knowledge-base/prerendered-data). */
export const KB_SOLUTION_DATA_ID = "__KB_SOLUTION_DATA__";
/** Same og:site_name as prerender-blog.mjs and src/lib/blog/seo.ts. */
export const SITE_NAME = "Ровно ИИ";

/** Slugs become directory names under dist/baza/: nothing that could escape it. */
const SAFE_SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function isSafeSlug(slug) {
  return typeof slug === "string" && SAFE_SLUG.test(slug) && !slug.includes("..");
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** JSON safe to embed in <script> (no `</script>` breakout). */
function jsonForScriptTag(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

/** t(key, vars) over a flat locale dictionary (src/locales/ru.json). */
export function createTranslator(dict) {
  return (key, vars = {}) => {
    const template = typeof dict?.[key] === "string" ? dict[key] : key;
    return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name) => String(vars[name] ?? ""));
  };
}

/** The two page families of the mockup: lists and hubs, one document or card. */
export const KB_SHELLS = { list: "blog-index-shell", article: "article-shell" };

/**
 * One page: the site chrome of its family around `<main>`. `main(finalCta)`
 * draws the page's <main>, putting the closing call to action last inside it,
 * as the templates do. `chrome` is { list, article }, each { before, after,
 * finalCta } from renderSiteChrome; a missing family degrades to a bare shell.
 */
function framed(chrome, kind, main) {
  const c = chrome?.[kind];
  if (!c) return `<div class="rv-site"><div class="landing-shell ${KB_SHELLS[kind]}" id="top">${main("")}</div></div>`;
  return `${c.before}${main(c.finalCta ?? "")}${c.after}`;
}

/** SiteButtonLink's markup (src/components/site/SiteButton.tsx): the label rolls, the readable copy stays. */
export function siteButtonHtml(variant, href, label, extra = "") {
  const text = escapeHtml(label);
  return `<a href="${escapeHtml(href)}"${extra} class="button button--${variant} button--responsive"><span class="button-label"><span class="button-readable">${text}</span><span class="button-roll" aria-hidden="true"><span>${text}</span><span class="button-roll-copy">${text}</span></span></span></a>`;
}

/** Sign-up, the guest target of «Спросить Шурика» and «Следить за изменениями» (decision D6). */
const SIGN_UP_PATH = "/auth/signup";

function askShurikHtml(t, variant) {
  return siteButtonHtml(variant, SIGN_UP_PATH, t("home.knowledgeBase.askShurik"));
}

/** KbWatchButton for a guest: sign-up, back to this document after. */
function watchHtml(t, slug) {
  return siteButtonHtml("transparent", `${SIGN_UP_PATH}?next=${encodeURIComponent(kbDocPath(slug))}`, t("home.knowledgeBase.watch.follow"));
}

function labelHtml(label) {
  return `<span class="kb-label kb-label--${escapeHtml(label.kind)}">${escapeHtml(label.text)}</span>`;
}

/**
 * The full text in the static page (slice 2, step 2.6): label, edition line and
 * every clause with its anchor, so a search engine finds the document by a
 * phrase from a clause and `#p-7-2` lands on the clause before the SPA loads.
 */
export function kbFullTextHtml(doc, clauses, t) {
  if (!clauses.length) return "";
  // Slice 9, frame 5 B: a text from an unofficial copy says so above the text.
  const copy = kbCopyNotice(doc, t);
  const copyHtml = copy ? `<p class="kb-note">${escapeHtml(copy)}</p>` : "";
  return `${copyHtml}<div class="kb-text">${kbClausesHtml(clauses, t)}</div>`;
}

/** The label and edition line of a readable text, under its title (tpl-kb-doctext `.article-labels`). */
export function kbTextLabelsHtml(doc, t) {
  const label = kbTextLabel(doc, t);
  const edition = kbEditionLine(doc, t);
  if (!label && !edition) return "";
  return `<div class="article-labels">${label ? labelHtml(label) : ""}${edition ? `<span>${escapeHtml(edition)}</span>` : ""}</div>`;
}

/** Every clause with its anchor (the markup is the one the base wrote before 2.9, byte for byte). */
export function kbClausesHtml(clauses, t) {
  const number = (c) => (c.number && /^\d/.test(c.number) ? `${escapeHtml(c.number)} ` : "");
  // Slice 9, step 9.3 (show 9.2в, frame 3): a table line is drawn as a table with its spans,
  // in a frame that scrolls sideways so the page does not.
  const table = (rows) => `<div class="rv-kb-table-wrap"><table class="rv-kb-table"><tbody>${rows.map((r) => `<tr>${r.map((cell) => {
    const { t: text, c, r: span } = kbTableCell(cell);
    return `<td${c > 1 ? ` colspan="${c}"` : ""}${span > 1 ? ` rowspan="${span}"` : ""}>${escapeHtml(text)}</td>`;
  }).join("")}</tr>`).join("")}</tbody></table></div>`;
  // A body as paragraphs: the first text piece in `<p attrs>` after `lead`, later text pieces in their own
  // `<p>`, tables between them (a table never sits inside a paragraph). Without a table: one paragraph, as before.
  const blocks = (text, draw, attrs = "", lead = "", cls = "") => {
    const pieces = kbBodyPieces(text);
    const [first, ...rest] = pieces[0]?.kind === "text" ? pieces : [{ kind: "text", text: "" }, ...pieces];
    const c = cls ? ` class="${cls}"` : "";
    // The first paragraph carries the anchor id; without an id, a lead or text it is left out, as are empty later pieces.
    const head = attrs || lead || first.text ? `<p${attrs}${c}>${lead}${draw(first.text)}</p>` : "";
    return `${head}${rest.map((p) => (p.kind === "table" ? table(p.rows) : p.text ? `<p${c}>${draw(p.text)}</p>` : "")).join("")}`;
  };
  // A law keeps the official text's line per item «1)», «1¹)», as the reader does.
  const lawLines = (text) => escapeHtml(text).replaceAll("\n", "<br>");
  const body = clauses
    .map((c, i) => {
      const id = escapeHtml(c.anchor);
      // A law (slice 9): chapter h2, article h3, the edition note in its own muted line.
      if (kbIsLawAnchor(c.anchor)) {
        const { text, note } = kbEditionNote(c);
        const noteHtml = note ? `<p class="rv-kb-edition">${escapeHtml(note)}</p>` : "";
        // Show 9.2в, frame 3: the signature muted after the last article, the preamble as paragraphs without a heading.
        if (c.anchor === "gl-sig") return blocks(c.body, lawLines, ` id="${id}"`, "", "rv-kb-edition");
        if (c.anchor === "gl-pre") return `${blocks(text, lawLines, ` id="${id}"`)}${noteHtml}`;
        if (c.level <= 2 && c.heading) {
          const tag = c.level === 1 ? "h2" : "h3";
          return `<${tag} id="${id}">${escapeHtml(c.heading)}</${tag}>${text ? blocks(text, lawLines) : ""}${noteHtml}`;
        }
        // A note to the article (КоАП, show 9.2в, frame 1 A): «Примечание.» over the first one, number «пр.».
        const caption = kbIsLawNote(c.anchor) && !kbIsLawNote(clauses[i - 1]?.anchor)
          ? `<p><strong>${escapeHtml(t(/-pr-\d/.test(c.anchor) ? "home.knowledgeBase.reader.lawNoteMany" : "home.knowledgeBase.reader.lawNoteOne"))}</strong></p>`
          : "";
        const lawNumber = c.number ? `${escapeHtml(c.number)} ` : "";
        return `${caption}${blocks(text, lawLines, ` id="${id}"`, `<strong>${lawNumber}</strong>`)}${noteHtml}`;
      }
      if (c.heading && !c.body) {
        const tag = c.level === 1 || !/^\d/.test(c.number ?? "") ? "h2" : "h3";
        return `<${tag} id="${id}">${number(c)}${escapeHtml(c.heading)}</${tag}>`;
      }
      const heading = c.heading ? `<strong>${number(c)}${escapeHtml(c.heading)}</strong> ` : `<strong>${number(c)}</strong>`;
      return blocks(c.body, escapeHtml, ` id="${id}"`, heading);
    })
    .join("");
  return body;
}

/**
 * The table of contents of the static page (tpl-kb-doctext `details.site-toc`):
 * the top-level sections (a law: its chapters), appendices last. A <details>,
 * so it opens without JS.
 */
export function kbTocHtml(clauses, t) {
  const toc = kbToc(clauses);
  const top = toc.main.filter((e) => e.level === 1);
  const entries = [...(top.length ? top : toc.main), ...toc.back].filter((e) => e.label);
  if (!entries.length) return "";
  const items = entries.map((e) => `<li><a href="#${escapeHtml(e.anchor)}">${escapeHtml(e.label)}</a></li>`).join("");
  return `<details class="site-toc kb-toc"><summary>${escapeHtml(t("home.knowledgeBase.reader.toc"))}</summary><ol>${items}</ol></details>`;
}

/** The search field of the reader; it searches once the SPA has loaded, like the buttons of the snapshot. */
function kbSearchHtml(t) {
  const label = escapeHtml(t("home.knowledgeBase.reader.search"));
  return `<label class="kb-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" placeholder="${label}" aria-label="${label}"></label>`;
}

/** The visible trail; the last entry is the current page and not a link. */
export function kbBreadcrumbsHtml(trail, className = "blog-breadcrumbs") {
  const last = trail.length - 1;
  const items = trail
    .map((entry, i) =>
      (i === 0 ? "" : '<li aria-hidden="true">/</li>') +
      (i === last
        ? `<li><span aria-current="page">${escapeHtml(entry.name)}</span></li>`
        : `<li><a href="${escapeHtml(entry.path)}">${escapeHtml(entry.name)}</a></li>`),
    )
    .join("");
  return `<nav class="${className}" aria-label="Навигационная цепочка"><ol>${items}</ol></nav>`;
}

const ARTICLE_CRUMBS = "blog-breadcrumbs article-breadcrumbs";

/** A list page's <main> (tpl-kb-hub, -folder, -solutions, -changes). */
function listMainHtml(trail, title, lead, sectionLabel, body, finalCta) {
  return `<main class="blog-index-main" id="main-content"><section class="blog-index-intro" aria-labelledby="kb-title">${kbBreadcrumbsHtml(trail)}<div class="blog-index-heading"><h1 id="kb-title">${escapeHtml(title)}</h1><p>${escapeHtml(lead)}</p></div></section><section class="kb-section" aria-label="${escapeHtml(sectionLabel)}">${body}</section>${finalCta}</main>`;
}

/**
 * Markup for #root of /baza/<slug>/ (tpl-kb-doc, tpl-kb-doctext). A readable
 * document is the reader: title with its label, the guest buttons, contents,
 * search and the text; the facts and source buttons are for records without a
 * text, as on the page a person sees.
 */
export function kbDocumentRootHtml(row, t, { clauses = [], spFullText = true, articleTarget = null, chrome = null } = {}) {
  const doc = normalizeKbRow(row);
  const view = buildKbDocumentView(doc, t, { spFullText });
  const normalized = clauses.map(normalizeKbClause);
  const reading = view.readable && normalized.length > 0;
  const title = `<h1 id="kb-doc-title">${escapeHtml(view.heading)}</h1>`;
  const crumbs = kbBreadcrumbsHtml(kbBreadcrumbTrail(t, { doc }), ARTICLE_CRUMBS);
  // The static snapshot is what a guest from search sees, so it carries the guest
  // CTA (step 1.6); the SPA re-renders #root and drops it for a signed-in user.
  let header;
  let body;
  if (reading) {
    // The official source stays a plain link for crawlers (the React reader shows it as an icon by the title).
    const source = view.buttons[0]
      ? `<p class="kb-note"><a href="${escapeHtml(view.buttons[0].href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(view.buttons[0].label)}</a></p>`
      : "";
    header = `<header class="article-intro kb-intro">${title}${kbTextLabelsHtml(doc, t)}${source}</header>`;
    body = `<div class="kb-actions">${askShurikHtml(t, "primary")}${watchHtml(t, doc.slug)}</div>${kbTocHtml(normalized, t)}${kbSearchHtml(t)}${kbFullTextHtml(doc, normalized, t)}`;
  } else {
    const category = doc.category ? `<p>${escapeHtml(doc.category)}</p>` : "";
    header = `<header class="article-intro kb-intro">${title}${category}</header>`;
    const facts = view.rows.length
      ? `<dl class="kb-facts">${view.rows.map((r) => `<dt>${escapeHtml(r.label)}</dt><dd>${escapeHtml(r.value)}</dd>`).join("")}</dl>`
      : "";
    const note = articleTarget
      ? `<p class="kb-note"><a href="${escapeHtml(`${kbDocPath(articleTarget.slug)}#${articleTarget.anchor}`)}">${escapeHtml(t("home.knowledgeBase.article.readInCode", { code: articleTarget.codeLabel }))}</a></p>`
      : view.fullTextNote
      ? `<p class="kb-note">${escapeHtml(view.fullTextNote)}</p>`
      : "";
    const sources = view.buttons
      .map((b, i) => siteButtonHtml(i === 0 ? "primary" : "secondary", b.href, b.label, ' target="_blank" rel="noopener noreferrer"'))
      .join("");
    body = `${facts}${note}<div class="kb-actions">${sources}${askShurikHtml(t, sources ? "secondary" : "primary")}${watchHtml(t, doc.slug)}</div>`;
  }
  return framed(
    chrome,
    "article",
    (cta) => `<main class="article-main" id="main-content">${crumbs}<article aria-labelledby="kb-doc-title">${header}<div class="kb-doc">${body}</div></article>${cta}</main>`,
  );
}

/** Drop canonical/og:url from the app shell (prerender-blog stamps the landing one). */
export function stripCanonicalTags(html) {
  return html
    .replace(/[ \t]*<link rel="canonical"[^>]*>\n?/g, "")
    .replace(/[ \t]*<meta property="og:url"[^>]*>\n?/g, "");
}

export { documentsCountText };

function jsonLdTag(jsonLd) {
  return `<script type="application/ld+json" id="rv-jsonld">${jsonForScriptTag(jsonLd)}</script>`;
}

/**
 * The app-shell template with this page's head: title, description, a single
 * canonical, og/twitter tags, JSON-LD, optional robots. FUNCTION replacements
 * only: a `$&`-style sequence in a title must not splice template fragments in.
 */
export function withKbHead(template, { title, description, canonicalPath, ogType = "article", jsonLd = null, robots = null, cssAssets = [] }) {
  const canonical = `${SITE_ORIGIN}${canonicalPath}`;
  let html = stripCanonicalTags(template);
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(title)}</title>`);
  html = html.replace(/<meta name="description"[^>]*\/>/, () => `<meta name="description" content="${escapeHtml(description)}" />`);
  html = html.replace(/<meta property="og:title"[^>]*\/>/, () => `<meta property="og:title" content="${escapeHtml(title)}" />`);
  html = html.replace(
    /<meta property="og:description"[^>]*\/>/,
    () => `<meta property="og:description" content="${escapeHtml(description)}" />`,
  );
  html = html.replace(/<meta name="twitter:title"[^>]*\/>/, () => `<meta name="twitter:title" content="${escapeHtml(title)}" />`);
  html = html.replace(/<meta property="og:type"[^>]*\/>/, () => `<meta property="og:type" content="${ogType}" />`);

  const head = [
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    ...(/<meta property="og:type"/.test(html) ? [] : [`<meta property="og:type" content="${ogType}" />`]),
    ...(robots ? [`<meta name="robots" content="${escapeHtml(robots)}" />`] : []),
    ...(jsonLd ? [jsonLdTag(jsonLd)] : []),
    ...cssAssets.map((href) => `<link rel="stylesheet" href="${escapeHtml(href)}" />`),
  ].join("\n    ");
  return html.replace("</head>", () => `    ${head}\n  </head>`);
}

/** The full static document page from the app-shell template. */
export function kbPageHtml(template, row, t, cssAssets = [], fullText = {}) {
  const doc = normalizeKbRow(row);
  // docs-library 9.9: a record about one article of a code is a pointer into the
  // code's page: the snapshot sends the visitor there and names the code canonical.
  const target = fullText.articleTarget ?? null;
  const targetPath = target ? `${kbDocPath(target.slug)}#${target.anchor}` : null;
  const spFullText = fullText.spFullText ?? true;
  const clauses = (fullText.clauses ?? []).map(normalizeKbClause);
  const description = kbDocumentDescription(doc, t, { spFullText, firstText: kbFirstText(clauses) });
  let html = withKbHead(template, {
    title: kbDocumentTitle(doc, { spFullText }),
    description,
    canonicalPath: kbDocPath(target ? target.slug : doc.slug),
    // A pointer snapshot claims no document of its own: no JSON-LD with the record's url.
    jsonLd: target ? null : kbDocumentJsonLd(doc, t, { clauses, spFullText, description }),
    cssAssets,
  });
  if (targetPath) {
    html = html.replace("</head>", () => `    <meta http-equiv="refresh" content="0; url=${escapeHtml(targetPath)}" />\n  </head>`);
  }
  const data = `<script type="application/json" id="${KB_DOC_DATA_ID}">${jsonForScriptTag(row)}</script>`;
  html = html.replace(/<div id="root"><\/div>/, () => `<div id="root">${kbDocumentRootHtml(row, t, fullText)}</div>\n    ${data}`);
  return html;
}

/** /baza/: «Решения» and every folder as a tile with its description and count (tpl-kb-hub). */
export function kbIndexRootHtml(counts, t, solutionsCount = 0, chrome = null) {
  const items = kbIndexItems(counts, t);
  const total = items.reduce((n, i) => n + i.count, 0);
  const solutions = kbSolutionsIndexItem(solutionsCount, t);
  const tile = (path, name, line) =>
    `<a class="kb-tile" href="${escapeHtml(path)}"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(line)}</span></a>`;
  const tiles =
    (solutions ? tile(solutions.path, solutions.name, `${solutions.description} · ${solutionsCountText(t, solutions.count)}`) : "") +
    items.map((i) => tile(i.path, i.name, `${i.description} · ${documentsCountText(t, i.count)}`)).join("");
  const lead = `${t(solutions ? "home.knowledgeBase.subtitleWithSolutions" : "home.knowledgeBase.subtitle")} ${t("home.knowledgeBase.public.total", { count: total })}`;
  return framed(chrome, "list", (cta) =>
    listMainHtml(kbBreadcrumbTrail(t), t("home.knowledgeBase.title"), lead, "Разделы", `<div class="kb-tiles">${tiles}</div>`, cta),
  );
}

export function kbIndexPageHtml(template, counts, t, cssAssets = [], solutionsCount = 0, chrome = null) {
  const items = kbIndexItems(counts, t);
  const total = items.reduce((n, i) => n + i.count, 0);
  const title = kbIndexTitle();
  const description = kbIndexDescription(total);
  const solutions = kbSolutionsIndexItem(solutionsCount, t);
  const html = withKbHead(template, {
    title,
    description,
    canonicalPath: KB_INDEX_PATH,
    ogType: "website",
    jsonLd: kbCollectionJsonLd(t, { items: solutions ? [solutions, ...items] : items, name: title, description }),
    cssAssets,
  });
  return html.replace(/<div id="root"><\/div>/, () => `<div id="root">${kbIndexRootHtml(counts, t, solutionsCount, chrome)}</div>`);
}

function pagerHtml(folder, page, pages) {
  if (pages <= 1) return "";
  const links = [];
  for (let p = 1; p <= pages; p++) {
    links.push(
      p === page
        ? `<span class="blog-topic" aria-current="page">${p}</span>`
        : `<a class="blog-topic" href="${escapeHtml(kbFolderPath(folder, p))}">${p}</a>`,
    );
  }
  return `<nav class="blog-topics kb-pager" aria-label="Страницы раздела">${links.join(" ")}</nav>`;
}

/** /baza/razdel/<folder>/[<page>/]: the folder's documents as rows, with edition or label (tpl-kb-folder). */
export function kbFolderRootHtml(folder, docs, t, { page = 1, pages = 1, total = docs.length, spFullText = true, chrome = null } = {}) {
  const list = docs
    .map((d) => {
      const item = kbFolderItem(d, t, { spFullText });
      const label = item.label ? `${labelHtml(item.label)} ` : "";
      const note = item.note ? `<p>${label}${escapeHtml(item.note)}</p>` : item.label ? `<p>${labelHtml(item.label)}</p>` : "";
      return `<li class="kb-row"><a href="${escapeHtml(item.path)}">${escapeHtml(item.name)}</a>${note}</li>`;
    })
    .join("");
  const lead = `${t(`home.knowledgeBase.folders.${folder}.description`)} · ${documentsCountText(t, total)}`;
  return framed(chrome, "list", (cta) =>
    listMainHtml(
      kbBreadcrumbTrail(t, { folder }),
      t(`home.knowledgeBase.folders.${folder}.title`),
      lead,
      "Документы",
      `<ul class="kb-list">${list}</ul>${pagerHtml(folder, page, pages)}`,
      cta,
    ),
  );
}

export function kbFolderPageHtml(template, folder, rows, t, { page = 1, pages = 1, total = rows.length, spFullText = true, cssAssets = [], chrome = null } = {}) {
  const docs = rows.map(normalizeKbRow);
  const title = kbFolderTitle(folder, t, page);
  const description = kbFolderDescription(folder, t, total);
  const items = docs.map((d) => kbFolderItem(d, t, { spFullText }));
  const html = withKbHead(template, {
    title,
    description,
    canonicalPath: kbFolderPath(folder, page),
    ogType: "website",
    jsonLd: kbCollectionJsonLd(t, { folder, page, items, name: title, description }),
    cssAssets,
  });
  return html.replace(
    /<div id="root"><\/div>/,
    () => `<div id="root">${kbFolderRootHtml(folder, docs, t, { page, pages, total, spFullText, chrome })}</div>`,
  );
}

/** One sitemap <url> per publishable row; lastmod from updated_at, else today. */
export function kbSitemapUrls(rows, today) {
  const out = [];
  for (const row of rows) {
    if (!isSafeSlug(row?.slug)) continue;
    const lastmod = (typeof row.updated_at === "string" && row.updated_at.slice(0, 10)) || today;
    out.push(`  <url><loc>${escapeHtml(`${SITE_ORIGIN}${kbDocPath(row.slug)}`)}</loc><lastmod>${lastmod}</lastmod></url>`);
  }
  return out;
}

/** Append entries to the sitemap prerender-blog wrote (or start one if absent). */
/** Sitemap lines for the index and folder pages (paths from kbFolderPath). */
export function kbHubSitemapUrls(paths, today) {
  return paths.map((p) => `  <url><loc>${escapeHtml(`${SITE_ORIGIN}${p}`)}</loc><lastmod>${today}</lastmod></url>`);
}

/** Slugs a document cannot take: they are the public folder pages' segment. */
export const KB_RESERVED_SLUGS = new Set(["razdel", "resheniya", "izmeneniya"]);

/** Sorted by designation, title, doc_id. */
export function sortKbRows(rows) {
  const key = (v) => (typeof v === "string" ? v : "");
  return [...rows].sort((a, b) => {
    const da = key(a.designation), db = key(b.designation);
    if (!da !== !db) return da ? -1 : 1;
    return da.localeCompare(db, "ru") || key(a.title).localeCompare(key(b.title), "ru") || key(a.doc_id).localeCompare(key(b.doc_id));
  });
}

export function mergeIntoSitemap(xml, lines) {
  const body = lines.join("\n");
  if (typeof xml === "string" && xml.includes("</urlset>")) {
    // Idempotent: entries from an earlier run of this script are replaced, not doubled.
    xml = xml.replace(/^[ \t]*<url><loc>[^<]*\/baza\/[^<]*<\/loc>.*<\/url>\n/gm, "");
    if (!body) return xml;
    const at = xml.lastIndexOf("</urlset>");
    return `${xml.slice(0, at)}${body}\n${xml.slice(at)}`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}${body ? "\n" : ""}</urlset>
`;
}

/**
 * The landing-canonical guard, the blog's own rule extended to /baza/.
 *
 * dist/index.html is the static host's SPA fallback, and prerender-blog stamps it
 * with the landing canonical «/» once it has written articles. Every /baza/<slug>/
 * URL without its own file is then served that shell and tells a crawler «I am a
 * duplicate of /», which deindexes the knowledge base outright. prerender-blog
 * avoids exactly this for articles by not stamping when it wrote none; here the
 * stamp is already there, so when this run failed to fetch the base and wrote zero
 * KB pages the fallback goes back to the canonical-less shell (the landing «/»
 * then has no canonical for that build too). A healthy empty base, or a backend
 * without the table yet, keeps «/»: there is no /baza/ page to protect.
 * Returns the new shell, or null for «leave it».
 */
export function fallbackShellWithoutKbPages(indexHtml, { pagesWritten, fetchFailed }) {
  if (pagesWritten > 0 || !fetchFailed) return null;
  if (!/<link rel="canonical"/.test(indexHtml)) return null;
  return stripCanonicalTags(indexHtml);
}

// ── «Решения» (slice 4, step 4.7, frame 6) ──────────────────────────────────

const LABEL_VERIFIED = (t, date) => labelHtml({ kind: "verified", text: t("home.knowledgeBase.checkedOn", { date }) });

/**
 * A source chip without JS: <details> opens the quote and the link to the
 * clause on the guest document page, like the SPA's popover (frame 4).
 */
function solutionChipsHtml(solution, entry, t) {
  return kbItemChips(solution, entry)
    .map((chip) => {
      const link =
        chip.docSlug
          ? `<a href="${escapeHtml(`${kbDocPath(chip.docSlug)}${chip.anchor ? `#${chip.anchor}` : ""}`)}">${escapeHtml(t("home.knowledgeBase.solutions.openClause"))}</a>`
          : "";
      const quotes = chip.quotes.map((quote) => `<blockquote>«…${escapeHtml(quote)}…»</blockquote>`).join("");
      return `<details class="kb-cite"><summary>${escapeHtml(chip.label)}</summary><p>${escapeHtml(chip.heading)}</p>${quotes}${link}</details>`;
    })
    .join(" ");
}

/** data-when="base:gklv zone:wet": which case an item belongs to. */
function whenAttr(entry) {
  if (!entry.when) return "";
  const value = Object.entries(entry.when).map(([k, v]) => `${k}:${v}`).join(" ");
  return ` data-when="${escapeHtml(value)}"`;
}

/**
 * Every case of the card in the HTML (frame 6): items outside the default case
 * carry `hidden`, the toggles only hide, so a crawler reads the whole card.
 * Returns the parts of tpl-kb-solution: the labels under the title, and the
 * card body (guest button, case toggles, sections, the closing notes).
 */
export function kbSolutionCardParts(solution, t) {
  const choice = kbDefaultChoice(solution);
  const checked = kbSolutionCheckedDate(solution);
  const docs = kbSolutionDocuments(solution);
  const rec = (entry) => (entry.recommendation ? ` ${escapeHtml(t("home.knowledgeBase.solutions.recommendation"))}` : "");
  const hidden = (entry) => (kbItemVisible(entry, choice) ? "" : " hidden");
  const li = (entry) =>
    `<li${whenAttr(entry)}${hidden(entry)}>${escapeHtml(entry.text)}${rec(entry)} ${solutionChipsHtml(solution, entry, t)}</li>`;
  const section = (key, body) => `<h2>${escapeHtml(t(`home.knowledgeBase.solutions.${key}`))}</h2>${body}`;

  const conditions = solution.conditions
    .map(
      (c) =>
        `<div class="kb-condition" data-condition="${escapeHtml(c.key)}"><p id="kb-cond-${escapeHtml(c.key)}" class="kb-note">${escapeHtml(c.label)}</p><div class="blog-topics" style="margin-top:0" role="group" aria-labelledby="kb-cond-${escapeHtml(c.key)}">${c.options
          .map(
            (o) =>
              `<button type="button" class="blog-topic" data-option="${escapeHtml(o.key)}" aria-pressed="${choice[c.key] === o.key}">${escapeHtml(o.label)}</button>`,
          )
          .join(" ")}</div></div>`,
    )
    .join("");
  const numbers = solution.numbers.length
    ? section(
        "numbers",
        `<table><tbody><tr><th scope="col">${escapeHtml(t("home.knowledgeBase.solutions.numbersWhat"))}</th><th scope="col">${escapeHtml(
          t("home.knowledgeBase.solutions.numbersValue"),
        )}</th><th scope="col">${escapeHtml(t("home.knowledgeBase.solutions.numbersSource"))}</th></tr>${solution.numbers
          .map(
            (n) =>
              `<tr${whenAttr(n)}${hidden(n)}><td>${escapeHtml(n.what)}${rec(n)}</td><td>${escapeHtml(n.value)}</td><td>${solutionChipsHtml(solution, n, t)}</td></tr>`,
          )
          .join("")}</tbody></table>`,
      )
    : "";

  const labels =
    checked || docs.length
      ? `<div class="article-labels">${checked ? LABEL_VERIFIED(t, checked) : ""}${
          docs.length ? `<span>${escapeHtml(t("home.knowledgeBase.solutions.documents", { list: docs.join(", ") }))}</span>` : ""
        }</div>`
      : "";
  const body = [
    // The static snapshot is what a guest from search sees: «Спросить Шурика» leads
    // to sign-up, like on the document pages (decision D6).
    `<div class="kb-actions">${askShurikHtml(t, "primary")}</div>`,
    conditions ? `<div class="kb-conditions">${conditions}</div>` : "",
    `<div class="article-body is-flow kb-solution">`,
    solution.steps.length ? section("steps", `<ol>${solution.steps.map(li).join("")}</ol>`) : "",
    solution.divergences.length ? section("divergences", `<ul>${solution.divergences.map(li).join("")}</ul>`) : "",
    numbers,
    solution.acceptance.length ? section("acceptance", `<ul>${solution.acceptance.map(li).join("")}</ul>`) : "",
    checked ? `<p class="kb-note">${escapeHtml(t("home.knowledgeBase.solutions.checkedWithSources", { date: checked }))}</p>` : "",
    `<p class="kb-note">${escapeHtml(t("home.knowledgeBase.solutions.disclaimer"))}</p>`,
    `</div>`,
  ].join("");
  return { labels, body };
}

export function kbSolutionRootHtml(row, t, chrome = null) {
  const solution = normalizeKbSolution(row);
  const { labels, body } = kbSolutionCardParts(solution, t);
  const summary = solution.summary ? `<p>${escapeHtml(solution.summary)}</p>` : "";
  return framed(
    chrome,
    "article",
    (cta) =>
      `<main class="article-main" id="main-content">${kbBreadcrumbsHtml(kbSolutionsTrail(t, solution), ARTICLE_CRUMBS)}<article aria-labelledby="kb-sol-title"><header class="article-intro kb-intro"><h1 id="kb-sol-title">${escapeHtml(solution.title)}</h1>${summary}${labels}</header><div class="kb-doc">${body}</div></article>${cta}</main>`,
  );
}

/** /baza/resheniya/<slug>/: the whole card, its head and the inlined row for the SPA. */
export function kbSolutionPageHtml(template, row, t, cssAssets = [], chrome = null) {
  const solution = normalizeKbSolution(row);
  let html = withKbHead(template, {
    title: kbSolutionTitle(solution),
    description: kbSolutionDescription(solution),
    canonicalPath: kbSolutionPath(solution.slug),
    jsonLd: kbSolutionJsonLd(solution, t),
    cssAssets,
  });
  const data = `<script type="application/json" id="${KB_SOLUTION_DATA_ID}">${jsonForScriptTag(row)}</script>`;
  html = html.replace(/<div id="root"><\/div>/, () => `<div id="root">${kbSolutionRootHtml(row, t, chrome)}</div>\n    ${data}`);
  return html;
}

/** /baza/resheniya/: every published card as a tile with its label and summary (tpl-kb-solutions). */
export function kbSolutionsRootHtml(rows, t, chrome = null) {
  const solutions = sortKbSolutions(rows.map(normalizeKbSolution));
  const cards = solutions
    .map((s) => {
      const checked = kbSolutionCheckedDate(s);
      return `<a class="kb-sol" href="${escapeHtml(kbSolutionPath(s.slug))}">${checked ? LABEL_VERIFIED(t, checked) : ""}<strong>${escapeHtml(s.title)}</strong>${
        s.summary ? `<span>${escapeHtml(s.summary)}</span>` : ""
      }</a>`;
    })
    .join("");
  const lead = `${t("home.knowledgeBase.solutions.description")} · ${solutionsCountText(t, solutions.length)}`;
  return framed(chrome, "list", (cta) =>
    listMainHtml(kbSolutionsTrail(t), t("home.knowledgeBase.solutions.title"), lead, "Решения", `<div class="kb-sol-grid">${cards}</div>`, cta),
  );
}

export function kbSolutionsPageHtml(template, rows, t, cssAssets = [], chrome = null) {
  const solutions = sortKbSolutions(rows.map(normalizeKbSolution));
  const title = kbSolutionsTitle();
  const description = kbSolutionsDescription(t, solutions.length);
  const html = withKbHead(template, {
    title,
    description,
    canonicalPath: KB_SOLUTIONS_PATH,
    ogType: "website",
    jsonLd: kbCollectionJsonLd(t, {
      items: kbSolutionsItems(solutions),
      name: title,
      description,
      path: KB_SOLUTIONS_PATH,
      trail: kbSolutionsTrail(t),
    }),
    cssAssets,
  });
  return html.replace(/<div id="root"><\/div>/, () => `<div id="root">${kbSolutionsRootHtml(rows, t, chrome)}</div>`);
}

/**
 * The cards the prerenderer publishes: a safe slug and a title. One list feeds
 * the pages, the sitemap, the index count and llms.txt.
 */
export function kbUsableSolutionRows(rows) {
  return rows.filter((row) => isSafeSlug(row?.slug) && typeof row?.title === "string" && row.title.trim());
}

/**
 * The «Решения» pages to write: the folder and one page per card, nothing at all
 * while no card is published (no empty folder, frame 1). Rows with an unusable
 * slug or no title are skipped like documents.
 */
export function kbSolutionPages(template, rows, t, cssAssets = [], chrome = null) {
  const usable = kbUsableSolutionRows(rows);
  if (!usable.length) return [];
  return [
    { path: KB_SOLUTIONS_PATH, html: kbSolutionsPageHtml(template, usable, t, cssAssets, chrome) },
    ...usable.map((row) => ({ path: kbSolutionPath(row.slug), html: kbSolutionPageHtml(template, row, t, cssAssets, chrome) })),
  ];
}

/** Sitemap lines for the folder and every card; a card's lastmod is the Moscow date of its updated_at. */
export function kbSolutionSitemapUrls(rows, today) {
  const usable = kbUsableSolutionRows(rows);
  if (!usable.length) return [];
  return [
    `  <url><loc>${escapeHtml(`${SITE_ORIGIN}${KB_SOLUTIONS_PATH}`)}</loc><lastmod>${today}</lastmod></url>`,
    ...usable.map((row) => {
      const lastmod = kbMoscowIsoDate(row.updated_at) ?? today;
      return `  <url><loc>${escapeHtml(`${SITE_ORIGIN}${kbSolutionPath(row.slug)}`)}</loc><lastmod>${lastmod}</lastmod></url>`;
    }),
  ];
}

// ── «Что изменилось» (slice 8, step 8.4, frame 5) ───────────────────────────

function changePartHtml(part) {
  const text = escapeHtml(part.text);
  if (part.doc) return `<a href="${escapeHtml(kbDocPath(part.doc))}">${text}</a>`;
  if (part.solution) return `<a href="${escapeHtml(kbSolutionPath(part.solution))}">${text}</a>`;
  return text;
}

/** /baza/izmeneniya/: the same months and lines as the in-app page, links to the public pages (tpl-kb-changes). */
export function kbChangesRootHtml(rows, t, chrome = null) {
  const months = kbChangeMonths(rows, t, "ru");
  const body = months.length
    ? months
        .map(
          (m) =>
            `<h2 class="kb-month">${escapeHtml(m.label)}</h2><ul class="kb-list">${m.entries
              .map(
                (e) =>
                  `<li class="kb-change"><time${e.iso ? ` datetime="${escapeHtml(e.iso)}"` : ""}>${escapeHtml(e.date)}</time><p>${e.parts.map(changePartHtml).join("")}${
                    e.note ? `<br><span class="kb-note">${escapeHtml(e.note)}</span>` : ""
                  }</p></li>`,
              )
              .join("")}</ul>`,
        )
        .join("")
    : `<p class="kb-note">${escapeHtml(t("home.knowledgeBase.changes.empty"))}</p>`;
  return framed(chrome, "list", (cta) =>
    listMainHtml(kbChangesTrail(t), t("home.knowledgeBase.changes.guestTitle"), t("home.knowledgeBase.changes.subtitle"), "Изменения", body, cta),
  );
}

export function kbChangesPageHtml(template, rows, t, cssAssets = [], chrome = null) {
  const html = withKbHead(template, {
    title: kbChangesTitle(t),
    description: kbChangesDescription(t),
    canonicalPath: KB_CHANGES_PATH,
    ogType: "website",
    jsonLd: kbChangesJsonLd(t),
    cssAssets,
  });
  return html.replace(/<div id="root"><\/div>/, () => `<div id="root">${kbChangesRootHtml(rows, t, chrome)}</div>`);
}

export function kbChangesSitemapUrls(today) {
  return [`  <url><loc>${escapeHtml(`${SITE_ORIGIN}${KB_CHANGES_PATH}`)}</loc><lastmod>${today}</lastmod></url>`];
}
