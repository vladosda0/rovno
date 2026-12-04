// The page body of an article (rovno.ai/blog/<slug>/) as a pure view: the
// post, its ready body HTML (sanitized + anchored by the caller) and the
// related list come in via props. BlogPostPage (the container) feeds it in the
// browser; src/ssr/public-pages renders it at build time with the body
// prepared by scripts/prerender-blog.mjs through the same sanitize + anchor
// configs (site-redesign 2.3). No DOMParser, DOMPurify or document here.
//
// Look (site-redesign 2.6, approved mockup v3): crumbs, title, subtitle, date
// and reading time as labels, the author, the cover, «Содержание» and the body
// in the prototype's column, the topics at the end, «Может быть интересно» with
// «Смотреть все статьи», and the site's «Попробуйте Rovno бесплатно» at the
// bottom instead of «Стройка, которая идёт ровно».

import { articleBreadcrumbTrail } from "@/lib/blog/jsonld";
import type { BlogPostWithAuthor } from "@/lib/blog/types";
import {
  isStickerAvatar,
  stickerWidth,
  STICKER_BIO_HEIGHT,
  STICKER_LINE_HEIGHT,
} from "@/lib/blog/authorAvatarConfig.mjs";
import { tagPath, tagSlug } from "@/lib/blog/tagsConfig.mjs";
import { SiteBlogCard, formatSiteDate } from "@/components/site/SiteBlogCard";
import { SiteButtonLink } from "@/components/site/SiteButton";
import { SiteBreadcrumbs } from "@/components/site/SitePage";
import { SiteFinalCta } from "@/components/site/SiteSections";
import { ANONYMOUS_CTA, type SiteCta } from "@/components/site/site-links";

/** A round photo at `size`; Shurik's sticker whole and a little larger
 *  (`stickerHeight`, authorAvatarConfig 19.10). */
function Avatar({ name, url, size, stickerHeight }: { name: string; url: string | null; size: number; stickerHeight: number }) {
  if (url) {
    const sticker = isStickerAvatar(url);
    return (
      <img
        src={url}
        alt=""
        width={sticker ? stickerWidth(stickerHeight) : size}
        height={sticker ? stickerHeight : size}
        className={sticker ? "article-author-sticker" : undefined}
      />
    );
  }
  return (
    <span className="article-author-initial" aria-hidden="true">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function BlogPostView({
  post,
  articleHtml,
  readMore,
  cta = ANONYMOUS_CTA,
}: {
  post: BlogPostWithAuthor;
  /** content_html, already sanitized and anchored. */
  articleHtml: string;
  readMore: readonly BlogPostWithAuthor[];
  cta?: SiteCta;
}) {
  const published = post.published_at ?? post.created_at;
  const tags = post.tags ?? [];
  return (
    <main className="article-main" id="main-content">
      <SiteBreadcrumbs trail={articleBreadcrumbTrail(post)} className="blog-breadcrumbs article-breadcrumbs" />
      <article aria-labelledby="article-title">
        <header className="article-intro">
          {post.status === "draft" && <span className="article-draft">Черновик — виден только авторам</span>}
          <h1 id="article-title">{post.title}</h1>
          {post.subtitle && <p>{post.subtitle}</p>}
          {(published || post.reading_time_minutes) && (
            <div className="article-labels">
              {published && <time dateTime={published}>{formatSiteDate(published)}</time>}
              {post.reading_time_minutes ? <span>{post.reading_time_minutes} мин чтения</span> : null}
            </div>
          )}
          {post.author && (
            <div className="article-author">
              <Avatar name={post.author.display_name} url={post.author.avatar_url} size={40} stickerHeight={STICKER_LINE_HEIGHT} />
              <span>{post.author.display_name}</span>
            </div>
          )}
        </header>
        {post.cover_image_url && (
          <div className="article-cover">
            <img src={post.cover_image_url} alt={post.title} />
          </div>
        )}
        {/* content_html is authored in our TipTap editor; the caller sanitizes
            it (sanitizeArticleHtml in BlogPostPage, the same sanitizeConfig in
            prerender-blog) before it reaches here. */}
        <div className="article-body is-flow" dangerouslySetInnerHTML={{ __html: articleHtml }} />
        {(tags.length > 0 || post.author?.bio) && (
          <div className="article-after">
            {tags.length > 0 && (
              <div className="article-tags">
                {/* A tag that transliterates to nothing has no URL: plain text,
                    never a link to /blog/tag//. */}
                {tags.map((t) =>
                  tagSlug(t) ? (
                    <a key={t} href={tagPath(t)}>
                      #{t}
                    </a>
                  ) : (
                    <span key={t}>#{t}</span>
                  ),
                )}
              </div>
            )}
            {post.author?.bio && (
              <aside className="article-bio">
                <Avatar name={post.author.display_name} url={post.author.avatar_url} size={56} stickerHeight={STICKER_BIO_HEIGHT} />
                <div>
                  <p className="article-bio-label">Об авторе</p>
                  <p className="article-bio-name">{post.author.display_name}</p>
                  <p>{post.author.bio}</p>
                </div>
              </aside>
            )}
          </div>
        )}
      </article>

      {readMore.length > 0 && (
        <section className="article-related" aria-labelledby="article-related-title">
          <div className="article-related-heading">
            <h2 id="article-related-title">Может быть интересно</h2>
            <SiteButtonLink href="/blog/" variant="secondary">
              Смотреть все статьи
            </SiteButtonLink>
          </div>
          <div className="blog-posts article-related-posts" tabIndex={0} role="region" aria-label="Рекомендуемые статьи">
            {readMore.map((p) => (
              <SiteBlogCard key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}
      <SiteFinalCta cta={cta} />
    </main>
  );
}

/** «Статья не найдена». */
export function BlogPostMissingView() {
  return (
    <main className="article-main" id="main-content">
      <section className="article-missing">
        <h1>Статья не найдена</h1>
        <p>Возможно, она ещё не опубликована или адрес изменился.</p>
        <SiteButtonLink href="/blog/" variant="secondary">
          Все статьи
        </SiteButtonLink>
      </section>
    </main>
  );
}

/** While the article loads in the browser (no ready HTML for it). */
export function BlogPostLoadingView() {
  return (
    <main className="article-main" id="main-content">
      <section className="article-missing">
        <p role="status">Загружаем статью…</p>
      </section>
    </main>
  );
}
