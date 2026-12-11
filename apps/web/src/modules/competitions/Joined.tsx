import { useState } from 'react';
import { ArrowUp, Pin, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ConfirmDialog, SectionCard } from '@/components/common';
import { SubNav } from '@/components/SubNav';
import { FieldSelect } from '@/components/FieldSelect';
import { useApp, useData } from '@/app/store';
import {
  participatedFromCompetition, participatedId, readParticipated, writeParticipated,
  type ParticipatedCompetition,
} from '@/app/participated';
import { PlanSection } from './index';

const LEVELS = ['国际级', '国家级', '省级', '校级', '未识别', '自行记录'];

/** 赛事库里没有对应条目时，用户可选的级别。 */
const blankRecord = (): ParticipatedCompetition => ({
  id: participatedId(), name: '', level: '自行记录', award: '', addedAt: '',
  category: '', organizer: '', edition: undefined,
  registrationStart: '', registrationEnd: '', eventStart: '', eventEnd: '', entryUrl: '',
});

function metaOf(item: ParticipatedCompetition) {
  const span = item.eventStart
    ? item.eventEnd && item.eventEnd !== item.eventStart ? `${item.eventStart} ~ ${item.eventEnd}` : item.eventStart
    : undefined;
  const register = item.registrationStart
    ? item.registrationEnd && item.registrationEnd !== item.registrationStart
      ? `报名 ${item.registrationStart} ~ ${item.registrationEnd}`
      : `报名 ${item.registrationStart}`
    : undefined;
  return [item.level, item.category, item.edition ? `${item.edition} 届` : undefined, span, register, item.organizer]
    .filter(Boolean)
    .join(' · ');
}

/** 名称框 + 始终可见的下拉候选；选中库里赛事时其余字段只读。 */
function CompetitionPicker({
  value, onInput, onPick, onClear,
}: { value: string; onInput: (text: string) => void; onPick: (name: string) => void; onClear: () => void }) {
  const catalog = useData();
  const [open, setOpen] = useState(false);
  const keyword = value.trim();
  const options = catalog.competitions
    .filter((item) => !keyword || item.name.includes(keyword))
    .slice(0, 8);

  return <div className="relative">
    <Input
      value={value}
      maxLength={60}
      placeholder="搜索赛事库，或直接写比赛名"
      aria-label="比赛名称"
      autoComplete="off"
      onFocus={() => setOpen(true)}
      onBlur={() => window.setTimeout(() => setOpen(false), 120)}
      onChange={(event) => { onInput(event.target.value); onClear(); setOpen(true); }}
    />
    {open ? <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto border border-line-strong bg-card">
      {options.length ? options.map((item) => (
        <li key={item.id}>
          <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-paper-2"
            onMouseDown={(event) => { event.preventDefault(); onPick(item.name); setOpen(false); }}>
            {item.name}
          </button>
        </li>
      )) : <li className="px-3 py-2 text-sm text-ink-2">赛事库里没有这个名称，添加时按手填记录</li>}
    </ul> : null}
  </div>;
}

