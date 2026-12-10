import { useSyncExternalStore } from 'react';
import type { PlanetStyle } from './planet-look';

/**
 * 注册时调好的星球外观存在本机（后端没有对应字段，不改接口）。
 * 按昵称小写作为键，同一昵称在本机的所有页面都显示同一颗星球。
 */
const KEY = 'hustorbit.planets';
const EMPTY: PlanetStyle = {};
const listeners = new Set<() => void>();
let cache: Record<string, PlanetStyle> | null = null;

function readAll(): Record<string, PlanetStyle> {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, PlanetStyle>;
  } catch {
    cache = {};
  }
  return cache;
}

export function savePlanetStyle(nickname: string, style: PlanetStyle) {
  const key = nickname.trim().toLowerCase();
  if (!key) return;
  cache = { ...readAll(), [key]: style };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* 隐私模式等写不进去时只保留内存 */
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** 只改星语，保留已有外观。 */
export function saveMotto(nickname: string, motto: string) {
  const key = nickname.trim().toLowerCase();
  if (!key) return;
  savePlanetStyle(nickname, { ...(readAll()[key] ?? {}), motto: motto.trim() });
}

export function usePlanetStyle(nickname: string): PlanetStyle {
  const key = nickname.trim().toLowerCase();
  return useSyncExternalStore(subscribe, () => (key ? readAll()[key] ?? EMPTY : EMPTY), () => EMPTY);
}
