import { isValidISO } from './lib/date';

export type AppRoute =
  | { name: 'today' }
  | { name: 'day'; date: string; source?: 'calendar' | 'trends' }
  | { name: 'calendar'; date?: string }
  | { name: 'plan' }
  | { name: 'trends' }
  | { name: 'settings' }
  | { name: 'routine'; id: string }
  | { name: 'workout'; sessionId: string };

export function parseRoute(hash: string): AppRoute {
  const raw = hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  const parts = raw.split('/').filter(Boolean).map((part) => decodeURIComponent(part));
  const [first, second, third] = parts;
  if (first === 'day' && second && isValidISO(second)) return { name: 'day', date: second };
  if (first === 'calendar') {
    if (!second || !isValidISO(second)) return { name: 'calendar' };
    return third === 'record'
      ? { name: 'day', date: second, source: 'calendar' }
      : { name: 'calendar', date: second };
  }
  if (first === 'trends' && second === 'day' && third && isValidISO(third)) {
    return { name: 'day', date: third, source: 'trends' };
  }
  if (first === 'trends') return { name: 'trends' };
  if (first === 'workout' && second) return { name: 'workout', sessionId: decodeURIComponent(second) };
  if (first === 'settings') {
    if (second === 'plan') return { name: 'plan' };
    if (second === 'routines' && third) return { name: 'routine', id: parts.slice(2).join('/') };
    return { name: 'settings' };
  }
  return { name: 'today' };
}

export function routeToPath(route: AppRoute): string {
  switch (route.name) {
    case 'today':
      return '/today';
    case 'day':
      if (route.source === 'trends') return `/trends/day/${route.date}`;
      return route.source === 'calendar' ? `/calendar/${route.date}/record` : `/day/${route.date}`;
    case 'calendar':
      return route.date ? `/calendar/${route.date}` : '/calendar';
    case 'plan':
      return '/settings/plan';
    case 'trends':
      return '/trends';
    case 'settings':
      return '/settings';
    case 'routine':
      return `/settings/routines/${encodeURIComponent(route.id)}`;
    case 'workout':
      return `/workout/${encodeURIComponent(route.sessionId)}`;
  }
}
