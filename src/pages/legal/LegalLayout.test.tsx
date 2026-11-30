// site-redesign 2.1 and 2.2: the legal pages in the new site's layout, the
// contents of long documents by Vlad's direction B (2026-11-27).
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { renderPublicPage } from "@/ssr/public-pages";
import Offer from "./Offer";
import Privacy from "./Privacy";
import Refund from "./Refund";
import Contacts from "./Contacts";

const track = vi.fn();
vi.mock("@/lib/analytics", () => ({ trackEvent: (...args: unknown[]) => track(...args) }));

const css = readFileSync(path.resolve(process.cwd(), "src/components/site/site.css"), "utf8");

function show(Page: () => JSX.Element) {
  return render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
}

const DOCS = [
  ["offer", Offer, "Публичная оферта", "5 июня 2026 г.", "legal_offer_viewed"],
  ["privacy", Privacy, "Политика конфиденциальности", "25 ноября 2026 г.", "legal_privacy_viewed"],
  ["refund", Refund, "Возврат средств", "14 мая 2026 г.", "legal_refund_viewed"],
] as const;

describe("legal pages in the site layout (2.1)", () => {
  it.each(DOCS)("%s: site chrome, crumbs, title with the date, intro plate, event", (_name, Page, title, date, event) => {
    track.mockClear();
    const { container } = show(Page);
    expect(container.querySelector(".rv-site .site-header")).not.toBeNull();
    expect(container.querySelector(".rv-site .landing-footer")).not.toBeNull();
    expect(container.querySelector("nav.legal-breadcrumbs")!.textContent).toBe(`Главная/${title}`);
    const row = container.querySelector(".legal-title-row")!;
    expect(row.querySelector("h1")!.textContent).toBe(title);
    expect(row.querySelector(".legal-date")!.textContent).toBe(`Действует с ${date}`);
    expect(container.querySelector(".legal-intro > .legal-caption")!.textContent!.length).toBeGreaterThan(40);
    // The old row of the four documents above the page is gone.
    expect(screen.queryByRole("navigation", { name: "Legal navigation" })).toBeNull();
    expect(track).toHaveBeenCalledWith(event);
  });

  it("contacts: values with captions and the prototype's icons, no date, no contents", () => {
    const { container } = show(Contacts);
    expect(container.querySelector("nav.legal-breadcrumbs")!.textContent).toBe("Главная/Контакты");
    expect(container.querySelector(".legal-date")).toBeNull();
    const rows = Array.from(container.querySelectorAll(".contact-data"));
    expect(rows).toHaveLength(5);
    expect(rows[0].querySelector(".contact-value a")!.getAttribute("href")).toBe("mailto:vlad@rovno.ai");
    expect(rows[0].querySelector(".contact-caption")!.textContent).toBe("Электронная почта");
    expect(rows[0].querySelector("img")!.getAttribute("src")).toBe("/site/contacts/at.svg");
    expect(container.querySelector(".legal-rail, .legal-toc-compact")).toBeNull();
  });

  it("anchored sections do not hide under the sticky header", () => {
    expect(css).toMatch(/\.rv-site \.legal-section\{[^}]*scroll-margin-top:104px/);
  });

  it.each(["/offer/", "/privacy/", "/refund/", "/contacts/"])("%s ready HTML is the site layout", (route) => {
    const html = renderPublicPage(route).rootHtml;
    expect(html).toContain('class="rv-site"');
    expect(html).toContain('class="legal-main"');
    expect(html).toContain('aria-label="Навигационная цепочка"');
    expect(html).not.toContain("Legal navigation");
  });
});

describe("contents of long documents, direction B (2.2)", () => {
  it.each([
    ["offer", Offer],
    ["privacy", Privacy],
  ] as const)("%s: the rail lists every section and the folded contents counts them", (_name, Page) => {
    const { container } = show(Page);
    const headings = Array.from(container.querySelectorAll(".legal-document .legal-section h2")).map((h) => h.textContent);
    const sectionIds = Array.from(container.querySelectorAll(".legal-document .legal-section")).map((s) => s.id);
    const rail = screen.getByRole("navigation", { name: "На этой странице" });
    const links = within(rail).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(headings);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(sectionIds.map((id) => `#${id}`));
    expect(links.filter((a) => a.getAttribute("aria-current") === "location")).toHaveLength(1);
    const folded = container.querySelector("details.legal-toc-compact")!;
    expect(folded.querySelector("summary")!.textContent).toBe(`Содержание · ${headings.length} разделов`);
    expect(folded.querySelectorAll("a")).toHaveLength(headings.length);
  });

  it("marks the section the reader has scrolled to (1280 px and wider)", async () => {
    const realMatch = window.matchMedia;
    window.matchMedia = ((query: string) => ({ ...realMatch(query), matches: query.includes("min-width:1280px") })) as typeof window.matchMedia;
    const { container } = show(Offer);
    // Far from the end of the page, so the last section is not forced.
    Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: 10000 });
    const sections = Array.from(container.querySelectorAll<HTMLElement>(".legal-document .legal-section"));
    sections.forEach((s, i) => {
      s.getBoundingClientRect = () => ({ top: i <= 3 ? -100 + i : 400 }) as DOMRect;
    });
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
    const rail = screen.getByRole("navigation", { name: "На этой странице" });
    const current = within(rail).getAllByRole("link").filter((a) => a.getAttribute("aria-current") === "location");
    expect(current.map((a) => a.getAttribute("href"))).toEqual([`#${sections[3].id}`]);
    Reflect.deleteProperty(document.documentElement, "scrollHeight");
    window.matchMedia = realMatch;
  });

  it("refund and contacts have no contents", () => {
    for (const Page of [Refund, Contacts]) {
      const { container, unmount } = show(Page);
      expect(container.querySelector(".legal-rail")).toBeNull();
      expect(container.querySelector("details.legal-toc-compact")).toBeNull();
      unmount();
    }
  });

  it("the rail shows only on 1280 px and wider, the folded contents only below (CSS)", () => {
    expect(css).toMatch(/\.rv-site \.legal-rail\{display:none\}/);
    expect(css).toMatch(/@media\(min-width:1280px\)\{\s*\.rv-site \.legal-rail\{display:block;position:absolute/);
    expect(css).toMatch(/\.rv-site details\.legal-toc-compact\{display:none\}/);
    expect(css).toMatch(/@media\(max-width:1279px\)\{\.rv-site details\.legal-toc-compact\{display:flex\}\}/);
  });
});
