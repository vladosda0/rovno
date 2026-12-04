import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { normalizeKbFullTextFields } from "@/lib/knowledge-base/kbFullText.mjs";
import type { KbDocument } from "@/lib/knowledge-base/api";

const fetchKbDocumentBySlug = vi.fn();
const fetchKbClauses = vi.fn();

const fetchKbSolutions = vi.fn().mockResolvedValue([]);
const fetchKbSolutionBySlug = vi.fn().mockResolvedValue(null);

vi.mock("@/lib/knowledge-base/api", () => ({
  fetchKbSolutions: () => fetchKbSolutions(),
  fetchKbSolutionBySlug: (slug: string) => fetchKbSolutionBySlug(slug),
  fetchKbFolderCounts: vi.fn(),
  fetchKbDocumentPage: vi.fn(),
  fetchKbDocumentBySlug: (slug: string) => fetchKbDocumentBySlug(slug),
  normalizeKbDocument: (row: unknown) => row,
  fetchKbSpFullTextEnabled: () => Promise.resolve(true),
  fetchKbClauses: (docId: string) => fetchKbClauses(docId),
  fetchKbDocumentById: vi.fn(),
  fetchKbWatching: () => Promise.resolve(false),
  setKbWatch: () => Promise.resolve(true),
}));

let authStatus: "loading" | "authenticated" | "guest" = "guest";
vi.mock("@/hooks/use-runtime-auth", () => ({
  useRuntimeAuth: () => ({ status: authStatus, profileId: authStatus === "authenticated" ? "profile-1" : null }),
}));

if (typeof Element.prototype.scrollIntoView !== "function") {
  Element.prototype.scrollIntoView = () => {};
}

import KbDocumentPage from "@/pages/knowledge-base/KbDocumentPage";

const SP71: KbDocument = {
  docId: "SP-71",
  slug: "sp-71-13330",
  designation: "СП 71.13330",
  title: "Изоляционные и отделочные покрытия",
  category: "Свод правил",
  folder: "sp",
  displayMode: "full_text",
  objectTypes: [],
  domains: [],
  applicabilityNote: null,
  publisher: null,
  country: null,
  edition: "2017 с изменениями 1-4",
  effectiveFrom: null,
  lastCheckedAt: "2026-10-13",
  sourceLinks: [{ url: "https://minstroyrf.gov.ru/docs/14844/", kind: "official" }],
  fullTextAvailable: false,
  ...normalizeKbFullTextFields({}),
};

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/baza/:slug" element={<KbDocumentPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  fetchKbDocumentBySlug.mockReset().mockResolvedValue(SP71);
  fetchKbClauses.mockReset().mockResolvedValue([]);
  document.title = "";
  authStatus = "guest";
});

