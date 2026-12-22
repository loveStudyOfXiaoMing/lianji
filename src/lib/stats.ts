import { AREA_META } from '../constants';
import type { Area, AppState, CyclePlan, Session, WeighIn } from '../types';
import {
  addDays,
  daysInMonth,
  parseISO,
  startOfWeek,
  toISODate,
  todayISO,
  weekdayIndex,
} from './date';
import { planForDate } from './schedule';
import {
  doneSetCount,
  hasDoneSets,
  isSessionComplete,
  sessionVolume,
  totalSetCount,
} from './session';

export function sessionsOn(sessions: Session[], date: string): Session[] {
  return sessions
    .filter((session) => session.date === date)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function hasTrainingOn(sessions: Session[], date: string): boolean {
  return sessions.some((session) => session.date === date && hasDoneSets(session));
}

export function planFor(state: AppState, date: string): CyclePlan {
  return planForDate(state.schedule, state.routines, date);
}

export interface WeekSummary {
  start: string;
  end: string;
  plannedDue: number;
  plannedDone: number;
  bonusDays: number;
  trainedDays: number;
  sets: number;
  volume: number;
  completedSessions: number;
}

export function weekSummary(state: AppState, today: string): WeekSummary {
  const start = startOfWeek(today);
  const end = addDays(start, 6);
  let plannedDue = 0;
  let plannedDone = 0;
  let bonusDays = 0;
  let sets = 0;
  let volume = 0;
  let completedSessions = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(start, offset);
    if (date > today) break;
    const plan = planFor(state, date);
    const trained = hasTrainingOn(state.sessions, date);
    if (plan?.kind === 'routine') {
      plannedDue += 1;
      if (trained) plannedDone += 1;
    } else if (trained) {
      bonusDays += 1;
    }
  }
  for (const session of state.sessions) {
    if (session.date < start || session.date > today || session.date > end) continue;
    sets += doneSetCount(session);
    volume += sessionVolume(session);
    if (isSessionComplete(session)) completedSessions += 1;
  }
  const trainedDates = new Set(
    state.sessions
      .filter((session) => session.date >= start && session.date <= today && hasDoneSets(session))
      .map((session) => session.date),
  );
  return {
    start,
    end,
    plannedDue,
    plannedDone,
    bonusDays,
    trainedDays: trainedDates.size,
    sets,
    volume,
    completedSessions,
  };
}

/** 连续“在节奏里”的天数：训练完成、休息日、请假都算；缺练则中断。今天未练不提前算失败。 */
export function rhythmStreak(state: AppState, today: string): number {
  const anchor = state.schedule.anchor;
  let cursor = today;
  let streak = 0;
  let guard = 0;
  while (cursor >= anchor && guard < 3650) {
    guard += 1;
    const plan = planFor(state, cursor);
    const trained = hasTrainingOn(state.sessions, cursor);
    const excused = !!state.schedule.leaves[cursor] || plan?.kind === 'rest' || plan === null;
    if (trained) {
      streak += 1;
    } else if (excused) {
      if (cursor !== today || plan?.kind === 'rest' || state.schedule.leaves[cursor]) streak += 1;
    } else if (cursor !== today) {
      break;
    }
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function rangeDates(from: string, to: string): string[] {
  const dates: string[] = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 4000) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return dates;
}

export function sessionsInRange(sessions: Session[], from: string, to: string): Session[] {
  return sessions.filter((session) => session.date >= from && session.date <= to);
}

export function latestWeighIn(weighIns: WeighIn[]): WeighIn | null {
  if (!weighIns.length) return null;
  return [...weighIns].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt,
  )[weighIns.length - 1];
}

export function sortedWeighIns(weighIns: WeighIn[]): WeighIn[] {
  return [...weighIns].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt,
  );
}

export interface WeightPoint {
  date: string;
  weight: number;
  average?: number;
}

export function weightSeries(weighIns: WeighIn[], days = 90, today: string = todayISO()): WeightPoint[] {
  const from = addDays(today, -(days - 1));
  const raw = sortedWeighIns(weighIns).filter((entry) => entry.date >= from && entry.date <= today);
  // 同一天有多条时，用最后记的那条画图，避免一个横坐标出现两个点。
  const byDate = new Map<string, number>();
  raw.forEach((entry) => byDate.set(entry.date, entry.weight));
  const points = Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, weight]) => ({ date, weight }));
  return points.map((point, index) => {
    const window = points.slice(Math.max(0, index - 6), index + 1);
    return {
      ...point,
      average: window.reduce((sum, item) => sum + item.weight, 0) / window.length,
    };
  });
}

