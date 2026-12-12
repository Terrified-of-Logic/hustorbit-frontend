import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useApp, usePlan } from '@/app/store';
import { Button } from '@/components/ui/button';

type Write = { account: string; id: string; adding: boolean; status: 'pending' | 'success' | 'error' };

/** 列表和抽屉共享同一次写入。成功后先更新按钮，再由刷新后的计划列表接管。 */
export function useCompetitionPlan() {
  const { account, favorites } = useApp();
  const { has, toggle, loading, error, reload } = usePlan();
  const [write, setWrite] = useState<Write>();
  const current = write?.account === account?.id ? write : undefined;

  function planFor(id: string): EventPlan {
    const accountId = account?.id;
    if (!accountId) return;
    const change = current?.id === id ? current : undefined;
    const inPlan = change?.status === 'success' && (loading || favorites.error) ? change.adding : has(id);
    const pending = change?.status === 'pending';
    const failed = change?.status === 'error';
    const added = change?.status === 'success' && change.adding;
    const message = failed ? (error || '操作未完成，请重试。')
      : change?.status === 'success' ? (added ? '已加入计划。报名需另行在官网完成。' : '已移出计划。') : null;
    const feedback = message ? <p role={failed ? 'alert' : 'status'} className={failed ? 'text-sm text-destructive' : 'text-sm text-competition-ink'}>
      {message}
    </p> : null;
    const save = async () => {
      const action = { account: accountId, id, adding: !inPlan };
      setWrite({ ...action, status: 'pending' });
      const success = await toggle(id);
      setWrite({ ...action, status: success ? 'success' : 'error' });
    };
    return { inPlan, feedback, pending, save, disabled: Boolean(loading || favorites.error || current?.status === 'pending') };
  }
  return { planFor, changedId: current?.id, error: favorites.error, reload };
}

export type EventPlan = {
  inPlan: boolean;
  feedback: ReactNode;
  pending: boolean;
  save: () => Promise<void>;
  disabled: boolean;
} | undefined;

export function PlanButton({ plan, small }: { plan: NonNullable<EventPlan>; small?: boolean }) {
  return <Button size={small ? 'sm' : 'default'} aria-pressed={plan.inPlan} variant={plan.inPlan ? 'outline' : 'default'}
    className="min-w-0 whitespace-normal max-md:h-auto max-md:min-h-11 max-md:only:w-full" disabled={plan.disabled} onClick={plan.save}>
    {plan.pending ? '保存中…' : plan.inPlan ? '移出计划' : '加入计划'}
  </Button>;
}

export function CurrentPlan({ id }: { id: string }) {
  return <Link to={`/app/plan#${encodeURIComponent(id)}`}
    className="inline-flex min-h-11 items-center text-sm font-medium text-competition-ink underline underline-offset-4 md:min-h-8">查看计划</Link>;
}
