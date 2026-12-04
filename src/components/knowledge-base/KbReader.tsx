// Reading a knowledge-base document in full (docs-library slice 2, mockup v2
// approved 20.10, label v2 approved 21.10, header v6 of slice 7 approved
// 03.11). One reader for the in-app page inside «Документы» and for the guest
// page /baza/<slug>/: the title with the source icon, one label under it (its
// window holds the edition, the details and the history),
// the «recognised from a scan» line (frame 8), the «not in force» plate
// (frame 5), the contents, search in the document (frame 2a) and the clauses
// with their own link (frame 3) and the «Пункт изменён» note (frame 4).
//
// The guest page draws the same reader in the new site look «в виде статьи»
// (site-redesign 2.11, approved mockup): the title in the article column, the
// label and the edition as plaques, «Оглавление» as a folded site-toc block,
// «Поиск по документу» as the site's field and the text in a 791 px column.
// Behaviour (search, contents jumps, #p-… links, copy links) is shared; only
// the markup differs, so the in-app page keeps its look.

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp, ExternalLink, Link2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { KbClause, KbDocument } from "@/lib/knowledge-base/api";
import { useKbDocumentById } from "@/hooks/use-knowledge-base";
import { kbDocPath, kbHeading } from "@/lib/knowledge-base/kbConfig.mjs";
import {
  kbAnchorFromHash,
  kbArticleAnchor,
  kbBodyPieces,
  kbTableCell,
  type KbTableCellValue,
  kbClauseUrl,
  kbEditionLine,
  kbEditionNote,
  kbHighlight,
  kbIsLawAnchor,
  kbIsLawNote,
  kbSearchMatches,
  kbSectionAnchor,
  kbTextLabel,
  kbCopyNotice,
  kbToc,
  type KbTocEntry,
} from "@/lib/knowledge-base/kbFullText.mjs";
import { formatKbDate } from "@/lib/knowledge-base/kbConfig.mjs";
import { KbTextLabel } from "./KbTextLabel";
import { KbCopyNotice } from "./KbCopyNotice";
import type { KbSourceButton } from "./kb-view";

interface KbReaderProps {
  doc: KbDocument;
  clauses: KbClause[];
  /** First source button (official first), as in the document window. */
  source: KbSourceButton | null;
  /** "app": the product's reader inside «Документы»; "guest": the public page in the new site look. */
  variant: "app" | "guest";
  /** Rendered between the header and the text (the page's «Спросить Шурика» and «Следить за изменениями»). */
  headerExtra?: React.ReactNode;
}

/** Site look: the clause a link or a match points at, an orange bar on the left (mockup frame 3). */
const SITE_TARGET: React.CSSProperties = {
  boxShadow: "inset 3px 0 0 var(--orange)",
  background: "var(--blue-6)",
  borderRadius: 8,
  paddingLeft: 16,
};
/** Site look: every anchored block lands under the sticky site header, like `.kb-text p`. */
const SITE_ANCHOR: React.CSSProperties = { scrollMarginTop: 104 };
const SITE_MUTED = "rgb(28 85 171 / 72%)";
const SITE_RULE = "1px solid rgb(28 85 171 / 12%)";

function scrollToAnchor(anchor: string) {
  const el = document.getElementById(anchor);
  if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "start", behavior: "smooth" });
}

