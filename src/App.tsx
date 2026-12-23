import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';
import { TopBar } from './components/TopBar';
import { activeNavKey, BottomNav, NAV_ITEMS } from './components/BottomNav';
import { ToastHost } from './components/ToastHost';
import { CalendarPage } from './pages/CalendarPage';
import { HomePage } from './pages/HomePage';
import { PlanPage } from './pages/PlanPage';
import { DayPage } from './pages/DayPage';
import { RoutineEditorPage } from './pages/RoutineEditorPage';
import { SettingsPage } from './pages/SettingsPage';
import { TrendsPage } from './pages/TrendsPage';
import { WorkoutPage } from './pages/WorkoutPage';
import { parseRoute, routeToPath, type AppRoute } from './routes';
import { todayISO } from './lib/date';
import { useFitness } from './store';

function currentHash(): string {
  return window.location.hash || '#/today';
}

function tabIndex(hash: string) {
  const route = parseRoute(hash);
  if (route.name === 'routine' || route.name === 'workout') return -1;
  return NAV_ITEMS.findIndex(item => item.key === activeNavKey(route));
}

export default function App() {
  const { state, setState, storageError } = useFitness();
  const [{ hash, direction, outgoing, planFromHome, workoutOrigin }, setLocation] = useState(() => ({
    hash: currentHash(), direction: 0, planFromHome: false,
    workoutOrigin: null as AppRoute | null,
    outgoing: null as { hash: string; scrollY: number } | null,
  }));
  const [today, setToday] = useState<string>(() => todayISO());
  const route = parseRoute(hash);
  const routePath = routeToPath(route);

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/today');
    }
    const onHashChange = () => {
      const nextHash = currentHash();
      const scrollY = window.scrollY;
      const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
        && !document.querySelector('[aria-modal="true"]');
      setLocation(previous => {
        if (previous.hash === nextHash) return previous;
        const origin = parseRoute(previous.hash);
        const next = parseRoute(nextHash);
        const from = tabIndex(previous.hash);
        const to = tabIndex(nextHash);
        const direction = animate && from >= 0 && to >= 0 ? Math.sign(to - from) : 0;
        return {
          hash: nextHash,
          planFromHome: next.name === 'plan' && origin.name !== 'routine'
            ? origin.name === 'today' : previous.planFromHome,
          workoutOrigin: next.name === 'workout' ? origin : null,
          direction,
          outgoing: direction ? { hash: previous.hash, scrollY } : null,
        };
      });
    };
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

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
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

  const avatarText = (state.settings.name.trim() || '练').slice(0, 1);
  const isGuidedWorkout = route.name === 'workout';
  const hideBottomNav = route.name === 'routine' || isGuidedWorkout;
  // Keep only the two panels involved in this transition. A rapid tap
  // replaces the outgoing panel without remounting the navigation.
  useEffect(() => {
    if (!outgoing) return;
    const timer = window.setTimeout(() => {
      setLocation(current => current.outgoing === outgoing ? { ...current, outgoing: null } : current);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [outgoing]);

  function panel(route: AppRoute, leaving = false) {
    const key = route.name === 'today' ? `today-${today}` : routeToPath(route);
    return (
      <div
        key={key}
        className={leaving ? 'app-content page-leave' : 'app-content page-enter'}
        data-direction={direction}
        inert={leaving}
        aria-hidden={leaving || undefined}
        style={leaving ? { top: -(outgoing?.scrollY ?? 0) } : undefined}
      >
        {route.name === 'today' && (
          <HomePage today={today} navigate={navigate} />
        )}
        {route.name === 'day' && (
          <DayPage source={route.source} date={route.date} today={today} navigate={navigate} />
        )}
        {route.name === 'calendar' && <CalendarPage initialDate={route.date} today={today} navigate={navigate} />}
        {route.name === 'trends' && <TrendsPage today={today} navigate={navigate} />}
        {route.name === 'plan' && <PlanPage fromHome={planFromHome} today={today} navigate={navigate} />}
        {route.name === 'settings' && <SettingsPage today={today} navigate={navigate} />}
        {route.name === 'routine' && (
          <RoutineEditorPage routineId={route.id} navigate={navigate} />
        )}
        {route.name === 'workout' && (
          <WorkoutPage origin={workoutOrigin} sessionId={route.sessionId} today={today} navigate={navigate} />
        )}
      </div>
    );
  }

  return (
    <>
      <div className={`app-shell ${hideBottomNav ? 'no-bottom-nav' : 'has-bottom-nav'}`}>
        {!hideBottomNav && <TopBar route={route} navigate={navigate} avatarText={avatarText} />}
        {storageError && (
          <div className="storage-warning" role="alert">
            浏览器存储不可用或空间已满。当前修改可能不会被保存，请到“设置 → 数据与隐私”导出备份。
          </div>
        )}
        <div className="page-stack">
          {outgoing && panel(parseRoute(outgoing.hash), true)}
          {panel(route)}
        </div>
      </div>
      <BottomNav route={route} navigate={navigate} />
      <ToastHost />
    </>
  );
}
