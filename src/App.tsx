import { lazy, Suspense, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";

const ClassifiedsRedirect = () => {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={pathname.replace(/^\/classifieds/, "/marketplace") + search + hash} replace />;
};

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const SearchEventsSyncBoot = () => {
  useEffect(() => {
    void import("@/lib/search/sync").then((m) => m.startSearchEventsSync());
  }, []);
  return null;
};

import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import SensitiveSubmission from "@/components/account/SensitiveSubmission";
import { DiscoveryPageView } from "@/hooks/useDiscoveryPageView";
import { useAccountSavesBoot } from "@/hooks/useAccountSaves";
const AccountSavesBoot = () => {useAccountSavesBoot(); return null;};
import { UserLocationProvider } from "@/hooks/useUserLocation";
import LocationRedirect from "@/components/layout/LocationRedirect";
import PublicSiteScale from "@/components/layout/PublicSiteScale";
import DormantTicketingGate from "@/components/events/DormantTicketingGate";
import StagingBanner from "@/components/layout/StagingBanner";
import Index from "./pages/Index.tsx";
const StagingAssuranceProbe = lazy(() => import("./pages/staging/AssuranceProbe.tsx"));
const StagingApprovalReplayProbe = lazy(() => import("./pages/staging/ApprovalReplayProbe.tsx"));
const Directory = lazy(() => import("./pages/Directory.tsx"));
const DirectoryCategory = lazy(() => import("./pages/DirectoryCategory.tsx"));
const DirectoryCity = lazy(() => import("./pages/DirectoryCity.tsx"));
const BusinessDetail = lazy(() => import("./pages/BusinessDetail.tsx"));
const NearMePage = lazy(() => import("./pages/NearMe.tsx"));
const PostListing = lazy(() => import("./pages/PostListing.tsx"));
const Classifieds = lazy(() => import("./pages/Classifieds.tsx"));
const MarketplaceCategory = lazy(() => import("./pages/MarketplaceCategory.tsx"));

const News = lazy(() => import("./pages/News.tsx"));
const NewsArticle = lazy(() => import("./pages/NewsArticle.tsx"));
const NewsCategory = lazy(() => import("./pages/NewsCategory.tsx"));
const NewsSearch = lazy(() => import("./pages/NewsSearch.tsx"));
const NewsConfirm = lazy(() => import("./pages/NewsConfirm.tsx"));
const NewsPreferencesPage = lazy(() => import("./pages/NewsPreferences.tsx"));
const NewsUnsubscribe = lazy(() => import("./pages/NewsUnsubscribe.tsx"));
const Videos = lazy(() => import("./pages/Videos.tsx"));
const WatchVideo = lazy(() => import("./pages/WatchVideo.tsx"));
const Events = lazy(() => import("./pages/Events.tsx"));
const EventDetail = lazy(() => import("./pages/EventDetail.tsx"));
const EventCategoryPage = lazy(() => import("./pages/EventCategoryPage.tsx"));
const EventsCityPage = lazy(() => import("./pages/EventsCityPage.tsx"));
const VenueDetail = lazy(() => import("./pages/VenueDetail.tsx"));
const Jobs = lazy(() => import("./pages/Jobs.tsx"));
const Deals = lazy(() => import("./pages/Deals.tsx"));
const Reels = lazy(() => import("./pages/Reels.tsx"));
const ReelGuidelines = lazy(() => import("./pages/ReelGuidelines"));
const ReelInvite = lazy(() => import("./pages/ReelInvite"));
const ReelDetail = lazy(() => import("./pages/ReelDetail"));
const Auth = lazy(() => import("./pages/Auth.tsx"));
const AdminContent = lazy(() => import("./pages/AdminContent.tsx"));
import AdminLayout from "./components/admin/AdminLayout";
const AdminHome = lazy(() => import("./pages/admin/AdminHome"));
const AdminModerationQueue = lazy(() => import("./pages/admin/AdminModerationQueue"));
const AdminNews = lazy(() => import("./pages/admin/AdminNews"));
const AdminNewsAnalytics = lazy(() => import("./pages/admin/AdminNewsAnalytics"));
const AdminNewsOperations = lazy(() => import("./pages/admin/AdminNewsOperations"));
const AdminNewsSubmissions = lazy(() => import("./pages/admin/AdminNewsSubmissions"));

const AdminNewsAudience = lazy(() => import("./pages/admin/AdminNewsAudience"));
const AcceptNewsInvitation = lazy(() => import("./pages/AcceptNewsInvitation"));

const AdminEvents = lazy(() => import("./pages/admin/AdminEvents"));
const AdminDirectory = lazy(() => import("./pages/admin/AdminDirectory"));
const AdminDirectoryAnalytics = lazy(() => import("./pages/admin/AdminDirectoryAnalytics"));
const AdminDirectoryBilling = lazy(() => import("./pages/admin/AdminDirectoryBilling"));
const AdminCommercial = lazy(() => import("./pages/admin/AdminCommercial"));
const AdminLaunchControl = lazy(() => import("./pages/admin/AdminLaunchControl"));
const AdminClaims = lazy(() => import("./pages/admin/AdminClaims"));
const AdminDealsNew = lazy(() => import("./pages/admin/AdminDealsNew"));
const AdminDealsActivation = lazy(() => import("./pages/admin/AdminDealsActivation"));
const AdminJobsNew = lazy(() => import("./pages/admin/AdminJobsNew"));
const AdminJobsActivation = lazy(() => import("./pages/admin/AdminJobsActivation"));
const AdminMarketplaceCenter = lazy(() => import("./pages/admin/AdminMarketplaceCenter"));
const AdminReels = lazy(() => import("./pages/admin/AdminReels"));
const AdminReelReview = lazy(() => import("./pages/admin/AdminReelReview"));
const AdminVideos = lazy(() => import("./pages/admin/AdminVideos"));
const AdminUploads = lazy(() => import("./pages/admin/AdminUploads"));
const AdminRevenue = lazy(() => import("./pages/admin/AdminRevenue"));
const AdminCRM = lazy(() => import("./pages/admin/AdminCRM"));
const AdminTaxonomy = lazy(() => import("./pages/admin/AdminTaxonomy"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminAudit = lazy(() => import("./pages/admin/AdminAudit"));
const AdminPlaceholder = lazy(() => import("./pages/admin/AdminPlaceholder"));
const AdminMyWork = lazy(() => import("./pages/admin/AdminMyWork"));
const AdminActivity = lazy(() => import("./pages/admin/AdminActivity"));
const AdminReports = lazy(() => import("./pages/admin/AdminReports"));
const AdminPackages = lazy(() => import("./pages/admin/AdminPackages"));
const AdminSponsors = lazy(() => import("./pages/admin/AdminSponsors"));
const AdminMedia = lazy(() => import("./pages/admin/AdminMedia"));
const AdminAuthors = lazy(() => import("./pages/admin/AdminAuthors"));
const AdminNotifications = lazy(() => import("./pages/admin/AdminNotifications"));
const AdminLocations = lazy(() => import("./pages/admin/AdminLocations"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const AdminQuality = lazy(() => import("./pages/admin/AdminQuality"));
const AdminDiscoveryMeasurement = lazy(() => import("./pages/admin/AdminDiscoveryMeasurement"));
const ClassifiedListing = lazy(() => import("./pages/ClassifiedListing.tsx"));
const SellerProfile = lazy(() => import("./pages/SellerProfile.tsx"));
const MarketplaceGuidelines = lazy(() => import("./pages/MarketplaceGuidelines.tsx"));

const SavedListings = lazy(() => import("./pages/SavedListings.tsx"));
const PostClassified = lazy(() => import("./pages/PostClassified.tsx"));
const DashboardListingEdit = lazy(() => import("./pages/dashboard/DashboardListingEdit.tsx"));

const EventTickets = lazy(() => import("./pages/EventTickets.tsx"));

import AdminRoute from "./components/admin/AdminRoute";
const AdminEventsImports = lazy(() => import("./pages/AdminEventsImports.tsx"));
const AdminEventsModeration = lazy(() => import("./pages/AdminEventsModeration.tsx"));
const EventsPromote = lazy(() => import("./pages/EventsPromote.tsx"));
const EventsInvite = lazy(() => import("./pages/EventsInvite.tsx"));
const AdminEventsActivation = lazy(() => import("./pages/AdminEventsActivation.tsx"));
const EventSubmit = lazy(() => import("./pages/EventSubmit.tsx"));
const JobsSearch = lazy(() => import("./pages/JobsSearch.tsx"));
const JobDetail = lazy(() => import("./pages/JobDetail.tsx"));
const PostJob = lazy(() => import("./pages/PostJob.tsx"));
const JobPackages = lazy(() => import("./pages/JobPackages.tsx"));
const CandidateProfile = lazy(() => import("./pages/CandidateProfile.tsx"));
const SavedJobs = lazy(() => import("./pages/SavedJobs.tsx"));
const Applications = lazy(() => import("./pages/Applications.tsx"));
const JobAlerts = lazy(() => import("./pages/JobAlerts.tsx"));
const JobsInvite = lazy(() => import("./pages/JobsInvite.tsx"));
const DealsInvite = lazy(() => import("./pages/DealsInvite.tsx"));
const EmployerDashboard = lazy(() => import("./pages/EmployerDashboard.tsx"));
const EmployerApplicants = lazy(() => import("./pages/EmployerApplicants.tsx"));
const EmployerCompany = lazy(() => import("./pages/EmployerCompany.tsx"));


const DealsSearch = lazy(() => import("./pages/DealsSearch.tsx"));
const DealDetail = lazy(() => import("./pages/DealDetail.tsx"));
const DealsCategory = lazy(() => import("./pages/DealsCategory.tsx"));
const DealsLocation = lazy(() => import("./pages/DealsLocation.tsx"));
const SubmitDeal = lazy(() => import("./pages/SubmitDeal.tsx"));
const SubmitStory = lazy(() => import("./pages/SubmitStory.tsx"));
const SubmitVideo = lazy(() => import("./pages/SubmitVideo.tsx"));

const AccountVouchers = lazy(() => import("./pages/AccountVouchers.tsx"));
const AccountDealAlerts = lazy(() => import("./pages/AccountDealAlerts.tsx"));
const AccountRewards = lazy(() => import("./pages/AccountRewards.tsx"));
const MerchantDeals = lazy(() => import("./pages/MerchantDeals.tsx"));
const MerchantRedeem = lazy(() => import("./pages/MerchantRedeem.tsx"));
const MerchantAnalytics = lazy(() => import("./pages/MerchantAnalytics.tsx"));
const PromoteDeal = lazy(() => import("./pages/PromoteDeal.tsx"));
const DealCalendar = lazy(() => import("./pages/DealCalendar.tsx"));

const Locations = lazy(() => import("./pages/Locations.tsx"));
const LocationDetail = lazy(() => import("./pages/LocationDetail.tsx"));
const StateLanding = lazy(() => import("./pages/StateLanding.tsx"));
const SearchResults = lazy(() => import("./pages/SearchResults.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));

// User dashboard (Phase 1)
import DashboardLayout from "./components/dashboard/DashboardLayout";
const DashboardHome = lazy(() => import("./pages/dashboard/DashboardHome"));
const MyProfile = lazy(() => import("./pages/dashboard/MyProfile"));
const PostYourNeed = lazy(() => import("./pages/dashboard/PostYourNeed"));
const MyPosts = lazy(() => import("./pages/dashboard/MyPosts"));
const SavedItems = lazy(() => import("./pages/dashboard/SavedItems"));
const DashboardNotifications = lazy(() => import("./pages/dashboard/Notifications"));
const ModulePlaceholder = lazy(() => import("./pages/dashboard/ModulePlaceholder"));
const DashboardBusinesses = lazy(() => import("./pages/dashboard/DashboardBusinesses"));
const DashboardMarketplace = lazy(() => import("./pages/dashboard/DashboardMarketplace"));
const DashboardInquiries = lazy(() => import("./pages/dashboard/DashboardInquiries"));
const DashboardMarketplacePerformance = lazy(() => import("./pages/dashboard/DashboardMarketplacePerformance"));

const DashboardEvents = lazy(() => import("./pages/dashboard/DashboardEvents"));
const OrganizerSetup = lazy(() => import("./pages/dashboard/OrganizerSetup"));
const DashboardJobs = lazy(() => import("./pages/dashboard/DashboardJobs"));
const DashboardDeals = lazy(() => import("./pages/dashboard/DashboardDeals"));
const DashboardNews = lazy(() => import("./pages/dashboard/DashboardNews"));
const DashboardNewsEditor = lazy(() => import("./pages/dashboard/DashboardNewsEditor"));
const DashboardNewsPreview = lazy(() => import("./pages/dashboard/DashboardNewsPreview"));
const DashboardReelEditor = lazy(() => import("./pages/dashboard/DashboardReelEditor"));
const DashboardReels = lazy(() => import("./pages/dashboard/DashboardReels"));
const DashboardVideos = lazy(() => import("./pages/dashboard/DashboardVideos"));
const DashboardMessages = lazy(() => import("./pages/dashboard/DashboardMessages"));
const DashboardBilling = lazy(() => import("./pages/dashboard/DashboardBilling"));
const DashboardSettings = lazy(() => import("./pages/dashboard/DashboardSettings"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const DashboardSupport = lazy(() => import("./pages/dashboard/DashboardSupport"));
const PostYourNeedPublic = lazy(() => import("./pages/PostYourNeedPublic"));

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <StagingBanner />
        <ScrollToTop />
        <SearchEventsSyncBoot />
        <DiscoveryPageView />
        <AuthProvider>
          <SensitiveSubmission />
          <AccountSavesBoot/>
          <UserLocationProvider>
            <PublicSiteScale>
            <Suspense fallback={<div role="status" className="min-h-screen grid place-items-center">Loading…</div>}>
            <Routes>
            <Route path="/" element={<Index />} />
              <Route path="/search" element={<SearchResults />} />
              <Route path="/locations" element={<Locations />} />
              <Route path="/locations/state/:slug" element={<StateLanding />} />
              <Route path="/locations/:slug" element={<LocationDetail />} />
            <Route path="/directory" element={<Directory />} />
            <Route path="/directory/category/:categorySlug" element={<DirectoryCategory />} />
            <Route path="/directory/city/:citySlug" element={<DirectoryCity />} />
            <Route path="/directory/near-me" element={<NearMePage />} />
            <Route path="/directory/new" element={<PostListing />} />
            <Route path="/directory/:slug" element={<BusinessDetail />} />
            <Route path="/marketplace" element={<Classifieds />} />
            <Route path="/marketplace/new" element={<PostClassified />} />
            <Route path="/marketplace/dashboard" element={<Navigate to="/dashboard/marketplace" replace />} />
            <Route path="/marketplace/saved" element={<SavedListings />} />
            <Route path="/marketplace/guidelines" element={<MarketplaceGuidelines />} />
            <Route path="/marketplace/seller/:userId" element={<SellerProfile />} />

            <Route path="/marketplace/listing/:id" element={<ClassifiedListing />} />
            <Route path="/marketplace/listing/:id/:slug" element={<ClassifiedListing />} />
            <Route path="/marketplace/c/:category" element={<MarketplaceCategory />} />
            <Route path="/marketplace/c/:category/in/:city" element={<MarketplaceCategory />} />
            <Route path="/marketplace/c/:category/:subcategory" element={<MarketplaceCategory />} />


            <Route path="/news" element={<News />} />
            <Route path="/news/submit" element={<SubmitStory />} />
            <Route path="/news/confirm" element={<NewsConfirm />} />
            <Route path="/news/preferences" element={<NewsPreferencesPage />} />
            <Route path="/news/unsubscribe" element={<NewsUnsubscribe />} />
            <Route path="/news/invite/:token" element={<AcceptNewsInvitation />} />

            <Route path="/news/search" element={<NewsSearch />} />
            <Route path="/news/topic/:slug" element={<NewsSearch mode="topic" />} />
            <Route path="/news/place/:slug" element={<NewsSearch mode="place" />} />
            <Route path="/news/:category" element={<NewsCategory />} />
            <Route path="/news/:category/:slug" element={<NewsArticle />} />
            <Route path="/videos" element={<Videos />} />
            <Route path="/videos/submit" element={<SubmitVideo />} />
            {/* Canonical DesiHeraldTV category hub — declared before /videos/:id
                so a category slug can never be resolved as a watch page. */}
            <Route path="/videos/c/:category" element={<Videos />} />
            <Route path="/videos/:id" element={<WatchVideo />} />
            <Route path="/events" element={<Events />} />
            <Route path="/events/promote" element={<EventsPromote />} />
            <Route path="/events/submit" element={<EventSubmit />} />
            <Route path="/events/invite/:token" element={<EventsInvite />} />

            <Route path="/events/category/:category" element={<EventCategoryPage />} />
            <Route path="/events/in/:citySlug" element={<EventsCityPage />} />
            <Route path="/events/:slug" element={<EventDetail />} />
            <Route path="/events/:slug/tickets" element={<EventTickets />} />
            <Route path="/events/:slug/confirmation/:orderId" element={<DormantTicketingGate />} />
            <Route path="/organizer/events/:id/checkin" element={<DormantTicketingGate />} />
            <Route path="/organizer/events/:id/attendees" element={<DormantTicketingGate />} />
            <Route path="/organizer/events/:id/reports" element={<DormantTicketingGate />} />
            <Route
              path="/admin/events/imports"
              element={
                <AdminRoute requires={{ resource: "imports", action: "view" }}>
                  <AdminEventsImports />
                </AdminRoute>
              }
            />

            <Route path="/venues/:slug" element={<VenueDetail />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/jobs/search" element={<JobsSearch />} />
            <Route path="/jobs/post" element={<PostJob />} />
            <Route path="/jobs/packages" element={<JobPackages />} />
            <Route path="/jobs/profile" element={<CandidateProfile />} />
            <Route path="/jobs/saved" element={<SavedJobs />} />
            <Route path="/jobs/applications" element={<Applications />} />
            <Route path="/jobs/alerts" element={<JobAlerts />} />
            <Route path="/jobs/invite/:token" element={<JobsInvite />} />
            <Route path="/jobs/:slug" element={<JobDetail />} />
            <Route path="/employer" element={<EmployerDashboard />} />
            <Route path="/employer/company" element={<EmployerCompany />} />
            <Route path="/employer/jobs/:id/applicants" element={<EmployerApplicants />} />

            <Route path="/deals" element={<Deals />} />
            <Route path="/deals/search" element={<DealsSearch />} />
            <Route path="/deals/submit" element={<SubmitDeal />} />
            <Route path="/deals/category/:slug" element={<DealsCategory />} />
            <Route path="/deals/location/:city" element={<DealsLocation />} />
            <Route path="/deals/invite/:token" element={<DealsInvite />} />
            <Route path="/deals/:slug" element={<DealDetail />} />
            <Route path="/account/vouchers" element={<AccountVouchers />} />
            <Route path="/account/deal-alerts" element={<AccountDealAlerts />} />
            <Route path="/account/rewards" element={<AccountRewards />} />
            <Route path="/deals/promote" element={<PromoteDeal />} />
            <Route path="/merchant/deals" element={<MerchantDeals />} />
            <Route path="/merchant/redeem" element={<MerchantRedeem />} />
            <Route path="/merchant/analytics" element={<MerchantAnalytics />} />
            <Route path="/merchant/calendar" element={<DealCalendar />} />
            <Route path="/reels" element={<Reels />} />
            <Route path="/reels/guidelines" element={<ReelGuidelines />} />
            <Route path="/reels/invite/:token" element={<ReelInvite />} />
            <Route path="/reels/:slug" element={<ReelDetail />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/post-your-need" element={<PostYourNeedPublic />} />

            {/* User dashboard */}
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<DashboardHome />} />
              <Route path="profile" element={<MyProfile />} />
              <Route path="post" element={<PostYourNeed />} />
              <Route path="my-posts" element={<MyPosts />} />
              <Route path="saved" element={<SavedItems />} />
              <Route path="notifications" element={<DashboardNotifications />} />
              {/* Phase 2 modules */}
              <Route path="businesses"  element={<DashboardBusinesses />} />
              <Route path="marketplace" element={<DashboardMarketplace />} />
              <Route path="marketplace/inquiries" element={<DashboardInquiries />} />
              <Route path="marketplace/performance" element={<DashboardMarketplacePerformance />} />
              <Route path="marketplace/:id" element={<DashboardListingEdit />} />


              <Route path="events"      element={<DashboardEvents />} />
              <Route path="events/organizer" element={<OrganizerSetup />} />
              <Route path="jobs"        element={<DashboardJobs />} />
              <Route path="deals"       element={<DashboardDeals />} />
              {/* Phase 3 modules */}
              <Route path="news"     element={<DashboardNews />} />
              <Route path="news/new" element={<DashboardNewsEditor />} />
              <Route path="news/:id" element={<DashboardNewsEditor />} />
              <Route path="news/:id/preview" element={<DashboardNewsPreview />} />
              <Route path="reels"    element={<DashboardReels />} />
              <Route path="reels/new" element={<DashboardReelEditor />} />
              <Route path="reels/:id" element={<DashboardReelEditor />} />
              <Route path="videos"   element={<DashboardVideos />} />
              <Route path="messages" element={<DashboardMessages />} />
              <Route path="billing"  element={<DashboardBilling />} />
              <Route path="settings" element={<DashboardSettings />} />
              <Route path="account/security" element={<DashboardSettings />} />
              <Route path="support"  element={<DashboardSupport />} />

            </Route>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminHome />} />
              <Route path="moderation" element={<AdminModerationQueue />} />
              <Route path="my-work" element={<AdminMyWork />} />
              <Route path="news" element={<AdminNews />} />
              <Route path="news-analytics" element={<AdminNewsAnalytics />} />
              <Route path="news-operations" element={<AdminNewsOperations />} />
              <Route path="news-submissions" element={<AdminNewsSubmissions />} />

              <Route path="news-audience" element={<AdminNewsAudience />} />

              <Route path="events" element={<AdminEvents />} />
              <Route path="events/moderation" element={<AdminEventsModeration />} />
              <Route path="events/activation" element={<AdminEventsActivation />} />

              <Route path="directory" element={<AdminDirectory />} />
              <Route path="directory-analytics" element={<AdminDirectoryAnalytics />} />
              <Route path="directory-billing" element={<AdminDirectoryBilling />} />
              <Route path="commercial" element={<AdminCommercial />} />
              <Route path="launch" element={<AdminLaunchControl />} />
              <Route path="claims" element={<AdminClaims />} />
              <Route path="deals" element={<AdminDealsNew />} />
              <Route path="deals/activation" element={<AdminDealsActivation />} />
              <Route path="jobs" element={<AdminJobsNew />} />
              <Route path="jobs/activation" element={<AdminJobsActivation />} />

              <Route path="marketplace" element={<AdminMarketplaceCenter />} />
              <Route path="classifieds" element={<Navigate to="/admin/marketplace" replace />} />
              <Route path="reels" element={<AdminReels />} />
              <Route path="reels/:id" element={<AdminReelReview />} />
              <Route path="videos" element={<AdminVideos />} />
              <Route path="uploads" element={<AdminUploads />} />
              <Route path="revenue" element={<AdminRevenue />} />
              <Route path="crm" element={<AdminCRM />} />
              <Route path="taxonomy" element={<AdminTaxonomy />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="audit" element={<AdminAudit />} />
              <Route path="content" element={<AdminContent />} />
              <Route path="activity" element={<AdminActivity />} />
              <Route path="notifications" element={<AdminNotifications />} />
              <Route path="authors" element={<AdminAuthors />} />
              <Route path="media" element={<AdminMedia />} />
              <Route path="sponsors" element={<AdminSponsors />} />
              <Route path="packages" element={<AdminPackages />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="locations" element={<AdminLocations />} />
              <Route path="settings" element={<AdminSettings />} />
              <Route path="quality" element={<AdminQuality />} />
              <Route path="discovery-measurement" element={<AdminDiscoveryMeasurement />} />
            </Route>
            <Route path="/classifieds/*" element={<ClassifiedsRedirect />} />
            <Route path="/classifieds" element={<Navigate to="/marketplace" replace />} />
              {/* Per-section per-state landing routes (all 50 states) — these
                  set the shared user location and forward to the section page. */}
              <Route path="/directory/location/:state" element={<LocationRedirect section="/directory" />} />
              <Route path="/marketplace/location/:state" element={<LocationRedirect section="/marketplace" />} />
              <Route path="/news/location/:state" element={<LocationRedirect section="/news" />} />
              <Route path="/events/location/:state" element={<LocationRedirect section="/events" />} />
              <Route path="/jobs/location/:state" element={<LocationRedirect section="/jobs/search" />} />
              <Route path="/deals/state/:state" element={<LocationRedirect section="/deals/search" />} />
              <Route path="/videos/location/:state" element={<LocationRedirect section="/videos" />} />
              <Route path="/reels/location/:state" element={<LocationRedirect section="/reels" />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="/staging/assurance-probe" element={<StagingAssuranceProbe />} />
              <Route path="/staging/approval-replay-probe" element={<StagingApprovalReplayProbe />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </Suspense>
            </PublicSiteScale>
          </UserLocationProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
