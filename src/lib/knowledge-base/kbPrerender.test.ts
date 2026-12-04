import { describe, expect, it } from "vitest";
import ruLocale from "@/locales/ru.json";
import {
  createTranslator,
  fallbackShellWithoutKbPages,
  escapeHtml,
  KB_RESERVED_SLUGS,
  kbDocumentRootHtml,
  kbChangesPageHtml,
  kbChangesSitemapUrls,
  kbClausesHtml,
  kbIndexPageHtml,
  kbPageHtml,
  kbSolutionPages,
  kbSolutionSitemapUrls,
  kbSitemapUrls,
  mergeIntoSitemap,
  stripCanonicalTags,
} from "./kbPrerenderConfig.mjs";
import { kbLlmsSection } from "./kbSeo.mjs";
import { normalizeKbSolution } from "./kbSolutions.mjs";
import { normalizeKbClause } from "./kbFullText.mjs";
import { SEAMS_ROW, SOLUTION_ROW, solutionRow } from "./kbSolutions.fixture";
import { CASE_CLAUSES, CASE_LAW_CLAUSES, kbCasePages, outsideRoot, t as caseT } from "./kbPrerender.cases";
import BEFORE from "./kbPrerender.before.json";
import { renderSiteChrome } from "@/ssr/public-pages";

const t = createTranslator(ruLocale as Record<string, string>);

const ROW = {
  doc_id: "SP-71",
  slug: "sp-71-13330",
  designation: "СП 71.13330",
  title: "Изоляционные & отделочные <покрытия>",
  category: "Свод правил",
  folder: "sp",
  display_mode: "full_text",
  object_types: ["ремонт квартир и домов"],
  domains: [],
  applicability_note: null,
  publisher: "",
  country: null,
  edition: "2017 с изменениями 1-4",
  effective_from: null,
  last_checked_at: "2026-10-13",
  source_links: [
    { url: "https://www.consultant.ru/document/x/", kind: "copy" },
    { url: "javascript:alert(1)", kind: "official" },
    { url: "https://minstroyrf.gov.ru/docs/14844/", kind: "official" },
  ],
  full_text_available: false,
  updated_at: "2026-10-19T22:00:00+00:00",
};

const TEMPLATE = `<!doctype html><html lang="ru"><head>
    <title>Ровно</title>
    <meta name="description" content="landing" />
    <meta property="og:title" content="landing" />
    <meta property="og:description" content="landing" />
    <meta property="og:type" content="website" />
    <meta name="twitter:title" content="landing" />
    <link rel="canonical" href="https://rovno.ai/" />
  </head><body><div id="root"></div></body></html>`;

describe("createTranslator", () => {
  it("resolves flat keys and interpolates", () => {
    expect(t("home.knowledgeBase.source.generic", { host: "normacs.ru" })).toBe("Открыть на сайте normacs.ru");
    expect(t("missing.key")).toBe("missing.key");
  });
});

describe("escapeHtml", () => {
  it("escapes markup and quotes", () => {
    expect(escapeHtml(`<a href="x">'&`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
  });
});

describe("kbDocumentRootHtml", () => {
  const html = kbDocumentRootHtml(ROW, t);

  it("renders breadcrumb, escaped heading, facts and the full-text note", () => {
    expect(html).toContain("База знаний");
    expect(html).toContain("Своды правил");
    expect(html).toContain('<h1 id="kb-doc-title">СП 71.13330 · Изоляционные &amp; отделочные &lt;покрытия&gt;</h1><p>Свод правил</p>');
    expect(html).toContain("<dt>Для чего</dt><dd>ремонт квартир и домов</dd>");
    expect(html).toContain("<dt>Проверено</dt><dd>13.10.2026</dd>");
    expect(html).toContain("<dt>Источник</dt><dd>Минстрой России, minstroyrf.gov.ru</dd>");
    expect(html).not.toContain("Издатель");
    expect(html).toContain('<p class="kb-note">Полный текст появится в базе позже.</p>');
  });

  it("renders source links official first, safe only, opening in a new tab", () => {
    const links = [
      ...html.matchAll(
        /<a href="([^"]+)" target="_blank" rel="noopener noreferrer" class="button (button--\w+) button--responsive"><span class="button-label"><span class="button-readable">([^<]+)<\/span>/g,
      ),
    ];
    expect(links.map((m) => [m[1], m[2], m[3]])).toEqual([
      ["https://minstroyrf.gov.ru/docs/14844/", "button--primary", "Открыть на сайте Минстроя"],
      ["https://www.consultant.ru/document/x/", "button--secondary", "Открыть в КонсультантПлюс"],
    ]);
    expect(html).not.toContain("javascript:");
  });

  it("offers guests «Спросить Шурика» and «Следить за изменениями», both leading to sign-up", () => {
    expect(html).toContain('<a href="/auth/signup" class="button button--secondary button--responsive"><span class="button-label"><span class="button-readable">Спросить Шурика</span>');
    expect(html).toContain('<a href="/auth/signup?next=%2Fbaza%2Fsp-71-13330%2F" class="button button--transparent button--responsive"><span class="button-label"><span class="button-readable">Следить за изменениями</span>');
  });
});

