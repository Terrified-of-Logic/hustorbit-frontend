import { DisclosureSummary } from '@/components/common';
import { useId, useState } from 'react';
import { COLLEGES, GRADES, INTEREST_GROUPS, INTERESTS } from '@hustorbit/data';
import type { Grade } from '@hustorbit/rules';
import { request, type ProfileInput, type ProfileRecord } from '@/app/api';
import { useResource } from '@/app/resources';
import { FieldSelect } from '@/components/FieldSelect';
import { SearchSelect } from '@/components/SearchSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface ProfileDraft {
  college: string;
  major: string;
  enrollmentYear: string;
  grade: Grade | '';
  targetCohort: string;
  interests: string[];
  competitionExperience: string;
  weeklyHours: string;
  teamPreference: string;
  improveCourses: string;
  recommendationIntent: string;
}

const TEAM_PREFERENCES = ['个人', '组队', '都可以'];

/** 届别 = 入学年份 + 4；只读展示，删掉一个必填项和一处不一致的来源。 */
function cohortOf(enrollmentYear: string) {
  const year = Number(enrollmentYear);
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? String(year + 4) : '';
}

export function profileDraft(record: ProfileRecord | null): ProfileDraft {
  const year = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', year: 'numeric' }).format(new Date()));
  const enrollmentYear = String(record?.enrollmentYear ?? year);
  return {
    college: record?.college ?? '',
    major: record?.major ?? '',
    enrollmentYear,
    // 年级不预设：默认「大一」会让没注意的大二学生直接写错画像。
    grade: record?.grade ?? '',
    targetCohort: String(record?.targetCohort ?? cohortOf(enrollmentYear)),
    interests: record?.interests ?? [],
    competitionExperience: record?.competitionExperience ?? '',
    weeklyHours: record?.weeklyHours?.toString() ?? '',
    teamPreference: record?.teamPreference ?? '',
    improveCourses: record?.improveCourses.join('、') ?? '',
    recommendationIntent: record?.recommendationIntent === undefined ? '' : String(record.recommendationIntent),
  };
}

