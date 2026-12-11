import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/common';
import { SubNav } from '@/components/SubNav';
import { FieldSelect } from '@/components/FieldSelect';
import { useApp, useData } from '@/app/store';
import { manualParticipated, participatedFromCompetition, readParticipated, writeParticipated, type ParticipatedCompetition } from '@/app/participated';
import { PlanSection } from './index';

function metaOf(item: ParticipatedCompetition) {
  const span = item.eventStart
    ? item.eventEnd && item.eventEnd !== item.eventStart ? `${item.eventStart} ~ ${item.eventEnd}` : item.eventStart
    : undefined;
  return [item.level, item.category, item.edition ? `${item.edition} 届` : undefined, span, item.organizer]
    .filter(Boolean)
    .join(' · ');
}

/** 比赛 → 我参加的比赛：备战计划模块 + 参加过的比赛（记录赛事字段和获奖情况）。 */
export function JoinedCompetitionsPage() {
  const { account } = useApp();
  const catalog = useData();
  const [pick, setPick] = useState('');
  const [custom, setCustom] = useState('');
  const [award, setAward] = useState('');
  const [history, setHistory] = useState<ParticipatedCompetition[]>(() => readParticipated(account?.id));

  const options = useMemo(
    () => catalog.competitions.map((competition) => ({ value: competition.id, label: competition.name })),
    [catalog.competitions],
  );

  function save(next: ParticipatedCompetition[]) {
    setHistory(next);
    writeParticipated(account?.id, next);
  }

  function addCompetition() {
    const picked = catalog.competitions.find((competition) => competition.id === pick);
    const record = picked
      ? participatedFromCompetition(picked as typeof picked & { edition?: number }, award.trim())
      : custom.trim() ? manualParticipated(custom.trim(), award.trim()) : undefined;
    if (!record) return;
    if (history.some((item) => item.id === record.id || item.name === record.name)) return;
    save([record, ...history]);
    setPick('');
    setCustom('');
    setAward('');
  }

  function setAwardOf(id: string, value: string) {
    save(history.map((item) => item.id === id ? { ...item, award: value } : item));
  }

  return (
    <div className="space-y-6">
      <header className="titled-subnav-header">
        <h1 className="h2 flex items-center gap-3">
          <span aria-hidden className="w-1.5 self-stretch min-h-10" style={{ backgroundColor: 'var(--competition)' }} />比赛
        </h1>
        <SubNav group="competitions" />
      </header>

      <section className="space-y-3">
        <PlanSection />
      </section>

      <SectionCard title={`参加过的比赛 · ${history.length} 项`}>
        <div className="grid gap-3 border-b border-line pb-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <FieldSelect label="从赛事中选择" value={pick} placeholder="选择参加过的比赛"
              options={[{ value: '', label: '选择参加过的比赛' }, ...options]} onChange={setPick} />
            <input
              aria-label="自定义比赛名称"
              className="h-10 min-w-0 border border-line bg-card px-3 text-sm"
              placeholder="也可以直接写比赛名"
              value={custom}
              maxLength={60}
              onChange={(event) => setCustom(event.target.value)}
            />
          </div>
          <div className="flex items-end gap-2">
            <label className="min-w-0 flex-1">
              <span className="meta-zh">获奖情况</span>
              <Input className="mt-1" value={award} maxLength={80} placeholder="如 国家级一等奖 / 省级二等奖 / 未获奖"
                onChange={(event) => setAward(event.target.value)} />
            </label>
            <Button type="button" className="gap-1.5" onClick={addCompetition} disabled={!pick && !custom.trim()}>
              <Plus aria-hidden className="size-4" />添加
            </Button>
          </div>
        </div>

        {history.length ? (
          <ul className="divide-y divide-line-strong">
            {history.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
                <div className="min-w-0">
                  <p className="truncate text-base leading-6 font-medium">{item.name}</p>
                  <p className="meta-zh mt-1">{metaOf(item)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Input aria-label={`${item.name}的获奖情况`} className="h-9 w-[180px]" value={item.award} maxLength={80}
                    placeholder="获奖情况" onChange={(event) => setAwardOf(item.id, event.target.value)} />
                  <Button type="button" variant="ghost" size="icon-sm" aria-label={`移除 ${item.name}`}
                    onClick={() => save(history.filter((entry) => entry.id !== item.id))}>
                    <X aria-hidden className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-ink-2">还没有记录参加过的比赛，可以从上面选择或手动填写</p>
        )}
      </SectionCard>
    </div>
  );
}