describe("kbPageHtml", () => {
  const html = kbPageHtml(TEMPLATE, ROW, t, ["/assets/blog.css"]);

  it("swaps title, description and a single canonical", () => {
    expect(html).toContain("<title>СП 71.13330 · Изоляционные &amp; отделочные &lt;покрытия&gt; — База знаний Ровно</title>");
    expect(html).toMatch(/<meta name="description" content="СП 71.13330 Изоляционные &amp; отделочные &lt;покрытия&gt;\. Свод правил\. Редакция: 2017/);
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html).toContain('<link rel="canonical" href="https://rovno.ai/baza/sp-71-13330/" />');
    expect(html).toContain('<link rel="stylesheet" href="/assets/blog.css" />');
    expect(html).not.toContain('content="landing"');
  });

  it("marks the page as an article of the site, like the blog pages", () => {
    expect(html).toContain('<meta property="og:type" content="article" />');
    expect(html).toContain('<meta property="og:site_name" content="Ровно ИИ" />');
    expect(html.match(/og:type/g)).toHaveLength(1);
  });

  it("inlines the row as JSON that cannot break out of the script tag", () => {
    const evil = kbPageHtml(TEMPLATE, { ...ROW, title: "</script><script>alert(1)</script>" }, t, []);
    expect(evil).toContain('<script type="application/json" id="__KB_DOC_DATA__">');
    expect(evil).not.toContain("</script><script>alert(1)");
  });

  it("is safe against $-patterns in content", () => {
    const html2 = kbPageHtml(TEMPLATE, { ...ROW, title: "$& $' $`" }, t, []);
    expect(html2).toContain("$&amp; $&#39; $`");
  });
});

describe("stripCanonicalTags", () => {
  it("drops canonical and og:url", () => {
    expect(stripCanonicalTags('<link rel="canonical" href="x" />\n<meta property="og:url" content="x" />\n<b/>')).toBe("<b/>");
  });
});

