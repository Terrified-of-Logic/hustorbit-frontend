import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { cn } from 'cn';
import { AlertTriangle, ChevronDown, Info, XCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { shortDate } from '@/lib/format';

export type Accent = 'brand' | 'competition' | 'course' | 'academic';

const ACCENT_VAR: Record<Accent, string> = {
  brand: 'var(--brand)',
  competition: 'var(--competition)',
  course: 'var(--course)',
  academic: 'var(--academic)',
};

/** 页面级色边：组队并入比赛后沿用比赛色，通知才用朱红。 */
type PageAccent = Accent | 'team' | 'star' | 'notice' | 'brown';

const PAGE_ACCENT_VAR: Record<PageAccent, string> = {
  ...ACCENT_VAR,
  team: 'var(--competition)',
  star: 'var(--warning)',
  notice: 'var(--notice)',
  // 康定斯基画作里的棕，给不属于任何模块的页面（个人设置）用
  brown: '#96683A',
};

/** 形状跟着语义走：比赛三角、课程方、学业圆。 */
export function AccentGlyph({ accent }: { accent: Accent }) {
  const color = ACCENT_VAR[accent];
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
      {accent === 'competition' ? <path d="M5 0.5 L9.5 9.5 L0.5 9.5 Z" fill={color} /> : null}
      {accent === 'course' ? <rect x="0.5" y="0.5" width="9" height="9" fill={color} /> : null}
      {accent === 'academic' || accent === 'brand' ? <circle cx="5" cy="5" r="4.5" fill={color} /> : null}
    </svg>
  );
}

