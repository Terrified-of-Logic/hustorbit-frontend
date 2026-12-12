import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cn } from 'cn';
import { Bell, BookOpen, GraduationCap, House, LogOut, MessageSquare, Trophy, User } from 'lucide-react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { AgentChatProvider } from '@/app/agent-chat';
import { CandidatesProvider } from '@/app/ai-candidates';
import { useApp, useProfile } from '@/app/store';
import { SiteCanvas } from '@/components/SiteCanvas';
import { SiteHeader } from '@/components/SiteHeader';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const NAV = [
  { to: '/app/home', label: '首页', icon: House, color: 'var(--home)' },
  { to: '/app/courses', label: '课程', icon: BookOpen, color: 'var(--course)' },
  // 推免认定路由在 /app/recommendation，也算学业这一栏
  { to: '/app/academic', label: '学业', icon: GraduationCap, color: 'var(--academic)', match: ['/app/academic', '/app/recommendation'] },
  // 比赛默认进「我参加的比赛」，但赛事和组队也算在比赛这一栏里高亮
  { to: '/app/competitions/joined', label: '比赛', icon: Trophy, color: 'var(--competition)', match: ['/app/competitions', '/app/teams', '/app/plan'] },
];

function navActive(pathname: string, item: (typeof NAV)[number]) {
  const prefixes = item.match ?? [item.to];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export interface WorkspaceOutlet {
  openChat: () => void;
}

function TopNav({ openChat }: WorkspaceOutlet) {
  const { account, logout, roles } = useApp();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const navRef = useRef<HTMLElement>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const activeIndex = NAV.findIndex((item) => navActive(pathname, item));
  const [indicator, setIndicator] = useState<{ left: number; width: number; color: string } | null>(null);

  const measure = useCallback(() => {
    const nav = navRef.current;
    const link = activeIndex >= 0 ? linkRefs.current[activeIndex] : null;
    if (!nav || !link) {
      setIndicator(null);
      return;
    }
    const navBox = nav.getBoundingClientRect();
    const box = link.getBoundingClientRect();
    setIndicator({ left: box.left - navBox.left, width: box.width, color: NAV[activeIndex].color });
  }, [activeIndex]);

  useLayoutEffect(() => { measure(); }, [measure, pathname]);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  return (
    <SiteHeader>
      <nav ref={navRef} aria-label="工作区" className="relative hidden min-w-0 items-center gap-1 lg:flex">
        {indicator ? <span aria-hidden className="site-nav-indicator"
          style={{ transform: `translateX(${indicator.left}px)`, width: indicator.width, backgroundColor: indicator.color }} /> : null}
        {NAV.map((item, index) => (
          <Link key={item.to} to={item.to} aria-current={navActive(pathname, item) ? 'page' : undefined}
            ref={(node) => { linkRefs.current[index] = node; }}
            className="site-nav-link px-3 xl:px-4" style={{ '--nav-accent': item.color } as CSSProperties}>
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <Button type="button" variant="ghost" size="icon" aria-label="打开星伴"
          onClick={() => openChat()}><MessageSquare /></Button>
        <Button asChild variant="ghost" size="icon" aria-label="通知">
          <NavLink to="/app/notifications"><Bell /></NavLink></Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" aria-label="账号菜单" className="max-sm:w-10 max-sm:px-0">
              <User className="size-3.5" />
              <span className="hidden max-w-28 truncate sm:inline">{account?.nickname}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel className="wrap-anywhere">{account?.nickname}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate('/app/account')}>个人设置</DropdownMenuItem>
            {roles.includes('operator') || roles.includes('admin') ?
              <DropdownMenuItem onSelect={() => navigate('/app/admin')}>运营后台</DropdownMenuItem> : null}
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => {
                logout();
                navigate('/');
              }}
            >
              <LogOut className="size-3.5" />
              退出登录
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </SiteHeader>
  );
}

function MobileNav() {
  const { pathname } = useLocation();
  return (
    <nav
      className="site-mobile-nav fixed inset-x-0 bottom-0 z-40 grid grid-flow-col auto-cols-fr border-t border-line bg-card lg:hidden"
      aria-label="工作区导航"
    >
      {NAV.map((item) => {
        const Icon = item.icon;
        return <Link key={item.to} to={item.to} aria-current={navActive(pathname, item) ? 'page' : undefined}
          style={{ '--nav-accent': item.color } as CSSProperties}
          className="site-nav-link min-h-14 flex-col gap-0.5 px-0.5 text-xs">
          <Icon aria-hidden="true" className="size-5" />
          <span>{item.label}</span>
        </Link>;
      })}
    </nav>
  );
}

export function AppShell() {
  const { account } = useApp();
  const { profile } = useProfile();
  const location = useLocation();
  const navigate = useNavigate();
  const chatFullWidth = location.pathname.startsWith('/app/chat');
  function openChat() {
    navigate('/app/chat');
  }

  // 星伴页固定在视口内，禁止整页滚动；离开时还原。
  useEffect(() => {
    const root = document.documentElement;
    if (!chatFullWidth) return;
    root.classList.add('chat-locked');
    // 手机键盘可能只缩小可视视口，100dvh 仍包含键盘下方的区域。
    const viewport = window.visualViewport;
    function resetViewport() {
      root.classList.remove('chat-keyboard');
      root.style.removeProperty('--chat-visible-height');
      root.style.removeProperty('--chat-visible-top');
    }
    function fitKeyboard() {
      if (viewport && viewport.scale === 1 && window.innerHeight - viewport.height > 100) {
        root.classList.add('chat-keyboard');
        root.style.setProperty('--chat-visible-height', `${viewport.height}px`);
        root.style.setProperty('--chat-visible-top', `${viewport.offsetTop}px`);
      } else resetViewport();
    }
    fitKeyboard();
    viewport?.addEventListener('resize', fitKeyboard);
    viewport?.addEventListener('scroll', fitKeyboard);
    return () => {
      viewport?.removeEventListener('resize', fitKeyboard);
      viewport?.removeEventListener('scroll', fitKeyboard);
      resetViewport();
      root.classList.remove('chat-locked');
    };
  }, [chatFullWidth]);

  // 长页跳短页时浏览器保留旧 scrollY，标题会落在视口外；hash 跳转由目标页自己滚。
  // 必须在绘制前复位（useLayoutEffect），否则会先看到新页的下半屏再跳回顶部，看起来就是「闪」。
  useLayoutEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  if (!account) return <Navigate to="/auth" replace />;
  if (!profile) return <Navigate to="/onboarding" replace />;

  return (
    <CandidatesProvider key={account.id}>
      <AgentChatProvider>
        <SiteCanvas>
          <TopNav openChat={openChat} />
          <main className={cn('site-main workspace-main', chatFullWidth ? 'chat-bleed' : 'site-width')}>
            <div key={location.pathname}>
              <Outlet context={{ openChat } satisfies WorkspaceOutlet} />
            </div>
          </main>
          <MobileNav />
        </SiteCanvas>
      </AgentChatProvider>
    </CandidatesProvider>
  );
}
