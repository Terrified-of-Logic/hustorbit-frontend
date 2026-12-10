import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { createPortal } from 'react-dom';

const KEY = 'hustorbit.warp';
const DURATION = 1500;

/** 登录或注册成功时调用：下一次进入星系时播放一次跃迁。 */
export function requestWarp() {
  try {
    sessionStorage.setItem(KEY, '1');
  } catch {
    /* ignore */
  }
}

function pendingWarp() {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

function clearWarp() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/**
 * 进入星系的跃迁：星点从中心向外拉成光线并加速，结尾一道白光，
 * 然后淡出露出星系。只在登录/注册后的第一次进入时播放，可点击跳过。
 */
export function WarpIntro({ title, subtitle }: { title: string; subtitle?: string }) {
  // 初始化只读取标记（保持纯函数，StrictMode 下会调用两次），清除放到 effect 里。
  const [active, setActive] = useState(
    () => typeof window !== 'undefined' && pendingWarp() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => clearWarp(), []);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const light = document.documentElement.dataset.theme === 'light';
    const centerX = width / 2;
    const centerY = height / 2;
    const stars = Array.from({ length: 420 }, () => ({
      x: (Math.random() - 0.5) * width,
      y: (Math.random() - 0.5) * height,
      z: Math.random() * width,
    }));
    let frame = 0;
    let start = 0;
    let previousZ = new Map<number, number>();

    const loop = (time: number) => {
      if (!start) start = time;
      const progress = Math.min((time - start) / DURATION, 1);
      // 先慢后快再收住：ease-in 到 0.75 后减速
      const speed = progress < 0.75 ? 4 + Math.pow(progress / 0.75, 3) * 70 : 74 * (1 - (progress - 0.75) / 0.25) + 4;
      context.fillStyle = light ? 'rgba(244, 245, 244, 0.35)' : 'rgba(3, 5, 12, 0.35)';
      context.fillRect(0, 0, width, height);
      const nextZ = new Map<number, number>();
      stars.forEach((star, index) => {
        const oldZ = previousZ.get(index) ?? star.z;
        star.z -= speed;
        if (star.z <= 1) {
          star.x = (Math.random() - 0.5) * width;
          star.y = (Math.random() - 0.5) * height;
          star.z = width;
          nextZ.set(index, star.z);
          return;
        }
        nextZ.set(index, star.z);
        const scale = width / 2;
        const sx = centerX + (star.x / star.z) * scale;
        const sy = centerY + (star.y / star.z) * scale;
        const px = centerX + (star.x / oldZ) * scale;
        const py = centerY + (star.y / oldZ) * scale;
        const brightness = 1 - star.z / width;
        context.strokeStyle = light ? `rgba(20, 22, 30, ${brightness})` : `rgba(${200 + brightness * 55}, ${210 + brightness * 45}, 255, ${brightness})`;
        context.lineWidth = Math.max(0.5, brightness * 2.4);
        context.beginPath();
        context.moveTo(px, py);
        context.lineTo(sx, sy);
        context.stroke();
      });
      previousZ = nextZ;
      if (progress < 1) frame = window.requestAnimationFrame(loop);
      else setActive(false);
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
  }, [active]);

  // 挂到 body 上：页面切换动画的 filter 会让 fixed 定位只覆盖内容栏。
  return createPortal(
    <AnimatePresence>
      {active ? (
        <motion.div
          key="warp"
          className="warp-intro"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.08, filter: 'blur(8px)' }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => setActive(false)}
          role="status"
          aria-live="polite"
        >
          <canvas ref={canvasRef} />
          <motion.span
            className="warp-flash"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0, 0.9, 0] }}
            transition={{ duration: DURATION / 1000, times: [0, 0.7, 0.86, 1] }}
          />
          <motion.div
            className="warp-caption"
            initial={{ opacity: 0, y: 10, letterSpacing: '0.4em' }}
            animate={{ opacity: [0, 1, 1, 0], y: 0, letterSpacing: '0.12em' }}
            transition={{ duration: DURATION / 1000, times: [0, 0.25, 0.7, 0.9] }}
          >
            <div className="kicker">ENTERING ORBIT</div>
            <div className="warp-title">{title}</div>
            {subtitle ? <div className="warp-subtitle">{subtitle}</div> : null}
          </motion.div>
          <span className="warp-skip">点击跳过</span>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
