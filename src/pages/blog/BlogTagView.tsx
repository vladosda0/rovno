// The page body of a tag hub (rovno.ai/blog/tag/<slug>/) as a pure view: data
// in via props. BlogTagPage (the container) feeds it in the browser;
// src/ssr/public-pages renders it at build time (site-redesign 2.3).

import { Link } from "react-router-dom";
import { tagBreadcrumbTrail } from "@/lib/blog/jsonld";
import type { BlogPostWithAuthor } from "@/lib/blog/types";
import { pluralizeRu } from "@/lib/blog/tagsConfig.mjs";
import { BlogPostCard } from "@/components/blog/BlogPostCard";
import { Breadcrumbs } from "@/components/blog/Breadcrumbs";

export function BlogTagView({
  slug,
  displayName,
  tagPosts,
}: {
  slug: string;
  displayName: string;
  tagPosts: readonly BlogPostWithAuthor[];
}) {
  return (
    <>
      <section className="rv-section" style={{ padding: "64px 48px 40px" }}>
        <Breadcrumbs trail={tagBreadcrumbTrail(displayName, slug)} />
        <span className="rv-caption" style={{ fontSize: 12, color: "var(--rv-blue)" }}>ТЕМА</span>
        <h1
          style={{
            fontFamily: "var(--font-display)", fontSize: 56, lineHeight: 1, letterSpacing: "-0.03em",
            color: "var(--rv-blue)", margin: "16px 0 0",
          }}
        >
          #{displayName}
        </h1>
        <p style={{ fontFamily: "var(--font-body)", fontSize: 18, color: "var(--rv-blue)", opacity: 0.8, marginTop: 12 }}>
          {tagPosts.length > 0
            ? `${tagPosts.length} ${pluralizeRu(tagPosts.length, ["статья", "статьи", "статей"])} по этой теме`
            : "Пока нет статей по этой теме"}
        </p>
      </section>

      <section className="rv-section" style={{ padding: "0 48px 128px" }}>
        {tagPosts.length > 0 ? (
          <div className="rv-blog-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24 }}>
            {tagPosts.map((post) => (
              <BlogPostCard key={post.id} post={post} />
            ))}
          </div>
        ) : (
          <Link className="rv-btn rv-btn--secondary" to="/blog/">
            Все статьи
          </Link>
        )}
      </section>
    </>
  );
}
