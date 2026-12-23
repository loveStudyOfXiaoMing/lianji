import { Brand } from './Brand';
import { activeNavKey, NAV_ITEMS } from './BottomNav';
import type { AppRoute } from '../routes';

interface TopBarProps {
  route: AppRoute;
  navigate: (path: string) => void;
  avatarText: string;
}

export function TopBar({ route, navigate, avatarText }: TopBarProps) {
  const active = activeNavKey(route);
  return (
    <header className="topbar">
      {route.name === 'today' ? <Brand onClick={() => navigate('/today')} /> : <span />}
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
