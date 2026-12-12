import { useEffect, useRef, type CSSProperties } from 'react';
import { cn } from 'cn';
import { motion, useReducedMotion } from 'framer-motion';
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
  { to: '/app/competitions/joined', label: '比赛', icon: Trophy, color: 'var(--competition)', match: ['/app/competitions', '/app/teams'] },
];

function navActive(pathname: string, item: (typeof NAV)[number]) {
  const prefixes = item.match ?? [item.to];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

// 顶栏与子页的先后顺序，用来判断页面切换是「前进」还是「后退」。
const ROUTE_ORDER = [
  '/app/home', '/app/courses', '/app/academic', '/app/recommendation',
  '/app/competitions', '/app/teams', '/app/plan', '/app/chat',
  '/app/notifications', '/app/account', '/app/admin',
];

function routePosition(pathname: string) {
  const top = ROUTE_ORDER.find((route) => pathname === route || pathname.startsWith(`${route}/`)) ?? '';
  return {
    index: ROUTE_ORDER.indexOf(top),
    depth: pathname.split('/').filter(Boolean).length,
  };
}

export interface WorkspaceOutlet {
  openChat: () => void;
}

function TopNav({ openChat }: WorkspaceOutlet) {
  const { account, logout, roles } = useApp();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <SiteHeader>
      <nav aria-label="工作区" className="hidden min-w-0 items-center gap-1 lg:flex">
        {NAV.map((item) => (
          <Link key={item.to} to={item.to} aria-current={navActive(pathname, item) ? 'page' : undefined}
            className="site-nav-link px-3 xl:px-4" style={{ '--nav-accent': item.color } as CSSProperties}>
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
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
      className="site-mobile-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-card lg:hidden"
      aria-label="工作区导航"
    >
      {NAV.map((item) => {
        const Icon = item.icon;
        return <Link key={item.to} to={item.to} aria-current={navActive(pathname, item) ? 'page' : undefined}
          className="site-nav-link min-h-14 flex-col gap-0.5 px-0.5 text-xs">
          <Icon aria-hidden="true" className="size-4" />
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
  const reduce = useReducedMotion();
  // 左右平移的方向：先进/更深 = 从右进，后退/更浅 = 从左进。
  const lastRoute = useRef({ pathname: location.pathname, ...routePosition(location.pathname), direction: 1 });
  let direction = lastRoute.current.direction;
  if (lastRoute.current.pathname !== location.pathname) {
    const position = routePosition(location.pathname);
    direction = position.index > lastRoute.current.index ||
      (position.index === lastRoute.current.index && position.depth > lastRoute.current.depth) ? 1 : -1;
    lastRoute.current = { pathname: location.pathname, ...position, direction };
  }
  function openChat() {
    navigate('/app/chat');
  }

  // 星伴页固定在视口内，禁止整页滚动；离开时还原。
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('chat-locked', chatFullWidth);
    return () => { root.classList.remove('chat-locked'); };
  }, [chatFullWidth]);

  // 长页跳短页时浏览器保留旧 scrollY，标题会落在视口外；hash 跳转由目标页自己滚。
  useEffect(() => {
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
            {/* 页面切换：按 pathname 重挂载，只做淡入 + 8px 上移，不做 exit，避免旧内容闪烁；
                reduce 下从终态开始，不播动画。 */}
            <motion.div
              key={location.pathname}
              style={{ willChange: 'transform, opacity' }}
              initial={reduce ? false : { opacity: 0, x: direction * 32 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet context={{ openChat } satisfies WorkspaceOutlet} />
            </motion.div>
          </main>
          <MobileNav />
        </SiteCanvas>
      </AgentChatProvider>
    </CandidatesProvider>
  );
}