export function KbReader({ doc, clauses, source, variant, headerExtra }: KbReaderProps) {
  const { t } = useTranslation();
  const site = variant === "guest";
  const tr = (key: string, vars?: Record<string, unknown>) => t(key, vars) as string;
  const label = kbTextLabel(doc, tr);
  const copyNotice = kbCopyNotice(doc, tr);
  const toc = useMemo(() => kbToc(clauses), [clauses]);
  const replacement = useKbDocumentById(doc.docStatus !== "active" ? doc.replacedBy : null);

  const [target, setTarget] = useState<string | null>(() =>
    typeof window === "undefined" ? null : kbAnchorFromHash(window.location.hash),
  );
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState(0);
  const matches = useMemo(() => kbSearchMatches(clauses, query), [clauses, query]);
  const activeMatch = matches.length ? matches[Math.min(current, matches.length - 1)] : null;
  const highlighted = activeMatch?.anchor ?? target;
  const section = highlighted ? kbSectionAnchor(clauses, highlighted) : null;
  // A law names the article it is on (slice 9, frame 6), other documents their section.
  const article = highlighted && kbIsLawAnchor(highlighted) ? kbArticleAnchor(clauses, highlighted) : null;
  const sectionEntry =
    (article ? toc.main.find((e) => e.anchor === article) : undefined) ?? toc.main.find((e) => e.anchor === section) ?? null;

  // A link with #p-… (a law's #st-…) opens the page on that clause (frame 3). The hash can change
  // without a reload (a link inside the app), so listen as well.
  const scrolledFor = useRef<string | null>(null);
  useEffect(() => {
    if (!target || scrolledFor.current === target || clauses.length === 0) return;
    scrolledFor.current = target;
    scrollToAnchor(target);
  }, [target, clauses.length]);
  useEffect(() => {
    const onHash = () => setTarget(kbAnchorFromHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => setCurrent(0), [query]);
  useEffect(() => {
    if (activeMatch) scrollToAnchor(activeMatch.anchor);
  }, [activeMatch]);

  function go(anchor: string) {
    setTarget(anchor);
    scrolledFor.current = anchor;
    if (typeof window !== "undefined") window.history.replaceState(window.history.state, "", `#${anchor}`);
    scrollToAnchor(anchor);
  }

  async function copyLink(anchor: string) {
    const url = kbClauseUrl(window.location.origin, doc.slug, anchor);
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: t("home.knowledgeBase.reader.copied") });
    } catch {
      window.prompt(t("home.knowledgeBase.reader.copyLink"), url);
    }
  }

  const matchIndex = new Map<string, Array<{ start: number; end: number; index: number; field: string }>>();
  matches.forEach((m, index) => {
    const key = `${m.anchor}:${m.field}`;
    const list = matchIndex.get(key) ?? [];
    list.push({ start: m.start, end: m.end, index, field: m.field });
    matchIndex.set(key, list);
  });
  const currentIndex = activeMatch ? matches.indexOf(activeMatch) : -1;

  function renderText(text: string, anchor: string, field: "heading" | "body", offset = 0) {
    // A law clause's body is drawn in two pieces, its text and its edition note
    // (`offset` is where the piece starts in the body); a match is drawn in the piece that holds it.
    // A match crossing a piece's edge (a note's bracket) is drawn clamped to the piece.
    const own = (matchIndex.get(`${anchor}:${field}`) ?? [])
      .filter((m) => m.end > offset && m.start < offset + text.length)
      .map((m) => ({ ...m, start: Math.max(m.start, offset) - offset, end: Math.min(m.end, offset + text.length) - offset }));
    if (!own.length) return text;
    return kbHighlight(text, own, currentIndex).map((piece, i) =>
      piece.hit ? (
        <mark
          key={i}
          className={site ? undefined : cn("rounded-sm px-0.5", piece.current ? "bg-accent/40" : "bg-accent/15")}
          style={
            site
              ? {
                  background: piece.current ? "rgb(238 122 83 / 40%)" : "rgb(238 122 83 / 16%)",
                  color: "inherit",
                  borderRadius: 2,
                  padding: "0 2px",
                }
              : undefined
          }
        >
          {piece.text}
        </mark>
      ) : (
        <span key={i}>{piece.text}</span>
      ),
    );
  }

  // A table in the official text (step 9.3; show 9.2в, frame 3): cells with their spans,
  // a wide one scrolls sideways inside its frame and the page stays put.
  const tableBlock = (rows: KbTableCellValue[][], key: string) =>
    site ? (
      <div key={key} className="overflow-x-auto" style={{ borderRadius: 16, background: "var(--blue-6)" }} data-kb-table>
        <table style={{ minWidth: "100%", borderCollapse: "collapse", font: "400 16px/24px var(--font-body)", overflowWrap: "normal" }}>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => {
                  const { t: text, c, r } = kbTableCell(cell);
                  return (
                    <td
                      key={j}
                      colSpan={c > 1 ? c : undefined}
                      rowSpan={r > 1 ? r : undefined}
                      style={{ padding: "8px 12px", verticalAlign: "top", borderTop: i > 0 ? SITE_RULE : undefined, borderLeft: j > 0 ? SITE_RULE : undefined }}
                    >
                      {text}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
    <div key={key} className="my-2 overflow-x-auto rounded-md border border-border" data-kb-table>
      <table className="min-w-full border-collapse text-caption text-foreground [border-style:hidden]">
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => {
                const { t: text, c, r } = kbTableCell(cell);
                return (
                  <td key={j} colSpan={c > 1 ? c : undefined} rowSpan={r > 1 ? r : undefined} className="border border-border px-2 py-1 align-top">
                    {text}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  // A body's text runs in paragraphs of `className`, its tables as tables; a body without a table is one paragraph.
  const bodyBlocks = (text: string, anchor: string, className: string) =>
    kbBodyPieces(text).map((piece) =>
      piece.kind === "table" ? (
        tableBlock(piece.rows, `${anchor}-t${piece.offset}`)
      ) : (
        <p key={`${anchor}-p${piece.offset}`} className={className}>
          {renderText(piece.text, anchor, "body", piece.offset)}
        </p>
      ),
    );

  const tocList = (entries: KbTocEntry[], onPick?: () => void) =>
    entries.map((entry) => (
      <button
        key={entry.anchor}
        type="button"
        onClick={() => {
          go(entry.anchor);
          onPick?.();
        }}
        className={cn(
          "block w-full rounded-md px-2 py-1.5 text-left text-body-sm transition hover:bg-muted",
          entry.level > 1 && "pl-5 text-muted-foreground",
          entry.anchor === (entry.level > 1 && kbIsLawAnchor(entry.anchor) ? article : section) &&
            "bg-accent/10 font-medium text-foreground",
        )}
      >
        {entry.label}
      </button>
    ));

  const [tocOpen, setTocOpen] = useState(false);
  const tocDropdown = (
    <Collapsible open={tocOpen} onOpenChange={setTocOpen} className="rounded-panel border border-border">
      <CollapsibleTrigger asChild>
        <button type="button" className="flex w-full items-center justify-between px-3 py-2 text-body-sm font-medium">
          <span className="truncate">
            {sectionEntry
              ? t("home.knowledgeBase.reader.tocCurrent", { section: sectionEntry.label })
              : t("home.knowledgeBase.reader.toc")}
          </span>
          <ChevronDown className={cn("h-4 w-4 shrink-0 transition", tocOpen && "rotate-180")} />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="max-h-80 overflow-y-auto border-t border-border p-1">
        {tocList(toc.main, () => setTocOpen(false))}
        {toc.back.length > 0 && (
          <>
            <p className="px-2 pt-2 text-caption text-muted-foreground">{t("home.knowledgeBase.reader.appendices")}</p>
            {tocList(toc.back, () => setTocOpen(false))}
          </>
        )}
      </CollapsibleContent>
    </Collapsible>
  );

  const searchBar = (
    <div className="flex items-center gap-2">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("home.knowledgeBase.reader.search")}
          aria-label={t("home.knowledgeBase.reader.search")}
          className="pl-8"
          onKeyDown={(e) => {
            if (e.key === "Enter" && matches.length) {
              e.preventDefault();
              setCurrent((c) => (c + (e.shiftKey ? matches.length - 1 : 1)) % matches.length);
            }
          }}
        />
      </div>
      {query.trim().length >= 2 && (
        <>
          <span className="whitespace-nowrap text-caption text-muted-foreground" aria-live="polite">
            {t("home.knowledgeBase.reader.searchCount", {
              current: matches.length ? currentIndex + 1 : 0,
              total: matches.length,
            })}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={!matches.length}
            aria-label={t("home.knowledgeBase.reader.prevMatch")}
            onClick={() => setCurrent((c) => (c + matches.length - 1) % matches.length)}
          >
            <ChevronUp className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={!matches.length}
            aria-label={t("home.knowledgeBase.reader.nextMatch")}
            onClick={() => setCurrent((c) => (c + 1) % matches.length)}
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
        </>
      )}
    </div>
  );

  const since = formatKbDate(doc.docStatusSince);

  if (site) {
    const edition = kbEditionLine(doc, tr);
    const siteTocItems = (entries: KbTocEntry[]) =>
      entries.map((entry) => {
        const active = entry.anchor === (entry.level > 1 && kbIsLawAnchor(entry.anchor) ? article : section);
        return (
          <li key={entry.anchor} style={entry.level > 1 ? { paddingLeft: 20, color: SITE_MUTED } : undefined}>
            <a
              href={`#${entry.anchor}`}
              aria-current={active ? "location" : undefined}
              style={active ? { fontWeight: 500, color: "var(--blue)" } : undefined}
              onClick={(e) => {
                e.preventDefault();
                // Fold the contents first and scroll after the commit: measured
                // with the list open, the target would move up by its height.
                setTocOpen(false);
                requestAnimationFrame(() => go(entry.anchor));
              }}
            >
              {entry.label}
            </a>
          </li>
        );
      });

    const numberButton = (c: KbClause) =>
      !c.heading && c.number ? (
        <button
          type="button"
          onClick={() => void copyLink(c.anchor)}
          title={t("home.knowledgeBase.reader.copyLink")}
          aria-label={`${c.number.replace(/\.$/, "")}. ${t("home.knowledgeBase.reader.copyLink")}`}
          className="mr-1.5 inline-flex items-center gap-0.5 font-bold"
          style={{ color: "inherit" }}
        >
          {c.number}
          <Link2 className="h-3 w-3 opacity-0 transition group-hover:opacity-100" aria-hidden="true" />
        </button>
      ) : null;

    const siteClause = (c: KbClause, i: number) => {
      const isTarget = c.anchor === highlighted;
      const place: React.CSSProperties = { ...SITE_ANCHOR, ...(isTarget ? SITE_TARGET : {}) };
      const isSection = c.level === 1 || !c.number || !/^\d/.test(c.number);
      const law = kbIsLawAnchor(c.anchor);
      const { text, note, noteStart } = kbEditionNote(c);
      const noteLine = note && (
        <p className="kb-note" data-kb-edition-note>
          {renderText(note, c.anchor, "body", noteStart)}
        </p>
      );
      const numbered = c.number && /^\d/.test(c.number) ? `${c.number} ` : "";
      if (c.anchor === "gl-sig") {
        return (
          <div
            key={c.anchor}
            id={c.anchor}
            className="kb-note"
            style={{ ...place, marginTop: 16, paddingTop: 12, borderTop: SITE_RULE }}
            data-kb-law-signature
          >
            {bodyBlocks(c.body, c.anchor, "whitespace-pre-line")}
          </div>
        );
      }
      if (c.anchor === "gl-pre") {
        return (
          <div key={c.anchor} id={c.anchor} className="flex flex-col gap-2" style={place} data-kb-law-preamble>
            {bodyBlocks(text, c.anchor, "whitespace-pre-line")}
            {noteLine}
          </div>
        );
      }
      // A law's section and chapter are quiet captions, the article the heading (slice 9, frame 1).
      if (law && c.level <= 2 && c.heading) {
        const paragraph = /-pg-/.test(c.anchor);
        const Tag = c.level === 1 ? "h2" : "h3";
        return (
          <div key={c.anchor} id={c.anchor} className="flex flex-col gap-2" style={place}>
            <Tag style={{ font: "inherit" }}>
              <strong style={c.level === 1 && !paragraph ? { fontSize: 16, color: SITE_MUTED } : undefined}>
                {renderText(c.heading, c.anchor, "heading")}
              </strong>
            </Tag>
            {text && bodyBlocks(text, c.anchor, "whitespace-pre-line")}
            {noteLine}
          </div>
        );
      }
      // A heading without a body: the mockup's bold line, kept a real heading for screen readers.
      if (c.heading && !c.body) {
        const Tag = isSection ? "h2" : "h3";
        return (
          <Tag key={c.anchor} id={c.anchor} style={{ ...place, font: "inherit" }}>
            <strong>
              {numbered}
              {renderText(c.heading, c.anchor, "heading")}
            </strong>
          </Tag>
        );
      }
      const noteCaption =
        law && kbIsLawNote(c.anchor) && !kbIsLawNote(clauses[i - 1]?.anchor) ? (
          <p className="kb-note" style={{ fontWeight: 500 }} data-kb-law-note-caption>
            {t(/-pr-\d/.test(c.anchor) ? "home.knowledgeBase.reader.lawNoteMany" : "home.knowledgeBase.reader.lawNoteOne")}
          </p>
        ) : null;
      const bodyClass = law ? "whitespace-pre-line" : undefined;
      const pieces = kbBodyPieces(text);
      const [firstText, ...restPieces] =
        pieces[0]?.kind === "text" ? (pieces as [{ kind: "text"; text: string; offset: number }, ...typeof pieces]) : [{ kind: "text" as const, text: "", offset: 0 }, ...pieces];
      // A <div>, not a <section>: the site gives every section 96 px of bottom padding.
      return (
        <div key={c.anchor} id={c.anchor} className="group flex flex-col gap-2" style={place} data-kb-clause>
          {noteCaption}
          {c.heading && (
            <strong>
              {numbered}
              {renderText(c.heading, c.anchor, "heading")}
            </strong>
          )}
          <p className={bodyClass}>
            {numberButton(c)}
            {renderText(firstText.text, c.anchor, "body", firstText.offset)}
          </p>
          {restPieces.map((piece) =>
            piece.kind === "table" ? (
              tableBlock(piece.rows, `${c.anchor}-t${piece.offset}`)
            ) : (
              <p key={`${c.anchor}-p${piece.offset}`} className={bodyClass}>
                {renderText(piece.text, c.anchor, "body", piece.offset)}
              </p>
            ),
          )}
          {noteLine}
          {c.amendments.length > 0 && (
            <p className="kb-note">{t("home.knowledgeBase.reader.amended", { no: c.amendments[c.amendments.length - 1] })}</p>
          )}
        </div>
      );
    };

    return (
      <article aria-labelledby="kb-doc-title">
        <header className="article-intro kb-intro">
          <div className="flex items-start gap-3">
            <h1 id="kb-doc-title">{kbHeading(doc)}</h1>
            {source && (
              <a
                href={source.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={source.label}
                title={source.label}
                className="mt-3 shrink-0"
                style={{ color: SITE_MUTED }}
                data-kb-source-icon
              >
                <ExternalLink className="h-5 w-5" aria-hidden="true" />
              </a>
            )}
          </div>
          {(label || edition) && (
            <div className="article-labels">
              {label && <KbTextLabel doc={doc} kind={label.kind} text={label.text} appearance="site" />}
              {edition && <span>{edition}</span>}
            </div>
          )}
          {doc.recognizedFromScan && doc.textLabel !== "copy" && (
            <p className="kb-note">
              {t(
                doc.textLabel === "verified"
                  ? "home.knowledgeBase.reader.scannedVerified"
                  : "home.knowledgeBase.reader.scannedChecking",
              )}{" "}
              {doc.textPdfUrl ? (
                <a href={doc.textPdfUrl} target="_blank" rel="noopener noreferrer">
                  {t("home.knowledgeBase.reader.scannedLink")}
                </a>
              ) : (
                t("home.knowledgeBase.reader.scannedLink")
              )}
              .
            </p>
          )}
        </header>
        <div className="kb-doc">
          {copyNotice && (
            <p className="kb-note" data-kb-copy-notice>
              {copyNotice}
            </p>
          )}
          {doc.docStatus !== "active" && (
            <p className="kb-note" role="note">
              {since ? t("home.knowledgeBase.reader.inactiveSince", { date: since }) : t("home.knowledgeBase.reader.inactive")}
              {replacement.data && (
                <>
                  {" "}
                  {t("home.knowledgeBase.reader.replacedBy")}{" "}
                  <a href={kbDocPath(replacement.data.slug)}>{kbHeading(replacement.data)}</a>
                </>
              )}
            </p>
          )}
          {headerExtra && <div className="kb-actions">{headerExtra}</div>}
          <details className="site-toc kb-toc" open={tocOpen} onToggle={(e) => setTocOpen(e.currentTarget.open)}>
            <summary>
              {sectionEntry
                ? t("home.knowledgeBase.reader.tocCurrent", { section: sectionEntry.label })
                : t("home.knowledgeBase.reader.toc")}
            </summary>
            <ol>{siteTocItems(toc.main)}</ol>
            {toc.back.length > 0 && (
              <>
                <p className="site-toc-title">{t("home.knowledgeBase.reader.appendices")}</p>
                <ol style={{ marginTop: 0 }}>{siteTocItems(toc.back)}</ol>
              </>
            )}
          </details>
          <div className="kb-search">
            <label className="kb-search-field">
            <Search className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("home.knowledgeBase.reader.search")}
              aria-label={t("home.knowledgeBase.reader.search")}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches.length) {
                  e.preventDefault();
                  setCurrent((c) => (c + (e.shiftKey ? matches.length - 1 : 1)) % matches.length);
                }
              }}
            />
            </label>
            {query.trim().length >= 2 && (
              <>
                <span className="whitespace-nowrap" style={{ fontSize: 14 }} aria-live="polite">
                  {t("home.knowledgeBase.reader.searchCount", {
                    current: matches.length ? currentIndex + 1 : 0,
                    total: matches.length,
                  })}
                </span>
                <button
                  type="button"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center disabled:opacity-40"
                  style={{ color: "var(--blue)" }}
                  disabled={!matches.length}
                  aria-label={t("home.knowledgeBase.reader.prevMatch")}
                  onClick={() => setCurrent((c) => (c + matches.length - 1) % matches.length)}
                >
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center disabled:opacity-40"
                  style={{ color: "var(--blue)" }}
                  disabled={!matches.length}
                  aria-label={t("home.knowledgeBase.reader.nextMatch")}
                  onClick={() => setCurrent((c) => (c + 1) % matches.length)}
                >
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
          <div className="kb-text">{clauses.map(siteClause)}</div>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-4">
      <header className="space-y-2">
        <div className="flex items-start gap-2">
          <h1 className="text-h2 font-semibold text-foreground">{kbHeading(doc)}</h1>
          {source && (
            <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <a
                  href={source.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={source.label}
                  className="mt-1.5 shrink-0 text-muted-foreground transition hover:text-accent"
                  data-kb-source-icon
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </TooltipTrigger>
              <TooltipContent>{source.label}</TooltipContent>
            </Tooltip>
            </TooltipProvider>
          )}
        </div>
        {label && (
          <div>
            <KbTextLabel doc={doc} kind={label.kind} text={label.text} />
          </div>
        )}
        {doc.recognizedFromScan && doc.textLabel !== "copy" && (
          <p className="text-caption text-muted-foreground">
            {t(
              doc.textLabel === "verified"
                ? "home.knowledgeBase.reader.scannedVerified"
                : "home.knowledgeBase.reader.scannedChecking",
            )}{" "}
            {doc.textPdfUrl ? (
              <a className="text-accent hover:underline" href={doc.textPdfUrl} target="_blank" rel="noopener noreferrer">
                {t("home.knowledgeBase.reader.scannedLink")}
              </a>
            ) : (
              t("home.knowledgeBase.reader.scannedLink")
            )}
            .
          </p>
        )}
        {headerExtra && <div className="flex flex-wrap gap-2">{headerExtra}</div>}
      </header>

      {copyNotice && <KbCopyNotice text={copyNotice} />}

      {doc.docStatus !== "active" && (
        <div className="rounded-panel border border-destructive/30 bg-destructive/10 px-4 py-3 text-body-sm text-destructive">
          {since ? t("home.knowledgeBase.reader.inactiveSince", { date: since }) : t("home.knowledgeBase.reader.inactive")}
          {replacement.data && (
            <>
              {" "}
              {t("home.knowledgeBase.reader.replacedBy")}{" "}
              <a className="font-medium underline" href={kbDocPath(replacement.data.slug)}>
                {kbHeading(replacement.data)}
              </a>
            </>
          )}
        </div>
      )}

      <div>
        <div className="min-w-0 space-y-3">
          <div className={cn(variant === "app" && "md:hidden")}>{tocDropdown}</div>
          {searchBar}
          <div className="space-y-2">
            {clauses.map((c, i) => {
              const isTarget = c.anchor === highlighted;
              const isSection = c.level === 1 || !c.number || !/^\d/.test(c.number);
              const law = kbIsLawAnchor(c.anchor);
              const { text, note, noteStart } = kbEditionNote(c);

              const noteLine = note && (
                <p className="mt-1 text-caption text-muted-foreground" data-kb-edition-note>
                  {renderText(note, c.anchor, "body", noteStart)}
                </p>
              );
              // The law's signature after the last article (show 9.2в, frame 3): small and muted, not in the contents.
              if (c.anchor === "gl-sig") {
                return (
                  <div
                    key={c.anchor}
                    id={c.anchor}
                    className={cn("mt-4 scroll-mt-20 border-t border-border pt-3 text-caption text-muted-foreground", isTarget && "border-l-2 border-l-accent pl-2")}
                    data-kb-law-signature
                  >
                    {bodyBlocks(c.body, c.anchor, "whitespace-pre-line")}
                  </div>
                );
              }
              // The preamble (show 9.2в, frame 3): paragraphs above chapter 1 with no number and no heading in the text;
              // «Преамбула» is its line in the contents.
              if (c.anchor === "gl-pre") {
                return (
                  <div key={c.anchor} id={c.anchor} className={cn("scroll-mt-20", isTarget && "border-l-2 border-accent pl-2")} data-kb-law-preamble>
                    {bodyBlocks(text, c.anchor, "whitespace-pre-line text-body-sm leading-relaxed text-foreground")}
                    {noteLine}
                  </div>
                );
              }
              // A law (slice 9, frame 1): the section, «Подраздел» and chapter are quiet captions, the article the heading;
              // a ГК paragraph «§ 3. …» and its subparagraph «2. Полное товарищество» sit between chapter and article (show 9.2в, frame 2).
              if (law && c.level <= 2 && c.heading) {
                const paragraph = /-pg-/.test(c.anchor);
                const Tag = c.level === 1 ? "h2" : "h3";
                return (
                  <div key={c.anchor} id={c.anchor} className={cn("scroll-mt-20", isTarget && "border-l-2 border-accent pl-2")}>
                    <Tag
                      className={cn(
                        "font-semibold",
                        paragraph
                          ? "pt-5 text-body text-foreground"
                          : c.level === 1
                            ? "pt-6 text-body-sm text-muted-foreground"
                            : "pt-4 text-h3 text-foreground",
                      )}
                    >
                      {renderText(c.heading, c.anchor, "heading")}
                    </Tag>
                    {text && bodyBlocks(text, c.anchor, "mt-2 whitespace-pre-line text-body-sm leading-relaxed text-foreground")}
                    {noteLine}
                  </div>
                );
              }
              if (c.heading && !c.body) {
                const Tag = isSection ? "h2" : "h3";
                return (
                  <Tag
                    key={c.anchor}
                    id={c.anchor}
                    className={cn(
                      "scroll-mt-20 pt-4 font-semibold text-foreground",
                      isSection ? "text-h3" : "text-body",
                      isTarget && "border-l-2 border-accent pl-2",
                    )}
                  >
                    {c.number && /^\d/.test(c.number) ? `${c.number} ` : ""}
                    {renderText(c.heading, c.anchor, "heading")}
                  </Tag>
                );
              }
              // «Примечание.» / «Примечания:» over an article's first note (show 9.2в, frame 1 A).
              const noteCaption =
                law && kbIsLawNote(c.anchor) && !kbIsLawNote(clauses[i - 1]?.anchor) ? (
                  <p className="pt-2 text-body-sm font-semibold text-muted-foreground" data-kb-law-note-caption>
                    {t(/-pr-\d/.test(c.anchor) ? "home.knowledgeBase.reader.lawNoteMany" : "home.knowledgeBase.reader.lawNoteOne")}
                  </p>
                ) : null;
              const bodyClass = cn("overflow-x-auto text-body-sm leading-relaxed text-foreground", law && "whitespace-pre-line");
              const pieces = kbBodyPieces(text);
              const [firstText, ...restPieces] =
                pieces[0]?.kind === "text" ? (pieces as [{ kind: "text"; text: string; offset: number }, ...typeof pieces]) : [{ kind: "text" as const, text: "", offset: 0 }, ...pieces];
              return (
                <section
                  key={c.anchor}
                  id={c.anchor}
                  className={cn(
                    "group scroll-mt-20 rounded-md py-1",
                    isTarget && "border-l-2 border-accent bg-accent/5 pl-2",
                  )}
                >
                  {noteCaption}
                  {c.heading && (
                    <p className={cn("font-semibold text-foreground", isSection ? "pt-4 text-h3" : "text-body")}>
                      {c.number && /^\d/.test(c.number) ? `${c.number} ` : ""}
                      {renderText(c.heading, c.anchor, "heading")}
                    </p>
                  )}
                  {/* A law keeps the official text's line per item «1)», «1¹)», «а)» (slice 9, live check 11.11). */}
                  <p className={bodyClass}>
                    {!c.heading && c.number && (
                      <button
                        type="button"
                        onClick={() => void copyLink(c.anchor)}
                        title={t("home.knowledgeBase.reader.copyLink")}
                        aria-label={`${c.number.replace(/\.$/, "")}. ${t("home.knowledgeBase.reader.copyLink")}`}
                        className="mr-1.5 inline-flex items-center gap-0.5 font-semibold text-foreground hover:text-accent"
                      >
                        {c.number}
                        <Link2 className="h-3 w-3 opacity-0 transition group-hover:opacity-100" aria-hidden="true" />
                      </button>
                    )}
                    {renderText(firstText.text, c.anchor, "body", firstText.offset)}
                  </p>
                  {restPieces.map((piece) =>
                    piece.kind === "table" ? (
                      tableBlock(piece.rows, `${c.anchor}-t${piece.offset}`)
                    ) : (
                      <p key={`${c.anchor}-p${piece.offset}`} className={bodyClass}>
                        {renderText(piece.text, c.anchor, "body", piece.offset)}
                      </p>
                    ),
                  )}
                  {noteLine}
                  {c.amendments.length > 0 && (
                    <p className="mt-1 text-caption text-muted-foreground">
                      {t("home.knowledgeBase.reader.amended", { no: c.amendments[c.amendments.length - 1] })}
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
