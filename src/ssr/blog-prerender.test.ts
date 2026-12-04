// site-redesign 2.3 (look of 2.5 and 2.6): the prerendered blog pages (index, article, tag hub) are
// the SAME React components a person sees, inside the new site chrome, not a
// string-template twin with the old footer. JSON-LD and the inlined data
// scripts stay exactly what they were.
import { describe, expect, it } from "vitest";
import * as ssr from "@/ssr/public-pages";
import { buildBlogPages } from "../../scripts/prerender-blog.mjs";

const TEMPLATE = `<!doctype html>
<html lang="ru">
  <head>
    <title>Ровно ИИ — управление строительными проектами</title>
    <meta name="description" content="старое" />
    <meta property="og:title" content="старое" />
    <meta property="og:description" content="старое" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="https://rovno.ai/rovno-logo.png" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="старое" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/index.js"></script>
  </body>
</html>`;

const AUTHOR = { id: "a1", display_name: "Влад Горлов", avatar_url: null, bio: "Основатель Ровно." };

function post(slug: string, title: string, tags: string[], published: string) {
  return {
    id: `id-${slug}`,
    author_id: "a1",
    slug,
    title,
    subtitle: `Подзаголовок ${title}`,
    excerpt: `Анонс ${title}`,
    content: { type: "doc", content: [] },
    content_html: `<h2>Раздел ${title}</h2><p>Текст статьи ${title}.</p>`,
    cover_image_url: null,
    seo_title: null,
    seo_description: null,
    tags,
    locale: "ru",
    status: "published",
    published_at: published,
    reading_time_minutes: 4,
    word_count: 300,
    created_at: published,
    updated_at: published,
    author: AUTHOR,
  };
}

const POSTS = [
  post("smeta-bez-khaosa", "Смета без хаоса", ["сметы", "закупки"], "2026-11-20T10:00:00Z"),
  post("priemka-rabot", "Приёмка работ", ["сметы"], "2026-11-10T10:00:00Z"),
];

const pages = buildBlogPages({ template: TEMPLATE, posts: POSTS, cssAssets: ["/assets/site.css"], ssr });
const byPath = new Map<string, string>(pages.map((page: { path: string; html: string }) => [page.path, page.html]));

function rootOf(html: string): string {
  const match = html.match(/<div id="root">([\s\S]*?)<\/div>\n\s*<script type="application\/json"/);
  if (!match) throw new Error("no #root markup");
  // React separates adjacent text nodes with empty comments ("#<!-- -->сметы").
  return match[1].split("<!-- -->").join("");
}

function jsonLd(html: string): unknown {
  const match = html.match(/<script type="application\/ld\+json" id="rv-jsonld">([\s\S]*?)<\/script>/);
  return match ? JSON.parse(match[1]) : null;
}

const CASES = [
  { path: "/blog/", h1: "Полезные материалы для строительных команд", data: "__BLOG_LIST_DATA__" },
  { path: "/blog/smeta-bez-khaosa/", h1: "Смета без хаоса", data: "__BLOG_POST_DATA__" },
  { path: "/blog/tag/smety/", h1: "#сметы", data: "__BLOG_LIST_DATA__" },
] as const;

describe("blog prerender (site-redesign 2.3)", () => {
  it("writes the index, every article and every tag hub", () => {
    expect([...byPath.keys()].sort()).toEqual(
      ["/blog/", "/blog/priemka-rabot/", "/blog/smeta-bez-khaosa/", "/blog/tag/smety/", "/blog/tag/zakupki/"].sort(),
    );
  });

  it.each(CASES)("$path is the React page inside the new site chrome", ({ path, h1 }) => {
    const root = rootOf(byPath.get(path)!);
    expect(root).toContain("rv-site");
    expect(root).toContain('class="site-header"');
    expect(root).toContain('class="landing-footer"');
    expect(root).toContain('aria-label="Основная навигация"');
    expect(root).toMatch(new RegExp(`<h1[^>]*>${h1}</h1>`));
    // The body is the new site's page, not the old .rv-landing look.
    expect(root).not.toContain('class="rv-landing"');
    expect(root).toContain('id="main-content"');
    expect(root).toContain('aria-label="Навигационная цепочка"');
    expect(root).toContain('class="final-cta"');
  });

  it.each(CASES)("$path no longer carries the old footer", ({ path }) => {
    expect(byPath.get(path)).not.toContain("ИИ-супервайзер стройки");
  });

  it.each(CASES)("$path keeps its inlined data script", ({ path, data }) => {
    expect(byPath.get(path)).toContain(`<script type="application/json" id="${data}">`);
  });

  it("article body is sanitized, anchored and shown with breadcrumbs, tags and the author bio", () => {
    const root = rootOf(byPath.get("/blog/smeta-bez-khaosa/")!);
    expect(root).toMatch(/<h2[^>]*id="[^"]+"[^>]*>Раздел Смета без хаоса<\/h2>/);
    expect(root).toContain("Текст статьи Смета без хаоса.");
    expect(root).toContain('class="blog-breadcrumbs article-breadcrumbs"');
    expect(root).toContain('<span aria-current="page">Смета без хаоса</span>');
    expect(root).toContain('href="/blog/tag/smety/"');
    expect(root).toContain("Основатель Ровно.");
    // The related-posts block reaches the crawler too: same as on screen.
    expect(root).toContain('href="/blog/priemka-rabot/"');
  });

  it("index and tag hub link every listed article", () => {
    const index = rootOf(byPath.get("/blog/")!);
    expect(index).toContain('href="/blog/smeta-bez-khaosa/"');
    expect(index).toContain('href="/blog/priemka-rabot/"');
    const hub = rootOf(byPath.get("/blog/tag/smety/")!);
    expect(hub).toContain('href="/blog/smeta-bez-khaosa/"');
    expect(hub).toContain('href="/blog/priemka-rabot/"');
    expect(hub).toContain("2 статьи по этой теме");
  });

  it("JSON-LD stays as before, plus the BreadcrumbList of /blog/", () => {
    const index = jsonLd(byPath.get("/blog/")!) as Array<{ "@type": string; blogPost?: unknown[]; itemListElement?: Array<{ name: string }> }>;
    expect(index.map((block) => block["@type"])).toEqual(["Blog", "BreadcrumbList"]);
    expect(index[0].blogPost).toHaveLength(2);
    expect(index[1].itemListElement!.map((item) => item.name)).toEqual(["Главная", "Блог"]);
    const article = jsonLd(byPath.get("/blog/smeta-bez-khaosa/")!) as Array<{ "@type": string }>;
    expect(article.map((block) => block["@type"])).toEqual(["Article", "BreadcrumbList"]);
    const hub = jsonLd(byPath.get("/blog/tag/smety/")!) as Array<{ "@type": string }>;
    expect(hub.map((block) => block["@type"])).toEqual(["CollectionPage", "BreadcrumbList"]);
    // One-post hub: noindex and no JSON-LD.
    const thin = byPath.get("/blog/tag/zakupki/")!;
    expect(thin).toContain('<meta name="robots" content="noindex, follow" />');
    expect(jsonLd(thin)).toBeNull();
  });
});
