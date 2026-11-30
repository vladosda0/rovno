// A whole public page in the new site look (site-redesign slice 2): header,
// the page's own <main>, footer and the designer's cursor, all inside one
// .rv-site scope like the landing. Pure: the calls to action come in as a
// prop, so the build-time renderer (src/ssr/public-pages) draws it for an
// anonymous visitor. Reveal-on-scroll and smooth scrolling stay on the landing
// only: long documents and the article reader keep native scrolling.
import type { ReactNode } from "react";
import "./site.css";
import { SiteCursor } from "./SiteCursor";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { ANONYMOUS_CTA, type SiteCta } from "./site-links";

export function SitePage({
  shell,
  cta = ANONYMOUS_CTA,
  children,
}: {
  /** Page-family class of the prototype: blog-index-shell, article-shell, legal-shell. */
  shell: string;
  cta?: SiteCta;
  children: ReactNode;
}) {
  return (
    <div className="rv-site">
      <div className={`landing-shell ${shell}`} id="top">
        <SiteHeader cta={cta} />
        {children}
        <SiteFooter />
      </div>
      <SiteCursor />
    </div>
  );
}

/** «Главная / Блог / …»: links for every step but the last, which is the page. */
export function SiteBreadcrumbs({
  trail,
  className = "blog-breadcrumbs",
}: {
  trail: readonly { name: string; path: string }[];
  className?: string;
}) {
  const last = trail.length - 1;
  return (
    <nav className={className} aria-label="Навигационная цепочка">
      <ol>
        {trail.flatMap((entry, index) => {
          const item =
            index === last ? (
              <li key={entry.path}>
                <span aria-current="page">{entry.name}</span>
              </li>
            ) : (
              <li key={entry.path}>
                <a href={entry.path}>{entry.name}</a>
              </li>
            );
          return index === 0
            ? [item]
            : [
                <li key={`${entry.path}-sep`} aria-hidden="true">
                  /
                </li>,
                item,
              ];
        })}
      </ol>
    </nav>
  );
}
