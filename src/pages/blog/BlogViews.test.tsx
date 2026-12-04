// site-redesign 2.5 and 2.6: the blog list, the tag hub and the article in the
// new site look (approved mockup audit/mockups/site-redesign-s2.html, v3).
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { BlogPostWithAuthor } from "@/lib/blog/types";
import { SitePage } from "@/components/site/SitePage";
import { BlogIndexIntro, BlogIndexView } from "./BlogIndexView";
import { BlogTagView } from "./BlogTagView";
import { BlogPostView, BlogPostMissingView } from "./BlogPostView";
import { stickerWidth } from "@/lib/blog/authorAvatarConfig.mjs";

const AUTHOR = { id: "a1", display_name: "Влад Горлов", avatar_url: null, bio: null };

function post(slug: string, title: string, tags: string[], extra: Partial<BlogPostWithAuthor> = {}): BlogPostWithAuthor {
  return {
    id: `id-${slug}`,
    author_id: "a1",
    slug,
    title,
    subtitle: `Подзаголовок ${title}`,
    excerpt: `Анонс ${title}`,
    content: { type: "doc", content: [] },
    content_html: "",
    cover_image_url: null,
    seo_title: null,
    seo_description: null,
    tags,
    locale: "ru",
    status: "published",
    published_at: "2026-10-19T09:00:00Z",
    reading_time_minutes: 3,
    word_count: 300,
    created_at: "2026-10-19T09:00:00Z",
    updated_at: "2026-10-19T09:00:00Z",
    author: AUTHOR,
    ...extra,
  } as BlogPostWithAuthor;
}

const POSTS = [
  post("a", "Смета без хаоса", ["смета", "закупки"]),
  post("b", "Приёмка работ", ["смета", "ии"]),
  post("c", "Шурик в канале", ["ии", "телеграм"]),
];

function inPage(node: React.ReactNode) {
  return render(
    <MemoryRouter>
      <SitePage shell="blog-index-shell">{node}</SitePage>
    </MemoryRouter>,
  );
}

describe("BlogIndexView (2.5)", () => {
  it("has the crumbs «Главная / Блог», the landing's heading and two-column cards", () => {
    const { container } = inPage(<BlogIndexView posts={POSTS} />);
    const crumbs = container.querySelector("nav.blog-breadcrumbs")!;
    expect(crumbs.textContent).toBe("Главная/Блог");
    expect(crumbs.querySelector("a")!.getAttribute("href")).toBe("/");
    expect(crumbs.querySelector("[aria-current=page]")!.textContent).toBe("Блог");
    expect(container.querySelector(".blog-index-heading h1")!.textContent).toBe("Полезные материалы для строительных команд");
    expect(container.querySelector(".blog-index-heading p")!.textContent).toMatch(/^Практические статьи о цифровизации/);
    expect(container.textContent).not.toContain("БЛОГ");
    expect(container.textContent).not.toContain("Разбираем, как строить ровно");
    expect(container.querySelectorAll(".blog-index-grid > article.blog-card")).toHaveLength(3);
    expect(container.querySelector(".final-cta")).not.toBeNull();
  });

  it("offers «Все» and only topics with two or more articles, as pressed buttons that filter", () => {
    const { container } = inPage(<BlogIndexView posts={POSTS} />);
    const group = screen.getByRole("group", { name: "Темы статей" });
    const buttons = within(group).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Все", "#ии", "#смета"]);
    expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(buttons[2]);
    expect(buttons[2].getAttribute("aria-pressed")).toBe("true");
    expect(buttons[0].getAttribute("aria-pressed")).toBe("false");
    const titles = Array.from(container.querySelectorAll(".blog-index-grid h3")).map((h) => h.textContent);
    expect(titles).toEqual(["Смета без хаоса", "Приёмка работ"]);
    expect(container.querySelector(".blog-card.is-entering")).not.toBeNull();
    fireEvent.click(buttons[0]);
    expect(container.querySelectorAll(".blog-index-grid .blog-card")).toHaveLength(3);
  });

  it("shows no topic row when no topic has two articles", () => {
    inPage(<BlogIndexView posts={[post("a", "Одна", ["смета"])]} />);
    expect(screen.queryByRole("group", { name: "Темы статей" })).toBeNull();
  });

  it("loads with skeleton cards and a status line for screen readers", () => {
    const { container } = inPage(<BlogIndexView posts={undefined} isLoading />);
    expect(container.querySelector("[aria-busy=true]")).not.toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Загружаем статьи…");
    expect(container.querySelectorAll(".blog-skeleton")).toHaveLength(2);
  });

  it("shows the empty plate when there are no articles", () => {
    const { container } = inPage(<BlogIndexView posts={[]} />);
    expect(container.querySelector("p.blog-empty")!.textContent).toBe("Статей пока нет — скоро появятся.");
  });
});

