import { WEEKDAYS_FULL, WEEKDAYS_SHORT } from '../constants';

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

export function parseISO(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
}

export function isValidISO(iso: unknown): iso is string {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  return toISODate(parseISO(iso)) === iso;
}

export function addDays(iso: string, amount: number): string {
  const date = parseISO(iso);
  date.setDate(date.getDate() + amount);
  return toISODate(date);
}

export function diffDays(from: string, to: string): number {
  const a = parseISO(from).getTime();
  const b = parseISO(to).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** 周一 = 0 … 周日 = 6 */
export function weekdayIndex(iso: string): number {
  return (parseISO(iso).getDay() + 6) % 7;
}

export function startOfWeek(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

export function endOfWeek(iso: string): string {
  return addDays(startOfWeek(iso), 6);
}

export function getMonthGrid(year: number, monthIndex: number): string[] {
  const first = `${year}-${pad2(monthIndex + 1)}-01`;
  const gridStart = addDays(first, -weekdayIndex(first));
  return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
}

export function monthTitle(year: number, monthIndex: number): string {
  return `${year} 年 ${monthIndex + 1} 月`;
}

export function shortDate(iso: string): string {
  const date = parseISO(iso);
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function numericShortDate(iso: string): string {
  const date = parseISO(iso);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

export function weekdayShort(iso: string): string {
  return WEEKDAYS_SHORT[weekdayIndex(iso)];
}

export function weekdayFull(iso: string): string {
  return WEEKDAYS_FULL[weekdayIndex(iso)];
}

export function dateWithWeekday(iso: string): string {
  return `${shortDate(iso)} · ${weekdayFull(iso)}`;
}

export function relativeDateLabel(iso: string, today: string): string {
  const delta = diffDays(today, iso);
  if (delta === 0) return '今天';
  if (delta === -1) return '昨天';
  if (delta === 1) return '明天';
  return dateWithWeekday(iso);
}

export function greeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 5) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 分钟';
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} 小时 ${rest} 分钟` : `${hours} 小时`;
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

export function timeAgo(timestamp: number, now: number = Date.now()): string {
  const delta = Math.max(0, now - timestamp);
  const minutes = Math.floor(delta / 60_000);
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return shortDate(toISODate(new Date(timestamp)));
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}
