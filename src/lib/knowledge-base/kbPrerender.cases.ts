// Fixture pages of the knowledge-base prerenderer (site-redesign 2.9): one per
// page kind, built with the same inputs before and after the move to the new
// site markup. kbPrerender.before.json holds what the code BEFORE 2.9 wrote
// outside #root (head, JSON-LD, canonical, inlined data) and the clause text,
// so kbPrerender.test.ts can prove those parts did not change by a byte.
import ruLocale from "@/locales/ru.json";
import {
  createTranslator,
  kbChangesPageHtml,
  kbFolderPageHtml,
  kbIndexPageHtml,
  kbPageHtml,
  kbSolutionPages,
} from "./kbPrerenderConfig.mjs";
import { KB_TABLE } from "./kbFullText.mjs";
import { SEAMS_ROW, SOLUTION_ROW, solutionRow } from "./kbSolutions.fixture";

export const t = createTranslator(ruLocale as Record<string, string>);

export const CASE_TEMPLATE = `<!doctype html><html lang="ru"><head>
    <title>Ровно</title>
    <meta name="description" content="landing" />
    <meta property="og:title" content="landing" />
    <meta property="og:description" content="landing" />
    <meta property="og:type" content="website" />
    <meta name="twitter:title" content="landing" />
    <link rel="canonical" href="https://rovno.ai/" />
  </head><body><div id="root"></div></body></html>`;

