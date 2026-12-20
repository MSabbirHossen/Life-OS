import React, { useState, useCallback, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { Header } from './components/Header';
import { GuestBanner } from './components/GuestBanner';
import { getFormattedDate } from './utils/dateHelpers';
import { LoadingScreen } from './components/LoadingScreen';
import { NativeShell } from './components/NativeShell';
import { MobileTabBar } from './components/MobileTabBar';
import { PageToolbar } from './components/PageToolbar';
import { QuickLogSheet } from './components/QuickLogSheet';
import { OfflineBanner } from './components/OfflineBanner';
import { isNativeApp, hasNativeLayout } from './utils/platform';

// Lazy-loaded Pages (code-split per route for ultra-fast initial bundle load)
const Auth = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Auth || m.default })));
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard || m.default })));
const Journal = lazy(() => import('./pages/Journal').then((m) => ({ default: m.Journal || m.default })));
const TimeTracker = lazy(() => import('./pages/TimeTracker').then((m) => ({ default: m.TimeTracker || m.default })));
const StudyTracker = lazy(() => import('./pages/StudyTracker').then((m) => ({ default: m.StudyTracker || m.default })));
const FitnessTracker = lazy(() => import('./pages/FitnessTracker').then((m) => ({ default: m.FitnessTracker || m.default })));
const CalorieTracker = lazy(() => import('./pages/CalorieTracker').then((m) => ({ default: m.CalorieTracker || m.default })));
const FinanceTracker = lazy(() => import('./pages/FinanceTracker').then((m) => ({ default: m.FinanceTracker || m.default })));
const IslamicTracker = lazy(() => import('./pages/IslamicTracker').then((m) => ({ default: m.IslamicTracker || m.default })));
const IslamicFastingTracker = lazy(() => import('./pages/IslamicFastingTracker').then((m) => ({ default: m.IslamicFastingTracker || m.default })));
const QadaMatrix = lazy(() => import('./pages/QadaMatrix').then((m) => ({ default: m.QadaMatrix || m.default })));
const HabitsTracker = lazy(() => import('./pages/HabitsTracker').then((m) => ({ default: m.HabitsTracker || m.default })));
const GoalsTracker = lazy(() => import('./pages/GoalsTracker').then((m) => ({ default: m.GoalsTracker || m.default })));
const Reports = lazy(() => import('./pages/Reports').then((m) => ({ default: m.Reports || m.default })));
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings || m.default })));
const More = lazy(() => import('./pages/More').then((m) => ({ default: m.More || m.default })));
const DeveloperInfo = lazy(() => import('./pages/DeveloperInfo').then((m) => ({ default: m.DeveloperInfo || m.default })));

const Layout = ({ children, selectedDate, setSelectedDate }) => {
  const { user } = useAuth();
  const [isLogOpen, setIsLogOpen] = useState(false);
  const openLog = useCallback(() => setIsLogOpen(true), []);
  const closeLog = useCallback(() => setIsLogOpen(false), []);

  return (
    <div className="app-shell min-h-screen bg-bg flex flex-col">
      <Header onOpenLog={openLog} />
      <main className="app-main flex-1 w-full max-w-[1240px] mx-auto px-3 sm:px-6 lg:px-8 pt-2 pb-8 min-w-0">
        {hasNativeLayout && <OfflineBanner />}
        {!user && <GuestBanner />}
        <PageToolbar selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
        {children}
      </main>
      <MobileTabBar onOpenLog={openLog} />
      <QuickLogSheet isOpen={isLogOpen} onClose={closeLog} />
    </div>
  );
};

// Accessible to both Authenticated Users and Unauthenticated Guests exploring the app
const AppRoute = ({ children, selectedDate, setSelectedDate }) => {
  const { loading } = useAuth();

  if (loading) {
    return <LoadingScreen fullScreen={true} message="Loading Life OS..." />;
  }

  return <Layout selectedDate={selectedDate} setSelectedDate={setSelectedDate}>{children}</Layout>;
};

const PublicOnlyRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen fullScreen={true} message="Authenticating..." />;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

const SuspenseFallback = () => (
  <LoadingScreen fullScreen={false} message="Loading module..." size="md" />
);

export function App() {
  const [selectedDate, setSelectedDate] = useState(getFormattedDate());

  return (
    <ThemeProvider>
      <AuthProvider>
        <LanguageProvider>
          <Router>
            {isNativeApp && <NativeShell />}
            <Suspense fallback={<SuspenseFallback />}>
              <Routes>
                {/* Auth Routes */}
                <Route path="/login" element={<PublicOnlyRoute><Auth /></PublicOnlyRoute>} />
                <Route path="/register" element={<PublicOnlyRoute><Auth /></PublicOnlyRoute>} />

                {/* Dashboard & Tracker Routes - Accessible to all (Guests & Users) */}
                <Route
                  path="/"
                  element={<Navigate to="/dashboard" replace />}
                />
                <Route
                  path="/dashboard"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <Dashboard selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/journal"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <Journal selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/time-tracker"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <TimeTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/study"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <StudyTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/fitness"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <FitnessTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/calories"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <CalorieTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/finance"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <FinanceTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/islamic"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <IslamicTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/islamic-fasting"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <IslamicFastingTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/sawm"
                  element={<Navigate to="/islamic-fasting" replace />}
                />
                <Route
                  path="/qada-matrix"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <QadaMatrix selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/habits"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <HabitsTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/goals"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <GoalsTracker selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/reports"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <Reports selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <Settings selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
                    </AppRoute>
                  }
                />
                <Route
                  path="/more"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <More />
                    </AppRoute>
                  }
                />
                <Route
                  path="/developer"
                  element={
                    <AppRoute selectedDate={selectedDate} setSelectedDate={setSelectedDate}>
                      <DeveloperInfo />
                    </AppRoute>
                  }
                />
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