describe("BlogTagView (2.5)", () => {
  it("has the crumbs «Главная / Блог / #тема», h1 «#тема», the count and the same grid", () => {
    const { container } = inPage(<BlogTagView slug="smeta" displayName="смета" tagPosts={POSTS.slice(0, 2)} />);
    expect(container.querySelector("nav.blog-breadcrumbs")!.textContent).toBe("Главная/Блог/#смета");
    expect(container.querySelector(".blog-index-heading h1")!.textContent).toBe("#смета");
    expect(container.querySelector(".blog-index-heading p")!.textContent).toBe("2 статьи по этой теме");
    expect(container.textContent).not.toContain("ТЕМА");
    expect(container.querySelectorAll(".blog-index-grid > article.blog-card")).toHaveLength(2);
  });

  it("draws no empty lead paragraph", () => {
    const { container } = inPage(<BlogIndexIntro trail={[{ name: "Главная", path: "/" }]} heading="#смета" lead="" />);
    expect(container.querySelector(".blog-index-heading p")).toBeNull();
  });
});

describe("BlogPostView (2.6)", () => {
  const ARTICLE = post("whats-new", "Что нового в Ровно", ["обновления", "ии"], {
    author: { id: "a1", display_name: "Влад Горлов", avatar_url: null, bio: "Основатель Ровно." },
    cover_image_url: "https://example.test/cover.webp",
  });
  const BODY =
    '<nav class="rv-toc site-toc site-toc--counted" aria-label="Содержание"><p class="rv-toc__title site-toc-title">Содержание</p><ol><li><a href="#novoe">Новое</a></li></ol></nav><h2 id="novoe">Новое</h2><p>Текст.</p>';

  it("draws crumbs, title, subtitle, labels, author, cover, body, tags at the end, related and the final CTA", () => {
    const { container } = inPage(
      <BlogPostView post={ARTICLE} articleHtml={BODY} readMore={[POSTS[0], POSTS[1]]} />,
    );
    expect(container.querySelector("nav.article-breadcrumbs")!.textContent).toBe("Главная/Блог/Что нового в Ровно");
    const intro = container.querySelector("header.article-intro")!;
    expect(intro.querySelector("h1")!.textContent).toBe("Что нового в Ровно");
    expect(intro.querySelector("p")!.textContent).toBe("Подзаголовок Что нового в Ровно");
    expect(Array.from(intro.querySelectorAll(".article-labels > *")).map((e) => e.textContent)).toEqual([
      "19 октября 2026",
      "3 мин чтения",
    ]);
    expect(intro.querySelector(".article-author")!.textContent).toContain("Влад Горлов");
    expect(container.querySelector(".article-cover img")!.getAttribute("src")).toBe("https://example.test/cover.webp");
    const body = container.querySelector(".article-body.is-flow")!;
    expect(body.querySelector("nav.site-toc")).not.toBeNull();
    const after = container.querySelector("article > .article-after")!;
    expect(Array.from(after.querySelectorAll(".article-tags a")).map((a) => a.textContent)).toEqual(["#обновления", "#ии"]);
    expect(after.querySelector(".article-tags a")!.getAttribute("href")).toBe("/blog/tag/obnovleniya/");
    expect(container.querySelector(".article-bio")!.textContent).toContain("Об авторе");
    const related = container.querySelector("section.article-related")!;
    expect(related.querySelector("h2")!.textContent).toBe("Может быть интересно");
    expect(related.querySelector("a.button")!.textContent).toContain("Смотреть все статьи");
    expect(related.querySelectorAll(".article-related-posts > .blog-card")).toHaveLength(2);
    expect(container.querySelector(".final-cta")).not.toBeNull();
    expect(container.textContent).not.toContain("Стройка, которая идёт ровно");
    expect(container.textContent).not.toContain("Читать ещё");
  });

  it("has no bio card without a bio, no cover without one, no related section without related posts", () => {
    const bare = post("bare", "Без обложки", [], { author: AUTHOR });
    const { container } = inPage(<BlogPostView post={bare} articleHtml="<p>Текст.</p>" readMore={[]} />);
    expect(container.querySelector(".article-bio")).toBeNull();
    expect(container.querySelector(".article-cover")).toBeNull();
    expect(container.querySelector(".article-related")).toBeNull();
    expect(container.querySelector(".article-tags")).toBeNull();
  });

  it("draws Shurik's sticker whole and larger than a photo (48 in the byline, 88 in the bio)", () => {
    const shurik = post("s", "Шурик пишет", [], {
      author: { id: "a2", display_name: "Шурик", avatar_url: "https://rovno.ai/shurik/avatar.png", bio: "ИИ-эксперт." },
    });
    const { container } = inPage(<BlogPostView post={shurik} articleHtml="<p>x</p>" readMore={[]} />);
    const byline = container.querySelector(".article-author img")!;
    expect([byline.getAttribute("height"), byline.getAttribute("width")]).toEqual(["48", String(stickerWidth(48))]);
    const bio = container.querySelector(".article-bio img")!;
    expect([bio.getAttribute("height"), bio.getAttribute("width")]).toEqual(["88", String(stickerWidth(88))]);
  });

  it("marks a draft for its authors", () => {
    const { container } = inPage(
      <BlogPostView post={post("d", "Черновик", [], { status: "draft" })} articleHtml="<p>x</p>" readMore={[]} />,
    );
    expect(container.querySelector(".article-draft")!.textContent).toBe("Черновик — виден только авторам");
  });

  it("says when an article is not found", () => {
    const { container } = inPage(<BlogPostMissingView />);
    expect(container.querySelector(".article-missing h1")!.textContent).toBe("Статья не найдена");
    expect(container.querySelector(".article-missing a")!.getAttribute("href")).toBe("/blog/");
  });
});