describe("sitemap", () => {
  it("builds one url per document with lastmod", () => {
    expect(kbSitemapUrls([ROW, { ...ROW, slug: "gost-1", updated_at: null }], "2026-10-20")).toEqual([
      "  <url><loc>https://rovno.ai/baza/sp-71-13330/</loc><lastmod>2026-10-19</lastmod></url>",
      "  <url><loc>https://rovno.ai/baza/gost-1/</loc><lastmod>2026-10-20</lastmod></url>",
    ]);
  });

  it("skips rows without a usable slug", () => {
    expect(kbSitemapUrls([{ ...ROW, slug: "" }, { ...ROW, slug: "a/b" }], "2026-10-20")).toEqual([]);
  });

  it("appends into the existing blog sitemap", () => {
    const blog = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://rovno.ai/</loc></url>\n</urlset>\n`;
    const merged = mergeIntoSitemap(blog, ["  <url><loc>https://rovno.ai/baza/a/</loc></url>"]);
    expect(merged).toBe(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://rovno.ai/</loc></url>\n  <url><loc>https://rovno.ai/baza/a/</loc></url>\n</urlset>\n`,
    );
  });

  it("replaces its own entries on a re-run instead of doubling them", () => {
    const once = mergeIntoSitemap(mergeIntoSitemap(null, []), ["  <url><loc>https://rovno.ai/baza/a/</loc><lastmod>2026-10-20</lastmod></url>"]);
    const twice = mergeIntoSitemap(once, ["  <url><loc>https://rovno.ai/baza/a/</loc><lastmod>2026-10-20</lastmod></url>"]);
    expect(twice.match(/baza\/a\//g)).toHaveLength(1);
  });

  it("creates a sitemap when there is none", () => {
    const merged = mergeIntoSitemap(null, ["  <url><loc>https://rovno.ai/baza/a/</loc></url>"]);
    expect(merged).toContain("<urlset");
    expect(merged).toContain("https://rovno.ai/baza/a/");
  });
});

describe("fallbackShellWithoutKbPages (the landing-canonical guard)", () => {
  const stamped = TEMPLATE;

  it("strips the landing canonical from the SPA fallback when the KB fetch failed and no page was written", () => {
    const out = fallbackShellWithoutKbPages(stamped, { pagesWritten: 0, fetchFailed: true });
    expect(out).not.toBeNull();
    expect(out).not.toContain('rel="canonical"');
    expect(out).toContain("<title>Ровно</title>");
  });

  it("leaves the fallback alone when KB pages exist", () => {
    expect(fallbackShellWithoutKbPages(stamped, { pagesWritten: 12, fetchFailed: false })).toBeNull();
    expect(fallbackShellWithoutKbPages(stamped, { pagesWritten: 12, fetchFailed: true })).toBeNull();
  });

  it("keeps the landing canonical when the base is healthy but empty or not deployed yet", () => {
    expect(fallbackShellWithoutKbPages(stamped, { pagesWritten: 0, fetchFailed: false })).toBeNull();
  });

  it("does nothing when the fallback carries no canonical", () => {
    expect(fallbackShellWithoutKbPages(stripCanonicalTags(stamped), { pagesWritten: 0, fetchFailed: true })).toBeNull();
  });
});

describe("full text in the static page (docs-library slice 2, step 2.6)", () => {
  const FULL = {
    ...ROW,
    full_text_available: true,
    text_label: "checking",
    text_base_year: 2017,
    edition_date: "2017-08-28",
    text_checked_at: "2026-10-22",
    text_source_url: "https://minstroyrf.gov.ru/docs/14844/",
    pending_amendments: [{ no: 1, url: "https://minstroyrf.gov.ru/docs/17946/" }],
  };
  const CLAUSES = [
    { anchor: "p-4", number: "4", level: 1, heading: "Общие положения", body: "", position: 1 },
    { anchor: "p-4-7", number: "4.7", level: 2, heading: null, body: "Учет работ <ведут> в журнале.", position: 2 },
  ];

  it("puts every clause with its anchor, the label and the edition line into the HTML", () => {
    const html = kbDocumentRootHtml(FULL, t, { clauses: CLAUSES, spFullText: true });
    expect(html).toContain('<div class="kb-text"><h2 id="p-4">4 Общие положения</h2>');
    expect(html).toContain('<p id="p-4-7"><strong>4.7 </strong>Учет работ &lt;ведут&gt; в журнале.</p></div>');
    expect(html).toContain('<div class="article-labels"><span class="kb-label kb-label--checking">Проверяется</span><span>Текст 2017 года, без изменений № 1</span></div>');
    expect(html).not.toContain(t("home.knowledgeBase.fullTextLater"));
    // The reader of tpl-kb-doctext: guest buttons, contents, search; no facts or source buttons.
    expect(html).toContain('<details class="site-toc kb-toc"><summary>Оглавление</summary><ol><li><a href="#p-4">4 Общие положения</a></li></ol></details>');
    expect(html).toContain('<input type="search" placeholder="Поиск по документу" aria-label="Поиск по документу">');
    expect(html).toContain('<a href="/auth/signup" class="button button--primary button--responsive">');
    expect(html).not.toContain("kb-facts");
  });

  it("with the SP switch off renders the slice-1 page: no text, the «later» line", () => {
    const html = kbDocumentRootHtml(FULL, t, { clauses: CLAUSES, spFullText: false });
    expect(html).not.toContain('id="p-4-7"');
    expect(html).not.toContain("kb-label");
    expect(html).not.toContain("kb-toc");
    expect(html).toContain(t("home.knowledgeBase.fullTextLater"));
  });

  it("writes no text block for a document without clauses", () => {
    expect(kbDocumentRootHtml(FULL, t, { clauses: [] })).not.toContain("kb-text");
    expect(kbPageHtml(TEMPLATE, FULL, t, [], { clauses: CLAUSES })).toContain('id="p-4-7"');
  });
});

describe("«Решения» guest pages (docs-library slice 4, step 4.7)", () => {
  const second = solutionRow({ slug: "pol-v-sanuzle-pod-plitku", title: "Пол в санузле под плитку", updated_at: "2026-10-26T00:00:00Z" });

  it("writes nothing while no card is published", () => {
    expect(kbSolutionPages(TEMPLATE, [], t)).toEqual([]);
    expect(kbSolutionPages(TEMPLATE, [{ slug: "../x", title: "Плохой" }], t)).toEqual([]);
    expect(kbSolutionSitemapUrls([], "2026-10-28")).toEqual([]);
    expect(kbIndexPageHtml(TEMPLATE, { sp: 1 }, t)).not.toContain("/baza/resheniya/");
  });

  it("writes the folder and one page per card", () => {
    const pages = kbSolutionPages(TEMPLATE, [SOLUTION_ROW, second], t);
    expect(pages.map((p) => p.path)).toEqual([
      "/baza/resheniya/",
      "/baza/resheniya/steny-v-sanuzle-pod-plitku/",
      "/baza/resheniya/pol-v-sanuzle-pod-plitku/",
    ]);
    const folder = pages[0].html;
    expect(folder).toContain('<link rel="canonical" href="https://rovno.ai/baza/resheniya/" />');
    expect(folder).toContain('<a class="kb-sol" href="/baza/resheniya/steny-v-sanuzle-pod-plitku/"><span class="kb-label kb-label--verified">Проверено 25.10.2026</span><strong>Стены в санузле под плитку</strong>');
    expect(folder).toContain("2 решения");
    expect(folder).toContain('"@type":"CollectionPage"');
  });

  it("puts every case of the card into the HTML; only the default case is shown", () => {
    const html = kbSolutionPages(TEMPLATE, [SOLUTION_ROW], t)[1].html;
    expect(html).toContain("<title>Стены в санузле под плитку: как сделать по нормам — База знаний Ровно</title>");
    expect(html).toContain('<link rel="canonical" href="https://rovno.ai/baza/resheniya/steny-v-sanuzle-pod-plitku/" />');
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html).toContain('<meta name="description" content="Как подготовить стены ванной или душевой под облицовку плиткой. По документам: СП 163.1325800, СП 71.13330" />');
    // Crumbs and markup match.
    expect(html).toContain('<a href="/baza/resheniya/">Решения</a>');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).toContain('"@type":"Article"');
    expect(html).toContain('"citation":[{"@type":"CreativeWork","name":"СП 163.1325800","url":"https://rovno.ai/baza/sp-163-1325800/"}');
    // Every case is in the page: the default one visible, the others hidden.
    expect(html).toContain('<li data-when="base:gklv zone:wet">Поверхности листов ГКЛВ покрыть гидроизолирующим составом.');
    expect(html).toContain('<li data-when="base:mineral" hidden>Основание из бетона огрунтовать перед облицовкой.');
    expect(html).toContain('<tr data-when="base:gklv"><td>Заход полосы гидроизоляции на листы (рекомендация)</td>');
    // The head row sits in <tbody>, like the React card: the site draws an article table's <tbody> as its own table.
    expect(html).toContain('<h2>Числа</h2><table><tbody><tr><th scope="col">');
    expect(html).not.toContain("<thead>");
    expect(html).toContain('<button type="button" class="blog-topic" data-option="mineral" aria-pressed="false">Бетон, кирпич, штукатурка</button>');
    // Sections, quotes and clause links, the check line and the guest CTA.
    for (const text of ["Шаги", "Числа", "Что проверить при приёмке", "Где источники расходятся"]) expect(html).toContain(`<h2>${text}</h2>`);
    expect(html).toContain("<summary>СП 163, п. 6.4.2.8</summary>");
    expect(html).toContain("<blockquote>«…должны быть покрыты гидроизолирующим составом…»</blockquote>");
    expect(html).toContain('<a href="/baza/sp-163-1325800/#p-6-4-2-8">Открыть пункт в документе</a>');
    expect(html).toContain("Проверено 25.10.2026");
    expect(html).toContain("Сверено с источниками, 25.10.2026");
    expect(html).toContain('<a href="/auth/signup" class="button button--primary button--responsive"><span class="button-label"><span class="button-readable">Спросить Шурика</span>');
    expect(html).toContain('<div class="article-labels"><span class="kb-label kb-label--verified">Проверено 25.10.2026</span><span>Документы: СП 163.1325800, СП 71.13330</span></div>');
    expect(html).toContain('<div class="article-body is-flow kb-solution"><h2>Шаги</h2><ol>');
    expect(html).toContain('<p class="kb-note">Сверено с источниками, 25.10.2026</p>');
    expect(html).toContain('<script type="application/json" id="__KB_SOLUTION_DATA__">');
  });

  it("adds the folder and every card to the sitemap, the index and llms.txt", () => {
    expect(kbSolutionSitemapUrls([SOLUTION_ROW, second], "2026-10-28")).toEqual([
      "  <url><loc>https://rovno.ai/baza/resheniya/</loc><lastmod>2026-10-28</lastmod></url>",
      "  <url><loc>https://rovno.ai/baza/resheniya/steny-v-sanuzle-pod-plitku/</loc><lastmod>2026-10-25</lastmod></url>",
      "  <url><loc>https://rovno.ai/baza/resheniya/pol-v-sanuzle-pod-plitku/</loc><lastmod>2026-10-26</lastmod></url>",
    ]);
    const index = kbIndexPageHtml(TEMPLATE, { sp: 1 }, t, [], 2);
    expect(index.indexOf('href="/baza/resheniya/"')).toBeLessThan(index.indexOf('href="/baza/razdel/sp/"'));
    expect(index).toContain("2 решения");
    const llms = kbLlmsSection({ sp: 1 }, t, [], [normalizeKbSolution(SOLUTION_ROW)]);
    expect(llms).toContain("- [Стены в санузле под плитку](https://rovno.ai/baza/resheniya/steny-v-sanuzle-pod-plitku/)");
    // A document can never take the folder's address.
    expect(KB_RESERVED_SLUGS.has("resheniya")).toBe(true);
  });

  it("dates the sitemap on the Moscow calendar", () => {
    const late = solutionRow({ updated_at: "2026-10-27T22:31:00Z" });
    expect(kbSolutionSitemapUrls([late], "2026-10-28")[1]).toContain("<lastmod>2026-10-28</lastmod>");
    const html = kbSolutionPages(TEMPLATE, [solutionRow({ reviewed_at: "2026-10-27T22:31:00Z" })], t)[1].html;
    expect(html).toContain("Проверено 28.10.2026");
    expect(html).toContain("Сверено с источниками, 28.10.2026");
  });

  it("lists the pages, the sitemap and llms.txt from the same usable cards", () => {
    const untitled = solutionRow({ slug: "bez-nazvaniya", title: "  " });
    expect(kbSolutionPages(TEMPLATE, [SOLUTION_ROW, untitled], t)).toHaveLength(2);
    expect(kbSolutionSitemapUrls([SOLUTION_ROW, untitled], "2026-10-28")).toHaveLength(2);
    expect(kbSolutionSitemapUrls([untitled], "2026-10-28")).toEqual([]);
    const bracketed = normalizeKbSolution(solutionRow({ title: "Швы [и стыки] \\ примыкания" }));
    expect(kbLlmsSection({}, t, [], [bracketed])).toContain(
      "- [Швы \\[и стыки\\] \\\\ примыкания](https://rovno.ai/baza/resheniya/steny-v-sanuzle-pod-plitku/)",
    );
  });

  it("puts the quote of every fact behind a chip into its <details>", () => {
    const html = kbSolutionPages(TEMPLATE, [SEAMS_ROW], t)[1].html;
    expect(html.match(/<details class="kb-cite">/g)).toHaveLength(1);
    expect(html).toContain(
      "<summary>СП 71, п. 7.4.13</summary><p>СП 71.13330 · п. 7.4.13</p>" +
        "<blockquote>«…швы должны быть заполнены специальными шовными материалами…»</blockquote>" +
        "<blockquote>«…допускается сокращение технологической паузы, если это предусмотрено ПР или требованием производителя материала клеевой прослойки…»</blockquote>",
    );
  });

  it("escapes hostile card content: no injected tags or attributes", () => {
    const evil = '</script><img src=x onerror=x>">';
    const body = SOLUTION_ROW.body as Record<string, unknown>;
    const facts = SOLUTION_ROW.kb_solution_facts as Array<Record<string, unknown>>;
    const build = (value: string) =>
      solutionRow({
        title: value,
        body: { ...body, summary: value, steps: [{ text: value, facts: [1] }] },
        kb_solution_facts: facts.map((f) => (f.position === 1 ? { ...f, quote: value, clause_anchor: value } : f)),
      });
    const row = build(evil);
    const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");
    const clean = kbSolutionPages(TEMPLATE, [build("обычный текст")], t).map((p) => parse(p.html));
    kbSolutionPages(TEMPLATE, [row], t).forEach((page, i) => {
      const doc = parse(page.html);
      // The same tags as the same card with plain text (the site chrome has its own logo), and no handler anywhere.
      expect(doc.querySelectorAll("*").length).toBe(clean[i].querySelectorAll("*").length);
      expect([...doc.querySelectorAll("img")].map((el) => el.getAttribute("src"))).toEqual(
        [...clean[i].querySelectorAll("img")].map((el) => el.getAttribute("src")),
      );
      expect([...doc.querySelectorAll("*")].some((el) => [...el.attributes].some((a) => a.name.startsWith("on")))).toBe(false);
      const scripts = [...doc.querySelectorAll("script")].map((el) => `${el.getAttribute("type")}#${el.id}`);
      expect(scripts).toEqual(
        page.path === "/baza/resheniya/"
          ? ["application/ld+json#rv-jsonld"]
          : ["application/ld+json#rv-jsonld", "application/json#__KB_SOLUTION_DATA__"],
      );
      expect(page.html).not.toContain("</script><img");
    });
    const card = new DOMParser().parseFromString(kbSolutionPages(TEMPLATE, [row], t)[1].html, "text/html");
    expect(card.querySelector("h1")?.textContent).toBe(evil);
    expect(card.querySelector(".kb-cite blockquote")?.textContent).toBe(`«…${evil}…»`);
    const data = JSON.parse(card.getElementById("__KB_SOLUTION_DATA__")?.textContent ?? "null");
    expect(data.title).toBe(evil);
  });
});

