// site-redesign 2.1: the legal documents move to the new site's layout, and
// their text must not change by a single word. The snapshots under
// __snapshots__/ were taken from the layout BEFORE the slice (forge/dev @
// 2e1d60c, LegalLayout on the app's look): title, effective date, intro and
// every section, whitespace-normalized. Navigation (crumbs, contents, the old
// row of four documents) and the offer's requisites block (the old layout kept
// them in its footer) are not part of a document's text.
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Offer from "./Offer";
import Privacy from "./Privacy";
import Refund from "./Refund";
import Contacts from "./Contacts";

vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));

const norm = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** The document's own text, in either layout. */
export function documentText(container: HTMLElement): string {
  const doc = container.querySelector<HTMLElement>(".legal-document");
  if (doc) {
    const copy = doc.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("nav, details.legal-toc-compact, footer.legal-requisites").forEach((n) => n.remove());
    const title = copy.querySelector(".legal-title-row");
    const head = [norm(title?.querySelector("h1")?.textContent), norm(title?.querySelector(".legal-date")?.textContent)];
    title?.remove();
    return [...head.filter(Boolean), norm(copy.textContent)].join("\n");
  }
  // Layout before the slice: LegalLayout's header (h1 + date) and <article>.
  const main = container.querySelector("main")!;
  const h1 = norm(main.querySelector("h1")?.textContent);
  const date = norm(main.querySelector("h1 + p")?.textContent);
  return [h1, date, norm(main.querySelector("article")?.textContent)].filter(Boolean).join("\n");
}

/** Contacts: the prototype puts each value above its caption (the old page had
 *  the caption first), so the order of its blocks changes on purpose. Its
 *  snapshot is the sorted set of text blocks: no word may change or go. */
export function contactBlocks(container: HTMLElement): string {
  const blocks = new Set<string>();
  const doc = container.querySelector<HTMLElement>(".legal-document");
  // Layout before the slice: the h1 sits outside LegalLayout's <article>.
  const root = doc ?? container.querySelector<HTMLElement>("main article")!;
  if (!doc) blocks.add(norm(container.querySelector("main h1")?.textContent));
  root.querySelectorAll<HTMLElement>("h1, h2, p, li, a, div, time").forEach((el) => {
    if (el.closest("nav")) return;
    // Leaf blocks: their text is not just the sum of child blocks.
    const hasBlockChild = Array.from(el.children).some((c) => ["DIV", "P", "UL", "LI", "H2"].includes(c.tagName));
    if (hasBlockChild) return;
    const text = norm(el.textContent);
    if (text) blocks.add(text);
  });
  return Array.from(blocks).sort((a, b) => a.localeCompare(b, "ru")).join("\n");
}

const PAGES = [
  ["offer", Offer],
  ["privacy", Privacy],
  ["refund", Refund],
  ["contacts", Contacts],
] as const;

describe("legal documents keep their text (site-redesign 2.1)", () => {
  it.each(PAGES)("%s: text equals the snapshot taken before the slice", async (name, Page) => {
    const { container } = render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    const text = name === "contacts" ? contactBlocks(container) : documentText(container);
    await expect(text).toMatchFileSnapshot(`./__snapshots__/legal-${name}.txt`);
  });
});
