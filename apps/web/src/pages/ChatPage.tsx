import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, History, MessageSquarePlus, MoreHorizontal, Pencil, Pin, Share2, Trash2 } from 'lucide-react';
import { useAgentChat } from '@/app/agent-chat';
import { describeError } from '@/app/api';
import { useResource } from '@/app/resources';
import { useApp } from '@/app/store';
import { ChatPanel } from '@/components/ChatPanel';
import { ConfirmDialog } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';

interface ChatSession {
  sessionId: string;
  title: string;
  turns: number;
  createdAt: string;
  updatedAt: string;
}

interface ChatPrefs {
  pinned: string[];
  titles: Record<string, string>;
}

const PREFS_PREFIX = 'hustorbit.chat.prefs:';

function readPrefs(accountId: string | undefined): ChatPrefs {
  if (!accountId) return { pinned: [], titles: {} };
  try {
    const raw = localStorage.getItem(`${PREFS_PREFIX}${accountId}`);
    if (!raw) return { pinned: [], titles: {} };
    const parsed = JSON.parse(raw) as Partial<ChatPrefs>;
    return {
      pinned: Array.isArray(parsed.pinned) ? parsed.pinned.filter((id): id is string => typeof id === 'string') : [],
      titles: parsed.titles && typeof parsed.titles === 'object' ? parsed.titles as Record<string, string> : {},
    };
  } catch {
    return { pinned: [], titles: {} };
  }
}

function writePrefs(accountId: string | undefined, prefs: ChatPrefs) {
  if (!accountId) return;
  try { localStorage.setItem(`${PREFS_PREFIX}${accountId}`, JSON.stringify(prefs)); } catch { /* 忽略存储失败 */ }
}

/** 会话按最近活动时间分组。 */
function groupOf(session: ChatSession, now: Date) {
  const updated = new Date(session.updatedAt);
  if (Number.isNaN(updated.getTime())) return '更早';
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (updated.getTime() >= startOfToday) return '今天';
  if (updated.getTime() >= startOfToday - 86_400_000) return '昨天';
  if (updated.getTime() >= startOfToday - 7 * 86_400_000) return '7 天内';
  return '更早';
}

