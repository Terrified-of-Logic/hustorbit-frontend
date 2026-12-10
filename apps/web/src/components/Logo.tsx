import { cn } from 'cn';
import logoCream from '@/assets/logo-cream.svg';
import logoInk from '@/assets/logo-ink.svg';

/**
 * 官方 Hustorbit 标记：单色行星环。深色主题用奶油色，浅色主题用暖墨色，由 CSS 按主题切换。
 * inverse 参数保留以兼容旧调用。
 */
export function Logo({ className }: { inverse?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'flex items-center gap-3 text-[20px] font-semibold tracking-[-0.01em] text-ink',
        className,
      )}
    >
      <img src={logoCream} alt="" aria-hidden="true" className="logo-dark size-12 shrink-0" />
      <img src={logoInk} alt="" aria-hidden="true" className="logo-light size-12 shrink-0" />
      Hustorbit
    </span>
  );
}
