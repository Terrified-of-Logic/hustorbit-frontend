import { motion, useReducedMotion } from 'framer-motion';
import { cn } from 'cn';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from './theme';

/**
 * 玻璃胶囊开关（参考 prodclub.ai 的分段滑块）：
 * 太阳 / 月亮两格，滑块带弹性；点击时以按钮为圆心扩散切换整页主题。
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const reduce = useReducedMotion();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={theme === 'dark'}
      aria-label={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
      title={theme === 'dark' ? '浅色' : '深色'}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        toggle({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      }}
      className={cn('theme-toggle glass-track', className)}
      data-theme-state={theme}
    >
      <motion.span
        aria-hidden
        className="theme-toggle-thumb"
        animate={{ x: theme === 'light' ? 0 : 28 }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 32 }}
      />
      <span className="theme-toggle-icon" data-active={theme === 'light'}>
        <motion.span
          animate={reduce ? undefined : { rotate: theme === 'light' ? 0 : -90, scale: theme === 'light' ? 1 : 0.8 }}
          transition={{ type: 'spring', stiffness: 300, damping: 18 }}
          className="flex"
        >
          <Sun className="size-3.5" />
        </motion.span>
      </span>
      <span className="theme-toggle-icon" data-active={theme === 'dark'}>
        <motion.span
          animate={reduce ? undefined : { rotate: theme === 'dark' ? 0 : 40, scale: theme === 'dark' ? 1 : 0.8 }}
          transition={{ type: 'spring', stiffness: 300, damping: 18 }}
          className="flex"
        >
          <Moon className="size-3.5" />
        </motion.span>
      </span>
    </button>
  );
}