export function weightRangeStats(weighIns: WeighIn[], days = 30, today: string = todayISO()) {
  const from = addDays(today, -(days - 1));
  const series = sortedWeighIns(weighIns).filter((entry) => entry.date >= from && entry.date <= today);
  if (!series.length) {
    const latest = latestWeighIn(weighIns);
    return { first: null, latest: latest ?? null, delta: null as number | null };
  }
  const first = series[0];
  const latest = series[series.length - 1];
  return { first, latest, delta: Number((latest.weight - first.weight).toFixed(1)) };
}

export function weightGoalText(latest: number | null, goal: number | null): string | null {
  if (latest == null || goal == null || !Number.isFinite(goal)) return null;
  const diff = Number((latest - goal).toFixed(1));
  if (Math.abs(diff) < 0.05) return '已到目标体重';
  return diff > 0 ? `距目标还差 ${diff.toFixed(1)} kg` : `距目标还有 ${Math.abs(diff).toFixed(1)} kg`;
}

export interface WeeklyBucket {
  weekStart: string;
  label: string;
  sets: number;
  volume: number;
  sessions: number;
  trainedDays: number;
}

export function weeklyBuckets(
  sessions: Session[],
  today: string,
  count = 8,
): WeeklyBucket[] {
  const thisWeek = startOfWeek(today);
  const buckets: WeeklyBucket[] = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    const weekStart = addDays(thisWeek, -7 * index);
    const weekEnd = addDays(weekStart, 6);
    const inWeek = sessions.filter((session) => session.date >= weekStart && session.date <= weekEnd);
    const dates = new Set(inWeek.filter(hasDoneSets).map((session) => session.date));
    buckets.push({
      weekStart,
      label: `${parseISO(weekStart).getMonth() + 1}/${parseISO(weekStart).getDate()}`,
      sets: inWeek.reduce((sum, session) => sum + doneSetCount(session), 0),
      volume: inWeek.reduce((sum, session) => sum + sessionVolume(session), 0),
      sessions: inWeek.length,
      trainedDays: dates.size,
    });
  }
  return buckets;
}

export interface AreaSlice {
  area: Area;
  sets: number;
  percent: number;
  color: string;
  label: string;
}

export function areaDistribution(
  sessions: Session[],
  from: string,
  to: string,
): AreaSlice[] {
  const counts = new Map<Area, number>();
  for (const session of sessionsInRange(sessions, from, to)) {
    for (const exercise of session.exercises) {
      const done = exercise.sets.filter((set) => set.done).length;
      if (done > 0) counts.set(exercise.area, (counts.get(exercise.area) ?? 0) + done);
    }
  }
  const total = [...counts.values()].reduce((sum, value) => sum + value, 0);
  return [...counts.entries()]
    .map(([area, sets]) => ({
      area,
      sets,
      percent: total ? sets / total : 0,
      color: AREA_META[area].color,
      label: AREA_META[area].full,
    }))
    .sort((a, b) => b.sets - a.sets);
}

export interface LiftBest {
  name: string;
  area: Area;
  e1rm: number;
  weight: number;
  reps: number;
  date: string;
}

export function estimateOneRm(weight: number, reps: number): number {
  if (!Number.isFinite(weight) || !Number.isFinite(reps) || weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + Math.min(reps, 20) / 30);
}

export function topLifts(sessions: Session[], from: string, to: string, limit = 3): LiftBest[] {
  const best = new Map<string, LiftBest>();
  for (const session of sessionsInRange(sessions, from, to)) {
    for (const exercise of session.exercises) {
      for (const set of exercise.sets) {
        if (!set.done) continue;
        const weight = set.weight ?? 0;
        const reps = set.reps ?? 0;
        const e1rm = estimateOneRm(weight, reps);
        if (e1rm <= 0) continue;
        const key = exercise.name.trim().toLowerCase();
        const current = best.get(key);
        if (!current || e1rm > current.e1rm) {
          best.set(key, {
            name: exercise.name,
            area: exercise.area,
            e1rm: Math.round(e1rm * 10) / 10,
            weight,
            reps,
            date: session.date,
          });
        }
      }
    }
  }
  return [...best.values()].sort((a, b) => b.e1rm - a.e1rm).slice(0, limit);
}

export interface TrainingTotals {
  sessionCount: number;
  trainingDays: number;
  completedSessions: number;
  sets: number;
  plannedSets: number;
  volume: number;
  bodyParts: AreaSlice[];
}

export function trainingTotals(sessions: Session[], from: string, to: string): TrainingTotals {
  const list = sessionsInRange(sessions, from, to);
  const dates = new Set(list.filter(hasDoneSets).map((session) => session.date));
  return {
    sessionCount: list.filter(hasDoneSets).length,
    trainingDays: dates.size,
    completedSessions: list.filter(isSessionComplete).length,
    sets: list.reduce((sum, session) => sum + doneSetCount(session), 0),
    plannedSets: list.reduce((sum, session) => sum + totalSetCount(session), 0),
    volume: list.reduce((sum, session) => sum + sessionVolume(session), 0),
    bodyParts: areaDistribution(list, from, to),
  };
}

