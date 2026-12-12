import { Link, matchPath, useLocation } from 'react-router';
import { cn } from 'cn';
import { useDestination } from '@/app/workspace-navigation';

type Item = { to: string; label: string; end?: boolean };

const GROUPS: Record<'competitions' | 'academic' | 'courses', Item[]> = {
  competitions: [
    { to: '/app/competitions/joined', label: '我参加的比赛' },
    { to: '/app/competitions', label: '赛事', end: true },
    { to: '/app/teams', label: '组队' },
  ],
  academic: [
    { to: '/app/academic', label: '加权分析', end: true },
    { to: '/app/academic/curriculum', label: '培养方案' },
    { to: '/app/recommendation', label: '推免认定' },
  ],
  courses: [
    { to: '/app/courses', label: '在修课程', end: true },
    { to: '/app/courses/completed', label: '已修课程' },
  ],
};

/** 比赛 / 学业的二级菜单：同一组页面共用，当前页高亮。 */
export function SubNav({ group }: { group: keyof typeof GROUPS }) {
  const { pathname } = useLocation();
  const destination = useDestination();
  // 公开赛事与备战计划也属于对应的二级栏目。
  const current = pathname === '/competitions' ? '/app/competitions'
    : pathname === '/app/plan' ? '/app/competitions/joined' : pathname;
  return (
    <nav aria-label={group === 'academic' ? '学业' : group === 'courses' ? '课程' : '比赛'} className="subnav">
      {GROUPS[group].map((item) => {
        const active = matchPath({ path: item.to, end: item.end ?? false }, current);
        return (
          <Link key={item.to} to={pathname === '/competitions' && active ? pathname : destination(item.to)} state={{ restoreView: true }}
            aria-current={active ? 'page' : undefined}
            className={cn('subnav-item', active && 'subnav-item-active')}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
