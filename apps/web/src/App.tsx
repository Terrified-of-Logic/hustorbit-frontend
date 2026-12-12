import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import type { ReactNode } from 'react';
import { AcademicCatalogProvider } from '@/app/academic-data';
import { AppProvider, DataProvider, useApp } from '@/app/store';
import { AppShell } from '@/components/AppShell';
import { SiteCanvas } from '@/components/SiteCanvas';
import { PublicHeader } from '@/components/SiteHeader';
import { Button } from '@/components/ui/button';
import { RecommendationPage } from '@/modules/academic/Recommendation';
import { AcademicPage } from '@/modules/academic';
import { CompetitionsPage, PlanPage } from '@/modules/competitions';
import { JoinedCompetitionsPage } from '@/modules/competitions/Joined';
import { CoursesPage } from '@/modules/courses';
import { TeamsPage } from '@/modules/teams';
import { AdminPage } from '@/pages/Admin';
import { AccountPage } from '@/pages/Account';
import { AuthPage } from '@/pages/Auth';
import { HomePage } from '@/pages/Home';
import { LandingPage } from '@/pages/Landing';
import { NotificationsPage } from '@/pages/Notifications';
import { ChatPage } from '@/pages/ChatPage';
import { OnboardingPage } from '@/pages/Onboarding';

function RequireAuth({ children }: { children: ReactNode }) {
  const { account, sessionStatus, sessionError, restoreSession, logout } = useApp();
  // 之前是一行左上角文字，弱网下像坏页；现在居中并给骨架。
  if (sessionStatus === 'loading') {
    return (
      <main className="mx-auto max-w-md space-y-4 px-6 py-24 text-center">
        <p role="status" className="body-text">正在恢复登录…</p>
        <div aria-hidden className="mx-auto h-1 w-32 bg-paper-2" />
      </main>
    );
  }
  if (sessionStatus === 'error') {
    return (
      <main className="mx-auto max-w-md space-y-4 px-6 py-24">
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

/** 没填画像就不算注册完成：先进 /onboarding，点「进入工作区」后才放行。 */
function RequireProfile({ children }: { children: ReactNode }) {
  const { profileRecord } = useApp();
  return profileRecord ? children : <Navigate to="/onboarding" replace />;
}

function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <SiteCanvas>
      <PublicHeader />
      <main className="site-width site-main">{children}</main>
    </SiteCanvas>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AcademicCatalogProvider>
        <DataProvider>
          <BrowserRouter basename={import.meta.env.VITE_ROUTER_BASE || undefined}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/competitions" element={<PublicLayout><CompetitionsPage /></PublicLayout>} />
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
                    <RequireProfile>
                      <AppShell />
                    </RequireProfile>
                  </RequireAuth>
                }
              >
                <Route index element={<Navigate to="/app/home" replace />} />
                <Route path="home" element={<HomePage />} />
                <Route path="chat" element={<ChatPage />} />
                <Route path="competitions" element={<CompetitionsPage />} />
                <Route path="competitions/joined" element={<JoinedCompetitionsPage />} />
                <Route path="plan" element={<PlanPage />} />
                <Route path="courses" element={<CoursesPage />} />
                <Route path="recommendation" element={<RecommendationPage />} />
                <Route path="academic" element={<AcademicPage />} />
                <Route path="academic/curriculum" element={<AcademicPage view="curriculum" />} />
                <Route path="teams" element={<TeamsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="admin" element={<AdminPage />} />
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