export function ProfileFields({ value, onChange }: { value: ProfileDraft; onChange: (next: ProfileDraft) => void }) {
  const id = useId();
  const [customInterest, setCustomInterest] = useState('');
  const directory = useResource<{ name: string; majors: string[] }[]>(request, '/content/colleges');
  const colleges = [...new Map([...COLLEGES, ...(directory.data ?? [])].map((item) => [item.name, item])).values()];
  const majors = colleges.find(({ name }) => name === value.college)?.majors ?? [];
  const customInterests = value.interests.filter((item) => !(INTERESTS as readonly string[]).includes(item));
  const interest = customInterest.trim();
  const canAddInterest = interest && !value.interests.includes(interest) && value.interests.length < 8;

  // 前两组是比赛方向（和推荐直接相关），后两组是素养与发展目标，默认折叠
  const matchGroups = INTEREST_GROUPS.slice(0, 2);
  const moreGroups = INTEREST_GROUPS.slice(2);
  const moreSelected = value.interests.filter((item) => moreGroups.some((group) => (group.items as readonly string[]).includes(item))).length;

  function renderGroup(group: { name: string; items: readonly string[] }) {
    return (
      <div key={group.name} className="space-y-2">
        <p className="meta-zh">{group.name}</p>
        <div className="flex flex-wrap gap-2.5">
          {group.items.map((item) => {
            const selected = value.interests.includes(item);
            return (
              <Button key={item} type="button" size="sm" aria-pressed={selected} disabled={!selected && value.interests.length >= 8}
                variant="choice" className="h-8 max-w-full px-3 text-sm wrap-anywhere whitespace-normal"
                onClick={() => onChange({ ...value, interests: selected
                  ? value.interests.filter((entry) => entry !== item) : [...value.interests, item] })}>
                {item}
              </Button>
            );
          })}
        </div>
      </div>
    );
  }

  function addInterest() {
    if (!canAddInterest) return;
    onChange({ ...value, interests: [...value.interests, interest] });
    setCustomInterest('');
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${id}-college`}>学院 <span className="text-destructive">*</span></Label>
          <SearchSelect id={`${id}-college`} placeholder="搜索学院" value={value.college} options={colleges.map(({ name }) => name)}
            onChange={(college) => {
              const nextMajors = colleges.find(({ name }) => name === college)?.majors ?? [];
              onChange({ ...value, college, major: nextMajors.includes(value.major) ? value.major : '' });
            }} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-major`}>专业 <span className="text-destructive">*</span></Label>
          <SearchSelect id={`${id}-major`} placeholder="搜索专业" value={value.major} options={majors}
            onChange={(major) => onChange({ ...value, major })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-enrollment`}>入学年份 <span className="text-destructive">*</span></Label>
          <Input id={`${id}-enrollment`} type="number" min={2000} max={2100} required value={value.enrollmentYear}
            onChange={(event) => onChange({ ...value, enrollmentYear: event.target.value, targetCohort: cohortOf(event.target.value) || value.targetCohort })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-cohort`}>目标毕业届别</Label>
          <Input id={`${id}-cohort`} readOnly value={value.targetCohort} placeholder="填入学年份后自动得出" className="bg-muted/50" />
        </div>
      </div>

      <fieldset className="space-y-3 border-t border-line pt-5">
        <legend className="text-sm font-medium">年级 <span className="text-destructive">*</span></legend>
        <div className="grid gap-3 sm:grid-cols-4">
          {GRADES.map((grade) => (
            <Button key={grade} type="button" aria-pressed={value.grade === grade} variant="choice" onClick={() => onChange({ ...value, grade })}>
              {grade}
            </Button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-3 border-t border-line pt-5">
        <legend className="flex w-full items-center justify-between text-sm font-medium">
          <span>兴趣</span>
          <span className="meta-zh tabular">已选 {value.interests.length} / 8</span>
        </legend>
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {matchGroups.map(renderGroup)}
          {customInterests.length ? (
            <div className="space-y-2">
              <p className="meta-zh">自定义</p>
              <div className="flex flex-wrap gap-2.5">
                {customInterests.map((interest) => (
                  <Button key={interest} type="button" size="sm" aria-pressed variant="choice"
                    className="h-auto min-h-8 max-w-full py-1 wrap-anywhere whitespace-normal"
                    onClick={() => onChange({ ...value, interests: value.interests.filter((item) => item !== interest) })}>
                    {interest}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <details className="space-y-4 border border-line p-4" open={moreSelected > 0 || undefined}>
          <DisclosureSummary>
            更多偏好 · 素养与发展目标
            {moreSelected ? <span className="meta-zh">已选 {moreSelected}</span> : null}
          </DisclosureSummary>
          <p className="text-sm text-ink-2">素养和发展目标用于画像，不直接参与比赛方向匹配</p>
          <div className="grid gap-x-8 gap-y-5 pt-2 sm:grid-cols-2">
            {moreGroups.map(renderGroup)}
          </div>
        </details>

        <div className="flex items-center gap-3">
          <Input aria-label="自定义兴趣" placeholder="添加自定义兴趣" maxLength={100} value={customInterest}
            onChange={(event) => setCustomInterest(event.target.value)} onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                addInterest();
              }
            }} />
          <Button type="button" variant="outline" onClick={addInterest} disabled={!canAddInterest}>添加</Button>
        </div>
      </fieldset>

      <details className="space-y-4 border border-line p-4">
        <DisclosureSummary>补充偏好（选填）</DisclosureSummary>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`${id}-hours`}>每周可投入小时</Label>
            <Input id={`${id}-hours`} type="number" min={0} max={60} step="any" value={value.weeklyHours}
              onChange={(event) => onChange({ ...value, weeklyHours: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-team`}>组队偏好</Label>
            <FieldSelect id={`${id}-team`} label="组队偏好" value={value.teamPreference} placeholder="未设置"
              onChange={(next) => onChange({ ...value, teamPreference: next })}
              options={[{ value: '', label: '未设置' }, ...TEAM_PREFERENCES.map((item) => ({ value: item, label: item }))]} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor={`${id}-improve`}>想提升的课程</Label>
            <Input id={`${id}-improve`} placeholder="用顿号分隔" value={value.improveCourses}
              onChange={(event) => onChange({ ...value, improveCourses: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-intent`}>推免意向</Label>
            <FieldSelect id={`${id}-intent`} label="推免意向" value={value.recommendationIntent} placeholder="未设置"
              onChange={(next) => onChange({ ...value, recommendationIntent: next })}
              options={[{ value: '', label: '未设置' }, { value: 'true', label: '考虑推免' }, { value: 'false', label: '暂不考虑' }]} />
          </div>
        </div>
      </details>
    </div>
  );
}

export function profileDraftComplete(draft: ProfileDraft) {
  return Boolean(draft.college.trim() && draft.major.trim() && draft.grade && draft.enrollmentYear && draft.targetCohort);
}

export function toProfile(draft: ProfileDraft): Pick<ProfileInput, keyof ProfileDraft> {
  if (!draft.grade) throw new Error('请选择年级');
  const grade = draft.grade;
  return {
    ...draft, grade, college: draft.college.trim(), major: draft.major.trim(),
    enrollmentYear: Number(draft.enrollmentYear), targetCohort: Number(draft.targetCohort),
    competitionExperience: draft.competitionExperience.trim(), teamPreference: draft.teamPreference.trim(),
    weeklyHours: draft.weeklyHours === '' ? undefined : Number(draft.weeklyHours),
    improveCourses: [...new Set(draft.improveCourses.split(/[、,，]/).map((item) => item.trim()).filter(Boolean))],
    recommendationIntent: draft.recommendationIntent === '' ? undefined : draft.recommendationIntent === 'true',
  };
}
