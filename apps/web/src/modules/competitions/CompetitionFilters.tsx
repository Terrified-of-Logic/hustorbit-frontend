import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { FieldSelect } from '@/components/FieldSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { LEVELS } from './labels';
import type { Filters } from './competition-results';

const scopes = [{ value: 'recognized', label: '本专业加分相关' }, { value: 'all', label: '全部比赛' }];
const teams = [{ value: '', label: '全部组队' }, { value: 'solo', label: '个人' }, { value: 'team', label: '组队' }, { value: 'both', label: '个人或组队' }];
const levels = LEVELS.map((label) => label === '全部' ? { value: '', label: '全部级别' } : { value: label, label });
const sorting = [{ value: 'default', label: '默认排序' }, { value: 'time', label: '按截止时间' }];

interface Props {
  filters: Filters;
  query: string;
  currentYear: string;
  signedIn: boolean;
  scope: string;
  disabled: boolean;
  preview: (draft: Filters) => number | undefined;
  onChange: (filters: Filters, query: string) => void;
}

export function CompetitionFilters({ filters, query, currentYear, signedIn, scope, disabled, preview, onChange }: Props) {
  const [text, setText] = useState(query);
  const [composing, setComposing] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Filters | null>(null);
  const commitSearch = useEffectEvent(() => onChange(filters, text));
  useEffect(() => { setText(query); }, [query, disabled]);
  useEffect(() => {
    if (disabled || composing || query === text) return;
    const timer = window.setTimeout(commitSearch, 300);
    return () => window.clearTimeout(timer);
  }, [disabled, composing, text, query]);

  const reset = { view: 'all', year: currentYear, team: '', level: '', sort: 'default' };
  const years = Array.from({ length: 4 }, (_, i) => {
    const from = Number(currentYear.slice(0, 4)) - i;
    const value = `${from}-${from + 1}`;
    return { value, label: `${value} 学年` };
  });
  if (!years.some(({ value }) => value === filters.year)) years.push({ value: filters.year, label: `${filters.year} 学年` });
  const fields: { key: keyof Filters; label: string; options: typeof scopes }[] = [];
  if (signedIn) fields.push({ key: 'view', label: '赛事范围', options: scopes });
  fields.push({ key: 'year', label: '学年', options: years }, { key: 'team', label: '组队方式', options: teams },
    { key: 'level', label: '级别', options: levels }, { key: 'sort', label: '排序方式', options: sorting });
  const chips = fields.filter(({ key }) => filters[key] !== reset[key]);
  const total = draft && query === text ? preview(draft) : undefined;

  return <div className="space-y-2 border border-line bg-card p-3 sm:p-4">
    <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
      <div className="flex min-w-0 items-center gap-2 xl:flex-1">
        <div className="relative min-w-0 flex-1">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-2" />
          <Input ref={search} aria-label="搜索比赛" placeholder="搜索比赛" enterKeyHint="search" className="competition-search pr-12"
            value={text} onChange={(event) => setText(event.target.value)}
            onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              if (query !== text) onChange(filters, text);
              event.currentTarget.blur();
            }} />
          {text ? <Button variant="ghost" size="icon" aria-label="清空搜索" className="absolute top-1/2 right-0 -translate-y-1/2"
            onClick={() => { setText(''); onChange(filters, ''); search.current?.focus(); }}><X /></Button> : null}
        </div>
        <Sheet open={Boolean(draft)} onOpenChange={(value) => setDraft(value ? filters : null)}>
          <SheetTrigger asChild><Button variant="outline" className="min-h-11 gap-1 px-2 md:hidden"><SlidersHorizontal />筛选</Button></SheetTrigger>
          <SheetContent side="bottom" className="max-h-[90dvh] gap-0">
            <SheetHeader className="shrink-0 border-b pr-14">
              <SheetTitle>筛选比赛</SheetTitle>
              <SheetDescription>按报名截止日划分学年。重置筛选会保留搜索词。</SheetDescription>
            </SheetHeader>
            {draft ? <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4">
              {fields.map(({ key, label, options }) => <fieldset className="min-w-0" key={key}>
                <legend className="mb-2 font-medium">{label}</legend>
                <div className="flex flex-wrap gap-2">
                  {options.map((option) => <Button key={option.value} variant="choice" aria-pressed={draft[key] === option.value}
                    className="h-auto min-h-11 max-w-full grow px-2 py-2 whitespace-normal" onClick={() => setDraft({ ...draft, [key]: option.value })}>
                    {option.label}
                  </Button>)}
                </div>
                {key === 'view' ? <p className="mt-2 text-sm text-ink-2">专业加分：{scope}，含往届参考，不代表一定加分。</p> : null}
              </fieldset>)}
            </div> : null}
            <SheetFooter className="shrink-0 flex-row border-t">
              <Button variant="outline" onClick={() => setDraft(reset)}>重置</Button>
              <Button className="min-w-0 flex-1 whitespace-normal" onClick={() => { if (draft) onChange(draft, text); setDraft(null); }}>
                {total === undefined ? '应用筛选' : `应用筛选 · ${total} 场`}
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>
      <div className="hidden min-w-0 flex-wrap gap-2 md:flex xl:items-center">
        {fields.map(({ key, label, options }) => key === 'sort' ? <div className="flex gap-1" role="group" aria-label={label} key={key}>
          {options.map((option) => <Button key={option.value} variant="choice" aria-pressed={filters.sort === option.value}
            onClick={() => onChange({ ...filters, sort: option.value }, text)}>{option.label}</Button>)}
        </div> : <FieldSelect key={key} className="w-auto min-w-28" label={key === 'view' ? label : `按${label}筛选`}
          value={filters[key]} options={options} onChange={(value) => onChange({ ...filters, [key]: value }, text)} />)}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map(({ key, options }) => {
        const label = options.find((option) => option.value === filters[key])?.label;
        return <Button key={key} variant="secondary" size="sm" aria-label={`移除${label}`} className="gap-1 bg-competition-soft text-competition-ink max-md:min-h-11"
          onClick={() => onChange({ ...filters, [key]: reset[key] }, text)}>{label}<X aria-hidden /></Button>;
      })}
      {filters.view === 'all' ? <span className="text-sm text-ink-2">全部比赛</span> : null}
      {filters.year === currentYear ? <span className="text-sm text-ink-2">{currentYear} 学年</span> : null}
      {chips.length ? <Button variant="link" size="sm" className="ml-auto max-md:min-h-11" onClick={() => onChange(reset, text)}>重置</Button> : null}
    </div>
    {filters.view === 'recognized' ? <p className="text-sm wrap-anywhere text-ink-2">按{scope}筛选，含往届参考。移除「本专业加分相关」可查看全部比赛。</p> : null}
  </div>;
}
