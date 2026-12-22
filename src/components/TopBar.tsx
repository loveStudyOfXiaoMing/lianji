import {
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  House,
  Settings2,
} from 'lucide-react';
import { Brand } from './Brand';
import { activeNavKey } from './BottomNav';
import type { AppRoute } from '../routes';

interface TopBarProps {
  route: AppRoute;
  navigate: (path: string) => void;
  avatarText: string;
}

const NAV_ITEMS = [
  { key: 'today' as const, label: '今天', path: '/today', icon: House },
  { key: 'calendar' as const, label: '日历', path: '/calendar', icon: CalendarDays },
  { key: 'trends' as const, label: '趋势', path: '/trends', icon: ChartNoAxesColumnIncreasing },
  { key: 'settings' as const, label: '设置', path: '/settings', icon: Settings2 },
];

export function TopBar({ route, navigate, avatarText }: TopBarProps) {
  const active = activeNavKey(route);
  return (
    <header className="topbar">
      <Brand onClick={() => navigate('/today')} />
      <nav className="desktop-nav" aria-label="桌面端主导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              type="button"
              key={item.key}
              className={`desktop-nav-item ${active === item.key ? 'is-active' : ''}`}
              onClick={() => navigate(item.path)}
              aria-current={active === item.key ? 'page' : undefined}
            >
              <Icon size={17} />
              {item.label}
            </button>
          );
        })}
      </nav>
      <div className="topbar-right">
        <span className="local-status"><i />数据只存于此设备</span>
        <button
          type="button"
          className="top-avatar"
          onClick={() => navigate('/settings')}
          aria-label="打开我的设置"
        >
          {avatarText}
        </button>
      </div>
    </header>
  );
}
