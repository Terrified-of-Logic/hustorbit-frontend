import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { cn } from 'cn';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { AccentGlyph, type Accent } from './common';
import { DarkCirclesArt } from './DarkCirclesArt';

export function DashboardHero({ eyebrow, title, context, children, seed }: { eyebrow?: ReactNode; title: string; context?: string[]; children?: ReactNode; seed?: string }) {
  return (
    <header className="dashboard-hero">
      <DarkCirclesArt className="dashboard-hero-art" seed={seed} />
      {eyebrow ? <p className="dashboard-hero-eyebrow">{eyebrow}</p> : null}
      <div className="dashboard-hero-copy relative z-10 min-w-0">
        <h1>{title}</h1>
        {context?.length ? <p className="dashboard-hero-context">{context.map((item) => <span key={item}>{item}</span>)}</p> : null}
        {children ? <div className="mt-5 flex flex-wrap items-center gap-3">{children}</div> : null}
      </div>
    </header>
  );
}

export function DashboardMetric({ label, value, to, accent, square = false }: {
  label: string; value: ReactNode; to: string; accent: Accent; square?: boolean;
}) {
  return (
    <Link to={to} className={cn('dashboard-metric', square && 'dashboard-metric-square')} data-accent={accent}>
      <div className={cn('dashboard-metric-label flex items-center gap-2 font-medium', square ? 'text-base' : 'text-sm')}>
        <AccentGlyph accent={accent} /> {label}
        <ArrowUpRight aria-hidden className="ml-auto size-4 shrink-0 text-ink-2" />
      </div>
      <div className={cn('text-[30px] leading-tight font-medium tabular-nums', square ? 'mt-auto' : 'mt-2')}>{value}</div>
    </Link>
  );
}

export function DashboardPanel({ title, accent = 'brand', icon, action, children, className }: {
  title: string; accent?: Accent | 'home' | 'star'; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string;
}) {
  const plain = accent === 'home' || accent === 'star';
  return (
    <section className={cn('dashboard-panel', className)} data-accent={accent}>
      <header className="dashboard-panel-header">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          {icon ?? (plain ? null : <AccentGlyph accent={accent as Accent} />)}{title}
        </h2>
        {action}
      </header>
      <div className="dashboard-panel-body">{children}</div>
    </section>
  );
}

export function DashboardLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-brand-deep underline-offset-4 hover:underline">
    {children}<ArrowRight aria-hidden className="size-3.5" />
  </Link>;
}
