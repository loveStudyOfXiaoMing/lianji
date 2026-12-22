import { CalendarDays, ChartNoAxesColumnIncreasing, House, Settings2 } from 'lucide-react';
import type { AppRoute } from '../routes';

interface BottomNavProps {
  route: AppRoute;
  navigate: (path: string) => void;
}

const ITEMS: Array<{
  key: 'today' | 'calendar' | 'trends' | 'settings';
  label: string;
  path: string;
  icon: typeof House;
}> = [
  { key: 'today', label: '今天', path: '/today', icon: House },
  { key: 'calendar', label: '日历', path: '/calendar', icon: CalendarDays },
  { key: 'trends', label: '趋势', path: '/trends', icon: ChartNoAxesColumnIncreasing },
  { key: 'settings', label: '设置', path: '/settings', icon: Settings2 },
];

export function activeNavKey(route: AppRoute): 'today' | 'calendar' | 'trends' | 'settings' {
  if (route.name === 'calendar') return 'calendar';
  if (route.name === 'trends') return 'trends';
  if (route.name === 'settings' || route.name === 'routine') return 'settings';
  return 'today';
}

export function BottomNav({ route, navigate }: BottomNavProps) {
  const active = activeNavKey(route);
  return (
    <nav className="bottom-nav" aria-label="主要导航">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const selected = active === item.key;
        return (
          <button
            key={item.key}
            type="button"
            className={`bottom-nav-item ${selected ? 'is-active' : ''}`}
            onClick={() => navigate(item.path)}
            aria-current={selected ? 'page' : undefined}
          >
            <span className="bottom-nav-icon">
              <Icon size={21} strokeWidth={selected ? 2.5 : 2} />
            </span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