describe("«Что изменилось» for guests (slice 8, step 8.4, frame 5)", () => {
  const FEED = [
    { listed_on: "2026-11-10", event: "amendment_approved", doc_slug: "sp-29-13330", doc_heading: "СП 29.13330 · Полы", amendment_no: 5, effective_from: "2027-06-01" },
    { listed_on: "2026-10-22", event: "solution_rechecked", solution_slug: "poly", solution_title: "Полы <в> санузле", after_doc_slug: "sp-29-13330", after_doc_heading: "СП 29.13330", after_amendment_no: 4, after_event: "amendment_effective" },
  ];

  it("writes /baza/izmeneniya/ with its head, crumbs, months and links to the public pages", () => {
    const html = kbChangesPageHtml(TEMPLATE, FEED, t, ["/assets/blog.css"]);
    expect(html).toContain('<link rel="canonical" href="https://rovno.ai/baza/izmeneniya/" />');
    expect(html).toContain("<title>Что изменилось в базе знаний — База знаний Ровно</title>");
    expect(html).toContain('<h1 id="kb-title">Что изменилось в базе знаний</h1>');
    expect(html).toContain('<li><a href="/baza/">База знаний</a></li><li aria-hidden="true">/</li><li><span aria-current="page">Что изменилось</span></li>');
    expect(html).toContain("Раз в неделю база сверяется с официальными источниками.");
    expect(html).toContain('<h2 class="kb-month">Ноябрь 2026</h2><ul class="kb-list">');
    expect(html).toContain('<h2 class="kb-month">Октябрь 2026</h2>');
    expect(html).toContain('<a href="/baza/sp-29-13330/">СП 29.13330 · Полы</a>: утверждено Изменение № 5, вступит 01.06.2027');
    expect(html).toContain("Текст пока прежний, у метки значок часов");
    // The date in <time>, the line as main text, the note muted under it.
    const item = /<li class="kb-change">(.*?)<\/li>/.exec(html)![1];
    expect(item).toMatch(/^<time datetime="2026-11-10">10\.11\.2026<\/time><p>.*: утверждено Изменение № 5, вступит 01\.06\.2027<br><span class="kb-note">Текст пока прежний/);
    expect(html).toContain('<a href="/baza/resheniya/poly/">Решение «Полы &lt;в&gt; санузле»</a>');
    expect(html.indexOf("Ноябрь 2026")).toBeLessThan(html.indexOf("Октябрь 2026"));
  });

  it("says nothing has changed yet on an empty feed", () => {
    expect(kbChangesPageHtml(TEMPLATE, [], t)).toContain('<p class="kb-note">Пока ничего не поменялось. Следующая сверка в понедельник.</p>');
  });

  it("keeps the slug for itself and goes into the sitemap", () => {
    expect(KB_RESERVED_SLUGS.has("izmeneniya")).toBe(true);
    expect(kbChangesSitemapUrls("2026-11-06")).toEqual([
      "  <url><loc>https://rovno.ai/baza/izmeneniya/</loc><lastmod>2026-11-06</lastmod></url>",
    ]);
  });
});

