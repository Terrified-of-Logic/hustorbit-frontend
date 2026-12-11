import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { useCandidates } from './ai-candidates';
import { describeError, type AgentAcademicContext, type AgentHistoryTurn, type ChatAnswer, type ChatSource, type ChatTurn } from './api';
import { useResource } from './resources';
import { useApp } from './store';
import { uid } from '@/lib/format';

interface Message extends Pick<ChatAnswer, 'scenarioDraft' | 'planDraft'> {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
}

interface SavedTurn {
  messageId: string;
  message: string;
  reply: string;
  sources: ChatSource[];
}

type SessionUpdate = { type: 'updated'; sessionId: string } | { type: 'cleared'; sessionId?: string };

function useConversation() {
  const { account, api, chatRevision } = useApp();
  const { refresh } = useCandidates();
  const location = useLocation();
  const [requested, setRequested] = useState(() => {
    const params = new URLSearchParams(location.search);
    const id = params.get('session');
    return (location.pathname === '/app/chat' || params.get('chat') === '1') && id && /^[A-Za-z0-9_-]{1,64}$/.test(id) ? id : null;
  });
  const loadedSession = useRef<string | null>(requested);
  const [sessionId, setSessionId] = useState(() => requested ?? uid());
  const [messages, setMessages] = useState<Message[]>([]);
  const [history, setHistory] = useState<AgentHistoryTurn[]>([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState<ChatTurn | null>(null);
  const active = useRef<AbortController | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const restored = useResource<{ items: SavedTurn[] }>(api, requested ? `/ai/sessions/${encodeURIComponent(requested)}` : null, account?.id);
  const { reload } = restored;
  const restoredTurns = restored.data?.items ?? [];
  const canSend = !restored.loading && !restored.error && !pending && !clearing;

  const reset = useCallback(() => {
    loadedSession.current = null;
    setRequested(null);
    setSessionId(uid());
    setMessages([]);
    setHistory([]);
    setInput('');
    setRetry(null);
    setError(null);
  }, []);

  const abort = useCallback(() => {
    const controller = active.current;
    active.current = null;
    controller?.abort();
  }, []);

  useEffect(() => {
    if (!account || typeof BroadcastChannel === 'undefined') return;
    const connection = new BroadcastChannel(`hustorbit.chat:${account.id}`);
    channel.current = connection;
    connection.onmessage = ({ data }: MessageEvent<SessionUpdate>) => {
      if (data?.type === 'updated' && data.sessionId === sessionId) {
        setRequested(sessionId);
        reload();
      }
      if (data?.type === 'cleared' && (!data.sessionId || data.sessionId === sessionId)) {
        abort();
        reset();
        setPending(false);
        setClearing(false);
      }
    };
    return () => {
      channel.current = null;
      connection.close();
    };
  }, [account, sessionId, reload, abort, reset]);

  // 侧栏切换会话：只认 URL 的变化。用 ref 记已载入的会话，
  // 避免「开启新对话」清空状态时被旧地址重新载入。
  useEffect(() => {
    if (location.pathname !== '/app/chat') return;
    const id = new URLSearchParams(location.search).get('session');
    if (!id || id === loadedSession.current) return;
    loadedSession.current = id;
    abort();
    setRequested(id);
    setSessionId(id);
    setMessages([]);
    setHistory([]);
    setInput('');
    setError(null);
    setRetry(null);
    setPending(false);
  }, [location.pathname, location.search, abort]);

  const previousRevision = useRef(chatRevision);
  useLayoutEffect(() => {
    if (previousRevision.current !== chatRevision) {
      previousRevision.current = chatRevision;
      reset();
      setPending(false);
      setClearing(false);
      channel.current?.postMessage({ type: 'cleared' } satisfies SessionUpdate);
    }
    return abort;
  }, [chatRevision, abort, reset]);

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
      setMessages((current) => [...current, { id: `${turn.messageId}-assistant`, role: 'assistant', content: result.answer, sources: result.sources,
        scenarioDraft: result.scenarioDraft, planDraft: result.planDraft }]);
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

  function submit(academic?: AgentAcademicContext) {
    const message = input.trim();
    if (!message || active.current || !canSend) return;
    const messageId = uid();
    setMessages((current) => [...current, { id: `${messageId}-user`, role: 'user', content: message }]);
    setInput('');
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
      reset();
      channel.current?.postMessage({ type: 'cleared', sessionId } satisfies SessionUpdate);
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

  function showPreset(question: string, answer: string) {
    if (!canSend || active.current || messages.length || restoredTurns.length) return;
    setMessages([{ id: uid(), role: 'user', content: question }, { id: uid(), role: 'assistant', content: answer }]);
    setInput('');
  }

  const savedMessages = restoredTurns.flatMap<Message>((turn) => [
    { id: `${turn.messageId}-user`, role: 'user', content: turn.message },
    { id: `${turn.messageId}-assistant`, role: 'assistant', content: turn.reply, sources: turn.sources },
  ]);
  const local = new Map(messages.map((message) => [message.id, message]));
  const combined = savedMessages.map((message) => {
    const current = local.get(message.id);
    local.delete(message.id);
    return current ?? message;
  });

  return {
    messages: [...combined, ...local.values()], input, setInput, pending, error, retry, restored, canSend,
    submit, clear, send, showPreset, startNew: reset, stop: () => active.current?.abort(),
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
