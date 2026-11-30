#!/usr/bin/env node
// Build-time blog prerenderer (runs after `vite build`, see package.json).
//
// Why: the site is a static SPA on Timeweb (no server control), while the
// crawlers that matter for the blog's mission — YandexBot, GPTBot, ClaudeBot,
// PerplexityBot — fetch raw HTML and execute little or no JS. This script
// gives every published article a real static HTML file on the SAME domain:
//
//   dist/blog/index.html            — article list (crawlable <a> links)
//   dist/blog/<slug>/index.html     — full article HTML + meta + JSON-LD
//   dist/sitemap.xml                — static routes + articles
//   dist/blog/feed.xml              — RSS 2.0 with full content
//   dist/blog/dzen.xml              — RSS for Dzen (its tag set; see dzenFeedConfig.mjs)
//   dist/llms.txt                   — LLM-crawler orientation file
//
// Mechanics: takes dist/index.html as the app shell, swaps the head tags for
// per-page SEO tags, injects the page markup into #root (rendered by
// dist-ssr/public-pages.js from the same React components a person sees, so
// it must run after `vite build --ssr`). React re-renders over it on
// hydration (the inlined __BLOG_*_DATA__ JSON feeds React Query's
// initialData so the client paints identical content with no refetch), and
// links the CSS chunks that carry the public site styles (.rv-site)
// (they are code-split out of the entry CSS).
//
// Fail-soft by design: with no reachable Supabase (CI placeholder env, local
// offline builds) it still writes a static-routes-only sitemap and exits 0 —
// a broken blog fetch must never fail the product build. Publishing flow:
// articles appear on the site instantly (SPA reads the DB), and get their
// static SEO snapshot on the next deploy.
//
// Keep the head/JSON-LD shapes in sync with src/lib/blog/seo.ts and
// src/lib/blog/jsonld.ts (the runtime twins).

