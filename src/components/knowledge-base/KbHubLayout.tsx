// The frame of the public knowledge-base lists in the new site look
// (site-redesign 2.10, approved mockup): the site header and footer (SitePage,
// the blog's page family), crumbs with the heading and its lead like the blog
// list, the page's own sections, the final CTA at the bottom. Used by /baza/,
// /baza/razdel/<folder>/, /baza/resheniya/ and /baza/izmeneniya/.

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { SiteBreadcrumbs, SitePage } from "@/components/site/SitePage";
import { SiteFinalCta } from "@/components/site/SiteSections";
import { useSiteCta } from "@/components/site/use-site-cta";
import type { KbLabelKind } from "@/lib/knowledge-base/kbFullText.mjs";
import { KB_INDEX_PATH } from "@/lib/knowledge-base/kbSeo.mjs";

export type KbHubTrail = readonly { name: string; path: string }[];

/** Crumbs, h1 and the lead line: the blog list's intro block. */
export function KbHubIntro({ trail, heading, lead }: { trail: KbHubTrail; heading: string; lead?: ReactNode }) {
  return (
    <section className="blog-index-intro" aria-labelledby="kb-title">
      <SiteBreadcrumbs trail={trail} />
      <div className="blog-index-heading">
        <h1 id="kb-title">{heading}</h1>
        {lead ? <p>{lead}</p> : null}
      </div>
    </section>
  );
}

/** A whole list page: header, intro, the page's sections, the final CTA, footer. */
export function KbHubFrame({
  trail,
  heading,
  lead,
  finalCta = true,
  children,
}: {
  trail: KbHubTrail;
  heading: string;
  lead?: ReactNode;
  /** Off while the list loads, as on the blog list. */
  finalCta?: boolean;
  children?: ReactNode;
}) {
  const cta = useSiteCta();
  return (
    <SitePage shell="blog-index-shell" cta={cta}>
      <main className="blog-index-main" id="main-content">
        <KbHubIntro trail={trail} heading={heading} lead={lead} />
        {children}
        {finalCta && <SiteFinalCta cta={cta} />}
      </main>
    </SitePage>
  );
}

/** Loading, error and empty states: one plate in place of the list, like the blog's. */
export function KbHubStatus({ label, busy = false, children }: { label: string; busy?: boolean; children: ReactNode }) {
  return (
    <section className="kb-section" aria-label={label}>
      <p className="blog-empty" role={busy ? "status" : undefined} aria-busy={busy || undefined}>
        {children}
      </p>
    </section>
  );
}

/** «Не найдено» in the same frame: crumbs up to the knowledge base, a way back to it. */
export function KbHubNotFound({
  trail,
  title,
  body,
  indexLabel,
}: {
  trail: KbHubTrail;
  title: string;
  body?: string;
  indexLabel: string;
}) {
  return (
    <KbHubFrame trail={trail} heading={title}>
      <KbHubStatus label={title}>
        {body ? `${body} ` : null}
        <Link to={KB_INDEX_PATH}>{indexLabel}</Link>
      </KbHubStatus>
    </KbHubFrame>
  );
}

/** «Проверяется» / «Проверено …» on a row or a card: the site's label plate. */
export function KbHubLabel({ kind, text }: { kind: KbLabelKind; text: string }) {
  return (
    <span className={`kb-label kb-label--${kind}`} data-kb-label={kind}>
      {text}
    </span>
  );
}