/** 入场：淡入上移，只播一次；reduced motion 下不动。挂载即播，不依赖滚动观察。 */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** 数字变化时滚动过去：滑块拖动时总加权跟着滚。 */
export function AnimatedNumber({ value, digits = 1, className }: { value: number; digits?: number; className?: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const previous = useRef(0);

  useEffect(() => {
    const from = previous.current;
    const to = value;
    previous.current = to;
    if (reduce || from === to) {
      setShown(to);
      return;
    }
    const controls = animate(from, to, {
      duration: 0.4,
      ease: [0.2, 0, 0.38, 0.9],
      onUpdate: (current) => setShown(current),
    });
    return () => controls.stop();
  }, [value, reduce]);

  return <span className={cn('tabular-nums', className)}>{shown.toFixed(digits)}</span>;
}

export function PageHeader({
  title,
  description,
  kicker,
  actions,
  accent,
}: {
  title: string;
  description?: string;
  kicker?: string;
  actions?: ReactNode;
  accent?: PageAccent;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
      <div className="flex min-w-0 items-stretch gap-3">
        {accent ? <span aria-hidden className="w-1.5 shrink-0" style={{ backgroundColor: PAGE_ACCENT_VAR[accent] }} /> : null}
        <div className="min-w-0 space-y-1">
          {kicker ? <div className="meta-zh">{kicker}</div> : null}
          <h1 className="h2">{title}</h1>
          {description ? <p className="body-text max-w-2xl text-ink-2">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function DisclosureSummary({ children, className, ...props }: ComponentProps<'summary'>) {
  return (
    <summary className={cn('disclosure-summary text-sm', className)} {...props}>
      <span className="min-w-0 flex-1 wrap-anywhere">{children}</span>
      <ChevronDown aria-hidden="true" className="disclosure-chevron size-4 shrink-0 text-ink-2" />
    </summary>
  );
}

export function SectionCard({
  title,
  titleClassName,
  titleStyle,
  description,
  descriptionClassName,
  headerClassName,
  actions,
  children,
  className,
  contentClassName,
  accent,
}: {
  title: string;
  titleClassName?: string;
  titleStyle?: CSSProperties;
  description?: string;
  descriptionClassName?: string;
  headerClassName?: string;
  actions?: ReactNode;
  /** 传了就画一个小形状，颜色和形状都跟着模块走。 */
  accent?: Accent;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <Card className={className} style={accent ? { borderTop: `2px solid ${ACCENT_VAR[accent]}` } : undefined}>
      <CardHeader className={headerClassName}>
        <CardTitle style={titleStyle} className={cn('flex items-center gap-2 text-xl leading-7', titleClassName)}>
          {accent ? <AccentGlyph accent={accent} /> : null}
          {title}
        </CardTitle>
        {description ? <CardDescription className={cn('body-text text-ink-2', descriptionClassName)}>{description}</CardDescription> : null}
        {actions ? <CardAction>{actions}</CardAction> : null}
      </CardHeader>
      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  );
}

export function Metric({
  label,
  value,
  hint,
  tone = 'default',
  className,
}: {
  className?: string;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'default' | 'positive' | 'negative';
}) {
  return (
    <div className={cn('min-w-0 space-y-1.5', className)}>
      <div className="meta-zh">{label}</div>
      <div
        className={cn(
          'text-[30px] leading-9 font-normal tabular sm:text-[40px] sm:leading-[44px]',
          tone === 'positive' && 'text-success-ink',
          tone === 'negative' && 'text-destructive-ink',
        )}
      >
        {value}
      </div>
      {hint ? <div className="meta-zh">{hint}</div> : null}
    </div>
  );
}

/** 0 到 100 的环形分：适合度、完成进度都用它。 */
export function ScoreRing({
  value,
  size = 56,
  stroke = 4,
  accent = 'brand',
  label,
  valueFontSize,
  suffix = '',
}: {
  value: number;
  size?: number;
  stroke?: number;
  accent?: Accent;
  label?: string;
  valueFontSize?: number;
  suffix?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, value));
  const center = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" role="img" aria-label={label ?? `${Math.round(clamped)}`}>
      <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--line)" strokeWidth={stroke} />
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={ACCENT_VAR[accent]}
        strokeWidth={stroke}
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - clamped / 100)}
        transform={`rotate(-90 ${center} ${center})`}
        className="transition-[stroke-dashoffset] duration-500"
      />
      <text
        x={center}
        y={center}
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-foreground font-normal tabular"
        fontSize={valueFontSize ?? Math.round(size * 0.3)}
      >
        {Math.round(clamped)}{suffix}
      </text>
    </svg>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 border border-dashed border-line bg-card px-4 py-8 text-center">
      <div className="text-base font-medium">{title}</div>
      {description ? <div className="max-w-md text-sm text-muted-foreground">{description}</div> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function StateBanner({
  kind,
  title,
  description,
  action,
}: {
  kind: 'info' | 'warning' | 'error';
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  const Icon = kind === 'error' ? XCircle : kind === 'warning' ? AlertTriangle : Info;
  return (
    <Alert
      variant={kind === 'error' ? 'destructive' : 'default'}
      className={cn(kind === 'warning' && 'border-l-4 border-warning bg-warning-soft text-ink')}
    >
      <Icon className="size-4" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        {description}
        {action ? <div className="mt-2">{action}</div> : null}
      </AlertDescription>
    </Alert>
  );
}

/** 数据截至日期和收录量，任何展示竞赛数据的页面都要带上。 */
export function DataFreshness({ crawledAt, total }: { crawledAt: string; total: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="meta-zh tabular">数据截至 {shortDate(crawledAt)}</span>
      <span className="meta-zh tabular">共 {total} 场</span>
    </div>
  );
}

/** 破坏性操作统一走这里：一定先确认，再执行。 */
export function ConfirmDialog({ open, title, description, confirmLabel = '删除', busy = false, onConfirm, onCancel }: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !busy) onCancel(); }}>
      <DialogContent className="max-w-sm" showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel} disabled={busy}>取消</Button>
          <Button variant="destructive" onClick={onConfirm} disabled={busy}>{confirmLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