export const CASE_ROW = {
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

export const CASE_FULL = {
  ...CASE_ROW,
  full_text_available: true,
  text_label: "checking",
  text_base_year: 2017,
  edition_date: "2017-08-28",
  text_checked_at: "2026-10-22",
  text_source_url: "https://minstroyrf.gov.ru/docs/14844/",
  pending_amendments: [{ no: 1, url: "https://minstroyrf.gov.ru/docs/17946/" }],
};

const TABLE = `${KB_TABLE}[["Виды показателей","Количество проб"],[{"t":"Микробиологические","r":2},"4 <b>"],["12"]]`;

export const CASE_CLAUSES = [
  { anchor: "p-1", number: "1", level: 1, heading: "Область применения", body: "Настоящий свод правил распространяется на работы.", position: 1 },
  { anchor: "p-4", number: "4", level: 1, heading: "Общие положения", body: "", position: 2 },
  { anchor: "p-4-7", number: "4.7", level: 2, heading: null, body: "Учет работ <ведут> в журнале.", position: 3 },
  { anchor: "p-4-8", number: "4.8", level: 2, heading: "Пробы", body: `До таблицы.\n${TABLE}\nПосле таблицы.`, position: 4 },
  { anchor: "pr-a", number: "Приложение А", level: 1, heading: "Приложение А", body: "", position: 5 },
];

export const CASE_LAW_ROW = {
  doc_id: "LAW-019",
  slug: "koap-rf",
  designation: "КоАП РФ",
  title: "Кодекс об административных правонарушениях",
  category: "Кодекс",
  folder: "laws",
  full_text_available: true,
  text_label: "verified",
  edition_date: "2026-08-04",
  text_checked_at: "2026-11-17",
  text_source_url: "http://pravo.gov.ru/",
  source_links: [{ url: "http://pravo.gov.ru/", kind: "official" }],
  updated_at: "2026-11-17T00:00:00+00:00",
};

export const CASE_LAW_CLAUSES = [
  { anchor: "gl-pre", number: null, level: 1, heading: "Преамбула", body: "Настоящий Кодекс принимается.", position: 1, amendments: [] },
  { anchor: "gl-2", number: null, level: 1, heading: "Глава 2. Ответственность", body: "", position: 2, amendments: [] },
  { anchor: "st-2-4", number: null, level: 2, heading: "Статья 2.4. Ответственность", body: "", position: 3, amendments: [] },
  { anchor: "st-2-4-ch-1", number: "1", level: 3, heading: null, body: "Не требуется в случае:\n1) гаража;\n2) киоска.", position: 4, amendments: [] },
  { anchor: "st-2-4-pr", number: "пр.", level: 3, heading: null, body: "Под должностным лицом.", position: 5, amendments: [] },
  { anchor: "gl-sig", number: null, level: 1, heading: null, body: "Президент Российской Федерации\nМосква, Кремль", position: 6, amendments: [] },
];

export const CASE_ARTICLE_ROW = {
  ...CASE_ROW,
  doc_id: "LAW-X",
  slug: "st-220-nk-rf",
  designation: "ст. 220 НК РФ",
  title: "НК РФ, ст. 220: имущественные налоговые вычеты",
  folder: "laws",
  full_text_available: false,
  text_unavailable_reason: null,
};

export const CASE_ARTICLE_TARGET = { slug: "nk-rf-146-fz-ch-i-117-fz-ch-ii", anchor: "st-220", codeLabel: "НК РФ" };

export const CASE_FEED = [
  { listed_on: "2026-11-10", event: "amendment_approved", doc_slug: "sp-29-13330", doc_heading: "СП 29.13330 · Полы", amendment_no: 5, effective_from: "2027-06-01" },
  { listed_on: "2026-10-22", event: "solution_rechecked", solution_slug: "poly", solution_title: "Полы <в> санузле", after_doc_slug: "sp-29-13330", after_doc_heading: "СП 29.13330", after_amendment_no: 4, after_event: "amendment_effective" },
];

const SECOND_SOLUTION = solutionRow({ slug: "pol-v-sanuzle-pod-plitku", title: "Пол в санузле под плитку", updated_at: "2026-10-26T00:00:00Z" });

/** Every page kind, keyed; `chrome` is passed through to the page builders (2.9). */
export function kbCasePages(chrome?: unknown): Record<string, string> {
  const o = chrome === undefined ? {} : { chrome };
  const folderRows = [
    CASE_FULL,
    { ...CASE_ROW, doc_id: "SP-1", slug: "sp-1", designation: "СП 1.13130", title: "Системы", edition: null },
  ];
  const solutionPages = kbSolutionPages(CASE_TEMPLATE, [SOLUTION_ROW, SECOND_SOLUTION, { ...SEAMS_ROW, slug: "shvy" }], t, ["/assets/site.css"], o.chrome);
  return {
    doc: kbPageHtml(CASE_TEMPLATE, CASE_ROW, t, ["/assets/site.css"], { ...o }),
    docFull: kbPageHtml(CASE_TEMPLATE, CASE_FULL, t, [], { clauses: CASE_CLAUSES, spFullText: true, ...o }),
    docSpOff: kbPageHtml(CASE_TEMPLATE, CASE_FULL, t, [], { clauses: CASE_CLAUSES, spFullText: false, ...o }),
    docLaw: kbPageHtml(CASE_TEMPLATE, CASE_LAW_ROW, t, [], { clauses: CASE_LAW_CLAUSES, spFullText: true, ...o }),
    docArticle: kbPageHtml(CASE_TEMPLATE, CASE_ARTICLE_ROW, t, [], { articleTarget: CASE_ARTICLE_TARGET, ...o }),
    index: kbIndexPageHtml(CASE_TEMPLATE, { sp: 237, gost: 1, laws: 12, cis: 0 }, t, ["/assets/site.css"], 3, o.chrome),
    indexNoSolutions: kbIndexPageHtml(CASE_TEMPLATE, { sp: 1 }, t, [], 0, o.chrome),
    folder: kbFolderPageHtml(CASE_TEMPLATE, "sp", folderRows, t, { page: 2, pages: 3, total: 1200, ...o }),
    folderSingle: kbFolderPageHtml(CASE_TEMPLATE, "gost", [{ ...CASE_ROW, folder: "gost" }], t, { ...o }),
    solutions: solutionPages[0].html,
    solution: solutionPages[1].html,
    solutionSecond: solutionPages[2].html,
    solutionSeams: solutionPages[3].html,
    changes: kbChangesPageHtml(CASE_TEMPLATE, CASE_FEED, t, [], o.chrome),
    changesEmpty: kbChangesPageHtml(CASE_TEMPLATE, [], t, [], o.chrome),
  };
}

/** The page without the markup of #root: head, JSON-LD, canonical, the inlined data. */
export function outsideRoot(html: string): string {
  const start = html.indexOf('<div id="root">') + '<div id="root">'.length;
  const data = html.lastIndexOf('</div>\n    <script type="application/json"');
  const end = data >= 0 ? data : html.lastIndexOf("</div></body>");
  return `${html.slice(0, start)}…${html.slice(end)}`;
}
