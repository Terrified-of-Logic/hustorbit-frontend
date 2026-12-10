import { useEffect, useRef } from 'react';

const INTERACTIVE = 'a, button, [role="button"], [role="switch"], [role="radio"], [role="tab"], summary, label, select, input[type="range"], .galaxy-node';
const TEXT = 'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]';

/**
 * 自定义光标：中心亮点 + 带惯性的光环 + 星尘拖尾。
 * - 悬停可点击元素时光环放大并吸附；按下时收缩。
 * - 输入框内恢复系统文本光标。
 * - 触屏、减少动效时不启用。
 */
export function CosmicCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!finePointer || reduce || !dot || !ring || !canvas || !context) return;

    const root = document.documentElement;
    root.classList.add('cosmic-cursor-on');

    let x = -100;
    let y = -100;
    let ringX = x;
    let ringY = y;
    let ringSize = 34;
    let targetSize = 34;
    let visible = false;
    let pressed = false;
    let frame = 0;
    let lastSpawn = 0;
    const particles: { x: number; y: number; vx: number; vy: number; life: number; size: number }[] = [];

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * ratio);
      canvas.height = Math.round(window.innerHeight * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const dx = event.clientX - x;
      const dy = event.clientY - y;
      x = event.clientX;
      y = event.clientY;
      if (!visible) {
        visible = true;
        ringX = x;
        ringY = y;
        root.classList.add('cosmic-cursor-visible');
      }
      const now = performance.now();
      const speed = Math.hypot(dx, dy);
      if (speed > 2 && now - lastSpawn > 16) {
        lastSpawn = now;
        const count = Math.min(3, Math.ceil(speed / 14));
        for (let i = 0; i < count; i += 1) {
          particles.push({
            x: x - dx * Math.random(),
            y: y - dy * Math.random(),
            vx: (Math.random() - 0.5) * 0.6 - dx * 0.02,
            vy: (Math.random() - 0.5) * 0.6 - dy * 0.02,
            life: 1,
            size: 0.8 + Math.random() * 1.8,
          });
        }
        if (particles.length > 160) particles.splice(0, particles.length - 160);
      }
      const target = event.target as Element | null;
      const text = target?.closest(TEXT);
      const interactive = !text && target?.closest(INTERACTIVE);
      root.classList.toggle('cosmic-cursor-text', Boolean(text));
      targetSize = interactive ? 56 : 34;
      ring.dataset.hover = interactive ? 'true' : 'false';
    };

    const onLeave = () => {
      visible = false;
      root.classList.remove('cosmic-cursor-visible');
    };
    const onDown = () => {
      pressed = true;
      // 点击时迸出一圈星尘
      for (let i = 0; i < 14; i += 1) {
        const angle = (i / 14) * Math.PI * 2;
        particles.push({ x, y, vx: Math.cos(angle) * 2.4, vy: Math.sin(angle) * 2.4, life: 1, size: 1.2 + Math.random() * 1.4 });
      }
    };
    const onUp = () => {
      pressed = false;
    };

    const loop = () => {
      ringX += (x - ringX) * 0.18;
      ringY += (y - ringY) * 0.18;
      const size = pressed ? targetSize * 0.7 : targetSize;
      ringSize += (size - ringSize) * 0.2;
      dot.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${pressed ? 0.6 : 1})`;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      ring.style.width = `${ringSize}px`;
      ring.style.height = `${ringSize}px`;

      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const color = root.dataset.theme === 'light' ? '20, 20, 24' : '215, 222, 255';
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const particle = particles[i];
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vx *= 0.94;
        particle.vy *= 0.94;
        particle.life -= 0.028;
        if (particle.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        context.globalAlpha = particle.life * 0.85;
        context.fillStyle = `rgb(${color})`;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size * particle.life, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      frame = window.requestAnimationFrame(loop);
    };

    resize();
    frame = window.requestAnimationFrame(loop);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      root.classList.remove('cosmic-cursor-on', 'cosmic-cursor-visible', 'cosmic-cursor-text');
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="cosmic-cursor-trail" aria-hidden="true" />
      <div ref={ringRef} className="cosmic-cursor-ring" aria-hidden="true" />
      <div ref={dotRef} className="cosmic-cursor-dot" aria-hidden="true" />
    </>
  );
}
