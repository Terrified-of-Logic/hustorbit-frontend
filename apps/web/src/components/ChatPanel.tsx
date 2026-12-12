import { lazy, Suspense, type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { cn } from 'cn';
import { Copy, Maximize2, MoreHorizontal, Pencil, Send, Settings2, Sparkles, Square, Trash2, X } from 'lucide-react';
import { Link } from 'react-router';
import { PRESET_QUESTIONS } from '@hustorbit/rules';
import { useAgentChat } from '@/app/agent-chat';
import { useCandidates } from '@/app/ai-candidates';
import { useAgentContext } from '@/app/chat-context';
import { useApp } from '@/app/store';
import { PlanDraftCard, ScenarioDraftCard } from './AgentDrafts';
import { Button } from '@/components/ui/button';
import { DialogClose } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/common';
import { Textarea } from '@/components/ui/textarea';

const ChatMarkdown = lazy(() => import('./ChatMarkdown'));
const QUICK_PROMPTS = ['近期有什么比赛可以报名？', '怎么核对推免规则？'];

function isWebLink(value: string) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}

export function ChatPanel({ modal = false, onExpand, page = false, pageActions, className }: { modal?: boolean; onExpand?: (trigger: HTMLButtonElement) => void; page?: boolean; pageActions?: ReactNode; className?: string }) {
  const { items } = useCandidates();
  const { consent, personalization, profileRecord } = useApp();
  const incompleteProfile = !profileRecord || !profileRecord.interests.length || profileRecord.weeklyHours == null
    || !profileRecord.teamPreference || profileRecord.recommendationIntent == null || profileRecord.target == null
    || !profileRecord.improveCourses.length;
  const guideProfile = personalization && consent?.shareProfile && consent.extractProfile && incompleteProfile;
  const { preset, academic } = useAgentContext();
  const { messages, input, setInput, pending, error, retry, restored, canSend,
    sessionId, submit, clear, send, startNew, stop } = useAgentChat();
  const transcript = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const [draftBeforeEdit, setDraftBeforeEdit] = useState<string | null>(null);
  const editing = draftBeforeEdit !== null;
  const [clearTarget, setClearTarget] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const permissions = items?.length ? `${items.length} 项偏好建议` : 'AI 权限';
  const headingID = useId();
  const starterPrompts = preset ? PRESET_QUESTIONS : QUICK_PROMPTS.map((question) => ({ question, id: undefined }));
  const prompts = guideProfile ? [{ question: '帮我完善个人资料', id: undefined }, ...starterPrompts] : starterPrompts;
  const scrollToLatest = useCallback(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, []);
  useEffect(() => { scrollToLatest(); }, [messages.length, pending, error, scrollToLatest]);

  function submitInput() {
    if (!canSend || !input.trim()) return;
    submit(academic);
    if (editing) {
      setInput(draftBeforeEdit);
      setDraftBeforeEdit(null);
    }
  }

  async function confirmClear() {
    if (clearTarget !== sessionId || clearing || !canSend) return;
    setClearing(true);
    try {
      await clear();
    } finally {
      setClearing(false);
      setClearTarget(null);
    }
  }

  return (
    <section aria-labelledby={headingID} data-accent="star" className={cn('dashboard-panel chat-panel', modal && 'chat-panel-full', className)}>
      <header className="dashboard-panel-header">
        <h2 id={headingID} className="flex min-w-0 items-center gap-2 text-base font-semibold">
          <Sparkles aria-hidden className="size-4 shrink-0" style={{ color: 'var(--warning-ink)' }} />星伴
        </h2>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {pageActions}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" className="relative max-lg:size-11"
                aria-label={`会话选项，AI 权限${items?.length ? `，${permissions}` : ''}`} title="会话选项">
                <MoreHorizontal aria-hidden />
                {items?.length ? <span aria-hidden className="absolute top-1 right-1 size-1.5 bg-brand" /> : null}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem asChild>
                <Link to="/app/account#ai-profile"><Settings2 aria-hidden />AI 权限{items?.length ? ` · ${permissions}` : null}</Link>
              </DropdownMenuItem>
              {messages.length ? <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" disabled={!canSend} onSelect={() => setClearTarget(sessionId)}>
                  <Trash2 aria-hidden />清除对话
                </DropdownMenuItem>
              </> : null}
            </DropdownMenuContent>
          </DropdownMenu>
          {modal ? <DialogClose asChild>
            <Button type="button" variant="ghost" size="sm" className="text-sm">关闭 <X aria-hidden /></Button>
          </DialogClose> : onExpand ? <Button type="button" variant="ghost" size="sm" className="text-sm text-brand-deep"
            onClick={(event) => onExpand(event.currentTarget)}>展开 <Maximize2 aria-hidden /></Button> : null}
        </div>
      </header>
      <ConfirmDialog open={clearTarget === sessionId} title="清除当前对话？" confirmLabel={clearing ? '正在清除…' : '确认清除'}
        description="当前对话的全部消息和未发送的草稿将被清除，清除后无法恢复。"
        busy={clearing || !canSend} onCancel={() => { if (!clearing) setClearTarget(null); }} onConfirm={confirmClear} />
      <div className="chat-panel-content">
        <div ref={transcript} role="log" aria-label="对话记录" aria-live="polite" className="chat-transcript">
          {restored.loading ? <p role="status" className="text-sm text-ink-2">正在读取对话…</p> : null}
          {restored.error ? <p role="alert" className="text-sm text-destructive-ink">
            {restored.error} <Button variant="outline" size="sm" onClick={restored.reload}>重试</Button>{' '}
            <Button variant="ghost" size="sm" onClick={startNew}>新对话</Button>
          </p> : null}
          {!messages.length && !restored.loading && !restored.error ? (
            <div className="space-y-3 py-1">
              <div className="flex flex-wrap gap-2">
                {prompts.map(({ question }) => (
                  <Button key={question} variant="outline" size="sm" className="h-auto justify-start px-2 py-1.5 text-left text-sm whitespace-normal"
                    disabled={!canSend} onClick={() => { setInput(question); composer.current?.focus(); }}>
                    {question}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          {messages.map(({ id, role, question, content, sources, scenarioDraft, planDraft }) => (
            <div key={id} className={cn('chat-message-in flex flex-col gap-1.5', role === 'user' ? 'items-end' : 'items-start')}>
              <div className={cn('min-w-0 max-w-[94%] text-sm',
                page ? (role === 'user' ? 'chat-user-bubble text-base' : 'py-1 text-base')
                  : ['px-3 py-2', role === 'user' ? 'bg-brand-deep text-white' : 'bg-paper text-ink'])}>
                {role === 'assistant' ? (
                  <Suspense fallback={<p className="whitespace-pre-wrap wrap-break-word">{content}</p>}>
                    <ChatMarkdown content={content} onRender={scrollToLatest} />
                  </Suspense>
                ) : <p className="whitespace-pre-wrap wrap-break-word">{content}</p>}
              </div>
              {page && role === 'assistant' ? <div className="flex items-center gap-1 pt-1">
                <Button type="button" variant="ghost" size="icon-sm" aria-label="复制回答"
                  onClick={() => void navigator.clipboard?.writeText(String(content))}><Copy aria-hidden className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="重新生成" title="重新生成"
                  disabled={!canSend || !question}
                  onClick={() => submit(academic, question)}>
                  <Sparkles aria-hidden className="size-4" />
                </Button>
              </div> : null}
              {page && role === 'user' ? <div className="flex items-center gap-1 pt-1">
                <Button type="button" variant="ghost" size="icon-sm" aria-label="复制提问"
                  onClick={() => void navigator.clipboard?.writeText(String(content))}><Copy aria-hidden className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="编辑后重发" disabled={!canSend || editing}
                  onClick={() => { setDraftBeforeEdit(input); setInput(String(content)); requestAnimationFrame(() => composer.current?.focus()); }}>
                  <Pencil aria-hidden className="size-4" />
                </Button>
              </div> : null}
              {sources?.some(({ url }) => isWebLink(url)) ? <ul aria-label="回答来源" className="space-y-1 pl-2 text-sm text-ink-2">
                {sources.filter(({ url }) => isWebLink(url)).map(({ title, url }) => (
                  <li key={url}><a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-4">{title || '查看来源'}</a></li>
                ))}
              </ul> : null}
              {scenarioDraft ? <ScenarioDraftCard draft={scenarioDraft} academic={academic} /> : null}
              {planDraft ? <PlanDraftCard draft={planDraft} /> : null}
            </div>
          ))}
          {pending ? <p role="status" className="text-sm text-ink-2">正在回答…</p> : null}
          {error ? <p role="alert" className="text-sm text-destructive-ink">{error}</p> : null}
          {retry ? <Button size="sm" variant="outline" onClick={() => void send(retry, academic)} disabled={!canSend}>重试上一条</Button> : null}
        </div>

        <form className={cn(page ? 'chat-composer-page' : 'flex items-end gap-2', page && (editing ? 'is-editing' : 'max-lg:flex-row! max-lg:items-end'))}
          onSubmit={(event) => { event.preventDefault(); submitInput(); }}>
          <Textarea ref={composer} aria-label="对话消息" value={input} rows={1} maxLength={2000}
            className={cn('max-h-36 resize-none', page ? 'min-h-12 border-0 bg-transparent px-1 text-base shadow-none outline-none focus:outline-none focus-visible:ring-0' : 'min-h-11 bg-card')}
            placeholder={page ? '给星伴发送消息' : '输入你的问题'} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && !window.matchMedia('(pointer: coarse)').matches) {
                event.preventDefault();
                submitInput();
              }
            }} />
          {page ? (
            <div className="chat-composer-actions">
              {editing ? <span className="meta-zh">编辑后发送为新消息</span> : (
                <Button asChild variant="outline" size="sm" className="chat-round max-lg:hidden">
                  <Link to="/app/account#ai-profile">{permissions}</Link>
                </Button>
              )}
              <div className="flex items-center gap-2">
                {pending ? <Button type="button" size="icon-lg" className="chat-round" aria-label="停止" onClick={stop}><Square /></Button>
                  : editing ? <>
                    <Button type="button" variant="outline" className="chat-round" onClick={() => { setInput(draftBeforeEdit); setDraftBeforeEdit(null); }}>取消</Button>
                    <Button type="submit" className="chat-round" disabled={!canSend || !input.trim()}>发送</Button>
                  </> : <Button type="submit" size="icon-lg" className="chat-round" aria-label="发送" disabled={!canSend || !input.trim()}><Send /></Button>}
              </div>
            </div>
          ) : pending ? <Button type="button" variant="outline" size="icon-lg" aria-label="停止" onClick={stop}><Square /></Button>
            : <Button type="submit" size="icon-lg" aria-label="发送" disabled={!canSend || !input.trim()}><Send /></Button>}
        </form>
        {page ? <p className="chat-disclaimer">内容由 AI 生成，请仔细甄别</p>
          : <Link to="/app/account#ai-profile" className="hidden w-fit text-sm text-brand-deep underline-offset-4 hover:underline lg:block">
            {permissions}
          </Link>}
      </div>
    </section>
  );
}
