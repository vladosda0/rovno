// Tag hub — rovno.ai/blog/tag/<slug>/
//
// The cluster half of a pillar/cluster blog: every article's tags link here, and
// this page links back out to the whole cluster. Prerendered for crawlers.
//
// Thin-content rule: a tag with fewer than MIN_INDEXABLE_TAG_POSTS published
// posts still RESOLVES (an inbound link must never 404) but is noindex and stays
// out of the sitemap — it would otherwise compete with the very articles it
// links to.

import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useDocumentHead } from "@/lib/blog/seo";
import { BLOG_TITLE, tagPageJsonLd, tagPagePath } from "@/lib/blog/jsonld";
import { readPrerenderedList } from "@/lib/blog/prerendered-data";
import { usePublishedBlogPosts } from "@/hooks/use-blog";
import { isIndexableTag, pluralizeRu, postsForTagSlug, tagNamesForSlug } from "@/lib/blog/tagsConfig.mjs";
import { useSiteCta } from "@/components/site/use-site-cta";
import { SitePage } from "@/components/site/SitePage";
import { BlogSkeletonGrid, BlogIndexIntro } from "./BlogIndexView";
import { BlogTagView } from "./BlogTagView";
import { tagBreadcrumbTrail } from "@/lib/blog/jsonld";

export default function BlogTagPage() {
  const { tag: slug = "" } = useParams<{ tag: string }>();
  const [initialList] = useState(() => readPrerenderedList());
  const { data: posts, isLoading } = usePublishedBlogPosts(undefined, initialList);

  const tagPosts = useMemo(() => postsForTagSlug(posts ?? [], slug), [posts, slug]);
  // Two tags can transliterate alike; show every name that answers at this URL.
  const names = useMemo(() => tagNamesForSlug(posts ?? [], slug), [posts, slug]);
  const displayName = names[0] ?? slug;
  const indexable = isIndexableTag(tagPosts.length);

  useDocumentHead({
    title: `#${displayName} — ${BLOG_TITLE}`,
    description: `Статьи Ровно по теме «${displayName}»: ${tagPosts.length} ${pluralizeRu(tagPosts.length, ["материал", "материала", "материалов"])}.`,
    canonicalPath: tagPagePath(slug),
    ogType: "website",
    // Thin or empty tag pages must not enter the index.
    robots: indexable ? undefined : "noindex, follow",
    jsonLd: indexable ? tagPageJsonLd(displayName, slug, tagPosts) : null,
  });

  const cta = useSiteCta();

  return (
    <SitePage shell="blog-index-shell" cta={cta}>
      {isLoading ? (
        <main className="blog-index-main" id="main-content">
          <BlogIndexIntro trail={tagBreadcrumbTrail(displayName, slug)} heading={`#${displayName}`} lead="" />
          <BlogSkeletonGrid />
        </main>
      ) : (
        <BlogTagView slug={slug} displayName={displayName} tagPosts={tagPosts} cta={cta} />
      )}
    </SitePage>
  );
}
