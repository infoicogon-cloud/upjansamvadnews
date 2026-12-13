import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { Toaster } from 'sonner';
import {
  LayoutDashboard, Newspaper, ClipboardCheck, Users, UserPlus, IdCard, FileSignature, UserRound, FolderTree, Image, MonitorUp, MessageSquare, BarChart3,
  Bell, CalendarDays, FileBarChart, History, Settings, Mail, ShieldCheck, PenSquare, FileText, KeyRound, UserCog, Sparkles,
} from 'lucide-react';
import { AuthProvider, useAuth, homeFor } from './context/AuthContext';
import { SiteProvider } from './context/SiteContext';
import { ConfirmProvider, Spinner } from './components/ui';
import PublicLayout from './components/layout/PublicLayout';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/public/Home';
import ArticlePage from './pages/public/Article';
import { CategoryPage, LatestPage, BreakingPage, DistrictPage, DistrictsPage, SearchPage, TagPage, AuthorPage } from './pages/public/ArticleList';
import PollsPage from './pages/public/Polls';
import EventsPage from './pages/public/Events';
import { AboutPage, ContactPage, PrivacyPage, TermsPage, VerifyPage, AdvertisePage } from './pages/public/Static';
import NotFound from './pages/public/NotFound';
import { WeatherPage, MarketPage, CricketPage, RashifalPage } from './pages/public/Live';
import { LoginPage, RegisterPage, ReporterRegisterPage, ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from './pages/auth/Auth';

const PanelLayout = lazy(() => import('./components/panel/PanelLayout'));
const lz = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));
const Account = () => import('./pages/account/Account');
const Rep = () => import('./pages/reporter/Reporter');
const AC = () => import('./pages/admin/AdminContent');
const AP = () => import('./pages/admin/AdminPeople');
const AS = () => import('./pages/admin/AdminSite');

const P = {
  AccountHome: lz(Account, 'AccountHome'), Profile: lz(Account, 'ProfilePage'), MyComments: lz(Account, 'MyCommentsPage'), Notifications: lz(Account, 'NotificationsPage'),
  RDash: lz(Rep, 'ReporterDashboard'), RArticles: lz(Rep, 'ReporterArticles'), REdit: lz(Rep, 'ReporterArticleEdit'), RDocs: lz(Rep, 'ReporterDocuments'), RNotices: lz(Rep, 'ReporterNotices'),
  ADash: lz(AC, 'AdminDashboard'), AArticles: lz(AC, 'AdminArticles'), AEdit: lz(AC, 'AdminArticleEdit'), AComments: lz(AC, 'AdminComments'), ACats: lz(AC, 'AdminCategories'),
  AReporters: lz(AP, 'AdminReporters'), AReporter: lz(AP, 'AdminReporterDetail'), ADoc: lz(AP, 'DocumentMaker'), ACorr: lz(AP, 'AdminCorrections'), AUsers: lz(AP, 'AdminUsers'),
  AAds: lz(AS, 'AdminAds'), APopups: lz(AS, 'AdminPopups'), APolls: lz(AS, 'AdminPolls'), ANotif: lz(AS, 'AdminNotifications'), ANotices: lz(AS, 'AdminNotices'),
  AReports: lz(AS, 'AdminReports'), AAudit: lz(AS, 'AdminAudit'), AMessages: lz(AS, 'AdminMessages'), ASettings: lz(AS, 'AdminSettings'), ARashifal: lz(AS, 'AdminRashifal'),
};

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

/** Route guard: requires login and one of the given roles. */
function RequireRole({ roles }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Spinner className="min-h-screen" />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}

const PUBLIC_PAGES = [
  ['news/:slug', <ArticlePage />], ['category/:slug', <CategoryPage />], ['latest', <LatestPage />], ['breaking', <BreakingPage />],
  ['districts', <DistrictsPage />], ['district/:name', <DistrictPage />], ['tag/:tag', <TagPage />], ['author/:id', <AuthorPage />],
  ['search', <SearchPage />], ['polls', <PollsPage />], ['events', <EventsPage />], ['about', <AboutPage />], ['contact', <ContactPage />], ['advertise', <AdvertisePage />], ['weather', <WeatherPage />], ['market', <MarketPage />], ['cricket', <CricketPage />], ['rashifal', <RashifalPage />],
  ['privacy', <PrivacyPage />], ['terms', <TermsPage />], ['verify', <VerifyPage />], ['verify/:id', <VerifyPage />],
  ['login', <LoginPage />], ['register', <RegisterPage />], ['reporter-register', <ReporterRegisterPage />],
  ['forgot-password', <ForgotPasswordPage />], ['reset-password/:token', <ResetPasswordPage />], ['verify-email/:token', <VerifyEmailPage />],
];
const editionRoutes = [
  <Route key="index" index element={<Home />} />,
  ...PUBLIC_PAGES.map(([path, el]) => <Route key={path} path={path} element={el} />),
  <Route key="404" path="*" element={<NotFound />} />,
];

