/** 插画专用玫红：只做颜色事件，不进 :root，不参与语义。 */
const ART_ROSE = '#C0446A';

/** 透视棋盘格：上窄下宽，向圆盘右上角收；中段向左微微鼓起。 */
const CHECKER = {
  cols: 6,
  rows: 5,
  topY: 470,
  bottomY: 570,
  topLeft: 372,
  topRight: 418,
  bottomLeft: 298,
  bottomRight: 422,
  bulgeLeft: -22,
  bulgeRight: -7,
};

function lerp(from: number, to: number, t: number) {
  return from + (to - from) * t;
}

const DOTS: { x: number; y: number; r: number; color: string; opacity?: number }[] = [
  { x: 356, y: 246, r: 52, color: 'var(--warning)' },
  { x: 500, y: 232, r: 18, color: 'var(--notice)' },
  { x: 560, y: 314, r: 44, color: 'var(--notice)' },
  { x: 452, y: 390, r: 22, color: 'var(--brand)' },
  { x: 348, y: 424, r: 40, color: 'var(--course)' },
  { x: 522, y: 430, r: 30, color: 'var(--academic)' },
  { x: 466, y: 470, r: 12, color: ART_ROSE },
  { x: 392, y: 342, r: 8, color: 'var(--notice)' },
  { x: 622, y: 464, r: 14, color: 'var(--warning)' },
  { x: 276, y: 318, r: 10, color: 'var(--academic)' },
];

import { useEffect, useRef } from 'react';

/**
 * 纸面色卡（Composition VIII 的逻辑）：一块暖白圆盘，几条钴蓝弧，
 * 彩色圆点装在盘里，两条细黑线穿过，右下角一块向左微鼓的透视棋盘格。
 * 纯 SVG，没有渐变、阴影、WebGL。
 */
export function KandinskyArt({ className, magnetic = false }: { className?: string; magnetic?: boolean }) {
  const svgRef = useRef<SVGSVGElement>(null);

  // 整幅插画当作一个整体：光标左右移动时，画面绕中心顺时针 / 逆时针转，最多 ±7.5°。
  // 只做旋转，不做单球位移；指针离开后回到 0°。
  useEffect(() => {
    if (!magnetic) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const svg = svgRef.current;
    if (!svg) return;

    const MAX_ANGLE = 7.5;
    let target = 0;
    let current = 0;
    let frame = 0;
    let running = false;

    const tick = () => {
      current += (target - current) * 0.12;
      if (Math.abs(target - current) < 0.01) {
        current = target;
      }
      svg.style.transform = current === 0 ? '' : `rotate(${current.toFixed(2)}deg)`;
      if (current !== target) {
        frame = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const start = () => {
      if (running) return;
      running = true;
      frame = requestAnimationFrame(tick);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const box = svg.getBoundingClientRect();
      if (!box.width) return;
      // 以画面中心为原点，横向偏移归一到 [-1, 1]，超出画面按边缘计
      const offset = ((event.clientX - (box.left + box.width / 2)) / (box.width / 2));
      target = Math.max(-1, Math.min(1, offset)) * MAX_ANGLE;
      start();
    };

    const onLeave = () => {
      target = 0;
      start();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('blur', onLeave);
    document.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('blur', onLeave);
      document.removeEventListener('pointerleave', onLeave);
      cancelAnimationFrame(frame);
      svg.style.transform = '';
    };
  }, [magnetic]);

  return (
    <svg ref={svgRef} viewBox="0 0 760 760" aria-hidden="true" className={className}>
      {/* 圆盘外的钴蓝弧 */}
      <circle
        cx="450"
        cy="360"
        r="244"
        fill="none"
        stroke="var(--brand)"
        strokeWidth="6"
        strokeDasharray="330 1204"
        transform="rotate(-48 450 360)"
      />
      <circle
        cx="450"
        cy="360"
        r="254"
        fill="none"
        stroke="var(--brand-deep)"
        strokeWidth="1.5"
        strokeDasharray="150 1446"
        transform="rotate(96 450 360)"
      />
      <circle
        cx="450"
        cy="360"
        r="232"
        fill="none"
        stroke="var(--warning)"
        strokeWidth="2"
        strokeDasharray="70 1388"
        transform="rotate(28 450 360)"
      />

      {/* 圆盘本体：暖白，不是纯白 */}
      <circle cx="450" cy="360" r="210" fill="var(--card)" stroke="var(--line-strong)" strokeWidth="1.5" />

      {/* 两条细黑线穿过画面 */}
      <line x1="258" y1="536" x2="656" y2="232" stroke="var(--ink)" strokeWidth="2" opacity="0.7" />
      <line x1="270" y1="250" x2="654" y2="494" stroke="var(--ink)" strokeWidth="2" opacity="0.7" />

      {DOTS.map((dot, index) => (
        <circle key={index} cx={dot.x} cy={dot.y} r={dot.r} fill={dot.color} opacity={dot.opacity ?? 0.95} />
      ))}

      {/* 透视棋盘格：上窄下宽，向圆盘右上角收，像一块斜放的地面 */}
      <g>
        {Array.from({ length: CHECKER.rows }, (_, row) => {
          const t0 = row / CHECKER.rows;
          const t1 = (row + 1) / CHECKER.rows;
          const e0 = t0 ** 1.6;
          const e1 = t1 ** 1.6;
          const bow0 = Math.sin(Math.PI * t0);
          const bow1 = Math.sin(Math.PI * t1);
          const y0 = lerp(CHECKER.topY, CHECKER.bottomY, e0);
          const y1 = lerp(CHECKER.topY, CHECKER.bottomY, e1);
          const left0 = lerp(CHECKER.topLeft, CHECKER.bottomLeft, e0) + CHECKER.bulgeLeft * bow0;
          const right0 = lerp(CHECKER.topRight, CHECKER.bottomRight, e0) + CHECKER.bulgeRight * bow0;
          const left1 = lerp(CHECKER.topLeft, CHECKER.bottomLeft, e1) + CHECKER.bulgeLeft * bow1;
          const right1 = lerp(CHECKER.topRight, CHECKER.bottomRight, e1) + CHECKER.bulgeRight * bow1;

          return Array.from({ length: CHECKER.cols }, (_, col) => {
            const u0 = col / CHECKER.cols;
            const u1 = (col + 1) / CHECKER.cols;
            const points = [
              `${lerp(left0, right0, u0)},${y0}`,
              `${lerp(left0, right0, u1)},${y0}`,
              `${lerp(left1, right1, u1)},${y1}`,
              `${lerp(left1, right1, u0)},${y1}`,
            ].join(' ');

            return (
              <polygon
                key={`${row}-${col}`}
                points={points}
                fill={(row + col) % 2 === 0 ? 'var(--ink)' : 'var(--paper)'}
              />
            );
          });
        }).flat()}
      </g>

      {/* 一个小三角落在盘外，提醒形状编码只留在插画层 */}
      <path d="M654 244 L666 266 L642 266 Z" fill="var(--brand)" />
    </svg>
  );
}
