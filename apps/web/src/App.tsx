import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { AcademicCatalogProvider } from '@/app/academic-data';
import { AppProvider, DataProvider, useApp } from '@/app/store';
import { AppShell } from '@/components/AppShell';
import { CosmicCursor } from '@/components/cosmos/CosmicCursor';
import { Button } from '@/components/ui/button';
import { AcademicPage } from '@/modules/academic';
import { CompetitionsPage, PlanPage } from '@/modules/competitions';
import { CoursesPage } from '@/modules/courses';
import { TeamsPage } from '@/modules/teams';
import { AccountPage } from '@/pages/Account';
import { AuthPage } from '@/pages/Auth';
import { HomePage } from '@/pages/Home';
import { LandingPage } from '@/pages/Landing';
import { OnboardingPage } from '@/pages/Onboarding';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { account, sessionStatus, sessionError, restoreSession, logout } = useApp();
  if (sessionStatus === 'loading') {
    return (
      <main className="mx-auto max-w-md px-6 py-20">
        <p role="status" className="body-text">正在恢复登录…</p>
      </main>
    );
  }
  if (sessionStatus === 'error') {
    return (
      <main className="mx-auto max-w-md space-y-4 px-6 py-20">
        <p role="alert" className="text-[14px] leading-[24px] text-destructive-ink">{sessionError}</p>
        <div className="flex gap-2">
          <Button onClick={() => void restoreSession()}>重试</Button>
          <Button variant="outline" onClick={logout}>退出登录</Button>
        </div>
      </main>
    );
  }
  return account ? children : <Navigate to="/auth" replace />;
}

export default function App() {
  return (
    <AppProvider>
      <AcademicCatalogProvider>
        <DataProvider>
          <BrowserRouter>
            <ScrollToTop />
            <CosmicCursor />
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/competitions" element={<main className="mx-auto max-w-6xl px-4 py-8"><CompetitionsPage /></main>} />
              <Route path="/auth" element={<AuthPage />} />
              <Route
                path="/onboarding"
                element={
                  <RequireAuth>
                    <OnboardingPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/app"
                element={
                  <RequireAuth>
                    <AppShell />
                  </RequireAuth>
                }
              >
                <Route index element={<Navigate to="/app/home" replace />} />
                <Route path="home" element={<HomePage />} />
                <Route path="competitions" element={<CompetitionsPage />} />
                <Route path="plan" element={<PlanPage />} />
                <Route path="courses" element={<CoursesPage />} />
                <Route path="academic" element={<AcademicPage />} />
                <Route path="teams" element={<TeamsPage />} />
                <Route path="account" element={<AccountPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </DataProvider>
      </AcademicCatalogProvider>
    </AppProvider>
  );
}
