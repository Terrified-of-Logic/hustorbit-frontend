import { useMemo, type CSSProperties } from 'react';
import { cn } from 'cn';
import { planetLook, type PlanetLook, type PlanetStyle } from './planet-look';
import { usePlanetStyle } from './planet-style';

type PlanetProps = {
  size: number;
  className?: string;
  /** 由昵称生成外观；传 look 时忽略。 */
  seed?: string;
  /** 显式指定的外观参数；不传时读取该昵称在本机保存的设置。 */
  style?: PlanetStyle;
  look?: PlanetLook;
  /** 固定主色（模块行星用），覆盖 seed 的色相。 */
  color?: string;
  showMoons?: boolean;
  spin?: number;
};

/** 纯 CSS 星球：径向渐变球体 + 缓慢自转的地表 + 可选行星环和卫星。 */
export function Planet({ size, className, seed = '', style, look, color, showMoons = true, spin = 40 }: PlanetProps) {
  const saved = usePlanetStyle(color || style ? '' : seed);
  const effective = style ?? saved;
  const generated = useMemo(() => look ?? planetLook(seed, effective), [look, seed, effective]);
  const vars = {
    width: size,
    height: size,
    '--planet-light': color ? `color-mix(in oklch, ${color}, white 55%)` : generated.light,
    '--planet-base': color ?? generated.base,
    '--planet-dark': color ? `color-mix(in oklch, ${color}, #02030a 78%)` : generated.dark,
    '--planet-glow': color ?? generated.glow,
    '--planet-band': color ? `color-mix(in oklch, ${color}, white 70%)` : generated.band,
    '--planet-ring': generated.ring ?? 'transparent',
    '--planet-tilt': `${generated.ringTilt}deg`,
    '--planet-spin': `${spin}s`,
  } as CSSProperties;
  const texture = color ? 'gas' : generated.texture;

  return (
    <div className={cn('planet', className)} style={vars} data-texture={texture} aria-hidden="true">
      <div className="planet-glow" />
      {generated.ring ? <div className="planet-ring planet-ring-back" /> : null}
      <div className="planet-body">
        <div className="planet-surface">
          {[0, 1].map((half) => (
            <div key={half} className="planet-surface-half" style={{ left: `${half * 50}%` }}>
              {texture === 'rock'
                ? generated.craters.map((crater, index) => (
                    <span
                      key={index}
                      className="planet-crater"
                      style={{
                        left: `${crater.x}%`,
                        top: `${crater.y}%`,
                        width: `${crater.size}%`,
                        height: `${crater.size}%`,
                        opacity: crater.opacity,
                      }}
                    />
                  ))
                : generated.bands.map((band, index) => (
                    <span
                      key={index}
                      className="planet-band"
                      style={{ top: `calc(50% + ${band.y}%)`, height: `${band.height}%`, opacity: band.opacity }}
                    />
                  ))}
            </div>
          ))}
        </div>
        {texture === 'ice' ? <div className="planet-ice" /> : null}
        <div className="planet-terminator" />
      </div>
      {generated.ring ? <div className="planet-ring planet-ring-front" /> : null}
      {showMoons
        ? generated.moons.map((moon, index) => {
            const diameter = (size * moon.radius) / 50;
            return (
              <div
                key={index}
                className="planet-moon-orbit"
                style={{ width: diameter, height: diameter, '--moon-duration': `${moon.duration}s`, '--moon-delay': `${moon.delay}s` } as CSSProperties}
              >
                <span className="planet-moon" style={{ width: moon.size, height: moon.size }} />
              </div>
            );
          })
        : null}
    </div>
  );
}
