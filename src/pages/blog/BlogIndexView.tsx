// The page body of rovno.ai/blog/ as a pure view: data comes in via props, no
// hooks that touch the network, the auth runtime or document. BlogIndex (the
// container) feeds it in the browser; src/ssr/public-pages renders it at build
// time for crawlers (site-redesign 2.3), so both draw the same markup.
//
// Look (site-redesign 2.5, approved mockup v3): crumbs «Главная / Блог», the
// heading and text of the landing's blog section, topics as buttons (Vlad
// 2026-11-27: only topics with two or more articles), cards in two columns.

import { useMemo, useState } from "react";
import type { BlogPostWithAuthor } from "@/lib/blog/types";
import { blogIndexBreadcrumbTrail } from "@/lib/blog/jsonld";
import { MIN_INDEXABLE_TAG_POSTS } from "@/lib/blog/tagsConfig.mjs";
import { SiteBlogCard } from "@/components/site/SiteBlogCard";
import { SiteBreadcrumbs } from "@/components/site/SitePage";
import { SiteFinalCta } from "@/components/site/SiteSections";
import { ANONYMOUS_CTA, type SiteCta } from "@/components/site/site-links";

export const BLOG_INDEX_DESCRIPTION =
  "Статьи команды Ровно о том, как вести стройку без хаоса: сметы, закупки, приёмка работ, контроль подрядчиков и ИИ на объекте.";

export const BLOG_INDEX_HEADING = "Полезные материалы для строительных команд";
export const BLOG_INDEX_LEAD =
  "Практические статьи о цифровизации строительства, управлении проектами и организации работы на объектах.";

/** Topics worth a button: those with at least MIN_INDEXABLE_TAG_POSTS articles. */
export function blogTopics(posts: readonly BlogPostWithAuthor[]): string[] {
  const counts = new Map<string, number>();
  for (const post of posts) for (const tag of new Set(post.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return Array.from(counts)
    .filter(([, n]) => n >= MIN_INDEXABLE_TAG_POSTS)
    .map(([tag]) => tag)
    .sort((a, b) => a.localeCompare(b, "ru"));
}

/** The intro block shared by the blog list and a tag hub. */
export function BlogIndexIntro({
  trail,
  heading,
  lead,
  children,
}: {
  trail: readonly { name: string; path: string }[];
  heading: string;
  lead: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="blog-index-intro" aria-labelledby="blog-index-title">
      <SiteBreadcrumbs trail={trail} />
      <div className="blog-index-heading">
        <h1 id="blog-index-title">{heading}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {children}
    </section>
  );
}

export function BlogSkeletonGrid() {
  return (
    <section className="blog-index-articles" aria-label="Статьи блога">
      <p className="site-sr" role="status">
        Загружаем статьи…
      </p>
      <div className="blog-index-grid" aria-busy="true">
        {[0, 1].map((i) => (
          <div className="blog-skeleton" aria-hidden="true" key={i}>
            <div className="sk sk-cover" />
            <div className="sk-row">
              <div className="sk sk-pill" />
              <div className="sk sk-pill" />
            </div>
            <div className="sk sk-title" />
            <div className="sk sk-line" />
            <div className="sk sk-line short" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function BlogIndexView({
  posts,
  isLoading = false,
  cta = ANONYMOUS_CTA,
}: {
  posts: readonly BlogPostWithAuthor[] | undefined;
  isLoading?: boolean;
  cta?: SiteCta;
}) {
  const [activeTag, setActiveTag] = useState<string | null>(null);
  // Counts topic switches: cards play their short entering animation after one.
  const [switches, setSwitches] = useState(0);

  const topics = useMemo(() => blogTopics(posts ?? []), [posts]);
  const selected = activeTag && topics.includes(activeTag) ? activeTag : null;

  const visiblePosts = useMemo(() => {
    if (!posts) return [];
    if (!selected) return posts;
    return posts.filter((post) => post.tags.includes(selected));
  }, [posts, selected]);

  function choose(tag: string | null) {
    setActiveTag(tag);
    setSwitches((n) => n + 1);
  }

  return (
    <main className="blog-index-main" id="main-content">
      <BlogIndexIntro trail={blogIndexBreadcrumbTrail()} heading={BLOG_INDEX_HEADING} lead={BLOG_INDEX_LEAD}>
        {!isLoading && topics.length > 0 && (
          <div className="blog-topics" role="group" aria-label="Темы статей">
            <button type="button" className="blog-topic" aria-pressed={selected === null} onClick={() => choose(null)}>
              Все
            </button>
            {topics.map((tag) => (
              <button
                key={tag}
                type="button"
                className="blog-topic"
                aria-pressed={selected === tag}
                onClick={() => choose(tag)}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </BlogIndexIntro>

      {isLoading ? (
        <BlogSkeletonGrid />
      ) : (
        <>
          <section className="blog-index-articles" aria-label="Статьи блога">
            {visiblePosts.length === 0 ? (
              <p className="blog-empty">Статей пока нет — скоро появятся.</p>
            ) : (
              <div className="blog-index-grid">
                {visiblePosts.map((post) => (
                  <SiteBlogCard key={`${post.id}-${switches}`} post={post} entering={switches > 0} />
                ))}
              </div>
            )}
          </section>
          <SiteFinalCta cta={cta} />
        </>
      )}
    </main>
  );
}
