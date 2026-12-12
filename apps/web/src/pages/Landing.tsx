import { useLayoutEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, Navigate } from 'react-router';
import { useApp } from '@/app/store';
import { KandinskyArt } from '@/components/KandinskyArt';
import { Reveal } from '@/components/common';
import { LandingHero } from '@/components/LandingHero';
import { Button } from '@/components/ui/button';

function MiniTimeline({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 240 80" className="h-20 w-full" aria-hidden="true">
      <line x1="14" y1="30" x2="226" y2="30" stroke="var(--line-strong)" strokeWidth="1" />
      <line x1="14" y1="30" x2="184" y2="30" stroke={color} strokeWidth="2" />
      {[14, 70, 128, 184].map((x, index) => (
        <circle key={x} cx={x} cy="30" r={index === 3 ? 8 : 5} fill={index === 3 ? color : 'var(--card)'} stroke={color} strokeWidth="2" />
      ))}
      <circle cx="226" cy="30" r="4" fill="var(--line-strong)" />
      {[14, 70, 128, 184].map((x) => (
        <rect key={x} x={x - 14} y="52" width="28" height="4" fill="var(--line)" />
      ))}
    </svg>
  );
}

function MiniBars({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 240 80" className="h-20 w-full" aria-hidden="true">
      {[196, 132, 78].map((width, index) => (
        <g key={width} transform={`translate(0 ${index * 24})`}>
          <rect x="14" y="4" width="9" height="9" fill={color} opacity={1 - index * 0.25} />
          <rect x="32" y="6" width="194" height="5" fill="var(--line)" />
          <rect x="32" y="6" width={width} height="5" fill={color} opacity={1 - index * 0.25} />
        </g>
      ))}
    </svg>
  );
}

function MiniGauge({ color }: { color: string }) {
  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg viewBox="0 0 240 80" className="h-20 w-full" aria-hidden="true">
      <g transform="translate(44 38)">
        <circle r={radius} fill="none" stroke="var(--line)" strokeWidth="6" />
        <circle
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - 0.72)}
          transform="rotate(-90)"
        />
        <text textAnchor="middle" dominantBaseline="central" fill={color} fontSize="12" fontWeight="500">
          72
        </text>
      </g>
      <line x1="100" y1="26" x2="226" y2="26" stroke="var(--line)" strokeWidth="5" />
      <line x1="100" y1="26" x2="188" y2="26" stroke={color} strokeWidth="5" />
      <rect x="100" y="46" width="52" height="4" fill="var(--line)" />
      <rect x="170" y="46" width="56" height="4" fill="var(--line)" />
    </svg>
  );
}

const BLOCKS = [
  {
    title: '课程',
    question: '每门课对总加权拉动多少？',
    color: 'var(--course)',
    ink: 'var(--course-ink)',
    art: MiniBars,
    points: ['连接冰岩后列出全部课程', '每门课直达 1037wiki 对应页面', '按学分和提分空间安排复习'],
  },
  {
    title: '学业',
    question: '离目标还差多少分？',
    color: 'var(--academic)',
    ink: 'var(--academic-ink)',
    art: MiniGauge,
    points: ['培养方案学分构成和完成进度', '测算加权与目标的差距、分析学院推免细则', '拖动预期分数，实时看总加权怎么变'],
  },
  {
    title: '比赛',
    question: '这学期还能报名哪些比赛？',
    color: 'var(--competition)',
    ink: 'var(--competition-ink)',
    art: MiniTimeline,
    points: ['报名起止、要求、级别', '按时间查看备赛任务'],
  },
];

/**
 * 落地页隐藏系统滚动条，右侧只留一根 2px 的进度刻度。
 * 夜空段用奶油色，纸面段换回墨色，不抢首屏画面。
 */
function ScrollRail() {
  const railRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add('landing-scroll');

    let frame = 0;
    const update = () => {
      frame = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const y = Math.min(Math.max(window.scrollY, 0), Math.max(max, 0));
      const progress = max > 0 ? y / max : 0;

      thumbRef.current?.style.setProperty('--scroll-progress', Math.max(progress, 0.04).toFixed(4));

      // 刻度固定在视口中间，用首屏底边判断它当前压在夜空还是纸面上。
      const hero = document.querySelector<HTMLElement>('.trail-hero');
      const onNight = hero ? hero.getBoundingClientRect().bottom > window.innerHeight * 0.5 : false;
      railRef.current?.setAttribute('data-on-night', onNight ? 'true' : 'false');
    };
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);

    return () => {
      root.classList.remove('landing-scroll');
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('load', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={railRef} className="scroll-rail" data-on-night="true" aria-hidden="true">
      <span className="scroll-rail-track" />
      <span ref={thumbRef} className="scroll-rail-thumb" />
    </div>
  );
}

export function LandingPage() {
  const { account } = useApp();
  if (account) return <Navigate to="/app" replace />;

  return (
    <div className="canvas-grain min-h-screen bg-paper text-ink">
      <ScrollRail />
      <LandingHero />

      <main>
        <section id="blocks" className="mx-auto w-full max-w-[1200px] px-6 py-10 sm:py-20 lg:px-10 lg:py-28">
          <div className="border-b border-line pb-6">
            <h2 className="h2">学业与竞赛</h2>
          </div>

          <div className="mt-6 grid gap-x-8 gap-y-8 md:grid-cols-3">
            {BLOCKS.map((block, index) => {
              const Art = block.art;
              return (
                <Reveal key={block.title} delay={index * 0.08}>
                  <article className="flex h-full flex-col border-t-2 pt-5" style={{ borderColor: block.color }}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="kicker" style={{ color: block.ink }}>
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="meta-zh">{block.title}</span>
                    </div>
                    <h3 className="mt-3 text-[20px] leading-[28px] font-normal">{block.question}</h3>
                    <div className="mt-5 bg-card px-4 py-2">
                      <Art color={block.color} />
                    </div>
                    <ul className="mt-5 space-y-2">
                      {block.points.map((point) => (
                        <li key={point} className="flex gap-2 text-[14px] leading-[24px] text-ink-2">
                          <span aria-hidden className="mt-2 size-1.5 shrink-0" style={{ backgroundColor: block.color }} />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </section>

        <section id="trust" className="mx-auto grid w-full max-w-[1200px] gap-10 px-6 py-20 lg:grid-cols-[220px_1fr] lg:px-10 lg:py-24">
          <div>
            <h2 className="h2">数据来源</h2>
          </div>
          <ul className="divide-y divide-line border-y border-line text-sm leading-6">
            <li className="py-3">竞赛信息来自各学院通知。</li>
            <li className="py-3">课表来自冰岩开放平台，成绩由本人录入。</li>
            <li className="py-3">培养方案和推免细则按学院整理，以学院最新公告为准。</li>
          </ul>
        </section>

        <section className="canvas-grain relative overflow-hidden border-t border-line bg-paper-2">
          <KandinskyArt className="pointer-events-none absolute -right-52 -bottom-60 hidden w-[560px] opacity-55 lg:block" magnetic />
          <div className="relative mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-8 lg:px-10 lg:py-16">
            <div>
              <h2 className="h2">快速开始</h2>
            </div>
            <Button asChild size="lg" className="h-12 px-6">
              <Link to="/auth">
                登录 / 注册
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-6">
        <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-3 px-6 lg:px-10">
          <p className="meta-zh">
            Hustorbit · <Link to="/competitions" className="underline underline-offset-4">公开竞赛</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
