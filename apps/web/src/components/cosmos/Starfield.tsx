import { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  z: number;
  size: number;
  twinkle: number;
  speed: number;
}

/**
 * 全屏星空：三层视差星点 + 偶发流星，鼠标移动时整体轻微偏移。
 * 只用 2D canvas，页面不可见或开启“减少动效”时停止重绘。
 */
export function Starfield({ density = 1 }: { density?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let stars: Star[] = [];
    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    let offsetX = 0;
    let offsetY = 0;
    let meteor: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
    let nextMeteor = performance.now() + 3000;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.round(((width * height) / 5200) * density);
      stars = Array.from({ length: count }, () => {
        const z = Math.random();
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          z,
          size: 0.35 + z * 1.25,
          twinkle: Math.random() * Math.PI * 2,
          speed: 0.6 + Math.random() * 1.6,
        };
      });
    };

    const draw = (time: number) => {
      offsetX += (pointerX - offsetX) * 0.04;
      offsetY += (pointerY - offsetY) * 0.04;
      context.clearRect(0, 0, width, height);
      for (const star of stars) {
        const depth = 0.2 + star.z * 0.8;
        let x = star.x + offsetX * depth * 18;
        let y = star.y + offsetY * depth * 18 - (reduce ? 0 : (time * 0.0025 * depth) % height);
        x = ((x % width) + width) % width;
        y = ((y % height) + height) % height;
        const alpha = reduce ? 0.7 : 0.45 + 0.55 * Math.abs(Math.sin(star.twinkle + time * 0.001 * star.speed));
        context.globalAlpha = alpha * (0.35 + star.z * 0.65);
        context.fillStyle = star.z > 0.86 ? '#dfe4ff' : star.z > 0.6 ? '#c5ccff' : '#9aa4d6';
        context.beginPath();
        context.arc(x, y, star.size, 0, Math.PI * 2);
        context.fill();
        if (star.z > 0.93) {
          context.globalAlpha = alpha * 0.18;
          context.beginPath();
          context.arc(x, y, star.size * 4, 0, Math.PI * 2);
          context.fill();
        }
      }

      if (!reduce) {
        if (!meteor && time > nextMeteor) {
          meteor = { x: Math.random() * width * 0.8 + width * 0.2, y: Math.random() * height * 0.3, vx: -7, vy: 3.2, life: 1 };
        }
        if (meteor) {
          const tail = 16;
          const gradient = context.createLinearGradient(meteor.x, meteor.y, meteor.x - meteor.vx * tail, meteor.y - meteor.vy * tail);
          gradient.addColorStop(0, 'rgba(230, 236, 255, 0.95)');
          gradient.addColorStop(1, 'rgba(230, 236, 255, 0)');
          context.globalAlpha = meteor.life;
          context.strokeStyle = gradient;
          context.lineWidth = 1.4;
          context.beginPath();
          context.moveTo(meteor.x, meteor.y);
          context.lineTo(meteor.x - meteor.vx * tail, meteor.y - meteor.vy * tail);
          context.stroke();
          meteor.x += meteor.vx;
          meteor.y += meteor.vy;
          meteor.life -= 0.012;
          if (meteor.life <= 0 || meteor.x < -200 || meteor.y > height + 200) {
            meteor = null;
            nextMeteor = time + 6000 + Math.random() * 9000;
          }
        }
      }
      context.globalAlpha = 1;
    };

    const loop = (time: number) => {
      draw(time);
      frame = window.requestAnimationFrame(loop);
    };

    const start = () => {
      if (frame || reduce) return;
      frame = window.requestAnimationFrame(loop);
    };
    const stop = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
    };

    const onPointer = (event: PointerEvent) => {
      pointerX = (event.clientX / width - 0.5) * -1;
      pointerY = (event.clientY / height - 0.5) * -1;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    const onResize = () => {
      resize();
      if (reduce) draw(0);
    };

    resize();
    if (reduce) draw(0);
    else start();
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [density]);

  return (
    <div className="starfield" aria-hidden="true">
      <div className="starfield-nebula" />
      <canvas ref={canvasRef} />
    </div>
  );
}
