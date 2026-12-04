import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { normalizeKbRow } from "@/lib/knowledge-base/kbConfig.mjs";

const fetchKbFolderCounts = vi.fn();
const fetchKbDocumentPage = vi.fn();

const fetchKbSolutions = vi.fn().mockResolvedValue([]);
const fetchKbSolutionBySlug = vi.fn().mockResolvedValue(null);

vi.mock("@/lib/knowledge-base/api", () => ({
  fetchKbSolutions: () => fetchKbSolutions(),
  fetchKbSolutionBySlug: (slug: string) => fetchKbSolutionBySlug(slug),
  fetchKbFolderCounts: () => fetchKbFolderCounts(),
  fetchKbDocumentPage: (p: unknown) => fetchKbDocumentPage(p),
  fetchKbSpFullTextEnabled: () => Promise.resolve(true),
  fetchKbDocumentBySlug: vi.fn(),
  fetchKbClauses: vi.fn(),
  fetchKbDocumentById: vi.fn(),
}));

vi.mock("@/hooks/use-runtime-auth", () => ({
  useRuntimeAuth: () => ({ status: "guest" }),
}));

import { KbFolderPage, KbIndexPage } from "@/pages/knowledge-base/KbHubPages";

const SP71 = normalizeKbRow({
  doc_id: "SP-012", slug: "sp-71-13330", designation: "СП 71.13330", title: "Изоляционные и отделочные покрытия",
  category: "Свод правил", folder: "sp", display_mode: "full_text", full_text_available: true,
  text_label: "checking", text_base_year: 2017, pending_amendments: [{ no: 1, url: null }],
});

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/baza" element={<KbIndexPage />} />
          <Route path="/baza/razdel/:folder" element={<KbFolderPage />} />
          <Route path="/baza/razdel/:folder/:page" element={<KbFolderPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  fetchKbFolderCounts.mockReset().mockResolvedValue({ sp: 237, gost: 609, cis: 0 });
  fetchKbDocumentPage.mockReset().mockResolvedValue({ rows: [SP71], total: 1200 });
  document.head.querySelectorAll("[data-rv-seo], #rv-jsonld").forEach((n) => n.remove());
});

describe("public knowledge-base hubs", () => {
  it("lists every non-empty folder as a tile in the site look, with markup and a canonical", async () => {
    const { container } = renderAt("/baza/");
    await screen.findByRole("link", { name: /Codes of practice \(SP\)/ });
    const sections = screen.getByRole("region", { name: "Разделы" });
    const tiles = within(sections).getAllByRole("link");
    expect(tiles).toHaveLength(2);
    tiles.forEach((tile) => expect(tile).toHaveClass("kb-tile"));
    expect(sections.querySelector(".kb-tiles")).not.toBeNull();
    const sp = within(sections).getByRole("link", { name: /Codes of practice \(SP\)/ });
    expect(sp).toHaveAttribute("href", "/baza/razdel/sp/");
    expect(sp.querySelector("strong")).toHaveTextContent("Codes of practice (SP)");
    expect(within(sections).queryByRole("link", { name: /CIS standards/ })).not.toBeInTheDocument();
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://rovno.ai/baza/");
    expect(document.getElementById("rv-jsonld")?.textContent).toContain("CollectionPage");
    const crumbs = screen.getByRole("navigation", { name: "Навигационная цепочка" });
    expect(crumbs).toHaveTextContent("Главная");
    expect(within(crumbs).getByText("Knowledge base")).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("heading", { level: 1, name: "Knowledge base" })).toBeInTheDocument();
    expect(container.querySelector(".blog-index-heading p")).toHaveTextContent("Documents in the base: 846.");
    expect(container.querySelector(".rv-site .blog-index-shell main.blog-index-main")).not.toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "Попробуйте Rovno бесплатно" })).toBeInTheDocument();
  });

  it("leads with «Решения» while a card is published", async () => {
    fetchKbSolutions.mockResolvedValueOnce([{ slug: "a" }, { slug: "b" }]);
    renderAt("/baza/");
    const solutions = await screen.findByRole("link", { name: /^Solutions/ });
    const sections = screen.getByRole("region", { name: "Разделы" });
    expect(solutions).toHaveAttribute("href", "/baza/resheniya/");
    expect(solutions).toHaveClass("kb-tile");
    expect(within(sections).getAllByRole("link")[0]).toBe(solutions);
  });

  it("lists a folder page's documents as rows with the label, and pages through", async () => {
    renderAt("/baza/razdel/sp/2/");
    const link = await screen.findByRole("link", { name: "СП 71.13330 Изоляционные и отделочные покрытия" });
    expect(link).toHaveAttribute("href", "/baza/sp-71-13330/");
    const row = link.closest("li");
    expect(row).toHaveClass("kb-row");
    expect(row?.parentElement).toHaveClass("kb-list");
    expect(screen.getByRole("region", { name: "Документы" })).toContainElement(row as HTMLElement);
    const label = within(row as HTMLElement).getByText("Being checked");
    expect(label).toHaveClass("kb-label", "kb-label--checking");
    expect(screen.getByRole("heading", { level: 1, name: "Codes of practice (SP)" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Попробуйте Rovno бесплатно" })).toBeInTheDocument();
    expect(fetchKbDocumentPage).toHaveBeenCalledWith({ folder: "sp", search: "", page: 1, pageSize: 500 });
    expect(screen.getByRole("link", { name: "3" })).toHaveAttribute("href", "/baza/razdel/sp/3/");
    expect(screen.getByText("2", { selector: "[aria-current]" })).toBeInTheDocument();
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://rovno.ai/baza/razdel/sp/2/");
    const crumbs = screen.getByRole("navigation", { name: "Навигационная цепочка" });
    expect(within(crumbs).getByRole("link", { name: "Knowledge base" })).toHaveAttribute("href", "/baza/");
    expect(within(crumbs).getByText("Codes of practice (SP)")).toHaveAttribute("aria-current", "page");
  });

  it("shows no pager for a folder that fits one page", async () => {
    fetchKbDocumentPage.mockResolvedValue({ rows: [SP71], total: 1 });
    renderAt("/baza/razdel/sp/");
    await screen.findByRole("link", { name: "СП 71.13330 Изоляционные и отделочные покрытия" });
    expect(screen.queryByRole("navigation", { name: "Section pages" })).not.toBeInTheDocument();
  });

  it("says the list could not load, in the plate", async () => {
    fetchKbDocumentPage.mockRejectedValue(new Error("boom"));
    renderAt("/baza/razdel/sp/");
    const plate = await screen.findByText("Could not load the knowledge base. Try reloading the page.");
    expect(plate).toHaveClass("blog-empty");
    expect(plate.closest("section")).toHaveAttribute("aria-label", "Документы");
  });

  it("does not index an unknown folder", async () => {
    renderAt("/baza/razdel/nope/");
    expect(await screen.findByRole("heading", { name: "Document not found" })).toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex, follow");
    expect(fetchKbDocumentPage).not.toHaveBeenCalled();
  });
});
