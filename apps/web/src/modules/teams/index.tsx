import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from 'cn';
import { Check, Circle, Copy, Plus, UserPlus, X } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { INTERESTS } from '@hustorbit/data';
import { buildPrepTimeline, competitionStatus } from '@hustorbit/rules';
import type { Competition, Interest } from '@hustorbit/rules';
import { useApp, useData } from '@/app/store';
import { describeError } from '@/app/api';
import { useResource } from '@/app/resources';
import { ConfirmDialog, EmptyState, Reveal, StateBanner } from '@/components/common';
import { SubNav } from '@/components/SubNav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { shortDate } from '@/lib/format';
import type { Team, TeamMember } from './types';

const STATUS_LABEL = { open: '报名中', closing: '即将截止', upcoming: '未开放报名', unannounced: '待公布', closed: '已截止' } as const;

const AVATAR_TONES = ['bg-ink text-paper'];

function toneOf(nickname: string): string {
  let hash = 0;
  for (const char of nickname) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function Avatar({ member }: { member: TeamMember }) {
  return (
    <span
      title={member.nickname}
      className={cn('flex size-7 shrink-0 items-center justify-center text-xs font-medium', toneOf(member.nickname))}
    >
      {member.nickname.slice(0, 1)}
    </span>
  );
}

interface CreateInput {
  name: string;
  competitionId: string;
  maxSize: number;
  neededRoles: Interest[];
  intro: string;
}

interface Feedback {
  target: string;
  path: string;
  status: 'pending' | 'error' | 'success';
  message: string;
}

function ActionFeedback({ feedback }: { feedback?: Feedback }) {
  if (!feedback) return null;
  const failed = feedback.status === 'error';
  return <p role={failed ? 'alert' : 'status'} className={cn('text-sm wrap-anywhere', failed ? 'text-destructive-ink' : 'text-muted-foreground')}>
    {feedback.message}
  </p>;
}

function MyTeamCard({
  team,
  competition,
  today,
  meId,
  busy,
  feedback,
  onToggleNode,
  onAddTask,
  onToggleTask,
  onRemoveTask,
  onLeave,
  onDecide,
}: {
  team: Team;
  competition: Competition | undefined;
  today: string;
  meId: string;
  busy: boolean;
  feedback?: Feedback;
  onToggleNode: (nodeId: string) => void;
  onAddTask: (title: string, assigneeId: string | null) => Promise<boolean>;
  onToggleTask: (taskId: string) => void;
  onRemoveTask: (taskId: string) => void;
  onLeave: () => void;
  onDecide: (id: string, accept: boolean) => void;
}) {
  const [taskTitle, setTaskTitle] = useState('');
  const [assignee, setAssignee] = useState('none');
  const [copyStatus, setCopyStatus] = useState('');
  // 卡片默认只留一行摘要：之前五段内容全展开，加三个队要滚约 2000px 才看得到「招募中」。
  const [expanded, setExpanded] = useState(false);

  const isOwner = team.ownerId === meId;
  const nodes = competition ? buildPrepTimeline(competition, today) : [];
  const done = nodes.filter((node) => team.checked[node.id]).length;
  const openTasks = team.tasks.filter((task) => !task.done).length;
  const nodeAction = feedback?.path.includes('/nodes/');
  const reviewAction = feedback?.path.includes('/applications/');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(team.id);
      setCopyStatus('已复制');
    } catch {
      setCopyStatus('请手动复制');
    }
  };

  return (
    <Card className="relative">
      <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-competition" />
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {team.name}
          {isOwner ? <Badge variant="secondary">我发起的</Badge> : null}
          {competition ? <Badge variant="outline">{STATUS_LABEL[competitionStatus(competition, today)]}</Badge> : null}
        </CardTitle>
        <CardDescription>
          {competition ? `${competition.name} · 报名截止 ${competition.registrationEnd}` : '比赛信息暂缺'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="tabular">成员 {team.members.length} / {team.maxSize}</span>
          <span className="text-muted-foreground">{team.neededRoles.length > 0 ? `还在找：${team.neededRoles.join('、')}` : '角色已齐'}</span>
          {nodes.length ? <span className="tabular text-muted-foreground">节点 {done} / {nodes.length}</span> : null}
          <span className="tabular text-muted-foreground">待办任务 {openTasks}</span>
          {isOwner && team.applications?.length ? <span className="font-medium">待审申请 {team.applications.length}</span> : null}
          <Button variant="ghost" size="sm" className="ml-auto" aria-label={`${expanded ? '收起' : '展开'} ${team.name}`} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? '收起' : '展开'}
          </Button>
        </div>
        {!expanded && <ActionFeedback feedback={feedback} />}
        {expanded ? <>
        <div className="space-y-2">
          <ul className="grid gap-2 sm:grid-cols-2">
            {team.members.map((member) => (
              <li key={member.id} className="flex items-center gap-2 rounded-lg bg-muted/50 px-2.5 py-2">
                <Avatar member={member} />
                <div className="min-w-0">
                  <div className="truncate text-sm">
                    {member.nickname}
                    {member.id === meId ? '（我）' : ''}
                    {member.role === '队长' ? ' · 队长' : ''}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {isOwner && team.applications?.length ? <div className="space-y-2">
          <h3 className="text-sm font-medium">入队申请</h3>
          <ul className="divide-y">{team.applications.map((item) => <li key={item.userId} className="flex flex-wrap items-center gap-2 py-2 text-sm">
            <span className="min-w-0 flex-1 break-words">{item.nickname}</span>
            <Button size="sm" variant="outline" disabled={busy} aria-label={`拒绝 ${item.nickname} 的申请`} onClick={() => onDecide(item.userId, false)}>拒绝</Button>
            <Button size="sm" disabled={busy} aria-label={`同意 ${item.nickname} 加入`} onClick={() => onDecide(item.userId, true)}>同意加入</Button>
          </li>)}</ul>
        </div> : null}

        {reviewAction && <ActionFeedback feedback={feedback} />}
        {nodes.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">共享备战时间线</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {done} / {nodes.length}
              </span>
            </div>
            <Progress aria-label="共享备战进度" aria-valuetext={`已完成 ${done} / ${nodes.length} 个节点`} value={(done / nodes.length) * 100} />
            {nodeAction && <ActionFeedback feedback={feedback} />}
            <ul className="space-y-1">
              {nodes.map((node) => {
                const checked = team.checked[node.id] === true;
                return (
                  <li key={node.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      disabled={busy}
                      onClick={() => onToggleNode(node.id)}
                      className="control-focus flex min-h-11 w-full cursor-pointer items-start gap-2 px-2 py-2 text-left transition-colors hover:bg-brand-soft disabled:opacity-60"
                    >
                      {checked ? (
                        <Check className="mt-0.5 size-4 shrink-0 text-success" />
                      ) : (
                        <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className={cn('text-sm', checked && 'text-muted-foreground line-through')}>{node.title}</span>
                        <span className="ml-2 text-xs text-muted-foreground tabular-nums">{shortDate(node.date)}</span>
                        {node.past ? (
                          <Badge variant="outline" className="ml-2 text-muted-foreground">已过期</Badge>
                        ) : null}
                        <span className="block text-xs text-muted-foreground">{node.note}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <div className="space-y-2">
          <h3 className="text-sm font-medium">任务{team.tasks.length ? ` · 已完成 ${team.tasks.length - openTasks} / ${team.tasks.length}` : ''}</h3>
          {team.tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">还没有任务</p>
          ) : (
            <ul className="space-y-1">
              {team.tasks.map((task) => (
                <li key={task.id} className="flex items-center gap-1 hover:bg-brand-soft">
                  {/* 整行是勾选热区；之前只有 16×16 的图标可点，紧挨着删除键。 */}
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={task.done}
                    disabled={busy}
                    onClick={() => onToggleTask(task.id)}
                    className="control-focus flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 px-2 text-left disabled:opacity-60"
                  >
                    {task.done ? <Check className="size-4 shrink-0 text-success" /> : <Circle className="size-4 shrink-0 text-muted-foreground" />}
                    <span className={cn('min-w-0 flex-1 text-sm wrap-anywhere', task.done && 'text-muted-foreground line-through')}><span className="sr-only">完成 </span>{task.title}</span>
                    <span className="max-w-1/3 truncate text-xs text-muted-foreground">
                      {team.members.find((member) => member.id === task.assigneeId)?.nickname ?? '未认领'}
                    </span>
                  </button>
                  <Button type="button" variant="ghost" size="icon-lg" disabled={busy} aria-label={`删除任务 ${task.title}`} onClick={() => onRemoveTask(task.id)}>
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(7rem,30%)_auto]"
            onSubmit={async (event) => {
              event.preventDefault();
              const title = taskTitle.trim();
              if (!title || busy) return;
              if (await onAddTask(title, assignee === 'none' ? null : assignee)) setTaskTitle('');
            }}
          >
            <Input aria-label="新任务" className="max-sm:col-span-2" maxLength={100} disabled={busy} value={taskTitle} placeholder="新任务" onChange={(event) => setTaskTitle(event.target.value)} />
            <Select disabled={busy} value={assignee} onValueChange={setAssignee}>
              <SelectTrigger aria-label="任务负责人" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value="none">未认领</SelectItem>
                {team.members.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    {member.nickname}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="submit" variant="outline" aria-label="添加任务" disabled={busy || !taskTitle.trim()}>
              <Plus className="size-3.5" />
              添加
            </Button>
          </form>
          {!reviewAction && !nodeAction && <ActionFeedback feedback={feedback} />}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div className="flex flex-wrap items-center gap-2 text-sm wrap-anywhere text-muted-foreground">
            <span>
              邀请码 <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">{team.id}</code>
            </span>
            <Button variant="ghost" size="sm" onClick={copy}>
              <Copy className="size-3.5" />
              <span aria-live="polite">{copyStatus || '复制'}</span>
            </Button>
          </div>
          <Button variant="outline" size="sm" disabled={busy} onClick={onLeave}>
            {isOwner ? (team.members.length > 1 ? '退出并转让' : '解散队伍') : '退出队伍'}
          </Button>
        </div>
        </> : null}
      </CardContent>
    </Card>
  );
}

function RecruitCard({
  team,
  competition,
  today,
  onJoin,
  busy,
  feedback,
}: {
  team: Team;
  competition: Competition | undefined;
  today: string;
  onJoin: () => void;
  busy: boolean;
  feedback?: Feedback;
}) {
  const memberCount = team.memberCount ?? team.members.length;
  const full = memberCount >= team.maxSize;
  const owner = team.members.find((member) => member.id === team.ownerId);
  return (
    <Card className="flex h-full flex-col motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-0.5">
      <CardHeader>
        <CardTitle className="text-base">{team.name}</CardTitle>
        <CardDescription>
          {competition ? `${competition.name} · ${STATUS_LABEL[competitionStatus(competition, today)]}` : '比赛信息暂缺'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <p className="text-sm wrap-anywhere text-muted-foreground">{team.intro}</p>
        {owner ? (
          <div className="flex items-center gap-2">
            <Avatar member={owner} />
            <span className="min-w-0 text-sm wrap-anywhere">
              {owner.nickname} 发起 · {owner.college} · {owner.grade}
            </span>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>
            {memberCount} / {team.maxSize} 人
          </span>
          <span>·</span>
          <span>{team.neededRoles.length > 0 ? `缺 ${team.neededRoles.join('、')}` : '角色已齐'}</span>
        </div>
        <div className="mt-auto">
          {full ? <p className="text-sm text-muted-foreground">已满员</p> : (
            <Button size="sm" variant="outline" className="w-full" disabled={busy || team.applicationStatus === 'pending'} data-action="join" onClick={onJoin}>
              {team.applicationStatus === 'pending' ? '等待队长审核' : team.applicationStatus === 'rejected' ? '重新申请' : '申请加入'}
            </Button>
          )}
          <ActionFeedback feedback={feedback} />
        </div>
      </CardContent>
    </Card>
  );
}

function CreateTeamDialog({
  onClose, competitions, today, defaultCompetitionId, onCreate,
}: {
  onClose: () => void;
  competitions: Competition[];
  today: string;
  defaultCompetitionId: string | null;
  onCreate: (input: CreateInput) => Promise<void>;
}) {
  const options = useMemo(() => {
    const available: Competition[] = [];
    const closed: Competition[] = [];
    for (const item of competitions) (competitionStatus(item, today) === 'closed' ? closed : available).push(item);
    return available.concat(closed);
  }, [competitions, today]);
  const [name, setName] = useState('');
  const [competitionId, setCompetitionId] = useState('');
  const [maxSize, setMaxSize] = useState('3');
  const [roles, setRoles] = useState<Interest[]>([]);
  const [intro, setIntro] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [discard, setDiscard] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const initialCompetition = useRef('');

  // 只在首次拿到比赛列表时填入默认值，后台刷新不重置正在编辑的内容。
  useEffect(() => {
    if (initialCompetition.current || !options.length) return;
    initialCompetition.current = options.find((item) => item.id === defaultCompetitionId)?.id ?? options[0].id;
    setCompetitionId(initialCompetition.current);
  }, [defaultCompetitionId, options]);

  function requestClose() {
    if (saving) return;
    if (name || intro || roles.length || maxSize !== '3' || competitionId !== initialCompetition.current) setDiscard(true);
    else onClose();
  }

  function showError(message: string) {
    setError(message);
    requestAnimationFrame(() => {
      errorRef.current?.focus({ preventScroll: true });
      errorRef.current?.scrollIntoView({ block: 'center' });
    });
  }

  async function submit() {
    if (saving) return;
    const trimmed = name.trim();
    const size = Number(maxSize);
    if (trimmed.length < 2) return showError('队名至少 2 个字符');
    if (!options.some((item) => item.id === competitionId)) return showError('请选择目标比赛');
    if (!Number.isInteger(size) || size < 2 || size > 10) return showError('人数上限需为 2 到 10 的整数');
    if (!roles.length) return showError('请至少选择一个招募角色');
    setError('');
    setSaving(true);
    try {
      await onCreate({ name: trimmed, competitionId, maxSize: size, neededRoles: roles, intro: intro.trim() || '暂无介绍' });
    } catch (cause) {
      showError(describeError(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) requestClose(); }}>
      <DialogContent className="mobile-editor scroll-pb-28 sm:max-w-md" showCloseButton={!saving}
        onOpenAutoFocus={(event) => {
          if (window.matchMedia('(pointer: coarse)').matches) {
            event.preventDefault();
            titleRef.current?.focus();
          }
        }}>
        <DialogHeader>
          <DialogTitle ref={titleRef} tabIndex={-1}>创建队伍</DialogTitle>
          <DialogDescription>选一个目标比赛，写清楚还在找什么角色</DialogDescription>
        </DialogHeader>
        <form id="create-team-form" className="min-w-0 space-y-4" noValidate aria-busy={saving}
          onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <div className="space-y-1.5">
            <Label htmlFor="team-name">队名</Label>
            <Input id="team-name" required maxLength={50} disabled={saving} value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="team-competition">目标比赛</Label>
            <Select disabled={saving || !options.length} value={competitionId} onValueChange={setCompetitionId}>
              <SelectTrigger id="team-competition" className="w-full">
                <SelectValue placeholder={options.length ? '选一个比赛' : '暂无可选比赛'} />
              </SelectTrigger>
              <SelectContent position="popper">
                {options.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}（{STATUS_LABEL[competitionStatus(item, today)]}）
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="team-size">人数上限（2–10 人）</Label>
            <Input id="team-size" type="number" inputMode="numeric" required min={2} max={10} disabled={saving} value={maxSize} onChange={(event) => setMaxSize(event.target.value)} />
          </div>
          <fieldset className="min-w-0 space-y-2" disabled={saving}>
            <legend className="text-sm font-medium">还在找的角色（已选 {roles.length} / 8）</legend>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((role) => {
                const selected = roles.includes(role);
                return (
                  <Button key={role} type="button" size="sm" variant={selected ? 'default' : 'outline'}
                    aria-pressed={selected} disabled={!selected && roles.length >= 8}
                    onClick={() => setRoles(selected ? roles.filter((item) => item !== role) : [...roles, role])}>
                    {role}
                  </Button>
                );
              })}
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="team-intro">一句话介绍（选填）</Label>
            <Textarea id="team-intro" className="scroll-mb-24" rows={2} maxLength={500} disabled={saving} value={intro} onChange={(event) => setIntro(event.target.value)} />
          </div>
          {error ? <p ref={errorRef} tabIndex={-1} role="alert" className="text-sm wrap-anywhere text-destructive-ink">{error}</p> : null}
        </form>
        <DialogFooter className="mobile-form-footer flex-row max-sm:[&>button]:flex-1">
          <Button type="button" variant="outline" disabled={saving} onClick={requestClose}>取消</Button>
          <Button type="submit" form="create-team-form" disabled={saving || !options.length}>
            {saving ? '正在创建…' : '创建'}
          </Button>
        </DialogFooter>
        <ConfirmDialog open={discard} title="放弃创建队伍？" description="已填写的队伍信息不会保存。"
          confirmLabel="放弃创建" onCancel={() => setDiscard(false)} onConfirm={onClose} />
      </DialogContent>
    </Dialog>
  );
}

export function TeamsPage() {
  const { account, api } = useApp();
  const { competitions, today, error } = useData();
  const [searchParams, setSearchParams] = useSearchParams();
  const filterId = searchParams.get('competition');
  const list = useResource<{ items: Team[] }>(api,
    `/teams${filterId ? `?${new URLSearchParams({ competitionId: filterId })}` : ''}`, account?.id);
  const [createOpen, setCreateOpen] = useState(false);
  const [leaving, setLeaving] = useState<Team | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>();
  const busy = feedback?.status === 'pending';
  const feedbackFor = (target: string) => feedback?.target === target ? feedback : undefined;
  const lock = useRef(false);

  const teams = list.data?.items ?? [];
  const byId = useMemo(() => new Map(competitions.map((item) => [item.id, item])), [competitions]);
  const myTeams = teams.filter((team) => team.mine);
  const recruiting = teams.filter((team) => !team.mine);
  const filterCompetition = filterId ? byId.get(filterId) : undefined;
  const meID = account?.id ?? '';

  async function mutate(target: string, path: string, options: Parameters<typeof api>[1], success = '已保存') {
    if (lock.current) return false;
    lock.current = true;
    setNotice(null);
    setFeedback({ target, path, status: 'pending', message: '正在提交…' });
    try {
      // 大部分队伍操作成功时返回 204，不能用响应内容判断是否成功。
      await api(path, options);
      list.reload();
      setFeedback({ target, path, status: 'success', message: success });
      return true;
    } catch (cause) {
      setFeedback({ target, path, status: 'error', message: describeError(cause) });
      return false;
    } finally {
      lock.current = false;
    }
  }

  function join(id: string, target: string) {
    const code = id.trim().toUpperCase();
    return mutate(target, `/teams/${encodeURIComponent(code)}/applications`, { method: 'POST' }, '已提交申请，等待队长审核。');
  }

  async function leave(team: Team) {
    if (await mutate('leave', `/teams/${encodeURIComponent(team.id)}/membership`, { method: 'DELETE' })) {
      setLeaving(null);
      setNotice('已退出队伍');
    }
  }

  async function create(input: CreateInput) {
    const result = await api<{ id: string }>('/teams', { method: 'POST', body: input });
    list.reload();
    setFeedback(undefined);
    setCreateOpen(false);
    setNotice(`已创建「${input.name}」，邀请码 ${result.id}`);
  }

  function changeTeam(id: string, path: string, options: Parameters<typeof api>[1]) {
    return mutate(id, `/teams/${encodeURIComponent(id)}${path}`, options);
  }

  const leavingIsOwner = leaving?.ownerId === meID;
  const leavingSole = leaving?.members.length === 1;
  return (
    <div className="space-y-6">
      <header className="titled-subnav-header">
        <h1 className="h2 flex items-center gap-3">
          <span aria-hidden className="w-1.5 self-stretch min-h-10" style={{ backgroundColor: 'var(--competition)' }} />比赛
        </h1>
        <SubNav group="competitions" />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={busy || list.loading} onClick={list.reload}>刷新</Button>
          <Button data-action="create-team" disabled={busy} onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            创建队伍
          </Button>
        </div>
      </header>

      {list.loading ? <p role="status" className="text-sm">正在读取队伍…</p> : null}
      {list.error ? <p role="alert" className="text-sm text-destructive-ink">{list.error}</p> : null}
      {error ? <StateBanner kind="warning" title="竞赛数据加载失败" description="队伍照常显示，比赛名称和备战时间线暂缺" /> : null}
      {notice ? (
        <p className="text-sm text-muted-foreground" role="status">
          {notice}
        </p>
      ) : null}

      <section className="space-y-3" data-reveal>
        <h2 className="text-base font-semibold">我的队伍</h2>
        {myTeams.length === 0 ? (
          <EmptyState title="还没有加入队伍" description="申请加入招募中的队伍，或创建自己的队伍" />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {myTeams.map((team, index) => (
              <Reveal key={team.id} delay={Math.min(index, 5) * 0.03} className="h-full">
                <MyTeamCard
                  team={team}
                  competition={byId.get(team.competitionId)}
                  today={today}
                  meId={meID}
                  busy={busy || list.stale}
                  feedback={feedbackFor(team.id)}
                  onToggleNode={(nodeId) => changeTeam(team.id, `/nodes/${encodeURIComponent(nodeId)}`, {
                    method: 'PUT', body: { done: !team.checked[nodeId] },
                  })}
                  onAddTask={(title, assigneeId) => changeTeam(team.id, '/tasks', { method: 'POST', body: { title, assigneeId } })}
                  onToggleTask={(taskId) => changeTeam(team.id, `/tasks/${encodeURIComponent(taskId)}`, {
                    method: 'PUT', body: { done: !team.tasks.find(({ id }) => id === taskId)?.done },
                  })}
                  onRemoveTask={(taskId) => changeTeam(team.id, `/tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' })}
                  onDecide={(applicant, accept) => changeTeam(team.id, `/applications/${encodeURIComponent(applicant)}`, {
                    method: 'PUT', body: { accept },
                  })}
                  onLeave={() => setLeaving(team)}
                />
              </Reveal>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3" data-reveal>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">招募中</h2>
          <form className="min-w-0 space-y-2 max-sm:w-full" aria-busy={feedbackFor('invite')?.status === 'pending'}
            onSubmit={async (event) => {
              event.preventDefault();
              if (!joinCode.trim() || busy) return;
              if (await join(joinCode, 'invite')) setJoinCode('');
            }}>
            <div className="flex min-w-0 items-center gap-2">
              <Label className="sr-only" htmlFor="join-code">队伍邀请码</Label>
              <Input id="join-code" className="min-w-0 flex-1 sm:w-36 sm:flex-none" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
                disabled={busy} value={joinCode} placeholder="邀请码" onChange={(event) => {
                  setJoinCode(event.target.value);
                  if (feedbackFor('invite')) setFeedback(undefined);
                }} />
              <Button type="submit" variant="outline" disabled={busy || !joinCode.trim()}>
                <UserPlus className="size-3.5" />申请加入
              </Button>
            </div>
            <ActionFeedback feedback={feedbackFor('invite')} />
          </form>
        </div>
        {filterId ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>只看：{filterCompetition?.name ?? filterId}</span>
            <Button variant="ghost" size="sm" onClick={() => setSearchParams({})}>
              看全部
            </Button>
          </div>
        ) : null}
        {recruiting.length === 0 ? (
          <EmptyState
            title="没有符合条件的队伍"
            description={filterId ? '这个比赛还没有队伍' : '现在没有招募中的队伍'}
            action={
              <Button size="sm" disabled={busy} onClick={() => setCreateOpen(true)}>
                创建队伍
              </Button>
            }
          />
        ) : (
          <div className="card-grid">
            {recruiting.map((team, index) => (
              <Reveal key={team.id} delay={Math.min(index, 5) * 0.03} className="h-full">
                <RecruitCard team={team} competition={byId.get(team.competitionId)} today={today}
                  busy={busy || list.stale} feedback={feedbackFor(team.id)} onJoin={() => join(team.id, team.id)} />
              </Reveal>
            ))}
          </div>
        )}
      </section>

      {createOpen ? <CreateTeamDialog
        onClose={() => setCreateOpen(false)}
        competitions={competitions}
        today={today}
        defaultCompetitionId={filterId}
        onCreate={create}
      /> : null}

      <Dialog
        open={leaving !== null}
        onOpenChange={(open) => {
          if (!open && !busy) { setLeaving(null); setFeedback(undefined); }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{leaving ? `退出「${leaving.name}」？` : '退出队伍？'}</DialogTitle>
            <DialogDescription>
              {leavingSole
                ? '队里只有你一个人，退出后队伍会被删除，共享时间线和任务一起清空。'
                : leavingIsOwner
                  ? '你是队长，退出后队长转给最早加入的队友，你的勾选和任务记录留在队伍里。'
                  : '退出后你不再能看到这支队伍的共享时间线和任务。'}
            </DialogDescription>
          </DialogHeader>
          <ActionFeedback feedback={feedbackFor('leave')} />
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => { setLeaving(null); setFeedback(undefined); }}>
              取消
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => {
                if (leaving) void leave(leaving);
              }}
            >
              {leavingSole ? '解散队伍' : leavingIsOwner ? '退出并转让' : '退出队伍'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
