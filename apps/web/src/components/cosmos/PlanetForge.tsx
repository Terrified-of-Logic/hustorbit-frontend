import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from 'cn';
import { Dices } from 'lucide-react';
import { planetLook, type PlanetStyle, type PlanetTexture } from './planet-look';

const TEXTURES: { id: PlanetTexture; label: string; note: string }[] = [
  { id: 'gas', label: '气态', note: '流动的云带' },
  { id: 'rock', label: '岩石', note: '布满环形山' },
  { id: 'ice', label: '冰晶', note: '极地冰盖' },
];

const SWATCHES = [210, 250, 285, 320, 350, 15, 40, 140, 175];

/**
 * 注册第二步：塑造星球。地貌、色相、行星环和卫星数量都可以改，
 * 预览就是左侧那颗星球（由父组件把 value 传给 Planet）。
 */
export function PlanetForge({ seed, value, onChange }: { seed: string; value: PlanetStyle; onChange: (next: PlanetStyle) => void }) {
  const reduce = useReducedMotion();
  const base = useMemo(() => planetLook(seed), [seed]);
  const hue = value.hue ?? base.hue;
  const ring = value.ring ?? Boolean(base.ring);
  const moons = value.moons ?? base.moons.length;
  const texture = value.texture ?? 'gas';
  const set = (patch: PlanetStyle) => onChange({ hue, ring, moons, texture, ...patch });

  const shuffle = () =>
    set({
      hue: Math.round(Math.random() * 360),
      ring: Math.random() > 0.45,
      moons: Math.floor(Math.random() * 4),
      texture: TEXTURES[Math.floor(Math.random() * TEXTURES.length)].id,
    });

  return (
    <div className="space-y-6">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">地貌</legend>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="地貌">
          {TEXTURES.map((item) => {
            const active = texture === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => set({ texture: item.id })}
                className={cn(
                  'relative rounded-xl border px-3 py-2.5 text-left transition-colors duration-300',
                  active ? 'border-line-strong text-ink' : 'border-line text-ink-2 hover:border-line-strong hover:text-ink',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="forge-texture"
                    className="absolute inset-0 -z-0 rounded-xl bg-muted"
                    transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                  />
                ) : null}
                <span className="relative block text-sm font-medium">{item.label}</span>
                <span className="relative block text-xs text-ink-2">{item.note}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-2 flex w-full items-center justify-between text-sm font-medium">
          <span>主色</span>
          <span className="text-xs font-normal text-ink-2 tabular-nums">{hue}°</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-label={`色相 ${swatch}°`}
              aria-pressed={Math.abs(hue - swatch) < 6}
              onClick={() => set({ hue: swatch })}
              className="forge-swatch"
              style={{ background: `radial-gradient(circle at 35% 30%, hsl(${swatch} 85% 80%), hsl(${swatch} 62% 52%) 55%, hsl(${swatch} 58% 18%))` }}
            />
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={359}
          value={hue}
          aria-label="主色色相"
          onChange={(event) => set({ hue: Number(event.target.value) })}
          className="forge-hue"
        />
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={ring}
          onClick={() => set({ ring: !ring })}
          className={cn('forge-toggle', ring && 'is-on')}
        >
          <span className="text-sm font-medium">行星环</span>
          <span className="forge-toggle-track"><span className="forge-toggle-thumb" /></span>
        </button>
        <div className="forge-toggle">
          <span className="text-sm font-medium">卫星</span>
          <span className="flex items-center gap-1" role="radiogroup" aria-label="卫星数量">
            {[0, 1, 2, 3].map((count) => (
              <button
                key={count}
                type="button"
                role="radio"
                aria-checked={moons === count}
                onClick={() => set({ moons: count })}
                className={cn('forge-count', moons === count && 'is-on')}
              >
                {count}
              </button>
            ))}
          </span>
        </div>
      </div>

      <button type="button" onClick={shuffle} className="flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
        <Dices className="size-4" />
        随机一颗
      </button>
    </div>
  );
}
