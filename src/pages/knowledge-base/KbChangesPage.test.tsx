import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const fetchKbChangesFeed = vi.fn();
vi.mock("@/lib/knowledge-base/api", () => ({
  fetchKbChangesFeed: () => fetchKbChangesFeed(),
}));
vi.mock("@/hooks/use-runtime-auth", () => ({
  useRuntimeAuth: () => ({ status: "guest" }),
}));

import { KbChangesPublicPage } from "@/pages/knowledge-base/KbChangesPage";

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/baza/izmeneniya/"]}>
        <Routes>
          <Route path="/baza/izmeneniya" element={<KbChangesPublicPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  fetchKbChangesFeed.mockReset().mockResolvedValue([]);
  document.title = "";
});

describe("KbChangesPublicPage (/baza/izmeneniya/, slice 8, frame 5)", () => {
  it("shows the same lines as the app, with crumbs and links to the public pages", async () => {
    fetchKbChangesFeed.mockResolvedValue([
      { listed_on: "2026-11-10", event: "amendment_approved", doc_slug: "sp-29-13330", doc_heading: "СП 29.13330 · Полы", amendment_no: 5, effective_from: "2027-06-01" },
      { listed_on: "2026-10-22", event: "solution_rechecked", solution_slug: "poly", solution_title: "Полы в санузле", after_doc_slug: "sp-29-13330", after_doc_heading: "СП 29.13330", after_amendment_no: 4 },
    ]);
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "What changed in the knowledge base" })).toBeInTheDocument();
    expect(screen.getByText("Once a week the base is checked against the official sources. Everything that changed after that is here.", { selector: ".blog-index-heading p" })).toBeInTheDocument();
    const crumbs = screen.getByRole("navigation", { name: "Навигационная цепочка" });
    expect(within(crumbs).getByRole("link", { name: "Knowledge base" })).toHaveAttribute("href", "/baza/");
    expect(within(crumbs).getByText("What changed")).toHaveAttribute("aria-current", "page");
    const november = await screen.findByRole("heading", { level: 2, name: "November 2026" });
    expect(november).toHaveClass("kb-month");
    expect(screen.getByRole("heading", { level: 2, name: "October 2026" })).toHaveClass("kb-month");
    const section = screen.getByRole("region", { name: "Изменения" });
    expect(section).toHaveClass("kb-section");
    const rows = within(section).getAllByTestId("kb-change");
    expect(rows).toHaveLength(2);
    rows.forEach((row) => {
      expect(row.tagName).toBe("LI");
      expect(row).toHaveClass("kb-change");
      expect(row.parentElement).toHaveClass("kb-list");
    });
    const date = rows[0].querySelector("time");
    expect(date).toHaveAttribute("dateTime", "2026-11-10");
    expect(date).toHaveTextContent("10.11.2026");
    expect(screen.getByRole("link", { name: "СП 29.13330 · Полы" })).toHaveAttribute("href", "/baza/sp-29-13330/");
    expect(screen.getByRole("link", { name: "Solution «Полы в санузле»" })).toHaveAttribute("href", "/baza/resheniya/poly/");
    expect(screen.getByRole("heading", { level: 2, name: "Попробуйте Rovno бесплатно" })).toBeInTheDocument();
    const canonical = document.head.querySelector('link[rel="canonical"]');
    expect(canonical?.getAttribute("href")).toBe("https://rovno.ai/baza/izmeneniya/");
  });

  it("says nothing has changed yet", async () => {
    renderPage();
    const empty = await screen.findByText("Nothing has changed yet. The next check is on Monday.");
    expect(empty).toHaveClass("blog-empty");
    expect(screen.getByRole("heading", { level: 2, name: "Попробуйте Rovno бесплатно" })).toBeInTheDocument();
  });
});