function ParticipatedForm({ initial, onSave, onClose }: {
  initial?: ParticipatedCompetition;
  onSave: (record: ParticipatedCompetition) => void;
  onClose: () => void;
}) {
  const isNew = !initial;
  const catalog = useData();
  const [draft, setDraft] = useState<ParticipatedCompetition>(() => initial ?? blankRecord());
  const [libraryId, setLibraryId] = useState<string | undefined>(() =>
    initial && catalog.competitions.some((item) => item.id === initial.id) ? initial.id : undefined);
  const locked = Boolean(libraryId);
  const patch = (value: Partial<ParticipatedCompetition>) => setDraft((current) => ({ ...current, ...value }));

  function pick(name: string) {
    const competition = catalog.competitions.find((item) => item.name === name);
    if (!competition) {
      patch({ name });
      setLibraryId(undefined);
      return;
    }
    const snapshot = participatedFromCompetition(competition as typeof competition & { edition?: number }, draft.award);
    setDraft({ ...snapshot, award: draft.award, addedAt: initial?.addedAt ?? snapshot.addedAt });
    setLibraryId(competition.id);
  }

  function submit() {
    const name = draft.name.trim();
    if (!name) return;
    const base = libraryId
      ? (() => {
        const competition = catalog.competitions.find((item) => item.id === libraryId);
        const snapshot = competition
          ? participatedFromCompetition(competition as typeof competition & { edition?: number }, draft.award.trim())
          : draft;
        return { ...snapshot, id: libraryId, addedAt: initial?.addedAt ?? snapshot.addedAt };
      })()
      : {
        ...draft,
        name,
        id: initial && !catalog.competitions.some((item) => item.id === initial.id) ? initial.id : participatedId(),
        level: draft.level || '自行记录',
        award: draft.award.trim(),
        addedAt: initial?.addedAt ?? new Date().toISOString(),
      };
    onSave(base);
  }

  return <div className="space-y-4">
    <fieldset disabled={locked} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="pc-name">比赛名称</Label>
        {locked ? <div className="flex items-center gap-2">
          <Input id="pc-name" value={draft.name} readOnly className="flex-1" />
          {isNew ? <Button type="button" variant="outline" size="sm"
            onClick={() => { setLibraryId(undefined); patch(blankRecord()); }}>重新选择</Button> : null}
        </div> : <CompetitionPicker value={draft.name} onInput={(text) => patch({ name: text })}
          onPick={pick} onClear={() => setLibraryId(undefined)} />}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pc-level">级别</Label>
          <FieldSelect id="pc-level" label="级别" value={draft.level}
            onChange={(next) => patch({ level: next })}
            options={LEVELS.map((item) => ({ value: item, label: item }))} />
        </div>
        <Label className="flex flex-col items-start">类别
          <Input className="mt-1.5" value={draft.category ?? ''} maxLength={40}
            onChange={(event) => patch({ category: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start">届次
          <Input className="mt-1.5" type="number" min={1900} max={2100} value={draft.edition ?? ''}
            onChange={(event) => patch({ edition: event.target.value ? Number(event.target.value) : undefined })} />
        </Label>
        <Label className="flex flex-col items-start">主办方
          <Input className="mt-1.5" value={draft.organizer ?? ''} maxLength={60}
            onChange={(event) => patch({ organizer: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start">报名开始
          <Input className="mt-1.5" type="date" value={draft.registrationStart ?? ''}
            onChange={(event) => patch({ registrationStart: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start">报名截止
          <Input className="mt-1.5" type="date" value={draft.registrationEnd ?? ''}
            onChange={(event) => patch({ registrationEnd: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start">赛事开始
          <Input className="mt-1.5" type="date" value={draft.eventStart ?? ''}
            onChange={(event) => patch({ eventStart: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start">赛事结束
          <Input className="mt-1.5" type="date" value={draft.eventEnd ?? ''}
            onChange={(event) => patch({ eventEnd: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start sm:col-span-2">赛事链接
          <Input className="mt-1.5" value={draft.entryUrl ?? ''} placeholder="https://"
            onChange={(event) => patch({ entryUrl: event.target.value })} />
        </Label>
      </div>
    </fieldset>
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
      <Label className="flex flex-col items-start">获奖情况
        <Input className="mt-1.5" value={draft.award} maxLength={80} placeholder="如 国家级一等奖 / 省级二等奖 / 未获奖"
          onChange={(event) => patch({ award: event.target.value })} />
      </Label>
      <Label className="flex flex-col items-start">对应加分
        <Input className="mt-1.5" type="number" min={0} max={60} step={0.5} value={draft.bonus ?? ''}
          placeholder="如 5"
          onChange={(event) => patch({ bonus: event.target.value === '' ? undefined : Number(event.target.value) })} />
      </Label>
    </div>
    <div className="flex items-center justify-end gap-2">
      <Button type="button" variant="outline" onClick={onClose}>取消</Button>
      <Button type="button" disabled={!draft.name.trim()} onClick={submit}>{initial ? '保存' : '添加'}</Button>
    </div>
  </div>;
}

/** 比赛 → 我参加的比赛：备战计划模块 + 参加过的比赛（记录赛事字段和获奖情况）。 */
export function JoinedCompetitionsPage() {
  const { account } = useApp();
  const [history, setHistory] = useState<ParticipatedCompetition[]>(() => readParticipated(account?.id));
  const [editor, setEditor] = useState<{ mode: 'add' } | { mode: 'edit'; id: string } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ParticipatedCompetition | null>(null);

  function save(next: ParticipatedCompetition[]) {
    setHistory(next);
    writeParticipated(account?.id, next);
  }

  function move(index: number, to: number) {
    if (to < 0 || to >= history.length) return;
    const next = [...history];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    save(next);
  }

  const editing = editor?.mode === 'edit' ? history.find((item) => item.id === editor.id) : undefined;
  const bonus = history.reduce((sum, item) => sum + Math.max(0, item.bonus ?? 0), 0);

  return (
    <div className="space-y-6">
      <header className="titled-subnav-header">
        <h1 className="h2 flex items-center gap-3">
          <span aria-hidden className="w-1.5 self-stretch min-h-10" style={{ backgroundColor: 'var(--competition)' }} />比赛
        </h1>
        <SubNav group="competitions" />
      </header>

      <Card style={{ borderTop: '2px solid var(--competition)' }}>
        <CardContent className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="meta-zh">合计加分</div>
            <p className="mt-2 flex items-baseline gap-2 leading-none tabular-nums">
              <span className="text-[56px] font-normal" style={{ color: 'var(--competition)' }}>{bonus}</span>
              <span className="text-base text-ink-2">分</span>
            </p>
          </div>
          <p className="text-sm text-ink-2">来自 {history.length} 项参加记录</p>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <PlanSection />
      </section>

      <SectionCard title="参加过的比赛" titleStyle={{ fontSize: 24, lineHeight: '32px' }}
        description={history.length ? `共 ${history.length} 项` : undefined}
        actions={
        <Button size="sm" className="gap-1.5" onClick={() => setEditor({ mode: 'add' })}>
          <Plus aria-hidden className="size-4" />添加比赛
        </Button>
      }>
        <div className={history.length ? 'min-h-[60vh]' : 'grid min-h-[60vh] place-items-center'}>
          {history.length ? <ul className="divide-y divide-line-strong">
            {history.map((item, index) => (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 py-5 first:pt-1">
                <div className="min-w-0">
                  <p className="truncate text-[20px] leading-7 font-medium">{item.name}</p>
                  <p className="meta-zh mt-1">{metaOf(item)}</p>
                  <p className="mt-2 text-sm">
                    <span className="text-ink-2">获奖情况：</span>
                    {item.award || <span className="text-ink-2">未填写</span>}
                    {item.bonus ? <span className="ml-2" style={{ color: 'var(--competition)' }}>· 加分 {item.bonus} 分</span> : null}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button size="icon-sm" variant="ghost" aria-label={`上移 ${item.name}`} disabled={index === 0}
                    onClick={() => move(index, index - 1)}>
                    <ArrowUp aria-hidden className="size-4" />
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`置顶 ${item.name}`} disabled={index === 0}
                    onClick={() => move(index, 0)}>
                    <Pin aria-hidden className="size-4" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditor({ mode: 'edit', id: item.id })}>编辑</Button>
                  <Button size="sm" variant="ghost" aria-label={`删除 ${item.name}`}
                    onClick={() => save(history.filter((entry) => entry.id !== item.id))}>
                    <X aria-hidden className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul> : <p className="text-base text-ink-2">还没有记录参加过的比赛</p>}
        </div>
      </SectionCard>

      <ConfirmDialog open={pendingDelete !== null}
        title={`删除「${pendingDelete?.name ?? ''}」`}
        description="删除后这条参赛记录和对应加分都会移除，无法撤销。"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { if (pendingDelete) save(history.filter((entry) => entry.id !== pendingDelete.id)); setPendingDelete(null); }} />

      <Sheet open={editor !== null} onOpenChange={(open) => { if (!open) setEditor(null); }}>
        <SheetContent side="right" className="w-full! max-w-[520px]! gap-0 p-0">
          <SheetHeader className="shrink-0 border-b pr-14">
            <SheetTitle>{editor?.mode === 'edit' ? '编辑参加过的比赛' : '添加参加过的比赛'}</SheetTitle>
            <SheetDescription>赛事信息来自赛事库时不可修改，获奖情况随时可以补</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {editor ? <ParticipatedForm key={editing?.id ?? 'add'} initial={editing}
              onClose={() => setEditor(null)}
              onSave={(record) => {
                save(editing
                  ? history.map((item) => item.id === editing.id ? record : item)
                  : [record, ...history]);
                setEditor(null);
              }} /> : null}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
