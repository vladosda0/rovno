// The page body of an article (rovno.ai/blog/<slug>/) as a pure view: the
// post, its ready body HTML (sanitized + anchored by the caller) and the
// "Читать ещё" list come in via props. BlogPostPage (the container) feeds it in
// the browser; src/ssr/public-pages renders it at build time with the body
// prepared by scripts/prerender-blog.mjs through the same sanitize + anchor
// configs (site-redesign 2.3). No DOMParser, DOMPurify or document here.

import { Link } from "react-router-dom";
import { SITE_NAME } from "@/lib/blog/seo";
import { articleBreadcrumbTrail } from "@/lib/blog/jsonld";
import { formatReadingTime } from "@/lib/blog/reading-time";
import type { BlogPostWithAuthor } from "@/lib/blog/types";
import { BlogPostCard, formatPostDate } from "@/components/blog/BlogPostCard";
import { Breadcrumbs } from "@/components/blog/Breadcrumbs";
import { AuthorBio, AuthorLine } from "@/components/blog/AuthorByline";
import { tagPath, tagSlug } from "@/lib/blog/tagsConfig.mjs";

export function BlogPostView({
  post,
  articleHtml,
  readMore,
  startPath = "/auth/signup",
}: {
  post: BlogPostWithAuthor;
  /** content_html, already sanitized and anchored. */
  articleHtml: string;
  readMore: readonly BlogPostWithAuthor[];
  startPath?: string;
}) {
  const metaLine = [formatPostDate(post.published_at ?? post.created_at), formatReadingTime(post.reading_time_minutes)]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <article>
        <section className="rv-section" style={{ padding: "64px 48px 0" }}>
          <Breadcrumbs trail={articleBreadcrumbTrail(post)} />
          <header className="rv-article-header">
            {post.status === "draft" && (
              <span
                className="rv-caption"
                style={{ background: "var(--rv-orange)", color: "var(--rv-cream)", borderRadius: 999, padding: "6px 14px", fontSize: 11, letterSpacing: ".08em" }}
              >
                ЧЕРНОВИК — ВИДЕН ТОЛЬКО АВТОРАМ
              </span>
            )}
            <span className="rv-caption" style={{ fontSize: 12, color: "var(--rv-blue)", letterSpacing: ".04em" }}>
              {metaLine}
              {/* A tag that transliterates to nothing has no URL — render it flat
                  rather than linking to /blog/tag//. */}
              {post.tags.map((t) =>
                tagSlug(t) ? (
                  <Link key={t} to={tagPath(t)} className="rv-tag-link">#{t}</Link>
                ) : (
                  <span key={t} className="rv-tag-link">#{t}</span>
                ),
              )}
            </span>
            <h1 className="rv-article-title">{post.title}</h1>
            {post.subtitle && <p className="rv-article-subtitle">{post.subtitle}</p>}
            {post.author && <AuthorLine name={post.author.display_name} avatarUrl={post.author.avatar_url} />}
          </header>
          {post.cover_image_url && (
            <div className="rv-article-cover">
              <img src={post.cover_image_url} alt={post.title} />
            </div>
          )}
        </section>

        <section className="rv-section" style={{ padding: "48px 48px 96px" }}>
          {/* content_html is authored in our TipTap editor; the caller
              sanitizes it (sanitizeArticleHtml in BlogPostPage, the same
              sanitizeConfig in prerender-blog) before it reaches here. */}
          <div className="rv-article" dangerouslySetInnerHTML={{ __html: articleHtml }} />
          {post.author && (
            <AuthorBio name={post.author.display_name} bio={post.author.bio} avatarUrl={post.author.avatar_url} />
          )}
        </section>
      </article>

      <section className="rv-section blue" style={{ padding: "96px 48px", display: "flex", flexDirection: "column", gap: 32, alignItems: "center", textAlign: "center" }}>
        <h2 style={{ fontFamily: "var(--font-display)", fontSize: 48, lineHeight: 1, letterSpacing: "-0.03em", margin: 0, maxWidth: 720 }}>
          Стройка, которая идёт ровно
        </h2>
        <p style={{ fontFamily: "var(--font-body)", fontSize: 18, lineHeight: "26px", opacity: 0.88, maxWidth: 520, margin: 0 }}>
          {SITE_NAME} собирает смету, задачи, закупки и фотофиксацию в одном месте — попробуйте на своём проекте.
        </p>
        <Link className="rv-btn rv-btn--primary" to={startPath}>
          Начать проект
        </Link>
      </section>

      {readMore.length > 0 && (
        <section className="rv-section" style={{ padding: "96px 48px 128px", display: "flex", flexDirection: "column", gap: 48 }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: 40, lineHeight: 1, letterSpacing: "-0.02em", color: "var(--rv-blue)", margin: 0 }}>
            Читать ещё
          </h2>
          <div className="rv-cols rv-cols-3 rv-blog-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24 }}>
            {readMore.map((p) => (
              <BlogPostCard key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
