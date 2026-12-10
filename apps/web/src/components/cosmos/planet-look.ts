/** 由字符串稳定地生成一颗星球的外观：同一个昵称永远是同一颗星球。 */

function hash(input: string) {
  let value = 0x811c9dc5;
  for (const char of input) {
    value ^= char.codePointAt(0) ?? 0;
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

function random(seed: number) {
  let state = seed || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type PlanetTexture = 'gas' | 'rock' | 'ice';

/** 用户在注册时亲手调过的外观，未设置的项仍由昵称决定。 */
export interface PlanetStyle {
  hue?: number;
  ring?: boolean;
  moons?: number;
  texture?: PlanetTexture;
  /** 星语：座右铭或个人期许，只做展示，不影响外观。 */
  motto?: string;
}

export const MOTTO_MAX = 40;

export interface PlanetLook {
  hue: number;
  texture: PlanetTexture;
  light: string;
  base: string;
  dark: string;
  glow: string;
  band: string;
  ring: string | null;
  ringTilt: number;
  bands: { y: number; height: number; opacity: number }[];
  craters: { x: number; y: number; size: number; opacity: number }[];
  moons: { radius: number; size: number; duration: number; delay: number }[];
}

export const EMPTY_LOOK: PlanetLook = {
  hue: 228,
  texture: 'gas',
  light: 'hsl(228 30% 72%)',
  base: 'hsl(228 22% 42%)',
  dark: 'hsl(228 30% 12%)',
  glow: 'hsl(228 70% 70%)',
  band: 'hsl(228 30% 80%)',
  ring: null,
  ringTilt: -16,
  bands: [],
  craters: [],
  moons: [],
};

export function planetLook(seed: string, style: PlanetStyle = {}): PlanetLook {
  const trimmed = seed.trim();
  if (!trimmed) return EMPTY_LOOK;
  const next = random(hash(trimmed.toLowerCase()));
  // 先按固定顺序把随机数取完，用户改某一项时其余部分保持不变。
  const seedHue = Math.round(next() * 360);
  const shift = next() > 0.5 ? 28 : -28;
  const seedRing = next() > 0.42;
  const bandCount = 2 + Math.floor(next() * 3);
  const seedMoons = Math.floor(next() * 2.6);
  const ringHueOffset = 150 + Math.round(next() * 60);
  const ringTilt = -10 - Math.round(next() * 18);
  const bands = Array.from({ length: bandCount }, (_, index) => ({
    y: -48 + (index + 0.5) * (96 / bandCount) + (next() - 0.5) * 10,
    height: 5 + next() * 12,
    opacity: 0.12 + next() * 0.2,
  }));
  const craters = Array.from({ length: 7 }, () => ({
    x: 8 + next() * 84,
    y: 10 + next() * 80,
    size: 6 + next() * 16,
    opacity: 0.18 + next() * 0.22,
  }));
  const moonSeeds = Array.from({ length: 3 }, (_, index) => ({
    radius: 78 + index * 14 + next() * 8,
    size: 4 + next() * 4,
    duration: 9 + next() * 10,
    delay: -next() * 20,
  }));

  const hue = style.hue ?? seedHue;
  const texture = style.texture ?? 'gas';
  const ring = style.ring ?? seedRing;
  const moons = Math.max(0, Math.min(3, style.moons ?? seedMoons));
  const saturation = texture === 'ice' ? 38 : 62;
  const lightness = texture === 'ice' ? 70 : texture === 'rock' ? 48 : 56;

  return {
    hue,
    texture,
    light: `hsl(${hue + shift} ${texture === 'ice' ? 60 : 85}% ${texture === 'ice' ? 92 : 80}%)`,
    base: `hsl(${hue} ${saturation}% ${lightness}%)`,
    dark: `hsl(${hue - shift} ${texture === 'rock' ? 40 : 58}% ${texture === 'ice' ? 26 : 16}%)`,
    glow: `hsl(${hue} 90% 72%)`,
    band: `hsl(${hue + shift * 2} 70% ${texture === 'ice' ? 94 : 82}%)`,
    ring: ring ? `hsl(${hue + ringHueOffset} 70% 78%)` : null,
    ringTilt,
    bands,
    craters,
    moons: moonSeeds.slice(0, moons),
  };
}
