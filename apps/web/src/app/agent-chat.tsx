import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useCandidates } from './ai-candidates';
import { describeError, type AgentAcademicContext, type AgentHistoryTurn, type ChatAnswer, type ChatSource, type ChatTurn } from './api';
import { useResource } from './resources';
import { readJson, removeJson, writeJson } from './storage';
import { useApp } from './store';
import { uid } from '@/lib/format';

interface Message extends Pick<ChatAnswer, 'scenarioDraft' | 'planDraft'> {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  question?: string;
  sources?: ChatSource[];
}

interface SavedTurn {
  messageId: string;
  message: string;
  reply: string;
  sources: ChatSource[];
}

type SessionUpdate = { type: 'updated'; sessionId: string } | { type: 'cleared'; sessionId?: string };

function validSession(value: unknown): string | null {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value) ? value : null;
}

function useConversation() {
  const { account, api, chatRevision } = useApp();
  const { refresh } = useCandidates();
  const location = useLocation();
  const navigate = useNavigate();
  const currentRoute = useRef(location);
  useLayoutEffect(() => { currentRoute.current = location; }, [location]);
  const recentKey = account ? `chat.recent:${account.id}` : null;
  const url = new URLSearchParams(location.search);
  const urlSession = location.pathname === '/app/chat' || url.get('chat') === '1' ? validSession(url.get('session')) : null;
  const [requested, setRequested] = useState(() => urlSession ?? (recentKey ? validSession(readJson(recentKey, null)) : null));
  const [sessionId, setSessionId] = useState(() => requested ?? uid());
  const currentSession = useRef(sessionId);
  const [savedRevision, setSavedRevision] = useState(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [history, setHistory] = useState<AgentHistoryTurn[]>([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState<ChatTurn | null>(null);
  const active = useRef<AbortController | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const restored = useResource<{ items: SavedTurn[] }>(api,
    requested && account ? `/ai/sessions/${encodeURIComponent(requested)}` : null, account?.id);
  const { reload } = restored;
  const restoredTurns = restored.data?.items ?? [];
  const canSend = !restored.loading && !restored.error && !pending && !clearing;

  const updateAddress = useCallback((id: string | null) => {
    const route = currentRoute.current;
    const params = new URLSearchParams(route.search);
    if (route.pathname !== '/app/chat' && params.get('chat') !== '1') return;
    if (validSession(params.get('session')) === id) return;
    if (id) params.set('session', id);
    else params.delete('session');
    navigate({ pathname: route.pathname, search: params.toString(), hash: route.hash }, { replace: true, preventScrollReset: true });
  }, [navigate]);

  const abort = useCallback(() => {
    const controller = active.current;
    active.current = null;
    controller?.abort();
  }, []);

  const selectSession = useCallback((id: string | null) => {
    abort();
    currentSession.current = id ?? uid();
    setRequested(id);
    setSessionId(currentSession.current);
    setMessages([]);
    setHistory([]);
    setInput('');
    setRetry(null);
    setError(null);
    setPending(false);
    setClearing(false);
  }, [abort]);

  const forgetSession = useCallback((id?: string) => {
    if (recentKey && (!id || readJson(recentKey, null) === id)) removeJson(recentKey);
  }, [recentKey]);

  const reset = useCallback(() => {
    forgetSession(currentSession.current);
    selectSession(null);
    updateAddress(null);
  }, [forgetSession, selectSession, updateAddress]);

  const sessionDeleted = useCallback((id: string) => {
    forgetSession(id);
    if (currentSession.current === id) reset();
    setSavedRevision((previous) => previous + 1);
    channel.current?.postMessage({ type: 'cleared', sessionId: id } satisfies SessionUpdate);
  }, [forgetSession, reset]);

  useEffect(() => {
    if (!account || typeof BroadcastChannel === 'undefined') return;
    const connection = new BroadcastChannel(`hustorbit.chat:${account.id}`);
    channel.current = connection;
    connection.onmessage = ({ data }: MessageEvent<SessionUpdate>) => {
      if (data?.type === 'updated') {
        if (data.sessionId === currentSession.current) {
          setRequested(data.sessionId);
          reload();
        }
        setSavedRevision((previous) => previous + 1);
      }
      if (data?.type === 'cleared') {
        forgetSession(data.sessionId);
        if (!data.sessionId || data.sessionId === currentSession.current) reset();
        setSavedRevision((previous) => previous + 1);
      }
    };
    return () => {
      channel.current = null;
      connection.close();
    };
  }, [account, forgetSession, reload, reset]);

  useLayoutEffect(() => {
    if (urlSession && urlSession !== currentSession.current) selectSession(urlSession);
  }, [urlSession, selectSession]);

  useEffect(() => {
    if (!requested || requested !== currentSession.current || !restored.data?.items.length || restored.stale) return;
    if (recentKey) writeJson(recentKey, requested);
    if (location.pathname === '/app/chat' && !urlSession) updateAddress(requested);
  }, [requested, restored.data, restored.stale, recentKey, location.pathname, urlSession, updateAddress]);

  useLayoutEffect(() => abort, [abort]);
  const previousRevision = useRef(chatRevision);
  useLayoutEffect(() => {
    if (previousRevision.current !== chatRevision) {
      previousRevision.current = chatRevision;
      forgetSession();
      reset();
      setSavedRevision((previous) => previous + 1);
      channel.current?.postMessage({ type: 'cleared' } satisfies SessionUpdate);
    }
  }, [chatRevision, forgetSession, reset]);

  async function send(turn: ChatTurn, academic?: AgentAcademicContext) {
    if (active.current || !canSend) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError(null);
    setRetry(null);
    try {
      const result = await api<ChatAnswer>('/ai/chat', { method: 'POST', body: { ...turn, academic, history }, signal: controller.signal });
      if (controller.signal.aborted) return;
      if (result.historyProof) {
        const proof = result.historyProof;
        const reply = Array.from(result.answer).slice(0, 1000).join('');
        setHistory((current) => [...current.slice(-1), { message: turn.message, reply, proof }]);
      }
      setMessages((current) => [...current, { id: `${turn.messageId}-assistant`, role: 'assistant', question: turn.message, content: result.answer, sources: result.sources,
        scenarioDraft: result.scenarioDraft, planDraft: result.planDraft }]);
      if (recentKey) writeJson(recentKey, turn.sessionId);
      updateAddress(turn.sessionId);
      setRequested(turn.sessionId);
      reload();
      setSavedRevision((previous) => previous + 1);
      channel.current?.postMessage({ type: 'updated', sessionId: turn.sessionId } satisfies SessionUpdate);
    } catch (cause) {
      if (active.current !== controller) return;
      setError(controller.signal.aborted ? '已停止等候' : describeError(cause));
      setRetry(turn);
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPending(false);
        refresh();
      }
    }
  }

  function submit(academic?: AgentAcademicContext, originalQuestion?: string) {
    const message = (originalQuestion ?? input).trim();
    if (!message || active.current || !canSend) return;
    const messageId = uid();
    setMessages((current) => [...current, { id: `${messageId}-user`, role: 'user', content: message }]);
    if (originalQuestion === undefined) setInput('');
    void send({ message, messageId, sessionId }, academic);
  }

  async function clear() {
    if (active.current || !canSend) return;
    const controller = new AbortController();
    active.current = controller;
    setClearing(true);
    setError(null);
    try {
      await api(`/ai/chat/${encodeURIComponent(sessionId)}`, { method: 'DELETE', signal: controller.signal });
      if (controller.signal.aborted) return;
      sessionDeleted(sessionId);
      refresh();
    } catch (cause) {
      if (!controller.signal.aborted) setError(describeError(cause));
    } finally {
      if (active.current === controller) {
        active.current = null;
        setClearing(false);
      }
    }
  }

  const savedMessages = restoredTurns.flatMap<Message>((turn) => [
    { id: `${turn.messageId}-user`, role: 'user', content: turn.message },
    { id: `${turn.messageId}-assistant`, role: 'assistant', question: turn.message, content: turn.reply, sources: turn.sources },
  ]);
  const local = new Map(messages.map((message) => [message.id, message]));
  const combined = savedMessages.map((message) => {
    const current = local.get(message.id);
    local.delete(message.id);
    return current ?? message;
  });

  return {
    messages: [...combined, ...local.values()], input, setInput, pending, error, retry, restored, canSend,
    sessionId, savedRevision, sessionDeleted, submit, clear, send, startNew: reset, stop: () => active.current?.abort(),
  };
}

const ChatContext = createContext<ReturnType<typeof useConversation> | null>(null);

export function AgentChatProvider({ children }: { children: ReactNode }) {
  const chat = useConversation();
  return <ChatContext.Provider value={chat}>{children}</ChatContext.Provider>;
}

export function useAgentChat() {
  const chat = useContext(ChatContext);
  if (!chat) throw new Error('useAgentChat requires AgentChatProvider');
  return chat;
}
