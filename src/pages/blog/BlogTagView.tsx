// The page body of a tag hub (rovno.ai/blog/tag/<slug>/) as a pure view: data
// in via props. BlogTagPage (the container) feeds it in the browser;
// src/ssr/public-pages renders it at build time (site-redesign 2.3).
// Look (site-redesign 2.5): the blog list's intro with the crumbs
// «Главная / Блог / #тема», h1 «#тема», «N статей по этой теме», the same grid.

import { tagBreadcrumbTrail } from "@/lib/blog/jsonld";
import type { BlogPostWithAuthor } from "@/lib/blog/types";
import { pluralizeRu } from "@/lib/blog/tagsConfig.mjs";
import { SiteBlogCard } from "@/components/site/SiteBlogCard";
import { SiteButtonLink } from "@/components/site/SiteButton";
import { SiteFinalCta } from "@/components/site/SiteSections";
import { ANONYMOUS_CTA, type SiteCta } from "@/components/site/site-links";
import { BlogIndexIntro } from "./BlogIndexView";

export function BlogTagView({
  slug,
  displayName,
  tagPosts,
  cta = ANONYMOUS_CTA,
}: {
  slug: string;
  displayName: string;
  tagPosts: readonly BlogPostWithAuthor[];
  cta?: SiteCta;
}) {
  const count =
    tagPosts.length > 0
      ? `${tagPosts.length} ${pluralizeRu(tagPosts.length, ["статья", "статьи", "статей"])} по этой теме`
      : "Пока нет статей по этой теме";
  return (
    <main className="blog-index-main" id="main-content">
      <BlogIndexIntro trail={tagBreadcrumbTrail(displayName, slug)} heading={`#${displayName}`} lead={count} />
      <section className="blog-index-articles" aria-label="Статьи по теме">
        {tagPosts.length > 0 ? (
          <div className="blog-index-grid">
            {tagPosts.map((post) => (
              <SiteBlogCard key={post.id} post={post} />
            ))}
          </div>
        ) : (
          <SiteButtonLink href="/blog/" variant="secondary">
            Все статьи
          </SiteButtonLink>
        )}
      </section>
      <SiteFinalCta cta={cta} />
    </main>
  );
}
