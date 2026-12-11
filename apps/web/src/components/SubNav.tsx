import { NavLink } from 'react-router';
import { cn } from 'cn';

type Item = { to: string; label: string; end?: boolean };

const GROUPS: Record<'competitions' | 'academic', Item[]> = {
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
};

/** 比赛 / 学业的二级菜单：同一组页面共用，当前页高亮。 */
export function SubNav({ group }: { group: keyof typeof GROUPS }) {
  return (
    <nav aria-label={group === 'academic' ? '学业' : '比赛'} className="subnav">
      {GROUPS[group].map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) => cn('subnav-item', isActive && 'subnav-item-active')}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