/** 未完成但已有进度的本地草稿也会进入“最近记录”，以便用户接着练。 */
export function recentLocalSession(state: AppState, date: string): Session | undefined {
  return state.sessions.find(
    (session) => session.date === date && session.source === 'local' && hasDoneSets(session),
  );
}

function round(value: number, digits = 0): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * 用于 DeepSeek 的最小充分训练摘要：只包含聚合数字，不含昵称、Token、密钥或单条备注。
 * 把原始数据留在本机，用户点击“开始分析”时才会发出去。
 */
export function buildDeepSeekSummary(state: AppState, today: string, days: number): string {
  const from = addDays(today, -(days - 1));
  const sessions = sessionsInRange(state.sessions, from, today).filter(hasDoneSets);
  const totals = trainingTotals(state.sessions, from, today);
  const weights = sortedWeighIns(state.weighIns).filter((entry) => entry.date >= from && entry.date <= today);
  const lifts = topLifts(state.sessions, from, today, 4);
  const weekly = new Map<string, { sets: number; volume: number; days: Set<string> }>();
  for (const session of sessions) {
    const weekStart = startOfWeek(session.date);
    if (!weekly.has(weekStart)) weekly.set(weekStart, { sets: 0, volume: 0, days: new Set() });
    const bucket = weekly.get(weekStart)!;
    bucket.sets += doneSetCount(session);
    bucket.volume += sessionVolume(session);
    if (hasDoneSets(session)) bucket.days.add(session.date);
  }
  // 用周一作为 key 排序，输出时换成 M/D。
  const weekLines = [...weekly.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, data]) => {
      const d = parseISO(weekStart);
      return `${d.getMonth() + 1}/${d.getDate()} 周：${data.days.size} 个训练日，${data.sets} 组，容量 ${round(data.volume)} kg`;
    });
  const areaLines = totals.bodyParts.map(
    (slice) => `${slice.label} ${slice.sets} 组（${Math.round(slice.percent * 100)}%）`,
  );
  let weightLine = '期内没有体重记录。';
  if (weights.length) {
    const first = weights[0];
    const last = weights[weights.length - 1];
    const change = round(last.weight - first.weight, 1);
    weightLine = `${first.weight} kg（${first.date}）→ ${last.weight} kg（${last.date}），变化 ${change > 0 ? '+' : ''}${change} kg；共 ${weights.length} 条记录。`;
  }
  const liftLines = lifts.length
    ? lifts.map(
        (lift) =>
          `${lift.name}：估算 1RM ${lift.e1rm} kg（最佳组 ${lift.weight} kg × ${lift.reps}，${lift.date}）`,
      )
    : [];
  return [
    `统计区间：${from} 至 ${today}，共 ${days} 天。`,
    `训练：${totals.trainingDays} 个训练日，${totals.sessionCount} 次训练，完成 ${totals.sets} 组（会话内总组数 ${totals.plannedSets}，完成率 ${totals.plannedSets ? Math.round((totals.sets / totals.plannedSets) * 100) : 0}%），总容量 ${round(totals.volume)} kg。`,
    `部位完成组数：${areaLines.join('；') || '无'}。`,
    `每周节奏：${weekLines.join('；') || '无训练记录'}。`,
    `体重：${weightLine}`,
    `力量估算：${liftLines.join('；') || '没有带重量的已完成组，无法估算 1RM'}。`,
    '口径：只统计已完成组；容量 = Σ(重量 × 次数)，自重或未填重量记 0；1RM 为 Epley 估算，仅用于看趋势。',
  ].join('\n');
}

export function monthStats(state: AppState, year: number, monthIndex: number): { trainingDays: number; sets: number } {
  const from = `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`;
  const to = toISODate(new Date(year, monthIndex, daysInMonth(year, monthIndex), 12));
  const list = sessionsInRange(state.sessions, from, to).filter(hasDoneSets);
  return {
    trainingDays: new Set(list.map((session) => session.date)).size,
    sets: list.reduce((sum, session) => sum + doneSetCount(session), 0),
  };
}

export function nextTrainingDate(state: AppState, from: string): string | null {
  let cursor = from;
  for (let i = 0; i < 60; i += 1) {
    if (planFor(state, cursor)?.kind === 'routine' && !state.schedule.leaves[cursor]) return cursor;
    cursor = addDays(cursor, 1);
  }
  return null;
}

export function weekdayOf(iso: string): number {
  return weekdayIndex(iso);
}
