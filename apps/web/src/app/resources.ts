import { useCallback, useEffect, useState } from 'react';
import { describeError, type ApiRequest } from './api';

type State<T> = { key: string; data?: T; error?: string };

/**
 * 跨页面缓存：同一账号、同一接口的数据在组件重新挂载时先拿出来用，
 * 后台再静默刷新。避免来回切页时每次都是空态 + loading。
 */
const cache = new Map<string, { data: unknown; at: number }>();
const CACHE_LIMIT = 120;

function cacheKey(path: string, scope: string | null) {
  return JSON.stringify([path.split('?')[0], scope]);
}

function readCache<T>(path: string, scope: string | null): T | undefined {
  const hit = cache.get(cacheKey(path, scope));
  return hit ? hit.data as T : undefined;
}

function writeCache(path: string, scope: string | null, data: unknown) {
  const key = cacheKey(path, scope);
  if (cache.size >= CACHE_LIMIT && !cache.has(key)) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, 20);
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
    return cached === undefined ? undefined : { key: JSON.stringify([path, scope, 0]), data: cached as T };
  });
  const key = JSON.stringify([path, scope, revision]);
  const reload = useCallback(() => setRevision((current) => current + 1), []);

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    void fetch<T>(path, { signal: controller.signal }).then(
      (data) => {
        if (controller.signal.aborted) return;
        setState({ key, data });
        writeCache(path, scope, data);
      },
      (error: unknown) => { if (!controller.signal.aborted) setState({ key, error: describeError(error) }); },
    );
    return () => controller.abort();
  }, [fetch, path, key]);

  const current = state?.key === key ? state : undefined;
  // 之前 path 一变 data 就变 undefined，列表连同分页条一起消失，鼠标下的「下一页」凭空不见；
  // 现在换页期间保留旧数据，只用 stale 标记。
  const stale = !current && state?.key !== undefined && state.data !== undefined && sameResource(state.key, key) ? state.data : undefined;
  return { data: current?.data ?? stale, stale: stale !== undefined, error: current?.error, loading: path !== null && !current, reload };
}