describe("kbPageHtml for a record about an article (docs-library 9.9)", () => {
  const ARTICLE_ROW = {
    ...ROW,
    doc_id: "LAW-X",
    slug: "st-220-nk-rf",
    designation: "ст. 220 НК РФ",
    title: "НК РФ, ст. 220: имущественные налоговые вычеты",
    folder: "laws",
    full_text_available: false,
    text_unavailable_reason: null,
  };
  const target = { slug: "nk-rf-146-fz-ch-i-117-fz-ch-ii", anchor: "st-220", codeLabel: "НК РФ" };

  it("sends the page to the code at the article: refresh, canonical on the code, a link instead of «появится позже»", () => {
    const html = kbPageHtml(TEMPLATE, ARTICLE_ROW, t, [], { articleTarget: target });
    expect(html).toContain('<meta http-equiv="refresh" content="0; url=/baza/nk-rf-146-fz-ch-i-117-fz-ch-ii/#st-220" />');
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html).toContain('<link rel="canonical" href="https://rovno.ai/baza/nk-rf-146-fz-ch-i-117-fz-ch-ii/" />');
    expect(html).toContain('<p class="kb-note"><a href="/baza/nk-rf-146-fz-ch-i-117-fz-ch-ii/#st-220">Читать в НК РФ</a></p>');
    expect(html).not.toContain("Полный текст появится в базе позже.");
    expect(html).not.toContain("application/ld+json");
  });

  it("without a target stays the record page", () => {
    const html = kbPageHtml(TEMPLATE, ARTICLE_ROW, t, []);
    expect(html).not.toContain('http-equiv="refresh"');
    expect(html).toContain('<link rel="canonical" href="https://rovno.ai/baza/st-220-nk-rf/" />');
  });
});

