// Public blog index — rovno.ai/blog/
//
// Prerendered at build time (scripts/prerender-blog.mjs) for crawlers; at
// runtime the SPA hydrates from the inlined list data when present.

import { useState } from "react";
import { useDocumentHead } from "@/lib/blog/seo";
import { blogIndexJsonLd, BLOG_TITLE } from "@/lib/blog/jsonld";
import { readPrerenderedList } from "@/lib/blog/prerendered-data";
import { usePublishedBlogPosts } from "@/hooks/use-blog";
import { useSiteCta } from "@/components/site/use-site-cta";
import { SitePage } from "@/components/site/SitePage";
import { BlogIndexView, BLOG_INDEX_DESCRIPTION as PAGE_DESCRIPTION } from "./BlogIndexView";

export default function BlogIndex() {
  const [initialList] = useState(() => readPrerenderedList());
  const { data: posts, isLoading } = usePublishedBlogPosts(undefined, initialList);

  useDocumentHead({
    title: `${BLOG_TITLE} — стройка без хаоса`,
    description: PAGE_DESCRIPTION,
    canonicalPath: "/blog/",
    ogType: "website",
    jsonLd: posts && posts.length > 0 ? blogIndexJsonLd(posts) : null,
  });

  const cta = useSiteCta();

  return (
    <SitePage shell="blog-index-shell" cta={cta}>
      <BlogIndexView posts={posts} isLoading={isLoading} cta={cta} />
    </SitePage>
  );
}
