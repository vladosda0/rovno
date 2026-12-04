// The lines of «Что изменилось» (docs-library 8.4, mockup v3 frames 2, 5, 7):
// a month heading, then one card per line, the date on the left (above it on a
// phone), the document as a link, what happened, and a grey second line only
// when there is something to add. The app's list; /baza/izmeneniya/ draws the
// same lines in the site look (KbChangesSiteList).

import { Fragment } from "react";
import { Link, type To } from "react-router-dom";
import type { KbChangeMonth, KbChangePart } from "@/lib/knowledge-base/kbChanges.mjs";

interface KbChangesListProps {
  months: KbChangeMonth[];
  docTo: (slug: string) => To;
  solutionTo: (slug: string) => To;
}

export function KbChangesList({ months, docTo, solutionTo }: KbChangesListProps) {
  const part = (p: KbChangePart, i: number) => {
    const to = p.doc ? docTo(p.doc) : p.solution ? solutionTo(p.solution) : null;
    return to ? (
      <Link key={i} to={to} className="text-accent hover:underline">
        {p.text}
      </Link>
    ) : (
      <span key={i}>{p.text}</span>
    );
  };

  return (
    <div className="space-y-2">
      {months.map((month) => (
        <section key={month.key} className="space-y-2">
          <h3 className="pt-1.5 text-body-sm font-semibold text-muted-foreground">{month.label}</h3>
          {month.entries.map((entry) => (
            <div
              key={entry.key}
              data-testid="kb-change"
              className="grid grid-cols-1 gap-x-3 gap-y-1 rounded-card border border-border bg-card px-3.5 py-2.5 text-body-sm sm:grid-cols-[6rem_minmax(0,1fr)]"
            >
              <span className="text-muted-foreground" data-kb-change-date>{entry.date}</span>
              <div className="flex min-w-0 flex-col gap-0.5 break-words">
                <span className="text-foreground">{entry.parts.map(part)}</span>
                {entry.note && <span className="text-caption text-muted-foreground">{entry.note}</span>}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

/**
 * The same lines on the public /baza/izmeneniya/ page in the new site look
 * (site-redesign 2.10): a month heading, then rows «date · what changed». The
 * grey second line, when there is one, goes under the text in the same column.
 */
export function KbChangesSiteList({ months, docTo, solutionTo }: KbChangesListProps) {
  const part = (p: KbChangePart, i: number) => {
    const to = p.doc ? docTo(p.doc) : p.solution ? solutionTo(p.solution) : null;
    return to ? (
      <Link key={i} to={to}>
        {p.text}
      </Link>
    ) : (
      <span key={i}>{p.text}</span>
    );
  };

  return (
    <>
      {months.map((month) => (
        <Fragment key={month.key}>
          <h2 className="kb-month">{month.label}</h2>
          <ul className="kb-list">
            {month.entries.map((entry) => (
              <li key={entry.key} className="kb-change" data-testid="kb-change">
                <time dateTime={entry.iso} data-kb-change-date>
                  {entry.date}
                </time>
                {entry.note ? (
                  <div>
                    <p>{entry.parts.map(part)}</p>
                    <p className="kb-note">{entry.note}</p>
                  </div>
                ) : (
                  <p>{entry.parts.map(part)}</p>
                )}
              </li>
            ))}
          </ul>
        </Fragment>
      ))}
    </>
  );
}
