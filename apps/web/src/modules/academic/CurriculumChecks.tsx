import { useState } from 'react';
import { Link } from 'react-router';
import { describeError } from '@/app/api';
import { courseMembershipID, matchCurriculum, useAcademicCatalog } from '@/app/academic-data';
import { useResource } from '@/app/resources';
import { semesterOfEnrollment, useApp, useBingyan, useProfile } from '@/app/store';
import { DisclosureSummary, SectionCard } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function CurriculumMemberships() {
  const { details, curriculum, modules, memberships, assigned, assign } = useAcademicCatalog();
  const { courses: records } = useBingyan();
  const { record } = useProfile();
  const courses = matchCurriculum(records, curriculum, assigned, modules, semesterOfEnrollment(record?.enrollmentYear));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string>();
  const pending = courses.filter((course) => !course.moduleId);
  if (!details.data) return <SectionCard title="课程归属">
    {details.loading ? <p role="status">正在读取培养方案…</p> : <div className="space-y-2">
      <p className="text-sm text-muted-foreground">{details.error ?? '需要匹配培养方案后才能调整课程所属模块。'}</p>
      <Button asChild size="sm" variant="outline"><Link to="/app/academic/curriculum">查看培养方案</Link></Button>
    </div>}
  </SectionCard>;
  return <SectionCard title="课程归属">
    {memberships.error || error ? <p role="alert">{error || memberships.error} <Button size="sm" onClick={memberships.reload}>重试</Button></p> : null}
    {courses.length > 0 ? <details className="space-y-2" open={pending.length > 0 || undefined}>
      <DisclosureSummary>{pending.length} 门待核对 · 展开课程</DisclosureSummary>
      <ul className="divide-y">
        {[...pending, ...courses.filter((course) => course.moduleId)].map((course) => {
          const id = courseMembershipID(course);
          return <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm" key={course.id}>
            <span className="min-w-0 wrap-anywhere">{course.name} {course.term}</span>
            <FieldSelect className="min-w-0 max-w-full sm:w-auto sm:min-w-44" label={`${course.name}所属模块`} value={assigned.get(id) ?? ''}
              disabled={Boolean(busy) || memberships.loading}
              options={[{ value: '', label: course.moduleId && !assigned.get(id)
                ? `自动匹配：${details.data?.modules.find((module) => module.id === course.moduleId)?.name ?? '培养方案'}` : '使用自动匹配' },
                ...(details.data?.modules ?? []).map((module) => ({ value: module.id, label: module.name }))]}
              onChange={async (next) => {
                setBusy(course.id); setError('');
                try { await assign(id, next); }
                catch (cause) { setError(describeError(cause)); }
                finally { setBusy(undefined); }
              }} />
          </li>;
        })}
      </ul>
    </details> : <p className="text-sm text-muted-foreground">添加课程后可确认所属模块。</p>}
  </SectionCard>;
}

export function ExtracurricularCredits() {
  const { account, api } = useApp();
  const { details } = useAcademicCatalog();
  const required = details.data?.extracurricular;
  const path = details.data ? `/curricula/${encodeURIComponent(details.data.id)}/extracurricular-credits` : '';
  const list = useResource<{ items: { id: string; name: string; credits: number; pool: 'required' | 'elective' }[] }>(
    api, path && required ? path : null, account?.id);
  const [name, setName] = useState('');
  const [credits, setCredits] = useState('');
  const [pool, setPool] = useState('required');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!required) return null;
  const items = list.data?.items ?? [];
  const total = (pool: string) => items.filter((item) => item.pool === pool).reduce((sum, item) => sum + item.credits, 0);

  async function save(id?: string) {
    setBusy(true); setError('');
    try {
      if (id) await api(`${path}/${encodeURIComponent(id)}`, { method: 'DELETE' });
      else { await api(path, { method: 'POST', body: { name, credits: Number(credits), pool } }); setName(''); setCredits(''); }
      list.reload();
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }
  return <SectionCard title="课外学分" description="仅填写已认定的活动或实践学分">
    <p className="text-sm">必修 {total('required')}/{required.requiredCredits} 学分 · 选修 {total('elective')}/{required.electiveMinCredits} 学分</p>
    <form className="mt-3 space-y-2" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <fieldset className="grid min-w-0 gap-3 sm:grid-cols-3" disabled={busy}>
        <Label className="flex flex-col items-start">活动名称<Input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">活动学分<Input required type="number" inputMode="decimal" min="0.5" max="20" step="any" value={credits} onChange={(event) => setCredits(event.target.value)} /></Label>
        <div className="space-y-1.5">
          <Label htmlFor="extracurricular-pool">课外类别</Label>
          <FieldSelect id="extracurricular-pool" label="课外类别" value={pool} onChange={setPool}
            options={[{ value: 'required', label: '课外必修' }, { value: 'elective', label: '课外选修' }]} />
        </div>
      </fieldset>
      <Button size="sm" className="max-sm:w-full" disabled={busy}>添加课外学分</Button>
    </form>
    {list.error || error ? <p role="alert">{error || list.error} <Button size="sm" onClick={list.reload}>重试</Button></p> : null}
    <ul className="divide-y">{items.map((item) => <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm" key={item.id}>
      <span className="min-w-0 flex-1 wrap-anywhere">{item.name} · {item.credits} 学分 · {item.pool === 'required' ? '必修' : '选修'}</span>
      <Button size="sm" variant="ghost" disabled={busy} aria-label={`删除学分记录 ${item.name}`} onClick={() => void save(item.id)}>删除</Button>
    </li>)}</ul>
  </SectionCard>;
}
