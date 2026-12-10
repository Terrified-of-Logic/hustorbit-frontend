import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router';

interface Dive {
  to: string;
  label: string;
  color: string;
  x: number;
  y: number;
  size: number;
}

type DiveFn = (dive: Dive) => void;

const DiveContext = createContext<DiveFn | null>(null);

const EXPAND_MS = 560;

/**
 * 点击星系里的行星：行星从原位放大、吞没整个视口（带该行星的颜色），
 * 同时路由切换，新页面从行星中心“浮出”。
 */
export function PlanetDiveProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [dive, setDive] = useState<Dive | null>(null);
  const [phase, setPhase] = useState<'expand' | 'reveal'>('expand');
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  // 路由切换完成后进入“揭幕”阶段：整层遮罩微微放大并淡出，露出新页面。
  useEffect(() => {
    if (dive && location.pathname === dive.to.split('?')[0]) setPhase('reveal');
  }, [location.pathname, dive]);

  const start = useCallback<DiveFn>((next) => {
    if (timer.current !== null) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigate(next.to);
      return;
    }
    setPhase('expand');
    setDive(next);
    // 导航后清掉计时器句柄，允许下一次点击。
    window.setTimeout(() => { timer.current = null; }, EXPAND_MS + 700);
    timer.current = window.setTimeout(() => navigate(next.to), EXPAND_MS + 60);
  }, [navigate]);

  const cover = dive
    ? Math.hypot(Math.max(dive.x, window.innerWidth - dive.x), Math.max(dive.y, window.innerHeight - dive.y)) * 2 + 40
    : 0;

  return (
    <DiveContext.Provider value={start}>
      {children}
      {createPortal(<AnimatePresence>
        {dive ? (
          <motion.div
            key={dive.to}
            className="planet-dive"
            aria-hidden="true"
            initial={{ opacity: 1, scale: 1 }}
            animate={phase === 'reveal' ? { opacity: 0, scale: 1.06 } : { opacity: 1, scale: 1 }}
            transition={{ duration: phase === 'reveal' ? 0.55 : 0, ease: [0.22, 1, 0.36, 1] }}
            onAnimationComplete={() => {
              if (phase === 'reveal') setDive(null);
            }}
          >
            <motion.span
              className="planet-dive-orb"
              style={{ left: dive.x, top: dive.y, background: `radial-gradient(circle at 35% 30%, color-mix(in oklch, ${dive.color}, white 45%), ${dive.color} 45%, color-mix(in oklch, ${dive.color}, var(--paper) 55%))` }}
              initial={{ width: dive.size, height: dive.size, x: '-50%', y: '-50%' }}
              animate={{ width: cover, height: cover }}
              transition={{ duration: EXPAND_MS / 1000, ease: [0.7, 0, 0.2, 1] }}
            />
            <motion.span
              className="planet-dive-label"
              initial={{ opacity: 0, scale: 0.9, filter: 'blur(8px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              transition={{ delay: 0.22, duration: 0.3 }}
            >
              {dive.label}
            </motion.span>
          </motion.div>
        ) : null}
      </AnimatePresence>, document.body)}
    </DiveContext.Provider>
  );
}

export function usePlanetDive() {
  return useContext(DiveContext);
}
