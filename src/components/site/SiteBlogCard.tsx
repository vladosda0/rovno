// One article card for the whole public site (site-redesign 2.4): the landing
// feed, the blog list, the tag hub and «Может быть интересно» under an article.
// The cover keeps the 16:9 it is drawn in (Vlad 2026-11-27: the text on the
// banners nearly touched the frame when the card cropped it). Plain <a>, not a
// router Link: the landing renders without a router in its tests.

export interface SiteBlogPost {
  readonly slug: string;
  readonly title: string;
  readonly excerpt?: string | null;
  readonly subtitle?: string | null;
  readonly cover_image_url?: string | null;
  readonly published_at?: string | null;
  readonly reading_time_minutes?: number | null;
}

/** «19 октября 2026», by Moscow time, the same on the server and in the browser. */
export function formatSiteDate(iso: string): string {
  return new Date(iso)
    .toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" })
    .replace(/\s*г\.$/, "");
}

export function SiteBlogCard({
  post,
  entering = false,
}: {
  post: SiteBlogPost;
  /** Plays the short entering animation (after a topic switch). */
  entering?: boolean;
}) {
  const text = post.excerpt ?? post.subtitle;
  const hasLabels = Boolean(post.published_at) || Boolean(post.reading_time_minutes);
  return (
    <article className={entering ? "blog-card is-entering" : "blog-card"}>
      <a className="blog-card-link" href={`/blog/${post.slug}/`}>
        <div className="blog-cover-frame" aria-hidden="true">
          {post.cover_image_url ? (
            <img className="blog-cover" src={post.cover_image_url} alt="" loading="lazy" style={{ objectFit: "cover" }} />
          ) : (
            <div className="blog-cover" />
          )}
        </div>
        <div className="blog-card-copy">
          {hasLabels && (
            <div className="blog-labels">
              {post.published_at && <time dateTime={post.published_at}>{formatSiteDate(post.published_at)}</time>}
              {post.reading_time_minutes ? <span>{post.reading_time_minutes} мин чтения</span> : null}
            </div>
          )}
          <div className="blog-text">
            <h3>{post.title}</h3>
            {text && <p>{text}</p>}
          </div>
        </div>
      </a>
    </article>
  );
}
