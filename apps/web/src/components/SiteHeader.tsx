import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { useApp } from '@/app/store';
import { Logo } from './Logo';
import { Button } from './ui/button';

export function SiteHeader({ children }: { children: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-card">
      <div className="site-width flex h-14 items-center sm:h-16 gap-2 sm:gap-6">
        <Link to="/" aria-label="Hustorbit 首页" className="control-focus inline-flex min-h-11 min-w-0 items-center"><Logo className="gap-1.5 max-sm:text-[16px] max-sm:[&>img]:size-9 max-[360px]:[&>img]:size-7" /></Link>
        {children}
      </div>
    </header>
  );
}

export function PublicHeader() {
  const { account, sessionStatus } = useApp();

  return (
    <SiteHeader>
      <nav aria-label="网站导航" className="ml-auto flex items-center gap-1 sm:gap-2">
        <NavLink to="/competitions" className="site-nav-link px-2 sm:px-3">
          公开竞赛
        </NavLink>
        {sessionStatus !== 'loading' ? <Button asChild className="px-2 sm:px-3">
          <Link to={account ? '/app/home' : '/auth'}>{account ? '工作台' : '登录'}</Link>
        </Button> : null}
      </nav>
    </SiteHeader>
  );
}
