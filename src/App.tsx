import { Suspense, lazy, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { MetrikaPageviewTracker } from "@/components/system/MetrikaPageviewTracker";
import { ScrollToHash } from "@/components/system/ScrollToHash";
import { DocumentLanguage } from "@/components/system/DocumentLanguage";
import { CookieConsentBanner } from "@/components/system/CookieConsentBanner";
import { CookieSettingsDialog } from "@/components/system/CookieSettingsDialog";
import { KbPendingWatch } from "@/components/knowledge-base/KbPendingWatch";
import { queryClient } from "@/lib/query-client";
import { MfaGate } from "@/components/auth/MfaGate";
// The legal pages are pure (also rendered at build time); their site header
// learns who is signed in from this provider.
import { SiteCtaProvider } from "@/components/site/use-site-cta";
import { prerenderedHtmlFor } from "@/lib/prerender-snapshot";

const AppLayout = lazy(() => import("@/layouts/AppLayout"));
const AuthLayout = lazy(() => import("@/layouts/AuthLayout"));
const ProjectLayout = lazy(() => import("@/layouts/ProjectLayout"));

const Landing = lazy(() => import("@/pages/Landing"));
const Demo = lazy(() => import("@/pages/Demo"));
const Login = lazy(() => import("@/pages/auth/Login"));
const Signup = lazy(() => import("@/pages/auth/Signup"));
const ForgotPassword = lazy(() => import("@/pages/auth/ForgotPassword"));
const AuthResetPassword = lazy(() => import("@/pages/auth/AuthResetPassword"));
const AuthConfirm = lazy(() => import("@/pages/auth/AuthConfirm"));
const EmailSent = lazy(() => import("@/pages/auth/EmailSent"));
const AuthCallback = lazy(() => import("@/pages/auth/AuthCallback"));
const YandexCallback = lazy(() => import("@/pages/auth/YandexCallback"));
const VkCallback = lazy(() => import("@/pages/auth/VkCallback"));
const MfaChallenge = lazy(() => import("@/pages/auth/MfaChallenge"));
const FasterSignIn = lazy(() => import("@/pages/auth/FasterSignIn"));
const Onboarding = lazy(() => import("@/pages/Onboarding"));
const Home = lazy(() => import("@/pages/Home"));
const CatalogUploadReview = lazy(() => import("@/pages/catalogs/CatalogUploadReview"));
const UserCatalogPage = lazy(() => import("@/pages/catalogs/UserCatalogPage"));
const PromoRedeem = lazy(() => import("@/pages/promo/Redeem"));
const Profile = lazy(() => import("@/pages/Profile"));
const Settings = lazy(() => import("@/pages/Settings"));
const BillingCheckout = lazy(() => import("@/pages/billing/Checkout"));
const BillingSuccess = lazy(() => import("@/pages/billing/Success"));
const BillingFail = lazy(() => import("@/pages/billing/Fail"));
const ProjectDashboard = lazy(() => import("@/pages/project/ProjectDashboard"));
const ProjectTasks = lazy(() => import("@/pages/project/ProjectTasks"));
const ProjectEstimate = lazy(() => import("@/pages/project/ProjectEstimate"));
const ProjectProcurement = lazy(() => import("@/pages/project/ProjectProcurement"));
const ProjectHR = lazy(() => import("@/pages/project/ProjectHR"));
const ProjectGallery = lazy(() => import("@/pages/project/ProjectGallery"));
const ProjectDocuments = lazy(() => import("@/pages/project/ProjectDocuments"));
const ProjectReport = lazy(() => import("@/pages/project/ProjectReport"));
const ProjectParticipants = lazy(() => import("@/pages/project/ProjectParticipants"));
const ShareEstimate = lazy(() => import("@/pages/share/ShareEstimate"));
const ShareDocument = lazy(() => import("@/pages/share/ShareDocument"));
const ShareBlogDraft = lazy(() => import("@/pages/share/ShareBlogDraft"));
const ShareReport = lazy(() => import("@/pages/share/ShareReport"));
const InviteAccept = lazy(() => import("@/pages/invite/InviteAccept"));
const ThemeDemo = lazy(() => import("@/pages/ThemeDemo"));
const BlogIndex = lazy(() => import("@/pages/blog/BlogIndex"));
const BlogPostPage = lazy(() => import("@/pages/blog/BlogPostPage"));
const BlogTagPage = lazy(() => import("@/pages/blog/BlogTagPage"));
const KbDocumentPage = lazy(() => import("@/pages/knowledge-base/KbDocumentPage"));
const KbIndexPage = lazy(() => import("@/pages/knowledge-base/KbHubPages").then((m) => ({ default: m.KbIndexPage })));
const KbFolderPage = lazy(() => import("@/pages/knowledge-base/KbHubPages").then((m) => ({ default: m.KbFolderPage })));
const KbSolutionsPage = lazy(() =>
  import("@/pages/knowledge-base/KbSolutionPages").then((m) => ({ default: m.KbSolutionsPage })),
);
const KbChangesPublicPage = lazy(() =>
  import("@/pages/knowledge-base/KbChangesPage").then((m) => ({ default: m.KbChangesPublicPage })),
);
const KbSolutionPublicPage = lazy(() =>
  import("@/pages/knowledge-base/KbSolutionPages").then((m) => ({ default: m.KbSolutionPublicPage })),
);
const BlogAdminList = lazy(() => import("@/pages/blog/admin/BlogAdminList"));
const BlogEditorPage = lazy(() => import("@/pages/blog/admin/BlogEditorPage"));
const Offer = lazy(() => import("@/pages/legal/Offer"));
const Privacy = lazy(() => import("@/pages/legal/Privacy"));
const Refund = lazy(() => import("@/pages/legal/Refund"));
const Contacts = lazy(() => import("@/pages/legal/Contacts"));
const NotFound = lazy(() => import("@/pages/NotFound"));

const RouteFallback = () => {
  const { t } = useTranslation();
  // A prerendered public page stays on screen while its chunk loads.
  const prerendered = prerenderedHtmlFor(window.location.pathname);
  if (prerendered) return <div dangerouslySetInnerHTML={{ __html: prerendered }} />;
  return (
    <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
      {t("app.loading")}
    </div>
  );
};

function routeElement(element: ReactElement): ReactElement {
  return <Suspense fallback={<RouteFallback />}>{element}</Suspense>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <MetrikaPageviewTracker />
        <ScrollToHash />
        <DocumentLanguage />
        <KbPendingWatch />
        <CookieConsentBanner />
        <CookieSettingsDialog />
        <MfaGate>
        <Routes>
          {/* Standalone pages */}
          <Route path="/" element={routeElement(<Landing />)} />
          <Route path="/onboarding" element={routeElement(<Onboarding />)} />
          <Route path="/promo/redeem" element={routeElement(<PromoRedeem />)} />
          <Route path="/theme" element={routeElement(<ThemeDemo />)} />
          <Route path="/share/estimate/:shareId" element={routeElement(<ShareEstimate />)} />
          <Route path="/share/document/:token" element={routeElement(<ShareDocument />)} />
          <Route path="/share/blog/:token" element={routeElement(<ShareBlogDraft />)} />
          <Route path="/share/report/:token" element={routeElement(<ShareReport />)} />
          <Route path="/invite/accept/:inviteToken" element={routeElement(<InviteAccept />)} />

          {/* Public blog (SEO surface; static prerender covers these routes) */}
          <Route path="/blog" element={routeElement(<BlogIndex />)} />
          {/* Two segments after /blog, so it can never collide with /blog/:slug
              (and "tag" is a reserved post slug anyway). */}
          <Route path="/blog/tag/:tag" element={routeElement(<BlogTagPage />)} />
          <Route path="/blog/:slug" element={routeElement(<BlogPostPage />)} />

          {/* Public knowledge-base documents (no login; static prerender covers them) */}
          <Route path="/baza" element={routeElement(<KbIndexPage />)} />
          <Route path="/baza/razdel/:folder" element={routeElement(<KbFolderPage />)} />
          <Route path="/baza/razdel/:folder/:page" element={routeElement(<KbFolderPage />)} />
          <Route path="/baza/resheniya" element={routeElement(<KbSolutionsPage />)} />
          <Route path="/baza/resheniya/:slug" element={routeElement(<KbSolutionPublicPage />)} />
          <Route path="/baza/izmeneniya" element={routeElement(<KbChangesPublicPage />)} />
          <Route path="/baza/:slug" element={routeElement(<KbDocumentPage />)} />

          {/* Legal / compliance pages (required by T-Bank acquirer) */}
          <Route path="/offer" element={routeElement(<SiteCtaProvider><Offer /></SiteCtaProvider>)} />
          <Route path="/privacy" element={routeElement(<SiteCtaProvider><Privacy /></SiteCtaProvider>)} />
          <Route path="/refund" element={routeElement(<SiteCtaProvider><Refund /></SiteCtaProvider>)} />
          <Route path="/contacts" element={routeElement(<SiteCtaProvider><Contacts /></SiteCtaProvider>)} />

          {/* Auth layout */}
          <Route element={routeElement(<AuthLayout />)}>
            <Route path="/auth/login" element={routeElement(<Login />)} />
            <Route path="/auth/signup" element={routeElement(<Signup />)} />
            <Route path="/auth/forgot" element={routeElement(<ForgotPassword />)} />
            <Route path="/auth/reset-password" element={routeElement(<AuthResetPassword />)} />
            <Route path="/auth/confirm" element={routeElement(<AuthConfirm />)} />
            <Route path="/auth/email-sent" element={routeElement(<EmailSent />)} />
            <Route path="/auth/callback" element={routeElement(<AuthCallback />)} />
            <Route path="/auth/yandex/callback" element={routeElement(<YandexCallback />)} />
            <Route path="/auth/vk/callback" element={routeElement(<VkCallback />)} />
            <Route path="/auth/mfa" element={routeElement(<MfaChallenge />)} />
            <Route path="/auth/faster" element={routeElement(<FasterSignIn />)} />
          </Route>

          {/* App layout (sidebar + topbar) */}
          <Route element={routeElement(<AppLayout />)}>
            <Route path="/home" element={routeElement(<Home />)} />
            {/* User Catalog Upload v1: bookmarkable review editor + saved catalog page */}
            <Route
              path="/home/catalogs/upload-review/:uploadId"
              element={routeElement(<CatalogUploadReview />)}
            />
            <Route path="/home/catalogs/:catalogId" element={routeElement(<UserCatalogPage />)} />
            <Route path="/demo" element={routeElement(<Demo />)} />
            <Route path="/profile" element={routeElement(<Profile />)} />
            <Route path="/profile/upgrade" element={routeElement(<Navigate to="/settings?tab=billing" replace />)} />
            <Route path="/settings" element={routeElement(<Settings />)} />

            {/* T-Bank billing flow (phase 1c). Pages self-redirect to /#pricing
                when VITE_BILLING_ENABLED is off. */}
            <Route path="/billing/checkout" element={routeElement(<BillingCheckout />)} />
            <Route path="/billing/success" element={routeElement(<BillingSuccess />)} />
            <Route path="/billing/fail" element={routeElement(<BillingFail />)} />

            {/* Blog admin (editorial allowlist; BlogAdminGuard + RLS gate access) */}
            <Route path="/blog/admin" element={routeElement(<BlogAdminList />)} />
            <Route path="/blog/admin/new" element={routeElement(<BlogEditorPage />)} />
            <Route path="/blog/admin/:id" element={routeElement(<BlogEditorPage />)} />

            {/* Project with nested tabs */}
            <Route path="/project/:id" element={routeElement(<ProjectLayout />)}>
              <Route path="dashboard" element={routeElement(<ProjectDashboard />)} />
              <Route path="tasks" element={routeElement(<ProjectTasks />)} />
              <Route path="estimate" element={routeElement(<ProjectEstimate />)} />
              <Route path="procurement" element={routeElement(<ProjectProcurement />)} />
              <Route path="procurement/order/:orderId" element={routeElement(<ProjectProcurement />)} />
              <Route path="procurement/:itemId" element={routeElement(<ProjectProcurement />)} />
              <Route path="hr" element={routeElement(<ProjectHR />)} />
              <Route path="gallery" element={routeElement(<ProjectGallery />)} />
              <Route path="documents" element={routeElement(<ProjectDocuments />)} />
              <Route path="reports" element={routeElement(<ProjectReport />)} />
              <Route path="participants" element={routeElement(<ProjectParticipants />)} />
            </Route>
          </Route>

          <Route path="*" element={routeElement(<NotFound />)} />
        </Routes>
        </MfaGate>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
