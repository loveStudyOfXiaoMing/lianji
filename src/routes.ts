import { isValidISO } from './lib/date';

export type AppRoute =
  | { name: 'today' }
  | { name: 'day'; date: string }
  | { name: 'calendar' }
  | { name: 'trends' }
  | { name: 'settings' }
  | { name: 'routine'; id: string }
  | { name: 'workout'; sessionId: string };

export function parseRoute(hash: string): AppRoute {
  const raw = hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  const parts = raw.split('/').filter(Boolean).map((part) => decodeURIComponent(part));
  const [first, second, third] = parts;
  if (first === 'day' && second && isValidISO(second)) return { name: 'day', date: second };
  if (first === 'calendar') return { name: 'calendar' };
  if (first === 'trends') return { name: 'trends' };
  if (first === 'workout' && second) return { name: 'workout', sessionId: decodeURIComponent(second) };
  if (first === 'settings') {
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
      return `/day/${route.date}`;
    case 'calendar':
      return '/calendar';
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
