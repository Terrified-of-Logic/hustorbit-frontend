import { useCallback, useEffect, useRef, useState } from 'react';
import { describeError, type ApiRequest } from './api';

type State<T> = { key: string; data?: T; error?: string };
type CacheEntry = { data: unknown; at: number };

/**
 * 跨页面缓存：同一账号、同一接口的数据在组件重新挂载时先拿出来用。
 * 60 秒内算新鲜，直接复用不再请求；过期仍先展示，同时后台重新拉取并写回。
 * 避免来回切页时每次都是空态 + loading。
 */
const cache = new Map<string, CacheEntry>();
const CACHE_LIMIT = 120;
/** 60 秒内写过的数据算新鲜：挂载时直接用，不再重复请求；过期仍先展示，但一定重新拉取并写回。 */
const CACHE_TTL = 60_000;
/** 超上限时一次淘汰最久没写过的这么多条，避免每写一条都要重排整张表。 */
const EVICT_COUNT = 20;

function cacheKey(path: string, scope: string | null) {
  return JSON.stringify([path, scope]);
}

function readCache<T>(path: string, scope: string | null): { data: T; fresh: boolean } | undefined {
  const hit = cache.get(cacheKey(path, scope));
  // 没有条目，或条目里是 undefined（等于没缓存），都按未命中处理。
  if (!hit || hit.data === undefined) return undefined;
  return { data: hit.data as T, fresh: Date.now() - hit.at < CACHE_TTL };
}

function writeCache(path: string, scope: string | null, data: unknown) {
  // data 是 undefined 时不写：读出来会被当成未命中，还会白占一个名额。
  if (data === undefined) return;
  const key = cacheKey(path, scope);
  if (cache.size >= CACHE_LIMIT && !cache.has(key)) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, EVICT_COUNT);
    for (const [old] of oldest) cache.delete(old);
  }
  cache.set(key, { data, at: Date.now() });
}

/** 退出登录、切换账号时清空，避免串号。 */
export function clearResourceCache() {
  cache.clear();
}

/** 同一个资源（path 的查询串之前相同、scope 相同）换页或重载时，上一份数据仍然算数。 */
function sameResource(previousKey: string, nextKey: string) {
  try {
    const [previousPath, previousScope] = JSON.parse(previousKey) as [string | null, string | null];
    const [nextPath, nextScope] = JSON.parse(nextKey) as [string | null, string | null];
    return previousScope === nextScope && (previousPath ?? '').split('?')[0] === (nextPath ?? '').split('?')[0];
  } catch {
    return false;
  }
}

export function useResource<T>(fetch: ApiRequest, path: string | null, scope: string | null = null) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<State<T> | undefined>(() => {
    if (path === null) return undefined;
    const cached = readCache<T>(path, scope);
    return cached === undefined ? undefined : { key: JSON.stringify([path, scope, 0]), data: cached.data };
  });
  const key = JSON.stringify([path, scope, revision]);
  const reload = useCallback(() => setRevision((current) => current + 1), []);
  // 手动 reload() 过的组件不再走 TTL 跳过：换 path 时照旧重新请求，和没有 TTL 之前一致。
  const refresh = revision > 0;
  const pending = useRef<AbortController | null>(null);
  // A successful write returns the authoritative record. Don't let an older GET overwrite it.
  const update = useCallback((data: T) => {
    if (!path) return;
    pending.current?.abort();
    writeCache(path, scope, data);
    setState({ key, data });
  }, [key, path, scope]);

  useEffect(() => {
    if (path === null) return;
    const cached = readCache<T>(path, scope);
    // 60 秒内写过的缓存直接当结果用，不再请求；过期数据由下面的请求刷新并写回。
    if (cached?.fresh && !refresh) {
      setState((previous) => previous?.key === key ? previous : { key, data: cached.data });
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    void fetch<T>(path, { signal: controller.signal }).then(
      (data) => {
        if (controller.signal.aborted) return;
        setState({ key, data });
        writeCache(path, scope, data);
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setState({ key, error: describeError(error), data: cached?.data });
      },
    );
    return () => controller.abort();
  }, [fetch, path, scope, key, refresh]);

  const current = state?.key === key ? state : undefined;
  // 之前 path 一变 data 就变 undefined，列表连同分页条一起消失，鼠标下的「下一页」凭空不见；
  // 现在换页期间保留旧数据，只用 stale 标记。
  const stale = !current && state?.key !== undefined && state.data !== undefined && sameResource(state.key, key) ? state.data : undefined;
  return { data: current?.data ?? stale, stale: stale !== undefined, error: current?.error, loading: path !== null && !current, reload, update };
}
