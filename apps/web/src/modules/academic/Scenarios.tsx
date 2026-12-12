import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useLocation } from 'react-router';
import { Trash2 } from 'lucide-react';
import type { CourseRecord } from '@hustorbit/rules';
import { scenarioCourseID } from '@/app/academic-data';
import { describeError, type Account, type ScenarioRecord } from '@/app/api';
import { useResource } from '@/app/resources';
import { useApp } from '@/app/store';
import { ConfirmDialog, DisclosureSummary } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

interface Draft {
  target?: number;
  expected: Record<string, number>;
  name: string;
  dirty: boolean;
}

export interface ScenarioEditor {
  draft: Draft;
  setDraft: Dispatch<SetStateAction<Draft>>;
  open: boolean;
  setOpen: (open: boolean) => void;
  message: string;
  setMessage: (message: string) => void;
  resetting: boolean;
  setResetting: (resetting: boolean) => void;
  target: number;
  changeTarget: (value: number) => void;
  changeEstimate: (course: CourseRecord, value: number) => void;
}

// 路由切换会卸载学业页。草稿仅留在当前账号会话的内存里，不写入课程、网址或本地存储。
const drafts = new WeakMap<Account, Draft>();
const emptyDraft: Draft = { expected: {}, name: '', dirty: false };