const ADMIN_MENU = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { section: 'News' },
  { to: '/admin/articles', label: 'Articles', icon: Newspaper },
  { to: '/admin/approvals', label: 'Article approvals', icon: ClipboardCheck },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/rashifal', label: 'Daily rashifal', icon: Sparkles },
  { to: '/admin/comments', label: 'Comments', icon: MessageSquare },
  { section: 'Reporters' },
  { to: '/admin/reporters', label: 'Reporters', icon: Users, end: true },
  { to: '/admin/reporters?status=pending', label: 'Reporter registrations', icon: UserPlus },
  { to: '/admin/id-cards', label: 'ID card maker', icon: IdCard },
  { to: '/admin/joining-letters', label: 'Joining letter maker', icon: FileSignature },
  { to: '/admin/corrections', label: 'Correction requests', icon: UserCog },
  { section: 'Audience' },
  { to: '/admin/users', label: 'Users', icon: UserRound },
  { to: '/admin/polls', label: 'Polls', icon: BarChart3 },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell },
  { to: '/admin/notices', label: 'Events & notices', icon: CalendarDays },
  { to: '/admin/messages', label: 'Contact messages', icon: Mail },
  { section: 'Advertising' },
  { to: '/admin/ads', label: 'Ads & banners', icon: Image },
  { to: '/admin/popups', label: 'Popups', icon: MonitorUp },
  { section: 'System' },
  { to: '/admin/reports', label: 'Reports', icon: FileBarChart },
  { to: '/admin/audit', label: 'Activity log', icon: History },
  { to: '/admin/admins', label: 'Administrators', icon: ShieldCheck },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
  { to: '/admin/profile', label: 'My profile & password', icon: KeyRound },
];

const REPORTER_MENU = [
  { to: '/reporter', label: 'डैशबोर्ड / Dashboard', icon: LayoutDashboard, end: true },
  { to: '/reporter/articles/new', label: 'ख़बर भेजें / Submit news', icon: PenSquare },
  { to: '/reporter/articles', label: 'मेरी ख़बरें / My articles', icon: Newspaper, end: true },
  { to: '/reporter/documents', label: 'आईडी कार्ड व पत्र / Documents', icon: IdCard },
  { to: '/reporter/notices', label: 'सूचनाएं / Notices', icon: CalendarDays },
  { to: '/reporter/notifications', label: 'नोटिफ़िकेशन', icon: Bell },
  { to: '/reporter/profile', label: 'प्रोफ़ाइल / Profile', icon: UserRound },
];

const USER_MENU = [
  { to: '/account', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/account/profile', label: 'Profile & password', icon: KeyRound },
  { to: '/account/comments', label: 'My comments', icon: MessageSquare },
  { to: '/account/notifications', label: 'Notifications', icon: Bell },
];

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SiteProvider>
          <ConfirmProvider>
            <ScrollToTop />
            <Toaster position="top-center" richColors closeButton />
            <ErrorBoundary>
            <Suspense fallback={<Spinner className="min-h-screen" />}>
              <Routes>
                {/* Hindi edition at /, English edition at /en — same pages, language from the URL */}
                <Route element={<PublicLayout key="hi" />}>{editionRoutes}</Route>
                <Route path="en" element={<PublicLayout key="en" />}>{editionRoutes}</Route>

                <Route element={<RequireRole roles={['user', 'reporter', 'admin']} />}>
                  <Route path="account" element={<PanelLayout menu={USER_MENU} title="My account" />}>
                    <Route index element={<P.AccountHome />} />
                    <Route path="profile" element={<P.Profile />} />
                    <Route path="comments" element={<P.MyComments />} />
                    <Route path="notifications" element={<P.Notifications />} />
                  </Route>
                </Route>

                <Route element={<RequireRole roles={['reporter']} />}>
                  <Route path="reporter" element={<PanelLayout menu={REPORTER_MENU} title="Reporter panel" />}>
                    <Route index element={<P.RDash />} />
                    <Route path="articles" element={<P.RArticles />} />
                    <Route path="articles/:id" element={<P.REdit />} />
                    <Route path="documents" element={<P.RDocs />} />
                    <Route path="notices" element={<P.RNotices />} />
                    <Route path="notifications" element={<P.Notifications />} />
                    <Route path="profile" element={<P.Profile />} />
                  </Route>
                </Route>

                <Route element={<RequireRole roles={['admin']} />}>
                  <Route path="admin" element={<PanelLayout menu={ADMIN_MENU} title="Admin panel" />}>
                    <Route index element={<P.ADash />} />
                    <Route path="articles" element={<P.AArticles />} />
                    <Route path="articles/:id" element={<P.AEdit />} />
                    <Route path="approvals" element={<P.AArticles approvals />} />
                    <Route path="categories" element={<P.ACats />} />
                    <Route path="comments" element={<P.AComments />} />
                    <Route path="reporters" element={<P.AReporters />} />
                    <Route path="reporters/:id" element={<P.AReporter />} />
                    <Route path="id-cards" element={<P.ADoc type="idcard" />} />
                    <Route path="joining-letters" element={<P.ADoc type="letter" />} />
                    <Route path="corrections" element={<P.ACorr />} />
                    <Route path="users" element={<P.AUsers role="user" />} />
                    <Route path="admins" element={<P.AUsers role="admin" />} />
                    <Route path="polls" element={<P.APolls />} />
                    <Route path="notifications" element={<P.ANotif />} />
                    <Route path="notices" element={<P.ANotices />} />
                    <Route path="messages" element={<P.AMessages />} />
                    <Route path="ads" element={<P.AAds />} />
                    <Route path="popups" element={<P.APopups />} />
                    <Route path="reports" element={<P.AReports />} />
                    <Route path="audit" element={<P.AAudit />} />
                    <Route path="settings" element={<P.ASettings />} />
                    <Route path="rashifal" element={<P.ARashifal />} />
                    <Route path="profile" element={<P.Profile />} />
                  </Route>
                </Route>
              </Routes>
            </Suspense>
            </ErrorBoundary>
          </ConfirmProvider>
        </SiteProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
