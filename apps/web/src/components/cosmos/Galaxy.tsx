import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router';
import { Planet } from './Planet';
import { usePlanetDive } from './PlanetDive';
import { Satellite } from './Satellite';

export interface GalaxyNode {
  to: string;
  label: string;
  meta: string;
  color: string;
  /** 0–1，越大越靠外的轨道 */
  orbit: number;
  size: number;
  duration: number;
  /** 起始相位 0–1 */
  phase: number;
}

/**
 * 星系首页：中央是用户自己的星球，四颗模块行星沿各自轨道公转，
 * 个人 Agent 卫星在最近的轨道上环绕。悬停/聚焦时整个星系暂停，便于点击。
 */
export function Galaxy({ seed, name, nodes, onSatellite }: { seed: string; name: string; nodes: GalaxyNode[]; onSatellite?: () => void }) {
  const reduce = useReducedMotion();
  const dive = usePlanetDive();
  const hostRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(640);

  // 跟随容器宽度缩放，侧栏开合或窗口变化时星系都保持完整。
  useEffect(() => {
    const host = hostRef.current?.parentElement;
    if (!host) return;
    const update = () => setSize(Math.min(760, Math.max(300, host.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  const half = size / 2;
  const minRadius = half * 0.36;
  const maxRadius = half * 0.86;
  const scale = size / 760;
  const sunSize = Math.round(150 * Math.max(scale, 0.7));
  const satelliteRadius = sunSize / 2 + 26;

  return (
    <div ref={hostRef} className="galaxy" style={{ width: size, maxWidth: '100%' }}>
      {nodes.map((node, index) => {
        const radius = minRadius + (maxRadius - minRadius) * node.orbit;
        return (
          <motion.div
            key={`orbit-${node.to}`}
            className="galaxy-orbit"
            initial={reduce ? false : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.1 + index * 0.08, ease: [0.22, 1, 0.36, 1] }}
            style={{
              width: radius * 2,
              height: radius * 2,
              x: '-50%',
              y: '-50%',
              '--orbit-color': node.color,
              '--orbit-duration': `${node.duration}s`,
              '--orbit-from': `${node.phase * 360}deg`,
            } as CSSProperties}
          />
        );
      })}
      <div className="galaxy-orbit" style={{ width: satelliteRadius * 2, height: satelliteRadius * 2, borderStyle: 'dashed', '--orbit-color': 'rgba(110,242,255,0.6)', '--orbit-duration': '18s' } as CSSProperties} />

      <motion.div
        className="galaxy-sun"
        style={{ x: '-50%', y: '-50%' }}
        initial={reduce ? false : { opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <Planet size={sunSize} seed={seed} />
        <span className="galaxy-node-label">
          {name}
          <span className="galaxy-node-meta">我的星球</span>
        </span>
      </motion.div>

      {/* 个人 Agent 卫星 */}
      <div className="galaxy-carrier" style={{ '--orbit-duration': '18s', '--orbit-delay': '-4s', zIndex: 3 } as CSSProperties}>
        <div className="galaxy-arm" style={{ '--orbit-radius': `${satelliteRadius}px` } as CSSProperties}>
          <div className="galaxy-counter" style={{ '--orbit-duration': '18s', '--orbit-delay': '-4s' } as CSSProperties}>
            <button type="button" className="galaxy-node" onClick={onSatellite} aria-label="我的卫星：打开个人 Agent 对话">
              <Satellite size={30} float={false} active />
            </button>
          </div>
        </div>
      </div>

      {nodes.map((node, index) => {
        const radius = minRadius + (maxRadius - minRadius) * node.orbit;
        const delay = `${-node.phase * node.duration}s`;
        const vars = { '--orbit-duration': `${node.duration}s`, '--orbit-delay': delay } as CSSProperties;
        return (
          <div key={node.to} className="galaxy-carrier" style={{ ...vars, zIndex: 4 }}>
            <div className="galaxy-arm" style={{ '--orbit-radius': `${radius}px` } as CSSProperties}>
              <div className="galaxy-counter" style={vars}>
                <motion.div
                  initial={reduce ? false : { opacity: 0, scale: 0.3 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 160, damping: 18, delay: 0.35 + index * 0.1 }}
                >
                  <Link
                    to={node.to}
                    className="galaxy-node"
                    style={{ '--node-color': node.color } as CSSProperties}
                    onClick={(event) => {
                      if (!dive || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                      event.preventDefault();
                      const orb = event.currentTarget.querySelector('.planet-body')?.getBoundingClientRect();
                      if (!orb) return;
                      dive({ to: node.to, label: node.label, color: node.color, x: orb.left + orb.width / 2, y: orb.top + orb.height / 2, size: orb.width });
                    }}
                  >
                    <Planet size={Math.round(node.size * Math.max(scale, 0.75))} seed={node.label} color={node.color} showMoons={false} spin={24 + index * 6} />
                    <span className="galaxy-node-label">
                      {node.label}
                      <span className="galaxy-node-meta">{node.meta}</span>
                    </span>
                  </Link>
                </motion.div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
