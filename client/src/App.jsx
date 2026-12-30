import React, { useState, useCallback, useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { Header } from './components/Header';
import { GuestBanner } from './components/GuestBanner';
import { getFormattedDate } from './utils/dateHelpers';
import { LoadingScreen } from './components/LoadingScreen';
import { NativeShell } from './components/NativeShell';
import { NotificationSync } from './components/NotificationSync';
import { VerseReadSync } from './components/VerseReadSync';
import { AccountSync } from './components/AccountSync';
import { MobileTabBar } from './components/MobileTabBar';
import { PageToolbar } from './components/PageToolbar';
import { QuickLogSheet } from './components/QuickLogSheet';
import { OfflineBanner } from './components/OfflineBanner';
import { canNotify } from './utils/notifications';
import { isNativeApp, hasNativeLayout } from './utils/platform';
import { useMorphNavigation } from './hooks/useMorphNavigation';
import { getTranslation } from './i18n';
import { DOWNLOAD_PATH } from './config/appDownload';

// Pages are code-split per route so the first load stays small.
const PAGE_LOADERS = {
  Auth: () => import('./pages/Auth'),
  Dashboard: () => import('./pages/Dashboard'),
  Calendar: () => import('./pages/Calendar'),
  Journal: () => import('./pages/Journal'),
  TimeTracker: () => import('./pages/TimeTracker'),
  StudyTracker: () => import('./pages/StudyTracker'),
  FitnessTracker: () => import('./pages/FitnessTracker'),
  WorkoutPlanner: () => import('./pages/WorkoutPlanner'),
  DietPlanner: () => import('./pages/DietPlanner'),
  CalorieTracker: () => import('./pages/CalorieTracker'),
  FinanceTracker: () => import('./pages/FinanceTracker'),
  IslamicTracker: () => import('./pages/IslamicTracker'),
  Reflect: () => import('./pages/Reflect'),
  IslamicFastingTracker: () => import('./pages/IslamicFastingTracker'),
  QadaMatrix: () => import('./pages/QadaMatrix'),
  HabitsTracker: () => import('./pages/HabitsTracker'),
  GoalsTracker: () => import('./pages/GoalsTracker'),
  Reports: () => import('./pages/Reports'),
  Settings: () => import('./pages/Settings'),
  More: () => import('./pages/More'),
  DeveloperInfo: () => import('./pages/DeveloperInfo'),
  DownloadApp: () => import('./pages/DownloadApp'),
};

const lazyPage = (name) =>
  lazy(() => PAGE_LOADERS[name]().then((m) => ({ default: m[name] || m.default })));

const Auth = lazyPage('Auth');
const Dashboard = lazyPage('Dashboard');
const Calendar = lazyPage('Calendar');
const Journal = lazyPage('Journal');
const TimeTracker = lazyPage('TimeTracker');
const StudyTracker = lazyPage('StudyTracker');
const FitnessTracker = lazyPage('FitnessTracker');
const WorkoutPlanner = lazyPage('WorkoutPlanner');
const DietPlanner = lazyPage('DietPlanner');
const CalorieTracker = lazyPage('CalorieTracker');
const FinanceTracker = lazyPage('FinanceTracker');
const IslamicTracker = lazyPage('IslamicTracker');
const Reflect = lazyPage('Reflect');
const IslamicFastingTracker = lazyPage('IslamicFastingTracker');
const QadaMatrix = lazyPage('QadaMatrix');
const HabitsTracker = lazyPage('HabitsTracker');
const GoalsTracker = lazyPage('GoalsTracker');
const Reports = lazyPage('Reports');
const Settings = lazyPage('Settings');
const More = lazyPage('More');
const DeveloperInfo = lazyPage('DeveloperInfo');
const DownloadApp = lazyPage('DownloadApp');

// Fetch every page's code once the first screen is up, so later tab
// switches never wait on the network.
const prefetchPages = () => {
  Object.values(PAGE_LOADERS).forEach((load) => load().catch(() => {}));
};

// Placeholder shown inside the layout while a page's code is still loading.
const PageFallback = () => (
  <div className="loader-reveal space-y-5 py-2" aria-busy="true" aria-live="polite">
    <span className="sr-only">{getTranslation(document.documentElement.lang || 'en', 'common.loading')}</span>
    <div className="h-10 w-64 max-w-full rounded-2xl bg-subtle animate-pulse" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="h-44 rounded-2xl bg-surface card-shadow animate-pulse sm:col-span-2" />
      <div className="h-44 rounded-2xl bg-surface card-shadow animate-pulse" />
      <div className="h-44 rounded-2xl bg-surface card-shadow animate-pulse" />
    </div>
  </div>
);

// Wraps the current page. It decides once, when the page first mounts,
// whether to play the fade-in: a page that arrived through a morph is already
// animated by the view transition, so fading it again would make it blink.
const PageFrame = ({ path }) => {
  const [arrivedByMorph] = useState(() => document.documentElement.classList.contains('morphing'));
  return (
    <div className={arrivedByMorph ? 'page-enter page-enter--morphed' : 'page-enter'} data-path={path}>
      <Outlet />
    </div>
  );
};

// One layout for every app screen. It stays mounted while the user moves
// between tabs: only the page inside it changes, with a short fade-in.
const AppLayout = ({ selectedDate, setSelectedDate }) => {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  const [isLogOpen, setIsLogOpen] = useState(false);
  const openLog = useCallback(() => setIsLogOpen(true), []);
  const closeLog = useCallback(() => setIsLogOpen(false), []);
  useMorphNavigation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  useEffect(() => {
    if (loading) return undefined;
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prefetchPages, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(prefetchPages, 1500);
    return () => window.clearTimeout(id);
  }, [loading]);

  if (loading) {
    return <LoadingScreen fullScreen={true} />;
  }

  return (
    <div className="app-shell min-h-screen bg-bg flex flex-col">
      <Header onOpenLog={openLog} />
      <main className="app-main flex-1 w-full max-w-[1240px] mx-auto px-3 sm:px-6 lg:px-8 pt-2 pb-8 min-w-0">
        {hasNativeLayout && <OfflineBanner />}
        {!user && <GuestBanner />}
        <PageToolbar selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
        <Suspense fallback={<PageFallback />}>
          <PageFrame key={pathname} path={pathname} />
        </Suspense>
      </main>
      <MobileTabBar onOpenLog={openLog} isLogOpen={isLogOpen} />
      <QuickLogSheet isOpen={isLogOpen} onClose={closeLog} />
    </div>
  );
};

const PublicOnlyRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen fullScreen={true} />;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

const SuspenseFallback = () => <LoadingScreen fullScreen={true} />;

export function App() {
  const [selectedDate, setSelectedDate] = useState(getFormattedDate());

  return (
    <ThemeProvider>
      <AuthProvider>
        <LanguageProvider>
          <Router>
            {isNativeApp && <NativeShell />}
            {canNotify && <NotificationSync />}
            <VerseReadSync />
            <AccountSync />
            <Suspense fallback={<SuspenseFallback />}>
              <Routes>
                {/* Auth Routes */}
                <Route path="/login" element={<PublicOnlyRoute><Auth /></PublicOnlyRoute>} />
                <Route path="/register" element={<PublicOnlyRoute><Auth /></PublicOnlyRoute>} />

                <Route
                  path="/"
                  element={<Navigate to="/dashboard" replace />}
                />
                <Route
                  path="/sawm"
                  element={<Navigate to="/islamic-fasting" replace />}
                />

                {/* App screens share one layout - open to guests and signed-in users */}
                <Route element={<AppLayout selectedDate={selectedDate} setSelectedDate={setSelectedDate} />}>
                  <Route path="/dashboard" element={<Dashboard selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/calendar" element={<Calendar selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/journal" element={<Journal selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/time-tracker" element={<TimeTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/study" element={<StudyTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/fitness" element={<FitnessTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/planner" element={<WorkoutPlanner selectedDate={selectedDate} />} />
                  <Route path="/diet" element={<DietPlanner selectedDate={selectedDate} />} />
                  <Route path="/calories" element={<CalorieTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/finance" element={<FinanceTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/islamic" element={<IslamicTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/reflect" element={<Reflect selectedDate={selectedDate} />} />
                  <Route path="/islamic-fasting" element={<IslamicFastingTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/qada-matrix" element={<QadaMatrix selectedDate={selectedDate} />} />
                  <Route path="/habits" element={<HabitsTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/goals" element={<GoalsTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/reports" element={<Reports selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/settings" element={<Settings selectedDate={selectedDate} setSelectedDate={setSelectedDate} />} />
                  <Route path="/more" element={<More />} />
                  <Route path="/developer" element={<DeveloperInfo />} />
                  <Route path={DOWNLOAD_PATH} element={<DownloadApp />} />
                </Route>

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </Router>
        </LanguageProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