export function useScenarioDraft(): ScenarioEditor {
  const { account, target } = useApp();
  const [draft, setDraft] = useState(() => (account && drafts.get(account)) ?? emptyDraft);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (account) drafts.set(account, draft);
  }, [account, draft]);
  useEffect(() => {
    if (!draft.dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [draft.dirty]);

  return {
    draft, setDraft, open, setOpen, message, setMessage, resetting, setResetting,
    target: draft.target ?? target,
    changeTarget: (value: number) => setDraft((current) => ({ ...current, target: value })),
    changeEstimate(course: CourseRecord, value: number) {
      setMessage('');
      setDraft((current) => ({ ...current, dirty: true, expected: { ...current.expected, [scenarioCourseID(course)]: value } }));
    },
  };
}

type PendingAction = { type: 'delete' | 'load' | 'apply' | 'overwrite'; item: ScenarioRecord };

export function Scenarios({ editor, adjustable, estimates, policyId, blocked }: {
  editor: ScenarioEditor;
  adjustable: CourseRecord[];
  estimates: Record<string, number>;
  policyId: string;
  blocked: boolean;
}) {
  const { account, api, planningRevision, setExpectedScore } = useApp();
  const { draft, setDraft, open, setOpen, setMessage, resetting, setResetting } = editor;
  const scenarios = useResource<{ items: ScenarioRecord[] }>(api, '/scenarios', account ? `${account.id}:${planningRevision}` : null);
  const items = scenarios.data?.items ?? [];
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingAction>();
  const [saveError, setSaveError] = useState<{ message: string; overwriteId?: string }>();
  const [feedback, setFeedback] = useState('');
  const records = useRef<HTMLDetailsElement>(null);
  const location = useLocation();
  useEffect(() => {
    if (location.hash !== '#scenarios' || !records.current) return;
    records.current.open = true;
    records.current.scrollIntoView({ block: 'start' });
  }, [location]);

  const name = draft.name.trim();
  const canSave = !!name && adjustable.length > 0 && !blocked && !busy && !scenarios.loading && !scenarios.error;
  function closeSheet() {
    if (busy || pending) return;
    setOpen(false);
    setSaveError(undefined);
  }
  async function saveScenario(id?: string) {
    if (!canSave) return;
    setBusy(true);
    setSaveError(undefined);
    try {
      const expected = Object.fromEntries(adjustable.map((course) => [scenarioCourseID(course), estimates[course.id]]));
      const item = await api<ScenarioRecord>(id ? `/scenarios/${encodeURIComponent(id)}` : '/scenarios', {
        method: id ? 'PUT' : 'POST',
        body: { name, policyId, courseIds: Object.keys(expected), expected },
      });
      setDraft({ ...draft, name: item.name, expected, dirty: false });
      setMessage(`已保存「${item.name}」的课程预估分，未保存临时目标。`);
      setFeedback('');
      scenarios.reload();
      setOpen(false);
    } catch (cause) {
      setSaveError({ message: describeError(cause), overwriteId: id });
    } finally {
      setBusy(false);
    }
  }

  function loadScenario(item: ScenarioRecord) {
    const changed = item.stale || (item.policyId || 'general') !== policyId ||
      item.courseIds.some((id) => !adjustable.some((course) => scenarioCourseID(course) === id));
    const added = adjustable.some((course) => !Object.hasOwn(item.expected, scenarioCourseID(course)));
    setDraft({ ...draft, name: item.name, expected: item.expected, dirty: false });
    setMessage(`已载入「${item.name}」。${changed ? '成绩、课程或口径有变动，请核对。' : ''}${added ? '未设置的课程采用默认预估分。' : ''}`);
    setFeedback('');
    document.getElementById('simulation')?.scrollIntoView({ block: 'start' });
  }

  async function confirmAction({ type, item }: PendingAction) {
    setPending(undefined);
    if (type === 'overwrite') return saveScenario(item.id);
    if (type === 'load') return loadScenario(item);
    if (type === 'apply') {
      let count = 0;
      for (const course of adjustable) {
        const value = item.expected[scenarioCourseID(course)];
        if (value === undefined) continue;
        setExpectedScore(course.id, value);
        count++;
      }
      setFeedback(count ? `已更新课程页 ${count} 门在修课的预估分，已出分成绩不变。` : '没有匹配的在修课预估分。');
      return;
    }
    setBusy(true);
    try {
      await api(`/scenarios/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      // 删除记录不清空正在编辑的推演。
      if (draft.name === item.name) {
        setDraft((current) => current.name === item.name ? { ...current, dirty: true } : current);
      }
      setFeedback(`已删除「${item.name}」`);
      scenarios.reload();
    } catch (cause) { setFeedback(describeError(cause)); }
    finally { setBusy(false); }
  }

  const action = pending && {
    delete: ['删除', '仅删除保存的记录，不影响当前推演和课程页。'],
    load: ['载入', '载入后将替换当前未保存的课程预估分和名称。临时目标和课程页不变。'],
    apply: ['写入课程预估', '将用这份已保存的推演覆盖本机课程页中匹配的在修课预估分（取整），不会修改已出分成绩。'],
    overwrite: ['覆盖', '已有同名推演。覆盖后原来的课程预估分将被替换，无法撤销。临时目标不保存。'],
  }[pending.type];
  const listError = scenarios.error && <p role="alert" className="text-sm text-destructive-ink">{scenarios.error} <Button type="button" size="sm" onClick={scenarios.reload}>重试</Button></p>;

  return <>
    <details ref={records} id="scenarios" className="scroll-mt-2 bg-card lg:scroll-mt-20">
      <DisclosureSummary className="min-h-14 px-4 text-base">保存的推演 · {scenarios.loading ? '读取中' : scenarios.error ? '读取失败' : `${items.length} 个`}</DisclosureSummary>
      <div className="space-y-2 border-t border-line p-4 wrap-anywhere">
        {feedback ? <p role="status" className="text-sm text-academic-ink">{feedback}</p> : null}
        {listError}
        {items.length ? <>
          <p className="text-sm text-ink-2">载入只替换本页的课程预估分；写入课程预估会更新课程页，不改已出分成绩。</p>
          <ul className="divide-y divide-line">
            {items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="text-base font-medium">{item.name}</p>
                <p className="text-sm text-ink-2">{Object.keys(item.expected).length} 门课程{item.stale ? ' · 成绩已变动，请核对后重新保存' : ''}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
                <Button size="sm" variant="outline" disabled={busy || blocked} onClick={() => draft.dirty ? setPending({ type: 'load', item }) : loadScenario(item)}>载入推演</Button>
                <Button size="sm" variant="outline" disabled={busy || blocked || !adjustable.length} onClick={() => setPending({ type: 'apply', item })}>写入课程预估</Button>
                <Button size="icon-sm" variant="ghost" aria-label={`删除场景 ${item.name}`} disabled={busy} className="ml-auto text-destructive-ink"
                  onClick={() => setPending({ type: 'delete', item })}><Trash2 aria-hidden /></Button>
              </div>
            </li>)}
          </ul>
        </> : !scenarios.error && !scenarios.loading ? <p className="text-sm text-ink-2">尚无已保存的推演</p> : null}
      </div>
    </details>

    <Sheet open={open} onOpenChange={(next) => { if (!next) closeSheet(); }}>
      <SheetContent side="right" className="w-full! max-w-[420px]! gap-0 p-0" showCloseButton={!busy}>
        <SheetHeader className="shrink-0 border-b pr-14">
          <SheetTitle>保存推演</SheetTitle>
          <SheetDescription>仅保存 {adjustable.length} 门在修课程的预估分，不保存临时目标加权，也不会修改课程成绩。</SheetDescription>
        </SheetHeader>
        <form className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4" onSubmit={(event) => {
          event.preventDefault();
          if (!canSave) return;
          const existing = items.find((item) => item.name === name);
          if (existing && existing.id !== saveError?.overwriteId) setPending({ type: 'overwrite', item: existing });
          else void saveScenario(existing?.id);
        }}>
          <label className="block space-y-2 text-sm">
            <span>名称</span>
            <Input aria-label="场景名称" maxLength={50} required disabled={busy} value={draft.name}
              onChange={(event) => { setDraft({ ...draft, name: event.target.value, dirty: true }); setMessage(''); setSaveError(undefined); }} />
          </label>
          {listError}
          {saveError ? <p role="alert" className="text-destructive-ink">保存失败：{saveError.message}</p> : null}
          <div className="mobile-form-footer flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={closeSheet}>取消</Button>
            <Button type="submit" disabled={!canSave}>{busy ? '保存中…' : saveError?.overwriteId ? '重试覆盖' : saveError ? '重试保存' : '保存'}</Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>

    <ConfirmDialog open={!!pending} title={`${action?.[0] ?? ''}「${pending?.item.name ?? ''}」`}
      description={action?.[1]} confirmLabel={action?.[0]} busy={busy}
      onCancel={() => setPending(undefined)} onConfirm={() => { if (pending) void confirmAction(pending); }} />
    <ConfirmDialog open={resetting} title="重置推演？" confirmLabel="重置"
      description="清除当前推演的名称和预估调整，恢复课程页预估分与个人目标。已保存的推演不变。"
      onCancel={() => setResetting(false)} onConfirm={() => { setDraft(emptyDraft); setMessage(''); setResetting(false); }} />
  </>;
}
