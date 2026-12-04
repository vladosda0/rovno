// Public «Что изменилось» — rovno.ai/baza/izmeneniya/ (docs-library slice 8,
// step 8.4, frame 5). The same lines as the in-app page, the documents and cards
// linking to their public pages. Since site-redesign 2.10 in the new site look
// like the blog list: crumbs, heading and lead, months with rows «date · what
// changed», the final CTA at the bottom. Prerendered by scripts/prerender-kb.mjs
// (kbChangesPageHtml) and listed in the sitemap.

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { KbChangesSiteList } from "@/components/knowledge-base/KbChangesList";
import { KbHubFrame, KbHubStatus } from "@/components/knowledge-base/KbHubLayout";
import { useKbChanges } from "@/hooks/use-knowledge-base";
import { useDocumentHead } from "@/lib/blog/seo";
import { kbDocPath } from "@/lib/knowledge-base/kbConfig.mjs";
import { KB_CHANGES_PATH, kbChangeMonths } from "@/lib/knowledge-base/kbChanges.mjs";
import { kbSolutionPath } from "@/lib/knowledge-base/kbSolutions.mjs";
import { kbChangesDescription, kbChangesJsonLd, kbChangesTitle, kbChangesTrail } from "@/lib/knowledge-base/kbSeo.mjs";

/** The list section's landmark name, as in the approved mockup. */
const CHANGES_LABEL = "Изменения";

export function KbChangesPublicPage() {
  const { t, i18n } = useTranslation();
  const tr = (key: string, vars?: Record<string, unknown>) => t(key, vars) as string;
  const feed = useKbChanges();
  const months = useMemo(
    () => kbChangeMonths(feed.data ?? [], (key, vars) => t(key, vars) as string, i18n.language),
    [feed.data, t, i18n.language],
  );

  useDocumentHead({
    title: kbChangesTitle(tr),
    description: kbChangesDescription(tr),
    canonicalPath: KB_CHANGES_PATH,
    ogType: "website",
    jsonLd: kbChangesJsonLd(tr),
  });

  return (
    <KbHubFrame
      trail={kbChangesTrail(tr)}
      heading={t("home.knowledgeBase.changes.guestTitle")}
      lead={t("home.knowledgeBase.changes.subtitle")}
      finalCta={!feed.isLoading}
    >
      {feed.isLoading ? (
        <KbHubStatus label={CHANGES_LABEL} busy>
          {t("home.knowledgeBase.changes.loading")}
        </KbHubStatus>
      ) : feed.isError ? (
        <KbHubStatus label={CHANGES_LABEL}>{t("home.knowledgeBase.loadError")}</KbHubStatus>
      ) : months.length === 0 ? (
        <KbHubStatus label={CHANGES_LABEL}>{t("home.knowledgeBase.changes.empty")}</KbHubStatus>
      ) : (
        <section className="kb-section" aria-label={CHANGES_LABEL}>
          <KbChangesSiteList months={months} docTo={kbDocPath} solutionTo={kbSolutionPath} />
        </section>
      )}
    </KbHubFrame>
  );
}
