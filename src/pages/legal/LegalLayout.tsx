// Legal and compliance pages (Offer, Privacy, Refund, Contacts) in the new
// site's look (site-redesign 2.1 and 2.2, approved mockup v3): the site header
// and footer, crumbs «Главная / <документ>», the title with «Действует с …» on
// its right, the intro as a plate, sections in the prototype's 791 px column.
// The old row of the four documents is gone: they live in the footer and on
// «Контакты». The full requisites (ОГРНИП, address) live on «Контакты»; the
// site footer carries the short name and ИНН. The offer also carries them at its
// end (`requisites`, Vlad 2026-12-04), as the old layout's footer did.
//
// Long documents (those passing `contents`) get Vlad's direction B of
// 2026-11-27: on 1280 px and wider a sticky «На этой странице» on the right
// that marks the current section; narrower, a folded «Содержание · N разделов»
// under the intro.
import {
  Children,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { SitePage, SiteBreadcrumbs } from "@/components/site/SitePage";
import { useSiteCtaContext } from "@/components/site/site-cta-context";
import { SITE_REQUISITES } from "@/components/site/site-data";

export interface LegalSectionProps {
  id: string;
  title: string;
  children: ReactNode;
}

/** One numbered section of a legal document. */
export function LegalSection({ id, title, children }: LegalSectionProps) {
  return (
    <section className="legal-section" id={id} aria-labelledby={`h-${id}`}>
      <h2 id={`h-${id}`}>{title}</h2>
      <div className="legal-prose">{children}</div>
    </section>
  );
}

interface Entry {
  id: string;
  title: string;
}

/** «4. Стоимость и порядок оплаты» → ["4.", "Стоимость и порядок оплаты"]. */
function splitNumber(title: string): [string, string] {
  const m = title.match(/^(\d+\.)\s+(.*)$/);
  return m ? [m[1], m[2]] : ["", title];
}

function sectionsOf(children: ReactNode): Entry[] {
  return Children.toArray(children)
    .filter((c): c is ReactElement<LegalSectionProps> => isValidElement(c) && c.type === LegalSection)
    .map((c) => ({ id: c.props.id, title: c.props.title }));
}

/** The sticky contents of a long document, with the current section marked. */
function LegalRail({ entries }: { entries: readonly Entry[] }) {
  const [current, setCurrent] = useState(entries[0]?.id ?? "");
  const ids = useRef(entries.map((e) => e.id));
  ids.current = entries.map((e) => e.id);

  useEffect(() => {
    let frame = 0;
    const wide = window.matchMedia?.("(min-width:1280px)");
    function spy() {
      frame = 0;
      // Below 1280 px the rail is hidden: nothing to mark.
      if (wide && !wide.matches) return;
      const sections = ids.current
        .map((id) => document.getElementById(id))
        .filter((el): el is HTMLElement => el !== null);
      if (sections.length === 0) return;
      let active = sections[0];
      for (const s of sections) if (s.getBoundingClientRect().top <= 150) active = s;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        active = sections[sections.length - 1];
      }
      setCurrent(active.id);
    }
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(spy);
    }
    spy();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <aside className="legal-rail">
      <nav aria-label="На этой странице">
        <p>На этой странице</p>
        <ol>
          {entries.map((entry) => {
            const [n, text] = splitNumber(entry.title);
            return (
              <li key={entry.id}>
                <a href={`#${entry.id}`} aria-current={current === entry.id ? "location" : undefined}>
                  {n && <span className="n">{n}</span>}
                  {n && " "}
                  <span>{text}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </aside>
  );
}

function sectionWord(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "раздел";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "раздела";
  return "разделов";
}

/**
 * Land a #section that arrived with the URL (/privacy/#cookies). The browser
 * scrolls inside the ready HTML, then the app replaces #root wholesale
 * (createRoot), so the target it scrolled to is gone: re-apply the hash once
 * the page has rendered. Same as the article page (BlogPostPage).
 */
function useLandOnHash() {
  useEffect(() => {
    let id: string;
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return; // a malformed escape is simply not a target
    }
    if (!id) return;
    const raf = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    return () => cancelAnimationFrame(raf);
  }, []);
}

interface LegalLayoutProps {
  title: string;
  /** Path of the page, for the crumbs: "/offer/". */
  path: string;
  effectiveDate?: string;
  /** The opening paragraph, shown as a plate under the title. */
  intro: ReactNode;
  /** Long documents: show the contents (direction B). */
  contents?: boolean;
  /** Extra class of the document (contacts-document). */
  documentClassName?: string;
  /** The seller's requisites at the end of the document (the offer). */
  requisites?: boolean;
  children: ReactNode;
}

/** The seller's requisites under the offer: not part of the document's text. */
function LegalRequisites() {
  return (
    <footer className="legal-requisites" aria-label="Реквизиты исполнителя">
      <p className="legal-requisites-title">Исполнитель</p>
      <p>{SITE_REQUISITES.legalName}</p>
      <p>
        ИНН {SITE_REQUISITES.inn} · ОГРНИП {SITE_REQUISITES.ogrnip}
      </p>
      <p>Юр. адрес: 188824, Россия, Ленинградская обл., Выборгский р-н, п. Поляны, ул. Харалужная, д. 1</p>
      <p>
        Поддержка: <a href={`mailto:${SITE_REQUISITES.email}`}>{SITE_REQUISITES.email}</a> ·{" "}
        <a href={`tel:${SITE_REQUISITES.telephone}`}>+7 (921) 559-99-69</a>
      </p>
    </footer>
  );
}

export function LegalLayout({
  title,
  path,
  effectiveDate,
  intro,
  contents = false,
  documentClassName,
  requisites = false,
  children,
}: LegalLayoutProps) {
  const cta = useSiteCtaContext();
  useLandOnHash();
  const entries = contents ? sectionsOf(children) : [];
  const trail = [
    { name: "Главная", path: "/" },
    { name: title, path },
  ];

  const documentNode = (
    <article className={documentClassName ? `legal-document ${documentClassName}` : "legal-document"} aria-labelledby="legal-title">
      <header className="legal-intro">
        <div className="legal-title-row">
          <h1 id="legal-title">{title}</h1>
          {effectiveDate && (
            <p className="legal-date">
              Действует с {effectiveDate}
            </p>
          )}
        </div>
        <div className="legal-caption">{intro}</div>
      </header>
      {entries.length > 0 && (
        <details className="site-toc legal-toc-compact">
          <summary>
            Содержание · {entries.length} {sectionWord(entries.length)}
          </summary>
          <ol>
            {entries.map((entry) => (
              <li key={entry.id}>
                <a href={`#${entry.id}`}>{entry.title}</a>
              </li>
            ))}
          </ol>
        </details>
      )}
      {children}
      {requisites && <LegalRequisites />}
    </article>
  );

  return (
    <SitePage shell="legal-shell" cta={cta}>
      <main className="legal-main" id="main-content">
        <SiteBreadcrumbs trail={trail} className="blog-breadcrumbs legal-breadcrumbs" />
        {entries.length > 0 ? (
          <div className="legal-layout">
            {documentNode}
            <LegalRail entries={entries} />
          </div>
        ) : (
          documentNode
        )}
      </main>
    </SitePage>
  );
}

export default LegalLayout;
