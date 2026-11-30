// site-redesign 2.7: Markdown version of the landing for AI agents.
import { describe, expect, it } from "vitest";
import { renderPublicPage } from "@/ssr/public-pages";
import { pageMarkdown } from "../../scripts/lib/site-markdown.mjs";
import { llmsTxt } from "../../scripts/lib/site-index.mjs";

function markdownOf(route: string) {
  const holder = document.createElement("div");
  holder.innerHTML = renderPublicPage(route).rootHtml;
  return pageMarkdown(holder, { origin: "https://rovno.ai", source: "https://rovno.ai/" });
}

describe("landing as Markdown (2.7)", () => {
  const md = markdownOf("/");

  it("has the hero as h1 and the sections as h2", () => {
    expect(md).toMatch(/^> Markdown-версия страницы https:\/\/rovno\.ai\/ для ИИ-агентов\./m);
    expect(md).toMatch(/^# .+/m);
    expect((md.match(/^## /gm) ?? []).length).toBeGreaterThanOrEqual(5);
  });

  it("carries the plans with prices and absolute links", () => {
    for (const word of ["Старт", "Мастер", "Бригада", "990"]) expect(md).toContain(word);
    expect(md).toMatch(/\]\(https:\/\/rovno\.ai\/[^)]*\)/);
    expect(md).not.toMatch(/\]\(\/[^)]*\)/);
  });

  it("drops hidden copies, images and markup", () => {
    expect(md).not.toMatch(/<[a-z]/i);
    // The rolling button label exists three times in markup, once for readers.
    const line = md.split("\n").find((l) => l.includes("Начать бесплатно"))!;
    expect(line.match(/Начать бесплатно/g)).toHaveLength(1);
  });

  it("is linked from llms.txt", () => {
    expect(llmsTxt([])).toContain("(https://rovno.ai/index.md)");
  });
});
