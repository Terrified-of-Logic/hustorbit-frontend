import { useState } from 'react';
import { motion, LayoutGroup, useReducedMotion } from 'framer-motion';
import { cn } from 'cn';
import { LogOut } from 'lucide-react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { CandidatesProvider } from '@/app/ai-candidates';
import { useApp, useProfile } from '@/app/store';
import { ChatPanel } from '@/components/ChatPanel';
import { Logo } from '@/components/Logo';
import { Planet } from '@/components/cosmos/Planet';
import { Satellite } from '@/components/cosmos/Satellite';
import { Starfield } from '@/components/cosmos/Starfield';
import { ThemeToggle } from '@/components/cosmos/ThemeToggle';
import { PlanetDiveProvider } from '@/components/cosmos/PlanetDive';
import { ProfileBand } from '@/components/ProfileBand';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';

const NAV = [
  { to: '/app/home', label: '星系', color: 'var(--brand)' },
  { to: '/app/competitions', label: '比赛', color: 'var(--competition)' },
  { to: '/app/plan', label: '备战计划', color: 'var(--warning)' },
  { to: '/app/courses', label: '课程', color: 'var(--course)' },
  { to: '/app/academic', label: '学业', color: 'var(--academic)' },
  { to: '/app/teams', label: '组队', color: 'var(--team)' },
];

function TopNav({ onChat }: { onChat: () => void }) {
  const { account, logout } = useApp();
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-(--chrome) backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-[1480px] items-center gap-6 px-4 lg:px-6">
        <NavLink to="/">
          <Logo />
        </NavLink>
        <LayoutGroup>
          <nav aria-label="工作区" className="hidden items-center gap-0.5 rounded-full border border-line bg-muted p-1 lg:flex">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className="relative rounded-full px-3 py-1 text-[14px] leading-[20px] xl:px-3.5">
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 rounded-full border border-line-strong bg-[rgba(143,157,255,0.16)]"
                        style={{ boxShadow: `0 0 18px -6px ${item.color}` }}
                        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    ) : null}
                    <span className="relative flex items-center gap-1.5">
                      <span aria-hidden className="size-1.5 rounded-full transition-opacity" style={{ backgroundColor: item.color, opacity: isActive ? 1 : 0.45 }} />
                      <span className={cn('transition-colors', isActive ? 'text-ink' : 'text-ink-2 hover:text-ink')}>{item.label}</span>
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </LayoutGroup>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" size="icon" className="rounded-full xl:hidden" aria-label="呼叫我的卫星（打开对话）" onClick={onChat}>
            <Satellite size={24} float={false} />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 rounded-full pl-1.5">
                <Planet size={22} seed={account?.nickname ?? ''} showMoons={false} />
                <span className="hidden sm:inline">{account?.nickname}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuLabel>{account?.nickname}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => navigate('/app/account')}>账号设置</DropdownMenuItem>
              <DropdownMenuItem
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
      </div>
    </header>
  );
}

function MobileNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-(--chrome-strong) backdrop-blur-xl lg:hidden"
      aria-label="工作区导航"
    >
      {NAV.map((item) => (
        <NavLink key={item.to} to={item.to} className="flex min-h-14 flex-col items-center justify-center gap-1 py-2">
          {({ isActive }) => (
            <>
              <span
                aria-hidden
                className="size-1.5 rounded-full transition-all duration-300"
                style={{ backgroundColor: item.color, opacity: isActive ? 1 : 0.35, boxShadow: isActive ? `0 0 10px ${item.color}` : 'none', transform: isActive ? 'scale(1.5)' : 'scale(1)' }}
              />
              <span className={cn('text-[12px] leading-[16px]', isActive ? 'font-medium text-ink' : 'text-ink-2')}>
                {item.label}
              </span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export interface ShellContext {
  openChat: () => void;
}

export function AppShell() {
  const { account } = useApp();
  const { profile } = useProfile();
  const location = useLocation();
  const reduce = useReducedMotion();
  const [chatOpen, setChatOpen] = useState(false);
  // 呼叫卫星：大屏上对话栏常驻，直接聚焦输入框；小屏打开侧滑面板。
  const openChat = () => {
    if (window.matchMedia('(min-width: 1280px)').matches) {
      document.querySelector<HTMLTextAreaElement>('aside textarea[aria-label="对话消息"]')?.focus();
    } else {
      setChatOpen(true);
    }
  };

  if (!account) return <Navigate to="/auth" replace />;
  if (!profile) return <Navigate to="/onboarding" replace />;

  return (
    <CandidatesProvider key={account.id}>
      <PlanetDiveProvider>
      <div className="relative min-h-screen">
        <Starfield density={0.7} />
        <div className="relative z-10">
        <TopNav onChat={() => setChatOpen(true)} />
        <ProfileBand />
        <div className="mx-auto flex w-full max-w-[1480px] items-start gap-6 px-4 py-8 pb-24 lg:px-6 lg:pb-8">
          <main className="min-w-0 flex-1 space-y-8">
            <motion.div
              key={location.pathname}
              initial={reduce ? false : { opacity: 0, y: 14, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet context={{ openChat } satisfies ShellContext} />
            </motion.div>
          </main>
          <aside className="sticky top-20 hidden w-[360px] shrink-0 xl:block">
            <ChatPanel />
          </aside>
        </div>
        <Sheet open={chatOpen} onOpenChange={setChatOpen}>
          <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-[380px]">
            <SheetTitle className="sr-only">对话</SheetTitle>
            <SheetDescription className="sr-only">向 Hustorbit 助手提问</SheetDescription>
            <ChatPanel onOpenSettings={() => setChatOpen(false)} />
          </SheetContent>
        </Sheet>
        <MobileNav />
        </div>
      </div>
      </PlanetDiveProvider>
    </CandidatesProvider>
  );
}
