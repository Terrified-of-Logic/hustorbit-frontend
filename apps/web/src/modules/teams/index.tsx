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
import { EmptyState, Reveal, StateBanner } from '@/components/common';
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

function MyTeamCard({
  team,
  competition,
  today,
  meId,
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
  onToggleNode: (nodeId: string) => void;
  onAddTask: (title: string, assigneeId: string | null) => void;
  onToggleTask: (taskId: string) => void;
  onRemoveTask: (taskId: string) => void;
  onLeave: () => void;
  onDecide: (id: string, accept: boolean) => void;
}) {
  const [taskTitle, setTaskTitle] = useState('');
  const [assignee, setAssignee] = useState('none');
  const [copied, setCopied] = useState(false);
  // 卡片默认只留一行摘要：之前五段内容全展开，加三个队要滚约 2000px 才看得到「招募中」。
  const [expanded, setExpanded] = useState(false);

  const isOwner = team.ownerId === meId;
  const nodes = competition ? buildPrepTimeline(competition, today) : [];
  const done = nodes.filter((node) => team.checked[node.id]).length;
  const openTasks = team.tasks.filter((task) => !task.done).length;

  const copy = () => {
    void navigator.clipboard?.writeText(team.id);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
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
          <Button variant="ghost" size="sm" className="ml-auto" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? '收起' : '展开'}
          </Button>
        </div>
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
            <Button size="sm" variant="outline" onClick={() => onDecide(item.userId, false)}>拒绝</Button>
            <Button size="sm" onClick={() => onDecide(item.userId, true)}>同意加入</Button>
          </li>)}</ul>
        </div> : null}

        {nodes.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">共享备战时间线</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {done} / {nodes.length}
              </span>
            </div>
            <Progress value={(done / nodes.length) * 100} />
            <ul className="space-y-1">
              {nodes.map((node) => {
                const checked = team.checked[node.id] === true;
                return (
                  <li key={node.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => onToggleNode(node.id)}
                      className="control-focus flex min-h-10 w-full cursor-pointer items-start gap-2 px-2 py-2 text-left transition-colors hover:bg-brand-soft"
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
          <div className="text-sm font-medium">任务</div>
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
                    aria-label={`完成 ${task.title}`}
                    onClick={() => onToggleTask(task.id)}
                    className="control-focus flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-2 px-2 text-left"
                  >
                    {task.done ? <Check className="size-4 shrink-0 text-success" /> : <Circle className="size-4 shrink-0 text-muted-foreground" />}
                    <span className={cn('min-w-0 flex-1 text-sm', task.done && 'text-muted-foreground line-through')}>{task.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {team.members.find((member) => member.id === task.assigneeId)?.nickname ?? '未认领'}
                    </span>
                  </button>
                  <Button variant="ghost" size="icon-sm" aria-label={`删除任务 ${task.title}`} onClick={() => onRemoveTask(task.id)}>
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const title = taskTitle.trim();
              if (!title) return;
              onAddTask(title, assignee === 'none' ? null : assignee);
              setTaskTitle('');
            }}
          >
            <Input className="min-w-[160px] flex-1" value={taskTitle} placeholder="新任务" onChange={(event) => setTaskTitle(event.target.value)} />
            <Select value={assignee} onValueChange={setAssignee}>
              <SelectTrigger className="min-w-32 flex-1 sm:flex-none">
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
            <Button type="submit" variant="outline">
              <Plus className="size-3.5" />
              添加
            </Button>
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>
              邀请码 <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">{team.id}</code>
            </span>
            <Button variant="ghost" size="sm" onClick={copy}>
              <Copy className="size-3.5" />
              {copied ? '已复制' : '复制'}
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={onLeave}>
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
}: {
  team: Team;
  competition: Competition | undefined;
  today: string;
  onJoin: () => void;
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
        <p className="text-sm text-muted-foreground">{team.intro}</p>
        {owner ? (
          <div className="flex items-center gap-2">
            <Avatar member={owner} />
            <span className="text-sm">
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
            <Button size="sm" variant="outline" className="w-full" disabled={team.applicationStatus === 'pending'} data-action="join" onClick={onJoin}>
              {team.applicationStatus === 'pending' ? '等待队长审核' : team.applicationStatus === 'rejected' ? '重新申请' : '申请加入'}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function CreateTeamDialog({
  open,
  onOpenChange,
  competitions,
  today,
  defaultCompetitionId,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  competitions: Competition[];
  today: string;
  defaultCompetitionId: string | null;
  onCreate: (input: CreateInput) => void;
}) {
  const [name, setName] = useState('');
  const [competitionId, setCompetitionId] = useState('');
  const [maxSize, setMaxSize] = useState('3');
  const [roles, setRoles] = useState<Interest[]>([]);
  const [intro, setIntro] = useState('');
  const [error, setError] = useState<string | null>(null);

  const options = useMemo(() => {
    const open = competitions.filter((item) => competitionStatus(item, today) !== 'closed');
    const closed = competitions.filter((item) => competitionStatus(item, today) === 'closed');
    return [...open, ...closed];
  }, [competitions, today]);

  useEffect(() => {
    if (!open) return;
    setName('');
    setMaxSize('3');
    setRoles([]);
    setIntro('');
    setError(null);
    setCompetitionId(defaultCompetitionId ?? options[0]?.id ?? '');
  }, [open, defaultCompetitionId, options]);

  const toggleRole = (role: Interest) => {
    setRoles((current) => (current.includes(role) ? current.filter((item) => item !== role) : [...current, role]));
  };

  const submit = () => {
    const trimmed = name.trim();
    const size = Number(maxSize);
    if (trimmed.length < 2) {
      setError('队名至少 2 个字符');
      return;
    }
    if (!competitionId) {
      setError('请选择目标比赛');
      return;
    }
    if (!Number.isInteger(size) || size < 2 || size > 10) {
      setError('人数上限需为 2 到 10 的整数');
      return;
    }
    if (roles.length === 0) {
      setError('请至少选择一个招募角色');
      return;
    }
    onCreate({ name: trimmed, competitionId, maxSize: size, neededRoles: roles, intro: intro.trim() || '暂无介绍' });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>创建队伍</DialogTitle>
          <DialogDescription>选一个目标比赛，写清楚还在找什么角色</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="team-name">队名</Label>
            <Input id="team-name" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>目标比赛</Label>
            <Select value={competitionId} onValueChange={setCompetitionId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="选一个比赛" />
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
            <Label htmlFor="team-size">人数上限</Label>
            <Input id="team-size" type="number" min={2} max={10} value={maxSize} onChange={(event) => setMaxSize(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>还在找的角色</Label>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((role) => (
                <Button key={role} type="button" size="sm" variant={roles.includes(role) ? 'default' : 'outline'} onClick={() => toggleRole(role)}>
                  {role}
                </Button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="team-intro">一句话介绍</Label>
            <Textarea id="team-intro" rows={2} value={intro} onChange={(event) => setIntro(event.target.value)} />
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button onClick={submit}>创建</Button>
        </DialogFooter>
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
  const [failure, setFailure] = useState('');
  const lock = useRef(false);

  const teams = list.data?.items ?? [];
  const byId = useMemo(() => new Map(competitions.map((item) => [item.id, item])), [competitions]);
  const myTeams = teams.filter((team) => team.mine);
  const recruiting = teams.filter((team) => !team.mine);
  const filterCompetition = filterId ? byId.get(filterId) : undefined;
  const meID = account?.id ?? '';

  async function mutate<T>(path: string, options: Parameters<typeof api>[1]): Promise<T | undefined> {
    if (lock.current) return undefined;
    lock.current = true;
    setFailure('');
    setNotice(null);
    try {
      const value = await api<T>(path, options);
      list.reload();
      return value;
    } catch (cause) { setFailure(describeError(cause)); throw cause; }
    finally { lock.current = false; }
  }

  const join = (id: string) => {
    void mutate(`/teams/${encodeURIComponent(id.trim().toUpperCase())}/applications`, { method: 'POST' })
      .then(() => setNotice('已提交申请，等待队长审核。'), () => undefined);
  };

  const leave = (team: Team) => {
    void mutate(`/teams/${encodeURIComponent(team.id)}/membership`, { method: 'DELETE' })
      .then(() => { setLeaving(null); setNotice('已退出队伍'); }, () => setLeaving(null));
  };

  const create = (input: CreateInput) => {
    void mutate<{ id: string }>('/teams', { method: 'POST', body: input })
      .then((result) => {
        if (!result) return;
        setCreateOpen(false);
        setNotice(`已创建「${input.name}」，邀请码 ${result.id}`);
      }, () => setCreateOpen(false));
  };

  function changeTeam(id: string, path: string, options: Parameters<typeof api>[1]) {
    void mutate(`/teams/${encodeURIComponent(id)}${path}`, options).catch(() => undefined);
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
          <Button variant="outline" onClick={list.reload}>刷新</Button>
          <Button data-action="create-team" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            创建队伍
          </Button>
        </div>
      </header>

      {list.loading ? <p role="status" className="text-sm">正在读取队伍…</p> : null}
      {failure || list.error ? <p role="alert" className="text-sm">{failure || list.error}</p> : null}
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
          <form
            className="flex min-w-0 items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (joinCode.trim()) join(joinCode);
              setJoinCode('');
            }}
          >
            <Label className="sr-only" htmlFor="join-code">队伍邀请码</Label>
            <Input id="join-code" className="min-w-0 max-w-36" value={joinCode} placeholder="邀请码" onChange={(event) => setJoinCode(event.target.value)} />
            <Button type="submit" variant="outline">
              <UserPlus className="size-3.5" />
              申请加入
            </Button>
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
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                创建队伍
              </Button>
            }
          />
        ) : (
          <div className="card-grid">
            {recruiting.map((team, index) => (
              <Reveal key={team.id} delay={Math.min(index, 5) * 0.03} className="h-full">
                <RecruitCard team={team} competition={byId.get(team.competitionId)} today={today} onJoin={() => join(team.id)} />
              </Reveal>
            ))}
          </div>
        )}
      </section>

      <CreateTeamDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        competitions={competitions}
        today={today}
        defaultCompetitionId={filterId}
        onCreate={create}
      />

      <Dialog
        open={leaving !== null}
        onOpenChange={(open) => {
          if (!open) setLeaving(null);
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
          <DialogFooter>
            <Button variant="outline" onClick={() => setLeaving(null)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (leaving) leave(leaving);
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
