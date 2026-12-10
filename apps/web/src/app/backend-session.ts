import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, describeError, request, type Account, type AIConsent, type Binding, type ApiRequest, type Me, type ProfileInput, type ProfileRecord } from './api';

const TOKEN_KEY = 'hustorbit.token';
type Session = { token: string; me: Me };
type Startup = { status: 'ready' | 'loading' | 'error'; error?: string };

function savedToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

function persistToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* The current session can still be used. */ }
}

export function useBackendSession() {
  const [initialToken] = useState(savedToken);
  const token = useRef(initialToken);
  const [session, setSession] = useState<Session | null>(null);
  const [startup, setStartup] = useState<Startup>(() => ({ status: token.current ? 'loading' : 'ready' }));
  const mutationToken = useRef<string | null>(null);
  const consentToken = useRef<string | null>(null);
  const [profileBusy, setProfileBusy] = useState(false);

  /** 只清本地状态。用于 401 等 token 已失效的场景，不必再通知后端。 */
  const clearSession = useCallback(() => {
    token.current = null;
    persistToken(null);
    setSession(null);
    setStartup({ status: 'ready' });
    setProfileBusy(false);
  }, []);

  /** 用户主动退出：先让后端作废这个 token，再清本地。请求失败也照常退出。 */
  const logout = useCallback(() => {
    const current = token.current;
    if (current) void request<void>('/auth/logout', { method: 'POST' }, current).catch(() => undefined);
    clearSession();
  }, [clearSession]);

  const restore = useCallback(async (signal?: AbortSignal) => {
    const current = token.current;
    if (!current) return;
    setStartup({ status: 'loading' });
    try {
      const me = await request<Me>('/me', { signal }, current);
      if (!signal?.aborted && token.current === current) {
        setSession({ token: current, me });
        setStartup({ status: 'ready' });
      }
    } catch (error) {
      if (signal?.aborted || token.current !== current) return;
      if (error instanceof ApiError && error.status === 401) clearSession();
      else setStartup({ status: 'error', error: describeError(error) });
    }
  }, [clearSession]);

  useEffect(() => {
    try { sessionStorage.removeItem('hustorbit.ai'); } catch { /* Storage may be disabled. */ }
    const controller = new AbortController();
    void restore(controller.signal);
    return () => controller.abort();
  }, [restore]);

  const authenticate = useCallback(async (mode: 'login' | 'register', nickname: string, password: string) => {
    const result = await request<{ token: string; account: Account }>(`/auth/${mode}`, { method: 'POST', body: { nickname, password } });
    const me = await request<Me>('/me', {}, result.token);
    token.current = result.token;
    persistToken(result.token);
    setSession({ token: result.token, me });
    setStartup({ status: 'ready' });
  }, []);

  const api: ApiRequest = useCallback(async <T,>(path: string, options?: Parameters<ApiRequest>[1]) => {
    const current = token.current;
    if (!current) throw new ApiError(401, 'AUTH_REQUIRED', '请先登录');
    try {
      const result = await request<T>(path, options, current);
      if (token.current !== current) throw new DOMException('Session changed', 'AbortError');
      return result;
    } catch (error) {
      if (error instanceof ApiError && token.current === current) {
        if (error.status === 401) clearSession();
        if (error.code === 'BINGYAN_KEY_EXPIRED') setSession((previous) => previous?.token === current
          ? { ...previous, me: { ...previous.me, binding: { ...previous.me.binding, status: 'expired' } } } : previous);
      }
      throw error;
    }
  }, [clearSession]);

  const writeProfile = useCallback(async (path: string, options: Parameters<ApiRequest>[1], wrapped = false) => {
    const current = token.current;
    if (current && mutationToken.current === current) throw new ApiError(409, '', '正在更新画像，请稍后重试');
    mutationToken.current = current;
    setProfileBusy(true);
    try {
      const profile = wrapped
        ? (await api<{ profile: ProfileRecord }>(path, options)).profile
        : await api<ProfileRecord>(path, options);
      setSession((previous) => previous?.token === current ? { ...previous, me: { ...previous.me, profile } } : previous);
      return profile;
    } finally {
      if (mutationToken.current === current) mutationToken.current = null;
      if (token.current === current) setProfileBusy(false);
    }
  }, [api]);

  const saveProfile = (patch: Partial<ProfileInput>) => {
    const { meta: _meta, ...stored } = session?.me.profile ?? {};
    return writeProfile('/profile', { method: 'PUT', body: { interests: [], improveCourses: [], ...stored, ...patch } });
  };

  const revertPreference = (field: string) => writeProfile(`/profile/fields/${encodeURIComponent(field)}/revert`, { method: 'POST' }, true);

  const confirmCandidate = (id: string) => writeProfile(`/profile/candidates/${encodeURIComponent(id)}/accept`, { method: 'POST' });

  const setAIConsent = async (patch: Partial<AIConsent>) => {
    const current = token.current;
    if (!session || session.token !== current) throw new ApiError(401, 'AUTH_REQUIRED', '请先登录');
    if (consentToken.current === current) throw new ApiError(409, '', '正在保存授权，请稍后重试');
    consentToken.current = current;
    try {
      // The endpoint replaces all context flags. Fetch current values before changing one.
      const existing = await api<AIConsent>('/ai/consent');
      const consent = await api<AIConsent>('/ai/consent', { method: 'PUT', body: { ...existing, ...patch } });
      setSession((previous) => previous?.token === current ? { ...previous, me: { ...previous.me, consent } } : previous);
    } finally {
      if (consentToken.current === current) consentToken.current = null;
    }
  };

  const updateBinding = useCallback(async (key?: string) => {
    const current = token.current;
    const binding = key === undefined
      ? (await api<void>('/bingyan/connect', { method: 'DELETE' }), { status: 'disconnected' } as const)
      : await api<Binding>('/bingyan/connect', { method: 'POST', body: { apiKey: key.trim() } });
    setSession((previous) => previous?.token === current ? { ...previous, me: { ...previous.me, binding } } : previous);
  }, [api]);

  const setPersonalization = async (enabled: boolean) => {
    const current = token.current;
    await api('/profile/personalization', { method: 'PUT', body: { enabled } });
    setSession((previous) => previous?.token === current ? { ...previous, me: { ...previous.me, personalization: enabled } } : previous);
  };

  /** 改密成功后后端会作废所有旧 token 并返回新 token，这里换上新的，当前设备保持登录。 */
  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const result = await api<{ token: string; account: Account }>('/auth/password', { method: 'PUT', body: { currentPassword, newPassword } });
    const previous = token.current;
    token.current = result.token;
    persistToken(result.token);
    setSession((session) => session?.token === previous ? { ...session, token: result.token } : session);
  }, [api]);

  return { setPersonalization, changePassword, updateBinding, revertPreference, session, startup, restore, authenticate, logout, api, saveProfile, confirmCandidate, setAIConsent, setExtractionConsent: (extractProfile: boolean) => setAIConsent({ extractProfile }), profileBusy };
}
