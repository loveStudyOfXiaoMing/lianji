import { describe, expect, it } from 'vitest';
import { parseRoute, routeToPath } from './routes';
import { activeNavKey } from './components/BottomNav';

describe('页面导航', () => {
  it.each([
    ['/today', 'today'],
    ['/day/2026-12-23', 'today'],
    ['/calendar/2026-12-20', 'calendar'],
    ['/calendar/2026-12-20/record', 'calendar'],
    ['/trends/day/2026-12-21', 'trends'],
    ['/settings/plan', 'settings'],
    ['/settings/routines/seed-chest', 'settings'],
  ])('%s 可直接打开并保留所属导航', (path, tab) => {
    const route = parseRoute(`#${path}`);
    expect(routeToPath(route)).toBe(path);
    expect(activeNavKey(route)).toBe(tab);
  });
  it('错误的日期不进入记录页', () => {
    expect(parseRoute('#/calendar/2026-02-31/record')).toEqual({ name: 'calendar' });
    expect(parseRoute('#/trends/day/not-a-date')).toEqual({ name: 'trends' });
  });
});
