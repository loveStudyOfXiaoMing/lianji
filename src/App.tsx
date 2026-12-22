import {
  useCallback,
  useEffect,
  useState,
} from 'react';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { ToastHost } from './components/ToastHost';
import { Welcome } from './components/Welcome';
import { CalendarPage } from './pages/CalendarPage';
import { DayPage } from './pages/DayPage';
import { RoutineEditorPage } from './pages/RoutineEditorPage';
import { SettingsPage } from './pages/SettingsPage';
import { TrendsPage } from './pages/TrendsPage';
import { parseRoute, routeToPath } from './routes';
import { todayISO } from './lib/date';
import { useFitness } from './store';

function currentHash(): string {
  return window.location.hash || '#/today';
}

export default function App() {
  const { state, setState, storageError } = useFitness();
  const [hash, setHash] = useState<string>(() => currentHash());
  const [today, setToday] = useState<string>(() => todayISO());
  const route = parseRoute(hash);
  const routePath = routeToPath(route);

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/today');
    }
    const onHashChange = () => setHash(currentHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const refreshToday = () => {
      const next = todayISO();
      setToday((current) => (current === next ? current : next));
    };
    const timer = window.setInterval(refreshToday, 30_000);
    document.addEventListener('visibilitychange', refreshToday);
    window.addEventListener('focus', refreshToday);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshToday);
      window.removeEventListener('focus', refreshToday);
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [routePath]);

  const navigate = useCallback((path: string) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    const target = `#${normalized}`;
    if (window.location.hash === target) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.location.hash = normalized;
    }
  }, []);

  const enterApp = () => {
    setState((prev) => ({
      ...prev,
      onboarded: true,
      schedule: {
        ...prev.schedule,
        anchor: prev.sessions.length > 0 ? prev.schedule.anchor : today,
      },
    }));
    navigate('/today');
  };

  if (!state.onboarded) {
    return <Welcome onEnter={enterApp} />;
  }

  const avatarText = (state.settings.name.trim() || '练').slice(0, 1);
  const hideBottomNav = route.name === 'routine';
  const pageKey =
    route.name === 'today'
      ? `today-${today}`
      : route.name === 'day'
        ? `day-${route.date}`
        : route.name === 'routine'
          ? `routine-${route.id}`
          : route.name;

  return (
    <div className={`app-shell ${hideBottomNav ? 'no-bottom-nav' : 'has-bottom-nav'}`}>
      <TopBar route={route} navigate={navigate} avatarText={avatarText} />
      {storageError && (
        <div className="storage-warning" role="alert">
          浏览器存储不可用或空间已满。当前修改可能不会被保存，请到“设置 → 数据与隐私”导出备份。
        </div>
      )}
      <div className="app-content page-enter" key={pageKey}>
        {route.name === 'today' && (
          <DayPage date={today} today={today} navigate={navigate} />
        )}
        {route.name === 'day' && (
          <DayPage date={route.date} today={today} navigate={navigate} />
        )}
        {route.name === 'calendar' && <CalendarPage today={today} navigate={navigate} />}
        {route.name === 'trends' && <TrendsPage today={today} navigate={navigate} />}
        {route.name === 'settings' && <SettingsPage today={today} navigate={navigate} />}
        {route.name === 'routine' && (
          <RoutineEditorPage routineId={route.id} navigate={navigate} />
        )}
      </div>
      {!hideBottomNav && <BottomNav route={route} navigate={navigate} />}
      <ToastHost />
    </div>
  );
}