// Site-redesign 2.9: every static /baza/ page wears the new site (header,
// footer and closing call to action from React's renderSiteChrome, the body in
// the mockup's kb-* markup), and nothing a crawler reads besides the markup
// moved: kbPrerender.before.json is what the code before 2.9 wrote for the same
// fixture pages outside #root (head, canonical, JSON-LD, inlined data) and as
// clause text.
describe("the new site markup on every page kind (site-redesign 2.9)", () => {
  const chrome = { list: renderSiteChrome("blog-index-shell"), article: renderSiteChrome("article-shell") };
  const pages = kbCasePages(chrome);
  const before = BEFORE as Record<string, { outside: string; clauses: string | null }>;
  const ARTICLE_KINDS = new Set(["doc", "docFull", "docSpOff", "docLaw", "docArticle", "solution", "solutionSecond", "solutionSeams"]);

  it("covers the same page kinds as the snapshot taken before 2.9", () => {
    expect(Object.keys(pages).sort()).toEqual(Object.keys(before).sort());
  });

  it.each(Object.keys(before))("%s: .rv-site, the new header and footer, the call to action, no old footer", (kind) => {
    const html = pages[kind];
    const doc = new DOMParser().parseFromString(html, "text/html");
    const root = doc.getElementById("root")!;
    const shell = root.querySelector(".rv-site > .landing-shell")!;
    expect(shell.classList.contains(ARTICLE_KINDS.has(kind) ? "article-shell" : "blog-index-shell")).toBe(true);
    expect(html).toContain('class="site-header"');
    expect(html).toContain('class="landing-footer"');
    expect(root.querySelectorAll("header.site-header")).toHaveLength(1);
    expect(root.querySelectorAll("footer.landing-footer")).toHaveLength(1);
    expect(root.querySelectorAll("main")).toHaveLength(1);
    expect(root.querySelector("main > section.final-cta:last-child")).not.toBeNull();
    expect(root.querySelector(ARTICLE_KINDS.has(kind) ? "main.article-main" : "main.blog-index-main")).not.toBeNull();
    expect(root.querySelector("nav.blog-breadcrumbs li:first-child a")?.getAttribute("href")).toBe("/");
    expect(html).not.toContain("ИИ-супервайзер стройки");
    expect(html).not.toContain("rv-landing");
    expect(html).not.toContain("logo.svg");
    expect(html).not.toContain("@@rv-site-chrome-body@@");
  });

  it.each(Object.keys(before))("%s: everything outside #root is byte-identical to before 2.9, for the same css assets", (kind) => {
    expect(outsideRoot(pages[kind])).toBe(before[kind].outside);
  });

  it("keeps the full text of every clause and its anchors byte-identical", () => {
    const full = kbClausesHtml(CASE_CLAUSES.map(normalizeKbClause), caseT);
    const law = kbClausesHtml(CASE_LAW_CLAUSES.map(normalizeKbClause), caseT);
    expect(full).toBe(before.docFull.clauses);
    expect(law).toBe(before.docLaw.clauses);
    expect(pages.docFull).toContain(`<div class="kb-text">${full}</div>`);
    expect(pages.docLaw).toContain(`<div class="kb-text">${law}</div>`);
    for (const anchor of ["p-1", "p-4", "p-4-7", "p-4-8", "pr-a"]) expect(pages.docFull).toContain(`id="${anchor}"`);
  });

  it("the document of tpl-kb-doctext: labels, buttons, contents with appendices, search, then the text", () => {
    const doc = new DOMParser().parseFromString(pages.docFull, "text/html");
    const kbDoc = doc.querySelector("article .kb-doc")!;
    expect([...kbDoc.children].map((el) => el.className)).toEqual(["kb-actions", "site-toc kb-toc", "kb-search", "kb-text"]);
    expect([...doc.querySelectorAll(".kb-toc a")].map((a) => a.getAttribute("href"))).toEqual(["#p-1", "#p-4", "#pr-a"]);
    expect(doc.querySelector(".kb-intro .article-labels .kb-label--checking")?.textContent).toBe("Проверяется");
    // A law's contents: its chapters (the preamble has a heading too), not its articles.
    const law = new DOMParser().parseFromString(pages.docLaw, "text/html");
    expect([...law.querySelectorAll(".kb-toc a")].map((a) => a.getAttribute("href"))).toEqual(["#gl-pre", "#gl-2"]);
    expect(law.querySelector(".kb-label--verified")?.textContent).toBe("Проверено 17.11.2026");
  });

  it("the record of tpl-kb-doc: category, facts as dt/dd, the note, source buttons first", () => {
    const doc = new DOMParser().parseFromString(pages.doc, "text/html");
    expect(doc.querySelector(".kb-intro p")?.textContent).toBe("Свод правил");
    expect(doc.querySelector("dl.kb-facts > dt")?.textContent).toBe("Для чего");
    expect([...doc.querySelectorAll(".kb-actions a .button-readable")].map((el) => el.textContent)).toEqual([
      "Открыть на сайте Минстроя",
      "Открыть в КонсультантПлюс",
      "Спросить Шурика",
      "Следить за изменениями",
    ]);
  });

  it("hub, folder, solutions and changes use tiles, rows, cards and months of the mockup", () => {
    const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");
    expect([...parse(pages.index).querySelectorAll(".kb-tiles > a.kb-tile")].map((a) => a.getAttribute("href"))).toEqual([
      "/baza/resheniya/",
      "/baza/razdel/sp/",
      "/baza/razdel/gost/",
      "/baza/razdel/laws/",
    ]);
    expect(parse(pages.folder).querySelectorAll("ul.kb-list > li.kb-row")).toHaveLength(2);
    expect(parse(pages.folder).querySelector(".kb-row .kb-label--checking")).not.toBeNull();
    expect(parse(pages.solutions).querySelectorAll(".kb-sol-grid > a.kb-sol")).toHaveLength(3);
    expect(parse(pages.changes).querySelectorAll("h2.kb-month + ul.kb-list > li.kb-change > time")).toHaveLength(2);
  });

  it("without the SSR chrome a page still gets its body in a bare .rv-site shell", () => {
    const bare = kbCasePages(null).docFull;
    expect(bare).toContain('<div id="root"><div class="rv-site"><div class="landing-shell article-shell" id="top"><main class="article-main"');
    expect(bare).not.toContain("site-header");
    expect(outsideRoot(bare)).toBe(before.docFull.outside);
  });
});
