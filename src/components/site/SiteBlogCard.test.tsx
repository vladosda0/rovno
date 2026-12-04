// site-redesign 2.4: one article card for the landing feed, the blog list, the
// tag hub and «Может быть интересно».
import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SiteBlogCard } from "./SiteBlogCard";

const here = path.dirname(new URL(import.meta.url).pathname);
const css = readFileSync(path.join(here, "site.css"), "utf8");

const POST = {
  slug: "whats-new-1-7",
  title: "Что нового в Ровно • Версия 1.7",
  excerpt: "Шурик присылает планёрку по проектам.",
  subtitle: "Подзаголовок",
  cover_image_url: "https://example.test/cover.webp",
  published_at: "2026-10-19T09:00:00Z",
  reading_time_minutes: 3,
};

describe("SiteBlogCard", () => {
  it("draws cover, date, reading time, title and excerpt as one link", () => {
    const { container } = render(<SiteBlogCard post={POST} />);
    const link = container.querySelector("article.blog-card > a.blog-card-link")!;
    expect(link.getAttribute("href")).toBe("/blog/whats-new-1-7/");
    expect(link.querySelector(".blog-cover-frame img.blog-cover")!.getAttribute("src")).toBe(POST.cover_image_url);
    expect(link.querySelector(".blog-labels time")!.textContent).toBe("19 октября 2026");
    expect(link.querySelector(".blog-labels time")!.getAttribute("datetime")).toBe(POST.published_at);
    expect(link.querySelector(".blog-labels span")!.textContent).toBe("3 мин чтения");
    expect(link.querySelector(".blog-text h3")!.textContent).toBe(POST.title);
    expect(link.querySelector(".blog-text p")!.textContent).toBe(POST.excerpt);
  });

  it("falls back to an empty plate, the subtitle, and no labels it has no data for", () => {
    const { container } = render(
      <SiteBlogCard post={{ ...POST, cover_image_url: null, excerpt: null, published_at: null, reading_time_minutes: null }} />,
    );
    expect(container.querySelector(".blog-cover-frame img")).toBeNull();
    expect(container.querySelector(".blog-cover-frame .blog-cover")).not.toBeNull();
    expect(container.querySelector(".blog-labels")).toBeNull();
    expect(container.querySelector(".blog-text p")!.textContent).toBe("Подзаголовок");
  });

  it("can carry the entering mark (after a topic switch)", () => {
    const { container } = render(<SiteBlogCard post={POST} entering />);
    const card = container.querySelector("article.blog-card")!;
    expect(card.classList.contains("is-entering")).toBe(true);
  });

  it("keeps the cover whole in 16:9 and long titles inside a 375 px screen (CSS)", () => {
    expect(css).toMatch(/\.rv-site \.blog-cover-frame,\.rv-site \.blog-cover,\.rv-site \.sk-cover\{aspect-ratio:16\/9\}/);
    expect(css).toMatch(/\.rv-site \.blog-text h3\{text-align:left\}/);
    expect(css).toMatch(/\.rv-site \.blog-text h3,\.rv-site \.blog-text p\{overflow-wrap:anywhere\}/);
  });
});