describe("KbDocumentPage (/baza/:slug)", () => {
  it("shows the document with breadcrumb, facts and source buttons for a guest", async () => {
    renderAt("/baza/sp-71-13330/");
    const title = await screen.findByRole("heading", { level: 1, name: "СП 71.13330 · Изоляционные и отделочные покрытия" });
    expect(title).toBeInTheDocument();
    // The new site look «в виде статьи» (site-redesign 2.11): site chrome, the title in the article intro,
    // the passport as one plaque of captions and values, the site CTA at the bottom.
    expect(title.closest(".rv-site .article-shell main.article-main header.article-intro")).not.toBeNull();
    expect(document.querySelector("dl.kb-facts dt")).toHaveTextContent("Edition");
    expect(document.querySelector("section.final-cta")).not.toBeNull();
    expect(fetchKbDocumentBySlug).toHaveBeenCalledWith("sp-71-13330");
    const crumbs = screen.getByRole("navigation", { name: "Навигационная цепочка" });
    expect(crumbs).toHaveTextContent("Knowledge base");
    expect(crumbs).toHaveTextContent("Codes of practice (SP)");
    expect(screen.getByText("Свод правил")).toBeInTheDocument();
    expect(screen.getByText("2017 с изменениями 1-4")).toBeInTheDocument();
    expect(screen.getByText("13.10.2026")).toBeInTheDocument();
    const source = screen.getByRole("link", { name: "Open on the Ministry of Construction site" });
    expect(source).toHaveAttribute("href", "https://minstroyrf.gov.ru/docs/14844/");
    expect(source).toHaveAttribute("rel", "noopener noreferrer");
    expect(source).toHaveClass("button", "button--primary");
    expect(document.title).toContain("СП 71.13330");
    const canonical = document.head.querySelector('link[rel="canonical"]');
    expect(canonical?.getAttribute("href")).toBe("https://rovno.ai/baza/sp-71-13330/");
  });

  it("shows not-found for an unknown slug", async () => {
    fetchKbDocumentBySlug.mockResolvedValue(null);
    renderAt("/baza/nope");
    expect(await screen.findByRole("heading", { name: "Document not found" })).toBeInTheDocument();
  });

  it("offers a guest «Спросить Шурика» that leads to sign-up", async () => {
    renderAt("/baza/sp-71-13330/");
    const ask = await screen.findByRole("link", { name: "Ask Shurik" });
    expect(ask).toHaveAttribute("href", "/auth/signup");
    // Next to the source it is the secondary site button (mockup).
    expect(ask).toHaveClass("button", "button--secondary");
  });

  it("does not offer «Спросить Шурика» to a signed-in user", async () => {
    authStatus = "authenticated";
    renderAt("/baza/sp-71-13330/");
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("link", { name: "Ask Shurik" })).not.toBeInTheDocument();
  });

  it("shows a load error with retry, not not-found, when the query fails", async () => {
    fetchKbDocumentBySlug.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(SP71);
    renderAt("/baza/sp-71-13330/");
    expect(await screen.findByText("Could not load the knowledge base. Try reloading the page.")).toBeInTheDocument();
    expect(screen.queryByText("Document not found")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { level: 1, name: "СП 71.13330 · Изоляционные и отделочные покрытия" }))
      .toBeInTheDocument();
  });

  it("shows the full text under the card for a document with clauses (slice 2, frame 6)", async () => {
    fetchKbDocumentBySlug.mockResolvedValue({
      ...SP71,
      fullTextAvailable: true,
      textLabel: "checking",
      textBaseYear: 2017,
      textCheckedAt: "2026-10-22",
      editionDate: "2017-08-28",
      pendingAmendments: [{ no: 1, url: "https://minstroyrf.gov.ru/docs/17946/" }],
    });
    fetchKbClauses.mockResolvedValue([
      { anchor: "p-4-7", number: "4.7", level: 2, heading: null, body: "Учет работ ведут в журнале.", position: 1, amendments: [] },
    ]);
    renderAt("/baza/sp-71-13330/");
    expect(await screen.findByText("Учет работ ведут в журнале.")).toBeInTheDocument();
    expect(fetchKbClauses).toHaveBeenCalledWith("SP-71");
    expect(screen.getByRole("searchbox", { name: "Search this document" }).closest(".kb-search label.kb-search-field")).not.toBeNull();
    expect(screen.getAllByText("Being checked").length).toBeGreaterThan(0);
    // The label and the edition are plaques under the title.
    const labels = document.querySelector("header.article-intro .article-labels") as HTMLElement;
    expect(labels.querySelector(".kb-label.kb-label--checking")).toHaveTextContent("Being checked");
    expect(labels).toHaveTextContent("2017");
    expect(screen.queryByText("The full text will appear in the base later.")).not.toBeInTheDocument();
  });

  it("does not ask for clauses of a document without a full text", async () => {
    renderAt("/baza/sp-71-13330/");
    await screen.findByRole("heading", { level: 1 });
    expect(fetchKbClauses).not.toHaveBeenCalled();
  });

  it("puts «Следить за изменениями» in the row of buttons, leading a guest to sign-up (slice 8, step 8.5)", async () => {
    renderAt("/baza/sp-71-13330/");
    const follow = await screen.findByRole("link", { name: "Follow changes" });
    expect(follow).toHaveAttribute("href", "/auth/signup?next=%2Fbaza%2Fsp-71-13330%2F");
    expect(follow).toHaveClass("button", "button--transparent");
    const row = follow.parentElement as HTMLElement;
    expect(row).toContainElement(screen.getByRole("link", { name: "Ask Shurik" }));
    expect(row).toContainElement(screen.getByRole("link", { name: "Open on the Ministry of Construction site" }));
    fireEvent.click(follow);
    expect(JSON.parse(localStorage.getItem("rovno.kbPendingWatch.v1")!).slug).toBe("sp-71-13330");
  });

  it("on a readable document stands next to «Спросить Шурика» and brings back no «Open on the site» button (frame 5a)", async () => {
    fetchKbDocumentBySlug.mockResolvedValue({ ...SP71, fullTextAvailable: true, textLabel: "verified", textCheckedAt: "2026-10-22" });
    fetchKbClauses.mockResolvedValue([
      { anchor: "p-4-7", number: "4.7", level: 2, heading: null, body: "Учет работ ведут в журнале.", position: 1, amendments: [] },
    ]);
    renderAt("/baza/sp-71-13330/");
    await screen.findByText("Учет работ ведут в журнале.");
    const follow = screen.getByRole("link", { name: "Follow changes" });
    expect(follow.parentElement).toContainElement(screen.getByRole("link", { name: "Ask Shurik" }));
    // The source is the icon at the title (slice 7), not a button in this row.
    const sources = screen.getAllByRole("link", { name: "Open on the Ministry of Construction site" });
    expect(sources).toHaveLength(1);
    expect(follow.parentElement).not.toContainElement(sources[0]);
    expect(sources[0].closest("h1, header")).not.toBeNull();
  });

  it("lets a signed-in reader follow the document right on the page", async () => {
    authStatus = "authenticated";
    renderAt("/baza/sp-71-13330/");
    expect(await screen.findByRole("button", { name: "Follow changes" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Follow changes" })).not.toBeInTheDocument();
  });
});

describe("KbDocumentPage reader in the site look (site-redesign 2.11)", () => {
  const CLAUSES = [
    { anchor: "p-4", number: "4", level: 1, heading: "Общие положения", body: "", position: 1, amendments: [] },
    { anchor: "p-4-7", number: "4.7", level: 2, heading: null, body: "Учет работ ведут в журнале.", position: 2, amendments: [] },
    { anchor: "p-7", number: "7", level: 1, heading: "Отделочные работы", body: "", position: 3, amendments: [] },
    { anchor: "p-7-1", number: "7.1", level: 2, heading: null, body: "Записи в журнале и в общем журнале.", position: 4, amendments: [2] },
  ];

  beforeEach(() => {
    fetchKbDocumentBySlug.mockResolvedValue({ ...SP71, fullTextAvailable: true, textLabel: "verified", textCheckedAt: "2026-10-22" });
    fetchKbClauses.mockResolvedValue(CLAUSES);
  });

  afterEach(() => {
    window.location.hash = "";
  });

  it("folds «Contents» into a site-toc block whose entries jump to the clause", async () => {
    renderAt("/baza/sp-71-13330/");
    await screen.findByText("Учет работ ведут в журнале.");
    const toc = document.querySelector("details.site-toc.kb-toc") as HTMLDetailsElement;
    expect(toc.open).toBe(false);
    expect(within(toc).getByText("Contents")).toBeInTheDocument();
    fireEvent.click(toc.querySelector("summary")!);
    // <details> fires "toggle" as a task; let React take the open state.
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
    expect(toc.open).toBe(true);
    fireEvent.click(within(toc).getByRole("link", { name: "7 Отделочные работы" }));
    // The block folds first; the jump happens on the next frame.
    expect(toc.open).toBe(false);
    expect(window.location.hash).not.toBe("#p-7");
    await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
    expect(window.location.hash).toBe("#p-7");
    expect(within(toc).getByText("Contents: 7 Отделочные работы")).toBeInTheDocument();
    expect(within(toc).getByRole("link", { name: "7 Отделочные работы" })).toHaveAttribute("aria-current", "location");
  });

  it("searches the document: counts matches and steps between them", async () => {
    renderAt("/baza/sp-71-13330/");
    const input = await screen.findByRole("searchbox", { name: "Search this document" });
    fireEvent.change(input, { target: { value: "журнал" } });
    expect(screen.getByText("1 of 3")).toBeInTheDocument();
    expect(document.querySelectorAll(".kb-text mark")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Next match" }));
    expect(screen.getByText("2 of 3")).toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("3 of 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous match" }));
    expect(screen.getByText("2 of 3")).toBeInTheDocument();
  });

  it("opens a #p-… link on its clause, marked, inside the 791 px text column", async () => {
    window.location.hash = "#p-4-7";
    renderAt("/baza/sp-71-13330/#p-4-7");
    await screen.findByText("Учет работ ведут в журнале.");
    const clause = document.getElementById("p-4-7") as HTMLElement;
    expect(clause.closest(".kb-doc .kb-text")).not.toBeNull();
    expect(clause.style.boxShadow).toContain("var(--orange)");
    expect(document.getElementById("p-7-1")?.style.boxShadow).toBe("");
    expect(screen.getByRole("button", { name: "4.7. Copy link to this clause" })).toBeInTheDocument();
    expect(screen.getByText("Clause amended: Amendment No. 2")).toBeInTheDocument();
  });
});