export function ChatPage() {
  const { startNew, sessionDeleted, sessionId, savedRevision } = useAgentChat();
  const { api, account } = useApp();
  const navigate = useNavigate();
  const sessions = useResource<{ items: ChatSession[] }>(api,
    account ? '/ai/sessions' : null, `${account?.id}:${savedRevision}`);
  const [prefs, setPrefs] = useState<ChatPrefs>(() => readPrefs(account?.id));
  const [historyOpen, setHistoryOpen] = useState(false);
  const [renaming, setRenaming] = useState<ChatSession | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleting, setDeleting] = useState<ChatSession | null>(null);
  const [busy, setBusy] = useState(false);

  const [deleteError, setDeleteError] = useState('');

  const updatePrefs = useCallback((next: ChatPrefs) => {
    setPrefs(next);
    writePrefs(account?.id, next);
  }, [account?.id]);

  const titleOf = useCallback((session: ChatSession) => prefs.titles[session.sessionId] || session.title, [prefs.titles]);

  const groups = useMemo(() => {
    const now = new Date();
    const items = [...(sessions.data?.items ?? [])];
    const pinned = prefs.pinned.flatMap((id) => items.filter((item) => item.sessionId === id));
    const rest = items
      .filter((item) => !prefs.pinned.includes(item.sessionId))
      .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
    const order = ['今天', '昨天', '7 天内', '更早'];
    const result: Array<[string, ChatSession[]]> = [];
    if (pinned.length) result.push(['置顶', pinned]);
    for (const label of order) {
      const list = rest.filter((item) => groupOf(item, now) === label);
      if (list.length) result.push([label, list]);
    }
    return result;
  }, [sessions.data, prefs.pinned]);

  function openSession(id: string) {
    setHistoryOpen(false);
    if (id === sessionId) return;
    navigate(`/app/chat?session=${encodeURIComponent(id)}`);
  }


  function togglePin(session: ChatSession) {
    const pinned = prefs.pinned.includes(session.sessionId);
    updatePrefs({
      ...prefs,
      pinned: pinned ? prefs.pinned.filter((id) => id !== session.sessionId) : [session.sessionId, ...prefs.pinned],
    });
  }

  function submitRename() {
    if (!renaming) return;
    const title = renameDraft.trim();
    if (!title) return;
    updatePrefs({ ...prefs, titles: { ...prefs.titles, [renaming.sessionId]: title } });
    setRenaming(null);
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    setDeleteError('');
    try {
      await api(`/ai/sessions/${encodeURIComponent(deleting.sessionId)}`, { method: 'DELETE' });
      const remaining = { pinned: prefs.pinned.filter((id) => id !== deleting.sessionId), titles: { ...prefs.titles } };
      delete remaining.titles[deleting.sessionId];
      updatePrefs(remaining);
      sessionDeleted(deleting.sessionId);
      setDeleting(null);
    } catch (cause) {
      setDeleteError(describeError(cause));
    } finally {
      setBusy(false);
    }
  }

  const history = (
    <>
      {sessions.loading ? <p className="chat-sidebar-label">正在读取对话…</p> : null}
      {sessions.error ? <p role="alert" className="chat-sidebar-label text-destructive">
        {sessions.error} <Button size="sm" variant="outline" onClick={sessions.reload}>重试</Button>
      </p> : null}
      {sessions.data && !sessions.data.items.length ? <p className="chat-sidebar-label">还没有历史对话</p> : null}

      {groups.map(([label, items]) => (
        <div className="chat-sidebar-section" key={label}>
          <p className="chat-sidebar-label">{label}</p>
          {items.map((session) => {
            const title = titleOf(session);
            const active = session.sessionId === sessionId;
            return (
              <div className={active ? 'chat-sidebar-row is-active' : 'chat-sidebar-row'} key={session.sessionId}>
                <button type="button" className="chat-sidebar-item" title={title} onClick={() => openSession(session.sessionId)}>
                  {title}
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon-sm" className="chat-sidebar-more"
                      aria-label={`管理对话 ${title}`}>
                      <MoreHorizontal aria-hidden className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-40">
                    <DropdownMenuItem className="gap-2" onSelect={() => { setHistoryOpen(false); setRenaming(session); setRenameDraft(title); }}>
                      <Pencil aria-hidden className="size-4" />重命名
                    </DropdownMenuItem>
                    <DropdownMenuItem className="gap-2" onSelect={() => togglePin(session)}>
                      <Pin aria-hidden className="size-4" />{prefs.pinned.includes(session.sessionId) ? '取消置顶' : '置顶'}
                    </DropdownMenuItem>
                    <DropdownMenuItem disabled className="gap-2">
                      <Share2 aria-hidden className="size-4" />分享
                      <span className="ml-auto text-xs text-ink-2">暂未开放</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" className="gap-2" onSelect={() => { setDeleteError(''); setHistoryOpen(false); setDeleting(session); }}>
                      <Trash2 aria-hidden className="size-4" />删除
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </div>
      ))}

      <div className="chat-sidebar-footer">
        <Link to="/app/home" className="inline-flex items-center gap-1.5 text-sm underline-offset-4 hover:underline">
          <ArrowLeft aria-hidden className="size-4" />返回工作台
        </Link>
        <Link to="/app/account" className="chat-sidebar-user">
          <span className="chat-sidebar-avatar" aria-hidden>{account?.nickname?.slice(0, 1) ?? '你'}</span>
          <span className="min-w-0 flex-1 truncate text-sm">{account?.nickname ?? '同学'}</span>
        </Link>
      </div>
    </>
  );

  const mobileActions = (
    <div className="flex gap-1 lg:hidden">
      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="sm"><History aria-hidden />历史对话</Button>
        </SheetTrigger>
        <SheetContent side="left" className="gap-0">
          <SheetHeader>
            <SheetTitle>历史对话</SheetTitle>
            <SheetDescription className="sr-only">选择或管理星伴会话</SheetDescription>
          </SheetHeader>
          <div className="chat-sidebar chat-history-list">{history}</div>
        </SheetContent>
      </Sheet>
      <Button size="sm" variant="outline" onClick={startNew}><MessageSquarePlus aria-hidden />新对话</Button>
    </div>
  );

  return (
    <div className="chat-workspace">
      <aside className="chat-sidebar" aria-label="星伴会话">
        <Button variant="outline" className="chat-new-chat" onClick={startNew}>
          <MessageSquarePlus aria-hidden className="size-4" />开启新对话
        </Button>
        {history}
      </aside>

      <section className="chat-main" aria-label="星伴对话">
        <ChatPanel className="chat-panel-page" page pageActions={mobileActions} />
      </section>

      <Dialog open={renaming !== null} onOpenChange={(open) => { if (!open) setRenaming(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>重命名对话</DialogTitle>
            <DialogDescription>只改显示名称，不影响对话内容。</DialogDescription>
          </DialogHeader>
          <Input aria-label="对话名称" maxLength={50} value={renameDraft}
            onChange={(event) => setRenameDraft(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); submitRename(); } }} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenaming(null)}>取消</Button>
            <Button disabled={!renameDraft.trim()} onClick={submitRename}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={deleting !== null}
        title={`删除「${deleting ? titleOf(deleting) : ''}」`}
        description={deleteError || "删除后这段对话无法恢复。"}
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()} />
    </div>
  );
}
