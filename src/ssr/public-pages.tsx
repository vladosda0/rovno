// Build-time renderer of the public pages (site-redesign 1.2).
//
// Crawlers that matter here (GPTBot, ClaudeBot, PerplexityBot, YandexBot
// without its JS beta) read raw HTML, and the site is a static SPA. So the
// SAME React components a person sees are rendered to a string at build time
// (`vite build --ssr`, see package.json) and scripts/prerender-public.mjs puts
// that markup into dist/<route>/index.html. No string-template twin to drift.
//
// Everything imported from here must be safe to evaluate in Node: no
// module-level window/document, no Supabase client, no i18n bootstrap.
import type { ComponentType, ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import Offer from "@/pages/legal/Offer";
import Privacy from "@/pages/legal/Privacy";
import Refund from "@/pages/legal/Refund";
import Contacts from "@/pages/legal/Contacts";
import { SiteLanding } from "@/components/site/SiteLanding";
import type { SiteBlogPost } from "@/components/site/SiteSections";
import { SitePage } from "@/components/site/SitePage";
import { SiteFinalCta } from "@/components/site/SiteSections";
import { ANONYMOUS_CTA } from "@/components/site/site-links";
import { BlogIndexView } from "@/pages/blog/BlogIndexView";
import { BlogPostView } from "@/pages/blog/BlogPostView";
import { BlogTagView } from "@/pages/blog/BlogTagView";
import type { BlogPostWithAuthor } from "@/lib/blog/types";
import { postsForTagSlug, relatedPosts, tagNamesForSlug } from "@/lib/blog/tagsConfig.mjs";
import {
  publicRouteHead,
  publicRouteJsonLd,
  type PublicRouteHead,
} from "@/components/site/site-data";

export interface PublicPageData {
  /** Latest published blog posts for the landing feed (from dist/blog). */
  readonly posts?: readonly SiteBlogPost[];
}

export interface RenderedPublicPage {
  readonly head: PublicRouteHead;
  readonly jsonLd: Record<string, unknown>[];
  /** Ready markup for #root; "" when the route ships head tags only. */
  readonly rootHtml: string;
}

const PAGES: Partial<Record<PublicRouteHead["route"], ComponentType<PublicPageData>>> = {
  "/": ({ posts }) => <SiteLanding posts={posts} />,
  "/offer/": Offer,
  "/privacy/": Privacy,
  "/refund/": Refund,
  "/contacts/": Contacts,
};

export const PUBLIC_PAGE_ROUTES = ["/", "/offer/", "/privacy/", "/refund/", "/contacts/"] as const;

export function renderPublicPage(route: string, data: PublicPageData = {}): RenderedPublicPage {
  const head = publicRouteHead(route);
  if (!head) throw new Error(`renderPublicPage: unknown public route ${route}`);
  const Page = PAGES[head.route];
  const rootHtml = Page
    ? renderToString(
        <StaticRouter location={head.route}>
          <Page {...data} />
        </StaticRouter>,
      )
    : "";
  return { head, jsonLd: publicRouteJsonLd(head), rootHtml };
}

// ---------------------------------------------------------------------------
// Blog (site-redesign 2.3, look of slice 2): the list, article and tag-hub
// pages, inside the same SitePage a person sees, drawn for an anonymous visitor. The data is
// what scripts/prerender-blog.mjs already gathers (the published posts, the
// article body it sanitized and anchored through the shared configs).
// ---------------------------------------------------------------------------

function renderBlogMarkup(location: string, shell: string, body: ReactElement): string {
  return renderToString(
    <StaticRouter location={location}>
      <SitePage shell={shell}>{body}</SitePage>
    </StaticRouter>,
  );
}

/** Markup for #root of /blog/. `posts`: every published post, newest first. */
export function renderBlogIndex(posts: readonly BlogPostWithAuthor[]): string {
  return renderBlogMarkup("/blog/", "blog-index-shell", <BlogIndexView posts={posts} />);
}

/**
 * Markup for #root of /blog/<slug>/. `articleHtml` is the post's content_html
 * already sanitized and anchored; `posts` is the full published list, for the
 * "Читать ещё" cluster the page shows.
 */
export function renderBlogArticle(
  post: BlogPostWithAuthor,
  articleHtml: string,
  posts: readonly BlogPostWithAuthor[],
): string {
  const readMore = relatedPosts([...posts], post.slug, post.tags ?? [], 3);
  return renderBlogMarkup(
    `/blog/${post.slug}/`,
    "article-shell",
    <BlogPostView post={post} articleHtml={articleHtml} readMore={readMore} />,
  );
}

/** Markup for #root of /blog/tag/<slug>/. */
export function renderBlogTag(slug: string, posts: readonly BlogPostWithAuthor[]): string {
  const tagPosts = postsForTagSlug([...posts], slug);
  const displayName = tagNamesForSlug([...posts], slug)[0] ?? slug;
  return renderBlogMarkup(
    `/blog/tag/${slug}/`,
    "blog-index-shell",
    <BlogTagView slug={slug} displayName={displayName} tagPosts={tagPosts} />,
  );
}

// ---------------------------------------------------------------------------
// Knowledge base (site-redesign 2.9): ~7k static pages under /baza/ keep their
// bodies as string templates (src/lib/knowledge-base/kbPrerenderConfig.mjs),
// but the site header, footer and the closing call to action come from here,
// the same components a person sees, drawn once per page family for an
// anonymous visitor and reused for every page of that family.
// ---------------------------------------------------------------------------

/** Page families of the knowledge base: lists and hubs, or one document / card. */
export const KB_CHROME_SHELLS = ["blog-index-shell", "article-shell"] as const;
export type KbChromeShell = (typeof KB_CHROME_SHELLS)[number];

export interface SiteChrome {
  /** Everything before the page's own <main>: .rv-site, the shell and the header. */
  readonly before: string;
  /** Everything after </main>: the footer, the cursor, the closing tags. */
  readonly after: string;
  /** SiteFinalCta, which the templates put as the last section inside <main>. */
  readonly finalCta: string;
}

const CHROME_MARKER = "@@rv-site-chrome-body@@";

/**
 * The site chrome around a page body, split on a marker. The header and footer
 * do not read the router location (plain links, no active state), so one
 * render per shell serves every page; `location` only feeds StaticRouter.
 */
export function renderSiteChrome(shell: KbChromeShell | string, location = "/baza/"): SiteChrome {
  const html = renderToString(
    <StaticRouter location={location}>
      <SitePage shell={shell} cta={ANONYMOUS_CTA}>
        {CHROME_MARKER}
      </SitePage>
    </StaticRouter>,
  );
  const at = html.indexOf(CHROME_MARKER);
  if (at < 0 || html.indexOf(CHROME_MARKER, at + 1) >= 0) {
    throw new Error("renderSiteChrome: the body marker is missing or doubled");
  }
  const finalCta = renderToString(<SiteFinalCta cta={ANONYMOUS_CTA} />);
  return { before: html.slice(0, at), after: html.slice(at + CHROME_MARKER.length), finalCta };
}