import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { existsSync, realpathSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import createDOMPurify from "dompurify";
import { sanitizeArticleHtmlWith } from "../src/lib/blog/sanitizeConfig.mjs";
import { annotateArticleHtml } from "../src/lib/blog/anchorsConfig.mjs";
import { faqJsonLdFromDoc } from "../src/lib/blog/faqConfig.mjs";
import { dzenArticleHtml, dzenFeedXml } from "../src/lib/blog/dzenFeedConfig.mjs";
import { STATIC_ROUTES, llmsTxt } from "./lib/site-index.mjs";
import { stripPublicPage } from "./lib/public-prerender.mjs";
import { loadSsrEntry } from "./lib/ssr-entry.mjs";
import { collectTagHubs, isIndexableTag, pluralizeRu, postsForTagSlug, tagNamesForSlug } from "../src/lib/blog/tagsConfig.mjs";

// fileURLToPath (not new URL().pathname) so a build path containing a space or
// non-ASCII char decodes correctly instead of staying percent-encoded.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");

const SITE_ORIGIN = "https://rovno.ai";
const SITE_NAME = "Ровно ИИ";
const BLOG_TITLE = "Блог Ровно";
// Mirrors BLOG_CRUMB in src/lib/blog/jsonld.ts: the blog's step in breadcrumbs.
const BLOG_CRUMB = "Блог";
const BLOG_DESCRIPTION =
  "Статьи команды Ровно о том, как вести стройку без хаоса: сметы, закупки, приёмка работ, контроль подрядчиков и ИИ на объекте.";

// STATIC_ROUTES (the sitemap's static part) and llms.txt live in
// ./lib/site-index.mjs, where vitest checks them (site-redesign 1.8).


// Public routes that ship no prerendered body but still need a self-canonical.
//
// Why: the app answers on several hosts (rovno.ai, www.rovno.ai, стройагент.рф)
// and Timeweb App Platform serves the same files on all of them. index.html
// carries a client-side www -> apex redirect, but a crawler that does not run JS
// (YandexBot) never executes it, so without a canonical every one of those hosts
// is an independent, indexable copy of the site.
//
// These four are 1:1 files, so they are written unconditionally. The landing "/"
// is NOT in this list: it is dist/index.html, which doubles as Caddy's SPA
// fallback, so its canonical is inherited by every URL that has no file of its
// own. That makes WHEN it is written load-bearing — see the write in main().
const LEGAL_SHELL_ROUTES = ["/offer/", "/privacy/", "/refund/", "/contacts/"];

// The sitemap deliberately advertises ONLY the Russian landing.
//
// The English variant exists at `/?lang=en`, but that URL serves this same
// static shell: byte-identical Russian HTML, `<html lang="ru">`, Russian title
// and description. English only appears once JS has run. A sitemap is read
// mostly by crawlers that do not run JS (GPTBot, ClaudeBot, PerplexityBot, and
// Google's pre-render pass), so annotating the pair here would hand them two
// identical Russian documents and assert they are a translation pair — a claim
// the bytes contradict.
//
// The on-page hreflang in LandingSeo is a different case and stays: it only
// exists after JS has run, and for a client that ran the JS the English
// alternate is genuinely there. Restore the sitemap annotations when (and only
// when) a real static English landing is prerendered.

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const escapeXml = escapeHtml;

// Sanitize article body HTML for the static snapshot, using the SAME allow-list
// as the live SPA render (sanitizeConfig.mjs). This static file is served to
// anonymous visitors and crawlers before React hydrates, so it must not carry
// any HTML the live path would strip. Lazy jsdom init preserves the script's
// fail-soft contract; if the sanitizer itself ever throws, fall back to escaped
// (inert) text rather than emitting raw content_html or breaking the build.
let _articlePurify = null;
function sanitizeArticleBody(html) {
  try {
    if (!_articlePurify) _articlePurify = createDOMPurify(new JSDOM("").window);
    return sanitizeArticleHtmlWith(_articlePurify, html ?? "");
  } catch (err) {
    log(`sanitize failed, escaping article body: ${err?.message ?? err}`);
    return escapeHtml(html ?? "");
  }
}

// Sanitize, then stamp heading ids and prepend the TOC — the same order, and
// the same anchorsConfig.mjs pass, that BlogPostPage runs at render time. If the two
// disagreed, every #deep-link a crawler indexed from the static snapshot would
// break the moment React hydrated and replaced the markup.
//
// One lazily-built jsdom window, reused across articles (same shape as the
// purify singleton above). `new JSDOM(html)` per post would build and leak a
// full window each time, and would run jsdom's CSS parser over any <style> in
// the body just to spray parse errors into the build log. DOMParser skips both
// and mirrors what BlogPostPage does in the browser.
let _articleDom = null;
function parseArticleHtml(source) {
  if (!_articleDom) _articleDom = new JSDOM("");
  return new _articleDom.window.DOMParser().parseFromString(source, "text/html");
}

function renderArticleBody(html) {
  const safe = sanitizeArticleBody(html);
  try {
    return annotateArticleHtml(safe, parseArticleHtml).html;
  } catch (err) {
    log(`anchor pass failed, serving unanchored body: ${err?.message ?? err}`);
    return safe;
  }
}

/** JSON safe to embed in <script> (no `</script>` breakout). */
function jsonForScriptTag(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

function log(message) {
  console.log(`[prerender-blog] ${message}`);
}

// ---------------------------------------------------------------------------
// Env: process.env first, then .env.local / .env (KEY=VALUE lines)
// ---------------------------------------------------------------------------

async function loadEnvFallback() {
  const wanted = ["VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY"];
  const out = {};
  for (const key of wanted) {
    if (process.env[key]) out[key] = process.env[key];
  }
  for (const file of [".env.local", ".env"]) {
    if (wanted.every((k) => out[k])) break;
    const filePath = path.join(ROOT, file);
    if (!existsSync(filePath)) continue;
    const text = await readFile(filePath, "utf8");
    for (const line of text.split("\n")) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*("?)(.*)\2\s*$/);
      if (match && wanted.includes(match[1]) && !out[match[1]]) {
        out[match[1]] = match[3];
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

const POST_COLUMNS =
  "id,author_id,slug,title,subtitle,excerpt,content,content_html,cover_image_url," +
  "seo_title,seo_description,tags,locale,status,published_at,reading_time_minutes," +
  "word_count,created_at,updated_at,author:blog_authors(id,display_name,avatar_url,bio)";

/**
 * Project a full post down to the columns the runtime LIST query actually selects.
 *
 * `__BLOG_LIST_DATA__` seeds React Query's ["blog-posts","published","all"] key, whose
 * queryFn selects POST_LIST_COLUMNS -- no `content`, no `content_html`, no `seo_*`. The
 * prerenderer fetched the full rows because it needs `content` to build the FAQPage and
 * `content_html` to render the body. Inlining them into the LIST feed shipped every
 * article's entire HTML into /blog/index.html and into EVERY tag hub, N x M.
 */
function toListPost(post) {
  const { content, content_html, seo_title, seo_description, ...rest } = post;
  void content;
  void content_html;
  void seo_title;
  void seo_description;
  return rest;
}

async function fetchPublishedPosts(env) {
  const base = env.VITE_SUPABASE_URL?.replace(/\/$/, "");
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) {
    throw new Error("VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are not set");
  }
  const url =
    `${base}/rest/v1/blog_posts?select=${encodeURIComponent(POST_COLUMNS)}` +
    `&status=eq.published&order=published_at.desc`;
  const response = await fetch(url, {
    headers: { apikey: key, authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(`PostgREST ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }
  return await response.json();
}

// ---------------------------------------------------------------------------
// Template handling
// ---------------------------------------------------------------------------

/** CSS chunks carrying the public site styles (.rv-site): blog pages are
 * whole site pages since site-redesign slice 2 (code-split away from the entry
 * CSS, so prerendered pages must link them explicitly). */
async function findBlogCssAssets() {
  const assetsDir = path.join(DIST, "assets");
  const result = [];
  for (const file of await readdir(assetsDir)) {
    if (!file.endsWith(".css")) continue;
    const text = await readFile(path.join(assetsDir, file), "utf8");
    if (text.includes(".rv-site")) {
      result.push(`/assets/${file}`);
    }
  }
  return result;
}

function buildHeadTags(page) {
  const tags = [];
  if (page.canonicalPath) {
    const canonical = `${SITE_ORIGIN}${page.canonicalPath}`;
    tags.push(`<link rel="canonical" href="${escapeHtml(canonical)}" />`);
    tags.push(`<meta property="og:url" content="${escapeHtml(canonical)}" />`);
  }
  tags.push(`<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`);
  // Thin tag hubs are served but must not be indexed. Mirrors useDocumentHead's
  // `robots` option, so the static snapshot and the hydrated page agree.
  if (page.robots) {
    tags.push(`<meta name="robots" content="${escapeHtml(page.robots)}" />`);
  }
  if (page.article) {
    if (page.article.publishedTime) {
      tags.push(`<meta property="article:published_time" content="${escapeHtml(page.article.publishedTime)}" />`);
    }
    if (page.article.modifiedTime) {
      tags.push(`<meta property="article:modified_time" content="${escapeHtml(page.article.modifiedTime)}" />`);
    }
    for (const tag of page.article.tags ?? []) {
      tags.push(`<meta property="article:tag" content="${escapeHtml(tag)}" />`);
    }
  }
  if (page.jsonLd) {
    tags.push(`<script type="application/ld+json" id="rv-jsonld">${jsonForScriptTag(page.jsonLd)}</script>`);
  }
  for (const href of page.cssAssets ?? []) {
    tags.push(`<link rel="stylesheet" href="${escapeHtml(href)}" />`);
  }
  return tags.join("\n    ");
}

/** Render a page from the app-shell template: swap title/description/OG,
 * append head extras, inject #root markup + inlined data script. */
function renderPage(template, page) {
  let html = template;

  // Use FUNCTION replacements everywhere below. The replacement values interpolate
  // author-controlled content (titles, descriptions, and page.rootHtml, the whole
  // rendered article body). String.prototype.replace interprets `$&`, `` $` ``,
  // `$'`, `$$` and `$n` in a replacement STRING, so a `$` sequence in a title or
  // post body would splice app-shell template fragments into the output. A function
  // replacement returns its value literally, disabling that interpretation.
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(page.title)}</title>`);
  html = html.replace(
    /<meta name="description"[^>]*\/>/,
    () => `<meta name="description" content="${escapeHtml(page.description)}" />`,
  );
  html = html.replace(
    /<meta property="og:title"[^>]*\/>/,
    () => `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
  );
  html = html.replace(
    /<meta property="og:description"[^>]*\/>/,
    () => `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
  );
  html = html.replace(
    /<meta property="og:type"[^>]*\/>/,
    () => `<meta property="og:type" content="${page.ogType ?? "website"}" />`,
  );
  if (page.ogImage) {
    html = html.replace(
      /<meta property="og:image"[^>]*\/>/,
      () => `<meta property="og:image" content="${escapeHtml(page.ogImage)}" />`,
    );
    html = html.replace(
      /<meta name="twitter:card"[^>]*\/>/,
      () => `<meta name="twitter:card" content="summary_large_image" />`,
    );
  }
  html = html.replace(
    /<meta name="twitter:title"[^>]*\/>/,
    () => `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
  );

  html = html.replace("</head>", () => `    ${buildHeadTags(page)}\n  </head>`);

  const dataScript = page.inlineData
    ? `<script type="application/json" id="${page.inlineData.id}">${jsonForScriptTag(page.inlineData.value)}</script>\n    `
    : "";
  html = html.replace(
    /<div id="root"><\/div>/,
    () => `<div id="root">${page.rootHtml}</div>\n    ${dataScript}`,
  );

  return html;
}

/**
 * Drop any canonical/og:url already present in the app shell.
 *
 * dist/index.html is BOTH a page we stamp a canonical into and the template
 * every blog page is rendered from. Running `npm run prerender` twice without a
 * fresh `vite build` would otherwise feed a stamped shell back in as the
 * template, and buildHeadTags would append a second canonical to every article —
 * two canonicals make a crawler ignore both. Normalizing on read makes the whole
 * script idempotent.
 */
function stripCanonicalTags(html) {
  return html
    .replace(/[ \t]*<link rel="canonical"[^>]*>\n?/g, "")
    .replace(/[ \t]*<meta property="og:url"[^>]*>\n?/g, "");
}

/**
 * App shell for a route that has no prerendered body: same markup as the SPA
 * fallback, plus the self-canonical that tells a non-JS crawler which host and
 * path own this document. Function replacement, per the note in renderPage.
 *
 * Canonical ONLY, deliberately no og:url. dist/index.html is Caddy's catch-all,
 * so an og:url there would be served for /share/estimate/<id>, /invite/accept/
 * <token> and /promo/redeem too, and the platforms that treat og:url as the
 * object's permanent id would point every shared preview card at the marketing
 * home page instead of the thing that was shared. canonical does not have that
 * failure mode (search engines consolidating those URLs onto "/" is wanted), and
 * a scraper with no og:url just uses the URL it fetched, which is already right.
 * Blog pages still get og:url from buildHeadTags: those are real 1:1 documents.
 */
function renderCanonicalShell(template, routePath) {
  const canonical = `${SITE_ORIGIN}${routePath}`;
  return template.replace(
    "</head>",
    () => `    <link rel="canonical" href="${escapeHtml(canonical)}" />\n  </head>`,
  );
}

// ---------------------------------------------------------------------------
// Page markup: rendered by the SSR bundle (dist-ssr/public-pages.js, built
// from src/ssr/public-pages.tsx), i.e. the same React components a person
// sees, inside the same site chrome (site-redesign 2.3). Only the breadcrumb
// trail stays here, for the BreadcrumbList JSON-LD below.
// ---------------------------------------------------------------------------

// Mirrors articleBreadcrumbTrail() in src/lib/blog/jsonld.ts. The visible trail and
// the BreadcrumbList markup must name the same things, or Google distrusts the markup.
function breadcrumbTrail(post) {
  return [
    { name: "Главная", path: "/" },
    { name: BLOG_CRUMB, path: "/blog/" },
    { name: post.title, path: `/blog/${post.slug}/` },
  ];
}

// ---------------------------------------------------------------------------
// JSON-LD (mirrors src/lib/blog/jsonld.ts)
// ---------------------------------------------------------------------------

const PUBLISHER = {
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_ORIGIN,
  logo: { "@type": "ImageObject", url: `${SITE_ORIGIN}/rovno-logo.png` },
};

function articleJsonLd(post) {
  const url = `${SITE_ORIGIN}/blog/${post.slug}/`;
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.seo_description ?? post.excerpt ?? undefined,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    inLanguage: post.locale === "en" ? "en" : "ru-RU",
    datePublished: post.published_at ?? undefined,
    dateModified: post.updated_at,
    publisher: PUBLISHER,
  };
  if (post.cover_image_url) article.image = [post.cover_image_url];
  if (post.author) {
    // Mirrors authorPersonJsonLd() in src/lib/blog/jsonld.ts.
    const person = { "@type": "Person", name: post.author.display_name };
    if (post.author.bio) person.description = post.author.bio;
    if (post.author.avatar_url) person.image = post.author.avatar_url;
    article.author = person;
  }
  if (post.word_count) article.wordCount = post.word_count;
  if (post.tags?.length) article.keywords = post.tags.join(", ");
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbTrail(post).map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: entry.name,
      item: entry.path === "/" ? SITE_ORIGIN : `${SITE_ORIGIN}${entry.path}`,
    })),
  };
  // Mirrors src/lib/blog/jsonld.ts — the static snapshot and the hydrated page
  // must declare the SAME structured data. Read from the TipTap doc, not the HTML.
  const faq = faqJsonLdFromDoc(post.content);
  return faq ? [article, breadcrumbs, faq] : [article, breadcrumbs];
}

function tagBreadcrumbTrail(tagName, slug) {
  return [
    { name: "Главная", path: "/" },
    { name: BLOG_CRUMB, path: "/blog/" },
    { name: `#${tagName}`, path: `/blog/tag/${slug}/` },
  ];
}

/** Mirrors tagPageJsonLd() in src/lib/blog/jsonld.ts. */
function tagPageJsonLd(tagName, slug, posts) {
  const url = `${SITE_ORIGIN}/blog/tag/${slug}/`;
  const collection = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `#${tagName}`,
    url,
    inLanguage: "ru-RU",
    publisher: PUBLISHER,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: posts.length,
      itemListElement: posts.map((post, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${SITE_ORIGIN}/blog/${post.slug}/`,
        name: post.title,
      })),
    },
  };
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: tagBreadcrumbTrail(tagName, slug).map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: entry.name,
      item: entry.path === "/" ? SITE_ORIGIN : `${SITE_ORIGIN}${entry.path}`,
    })),
  };
  return [collection, breadcrumbs];
}

function blogIndexJsonLd(posts) {
  const blog = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: BLOG_TITLE,
    url: `${SITE_ORIGIN}/blog/`,
    inLanguage: "ru-RU",
    publisher: PUBLISHER,
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: `${SITE_ORIGIN}/blog/${post.slug}/`,
      datePublished: post.published_at ?? undefined,
    })),
  };
  // Mirrors blogIndexBreadcrumbTrail() in src/lib/blog/jsonld.ts.
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Главная", item: SITE_ORIGIN },
      { "@type": "ListItem", position: 2, name: BLOG_CRUMB, item: `${SITE_ORIGIN}/blog/` },
    ],
  };
  return [blog, breadcrumbs];
}

// ---------------------------------------------------------------------------
// Feeds / sitemap / llms.txt
// ---------------------------------------------------------------------------

export function sitemapXml(posts) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [];
  for (const route of STATIC_ROUTES) {
    urls.push(`  <url><loc>${escapeXml(SITE_ORIGIN + route)}</loc><lastmod>${today}</lastmod></url>`);
  }
  for (const post of posts) {
    const lastmod = (post.updated_at ?? post.published_at ?? "").slice(0, 10) || today;
    urls.push(
      `  <url><loc>${escapeXml(`${SITE_ORIGIN}/blog/${post.slug}/`)}</loc><lastmod>${lastmod}</lastmod></url>`,
    );
  }
  // Tag hubs enter the sitemap only once they have real depth. A one-post tag page
  // competes with the article it links to; listing it is asking for index bloat.
  //
  // Gate on the SAME quantity the page itself uses (distinct posts at that slug).
  // Anything else and the sitemap advertises a URL this very build stamped
  // `noindex` — Search Console calls that "Submitted URL marked 'noindex'".
  for (const hub of collectTagHubs(posts)) {
    if (!isIndexableTag(postsForTagSlug(posts, hub.slug).length)) continue;
    urls.push(`  <url><loc>${escapeXml(`${SITE_ORIGIN}/blog/tag/${hub.slug}/`)}</loc><lastmod>${today}</lastmod></url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}

export function rssXml(posts) {
  const items = posts
    .map((post) => {
      const url = `${SITE_ORIGIN}/blog/${post.slug}/`;
      const pubDate = post.published_at ? new Date(post.published_at).toUTCString() : "";
      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(url)}</link>
      <guid isPermaLink="true">${escapeXml(url)}</guid>
      ${pubDate ? `<pubDate>${pubDate}</pubDate>` : ""}
      ${post.excerpt ? `<description>${escapeXml(post.excerpt)}</description>` : ""}
      <content:encoded><![CDATA[${sanitizeArticleBody(post.content_html).replaceAll("]]>", "]]]]><![CDATA[>")}]]></content:encoded>
    </item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(BLOG_TITLE)}</title>
    <link>${SITE_ORIGIN}/blog/</link>
    <atom:link href="${SITE_ORIGIN}/blog/feed.xml" rel="self" type="application/rss+xml" />
    <description>${escapeXml(BLOG_DESCRIPTION)}</description>
    <language>ru</language>
${items}
  </channel>
</rss>
`;
}

// Same sanitizer as every other render path, then reduced to Dzen's tag set.
// Fail-soft like renderArticleBody: a post whose body cannot be converted goes
// out with escaped text rather than breaking the build.
function dzenBody(post) {
  const safe = sanitizeArticleBody(post.content_html);
  try {
    return dzenArticleHtml(safe, parseArticleHtml, SITE_ORIGIN);
  } catch (err) {
    log(`dzen conversion failed for ${post.slug}, serving text: ${err?.message ?? err}`);
    return `<p>${escapeHtml(parseArticleHtml(safe).body.textContent ?? "")}</p>`;
  }
}

export function dzenXml(posts) {
  return dzenFeedXml(posts, {
    siteOrigin: SITE_ORIGIN,
    title: BLOG_TITLE,
    description: BLOG_DESCRIPTION,
    renderBody: dzenBody,
  });
}

/**
 * Every prerendered blog page of one build: the index, each article, each tag
 * hub. Pure (no fs), so vitest can check the generated HTML.
 *
 * `ssr` is the build-time renderer module (dist-ssr/public-pages.js in the
 * build, src/ssr/public-pages.tsx in vitest): renderBlogIndex, renderBlogArticle,
 * renderBlogTag. Head tags, JSON-LD and the inlined data stay here.
 * Returns [{ path: "/blog/...", html }].
 */
export function buildBlogPages({ template, posts, cssAssets, ssr }) {
  const pages = [];
  // Blog index
  const indexHtml = renderPage(template, {
    title: `${BLOG_TITLE} — стройка без хаоса`,
    description: BLOG_DESCRIPTION,
    canonicalPath: "/blog/",
    ogType: "website",
    jsonLd: posts.length > 0 ? blogIndexJsonLd(posts) : null,
    cssAssets,
    rootHtml: ssr.renderBlogIndex(posts),
    inlineData: { id: "__BLOG_LIST_DATA__", value: posts.map(toListPost) },
  });
  pages.push({ path: "/blog/", html: indexHtml });

  // Articles
  for (const post of posts) {
    const pageHtml = renderPage(template, {
      title: `${post.seo_title ?? post.title} — ${BLOG_TITLE}`,
      description: post.seo_description ?? post.excerpt ?? BLOG_DESCRIPTION,
      canonicalPath: `/blog/${post.slug}/`,
      ogType: "article",
      ogImage: post.cover_image_url,
      article: {
        publishedTime: post.published_at,
        modifiedTime: post.updated_at,
        tags: post.tags ?? [],
      },
      jsonLd: articleJsonLd(post),
      cssAssets,
      rootHtml: ssr.renderBlogArticle(post, renderArticleBody(post.content_html), posts),
      inlineData: { id: "__BLOG_POST_DATA__", value: post },
    });
    pages.push({ path: `/blog/${post.slug}/`, html: pageHtml });
  }

  // Tag hubs. Every tag gets a page (an inbound link must never 404); only the
  // ones with real depth are indexable — the rest carry noindex,follow so the
  // crawler still walks through to the articles.
  const hubs = collectTagHubs(posts);
  for (const hub of hubs) {
    const hubPosts = postsForTagSlug(posts, hub.slug);
    const names = tagNamesForSlug(posts, hub.slug);
    const name = names[0] ?? hub.slug;
    const indexable = isIndexableTag(hubPosts.length);
    const pageHtml = renderPage(template, {
      title: `#${name} — ${BLOG_TITLE}`,
      description: `Статьи Ровно по теме «${name}»: ${hubPosts.length} ${pluralizeRu(hubPosts.length, ["материал", "материала", "материалов"])}.`,
      canonicalPath: `/blog/tag/${hub.slug}/`,
      ogType: "website",
      robots: indexable ? undefined : "noindex, follow",
      jsonLd: indexable ? tagPageJsonLd(name, hub.slug, hubPosts) : null,
      cssAssets,
      rootHtml: ssr.renderBlogTag(hub.slug, posts),
      // The FULL published list, not just this hub's posts. __BLOG_LIST_DATA__ is
      // React Query initialData for the global ["blog-posts","published","all"]
      // key; seeding it with a filtered subset would poison /blog/ for the rest
      // of the session. BlogTagPage narrows it client-side.
      inlineData: { id: "__BLOG_LIST_DATA__", value: posts.map(toListPost) },
    });
    pages.push({ path: `/blog/tag/${hub.slug}/`, html: pageHtml });
  }
  return pages;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const templatePath = path.join(DIST, "index.html");
  if (!existsSync(templatePath)) {
    console.error("[prerender-blog] dist/index.html not found — run `vite build` first.");
    process.exit(1);
  }
  const template = stripCanonicalTags(stripPublicPage(await readFile(templatePath, "utf8")));

  let posts = [];
  let dataOk = false;
  try {
    const env = await loadEnvFallback();
    posts = await fetchPublishedPosts(env);
    dataOk = true;
    log(`fetched ${posts.length} published post(s)`);
  } catch (error) {
    log(`WARN: blog fetch failed — emitting static-only artifacts (${error.message})`);
  }

  // sitemap.xml is always written (static routes at minimum).
  await writeFile(path.join(DIST, "sitemap.xml"), sitemapXml(posts), "utf8");
  log("wrote sitemap.xml");

  await writeFile(path.join(DIST, "llms.txt"), llmsTxt(posts), "utf8");
  log("wrote llms.txt");

  // Legal shells are 1:1 files: each answers exactly one URL and nothing else, so
  // an unreachable Supabase must not be what leaves them uncanonicalized. Safe
  // above the gate for the same reason the landing shell is not.
  for (const routePath of LEGAL_SHELL_ROUTES) {
    const dir = path.join(DIST, ...routePath.split("/").filter(Boolean));
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "index.html"), renderCanonicalShell(template, routePath), "utf8");
  }
  log(`wrote ${LEGAL_SHELL_ROUTES.length} legal shell page(s)`);

  if (!dataOk) return;

  const cssAssets = await findBlogCssAssets();
  log(`blog css chunks: ${cssAssets.join(", ") || "none found"}`);

  const ssr = await loadSsrEntry(ROOT);
  if (!ssr) {
    console.error("[prerender-blog] dist-ssr/public-pages.js not found — run `vite build --ssr src/ssr/public-pages.tsx --outDir dist-ssr` first.");
    process.exit(1);
  }
  for (const page of buildBlogPages({ template, posts, cssAssets, ssr })) {
    const file = path.join(DIST, ...page.path.split("/").filter(Boolean), "index.html");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, page.html, "utf8");
  }
  const hubs = collectTagHubs(posts);
  const indexableHubs = hubs.filter((hub) => isIndexableTag(postsForTagSlug(posts, hub.slug).length)).length;
  log(`wrote blog/index.html, ${posts.length} article page(s), ${hubs.length} tag hub(s), ${indexableHubs} indexable`);

  await writeFile(path.join(DIST, "blog", "feed.xml"), rssXml(posts), "utf8");
  log("wrote blog/feed.xml");

  // Dzen reads its own feed; feed.xml above stays as it is (R-20261016-33).
  await writeFile(path.join(DIST, "blog", "dzen.xml"), dzenXml(posts), "utf8");
  log("wrote blog/dzen.xml");

  // Landing shell LAST, and only on a build that actually wrote article files.
  //
  // dist/index.html is Caddy's SPA fallback, so whatever canonical it carries is
  // inherited by every URL with no file of its own — including every article URL
  // search engines have already indexed, on any build that did not write that
  // article. Stamping the landing canonical then hands each of those URLs an
  // explicit "duplicate of /" verdict, which deindexes the blog outright instead
  // of merely thinning it, and consolidation is far stickier to undo than missing
  // content. `vite build` empties dist before this runs, so the previous deploy's
  // files are never there to cover.
  //
  // TWO inputs reach that state and `dataOk` only excludes the first: a fetch that
  // THREW (returns above), and a fetch that SUCCEEDED WITH AN EMPTY LIST — an RLS
  // change on blog_posts, or a build pointed at a project that has no published
  // rows, both produce a perfectly healthy `200 []`. (This repo's own .env.local
  // returns exactly that today.) A bad or rotated key is NOT one of them: that is
  // a 401, which throws and is already covered by `dataOk`. So gate on the
  // artifacts actually written, not on how the fetch went.
  //
  // Rendered from the pristine in-memory `template`, after every page that reads
  // it, so no page can end up with two canonicals.
  //
  // RESIDUAL: an article published AFTER this build is served by the fallback
  // until the next deploy, and so reports "/" as its canonical for that window.
  // A non-JS crawler sees the landing markup there (prerender-public.mjs); the article
  // gets its own canonical the moment a deploy renders it. Publishing already
  // triggers that rebuild on prod (blog-rebuild-frontend from the admin, the
  // door's publish for Shurik's posts), so the window is one Timeweb build long.
  if (posts.length > 0) {
    await writeFile(path.join(DIST, "index.html"), renderCanonicalShell(template, "/"), "utf8");
    log("wrote landing canonical shell");
  } else {
    log("skipped landing canonical shell — no article files were written");
  }
}

// Run only as a script (`node scripts/prerender-blog.mjs`), not when vitest
// imports buildBlogPages.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  await main();
}
