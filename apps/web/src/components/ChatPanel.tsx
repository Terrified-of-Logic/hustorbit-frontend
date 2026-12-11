import { lazy, Suspense, useCallback, useEffect, useId, useRef } from 'react';
import { cn } from 'cn';
import { FileUp, Image as ImageIcon, Maximize2, Plus, Send, Sparkles, Square, Trash2, X } from 'lucide-react';
import { Link } from 'react-router';
import { PRESET_QUESTIONS, answerPreset } from '@hustorbit/rules';
import { useAgentChat } from '@/app/agent-chat';
import { useCandidates } from '@/app/ai-candidates';
import { useAgentContext } from '@/app/chat-context';
import { PlanDraftCard, ScenarioDraftCard } from './AgentDrafts';
import { Button } from '@/components/ui/button';
import { DialogClose } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Textarea } from '@/components/ui/textarea';

const ChatMarkdown = lazy(() => import('./ChatMarkdown'));
const QUICK_PROMPTS = ['近期有什么比赛可以报名？', '怎么核对推免规则？'];

function isWebLink(value: string) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}

export function ChatPanel({ modal = false, onExpand, className }: { modal?: boolean; onExpand?: (trigger: HTMLButtonElement) => void; className?: string }) {
  const { items } = useCandidates();
  const { preset, academic } = useAgentContext();
  const { messages, input, setInput, pending, error, retry, restored, canSend,
    submit, clear, send, showPreset, startNew, stop } = useAgentChat();
  const transcript = useRef<HTMLDivElement>(null);
  const headingID = useId();
  const prompts = preset ? PRESET_QUESTIONS : QUICK_PROMPTS.map((question) => ({ question, id: undefined }));

  const scrollToLatest = useCallback(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, []);
  useEffect(() => { scrollToLatest(); }, [messages.length, pending, error, scrollToLatest]);

  return (
    <section aria-labelledby={headingID} className={cn('dashboard-panel chat-panel', modal && 'chat-panel-full', className)}>
      <header className="dashboard-panel-header">
        <h2 id={headingID} className="flex min-w-0 items-center gap-2 text-base font-semibold">
          <Sparkles aria-hidden className="size-4 shrink-0 text-brand" />星伴
        </h2>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {messages.length ? <Button variant="ghost" size="icon-sm" aria-label="清除对话" title="清除对话"
            disabled={!canSend} onClick={() => void clear()}><Trash2 /></Button> : null}
          {modal ? <DialogClose asChild>
            <Button type="button" variant="ghost" size="sm" className="text-sm">关闭 <X aria-hidden /></Button>
          </DialogClose> : onExpand ? <Button type="button" variant="ghost" size="sm" className="text-sm text-brand-deep"
            onClick={(event) => onExpand(event.currentTarget)}>展开 <Maximize2 aria-hidden /></Button> : null}
        </div>
      </header>
      <div className="chat-panel-content">
        <div ref={transcript} role="log" aria-label="对话记录" aria-live="polite" className="chat-transcript">
          {restored.loading ? <p role="status" className="text-sm text-ink-2">正在读取对话…</p> : null}
          {restored.error ? <p role="alert" className="text-sm text-destructive-ink">
            {restored.error} <Button variant="outline" size="sm" onClick={restored.reload}>重试</Button>{' '}
            <Button variant="ghost" size="sm" onClick={startNew}>新对话</Button>
          </p> : null}
          {!messages.length && !restored.loading && !restored.error ? (
            <div className="space-y-3 py-1">
              <p className="text-base font-medium">今天想聊什么？</p>
              <div className="flex flex-wrap gap-2">
                {prompts.map(({ id, question }) => (
                  <Button key={question} variant="outline" size="sm" className="h-auto justify-start px-2 py-1.5 text-left text-sm whitespace-normal"
                    disabled={!canSend} onClick={() => id && preset ? showPreset(question, answerPreset(id, preset)) : setInput(question)}>
                    {question}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          {messages.map(({ id, role, content, sources, scenarioDraft, planDraft }) => (
            <div key={id} className={cn('flex flex-col gap-1.5', role === 'user' ? 'items-end' : 'items-start')}>
              <div className={cn('min-w-0 max-w-[94%] px-3 py-2 text-sm', role === 'user' ? 'bg-brand-deep text-white' : 'bg-paper text-ink')}>
                {role === 'assistant' ? (
                  <Suspense fallback={<p className="whitespace-pre-wrap wrap-break-word">{content}</p>}>
                    <ChatMarkdown content={content} onRender={scrollToLatest} />
                  </Suspense>
                ) : <p className="whitespace-pre-wrap wrap-break-word">{content}</p>}
              </div>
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

        <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); submit(academic); }}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="icon-lg" aria-label="添加附件">
                <Plus aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-48">
              <DropdownMenuItem disabled className="gap-2">
                <FileUp aria-hidden className="size-4" />上传文件
                <span className="ml-auto text-xs text-ink-2">暂未开放</span>
              </DropdownMenuItem>
              <DropdownMenuItem disabled className="gap-2">
                <ImageIcon aria-hidden className="size-4" />上传图片
                <span className="ml-auto text-xs text-ink-2">暂未开放</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Textarea aria-label="对话消息" className="max-h-36 min-h-11 resize-none bg-card" value={input} rows={1} maxLength={2000}
            placeholder="输入你的问题" onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit(academic);
              }
            }} />
          {pending ? <Button type="button" variant="outline" size="icon-lg" aria-label="停止" onClick={stop}><Square /></Button>
            : <Button type="submit" size="icon-lg" aria-label="发送" disabled={!canSend || !input.trim()}><Send /></Button>}
        </form>
        <Link to="/app/account#ai-profile" className="w-fit text-sm text-brand-deep underline-offset-4 hover:underline">
          {items?.length ? `${items.length} 项画像建议` : 'AI 权限'}
        </Link>
      </div>
    </section>
  );
}
