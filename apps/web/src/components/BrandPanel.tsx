import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router';
import { KandinskyArt } from '@/components/KandinskyArt';
import { Logo } from '@/components/Logo';

/** 登录左侧的品牌面板：亮纸 + 康定斯基构成，小屏隐藏。logoTo 给了就让 Logo 可以点回首页。 */
export function BrandPanel({ logoTo, magnetic = false }: { logoTo?: string; magnetic?: boolean }) {
  const reduce = useReducedMotion();

  return (
    <div className="canvas-grain relative hidden overflow-hidden border-r border-line bg-paper p-12 lg:flex lg:flex-col lg:justify-between">
      <KandinskyArt className="pointer-events-none absolute -right-28 -bottom-28 w-[620px] opacity-80" magnetic={magnetic} />
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10"
      >
        {logoTo ? (
          <Link to={logoTo} aria-label="回到首页" className="inline-flex focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink">
            <Logo />
          </Link>
        ) : (
          <Logo />
        )}
      </motion.div>
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 max-w-md space-y-4"
      >
        <div className="kicker text-brand-deep">HUSTORBIT / YOUR ORBIT</div>
        <h2 className="h2">
          个人学业的
          <br />
          个性化分析平台
        </h2>
        <p className="body-text text-ink-2">从一份画像推出你的课程、学业、比赛</p>
        <ul className="grid gap-2 border-t border-line-strong pt-4">
          {[
            { label: '课程', note: '哪门拉动加权', color: 'var(--course)' },
            { label: '学业', note: '离目标差多少', color: 'var(--academic)' },
            { label: '比赛', note: '还能报哪些', color: 'var(--competition)' },
          ].map((item) => (
            <li key={item.label} className="flex items-center gap-3">
              <span aria-hidden className="size-2" style={{ backgroundColor: item.color }} />
              <span className="text-[14px] leading-[24px] font-medium">{item.label}</span>
              <span className="meta-zh">{item.note}</span>
            </li>
          ))}
        </ul>
      </motion.div>
      {/* 占位：原来这里有一行脚注，删字后保留高度，避免整块内容被 justify-between 推到底部 */}
      <div aria-hidden className="meta-zh relative z-10">&nbsp;</div>
    </div>
  );
}
