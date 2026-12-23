import type { CycleItem, CyclePlan, CycleSchedule, Routine } from '../types';
import { addDays, diffDays, isValidISO } from './date';

export const REST_LABEL = '休息日';

export function hasRoutine(routines: Routine[], routineId: string | null | undefined): routineId is string {
  return !!routineId && routines.some((routine) => routine.id === routineId);
}

/**
 * 今天的安排由三件事决定：
 * 1) 单日换课优先（不影响周期）；
 * 2) 请假当天不消耗周期位置，所以从请假那天开始后面整体顺延；
 * 3) 其余日期按 anchor 起算，每个非请假日记为一个周期日（休息日也会占一天）。
 */
export function planForDate(schedule: CycleSchedule, routines: Routine[], date: string): CyclePlan {
  if (!isValidISO(date) || !isValidISO(schedule.anchor) || date < schedule.anchor) return null;

  if (Object.prototype.hasOwnProperty.call(schedule.dayChoices, date)) {
    const choice = schedule.dayChoices[date];
    if (choice === null) return { kind: 'rest' };
    if (hasRoutine(routines, choice)) return { kind: 'routine', routineId: choice };
  }

  if (!schedule.cycle.length) return null;
  const position = cycleDayNumber(schedule, date);
  const id = position && schedule.cycle[position - 1]?.routineId;
  return id && hasRoutine(routines, id) ? { kind: 'routine', routineId: id } : { kind: 'rest' };
}

/** 在某个日期请假（不消耗周期）的那一天，原本是什么安排。 */
export function planWithoutLeaveOnDate(
  schedule: CycleSchedule,
  routines: Routine[],
  date: string,
): CyclePlan {
  const leaves = { ...schedule.leaves };
  delete leaves[date];
  return planForDate({ ...schedule, leaves }, routines, date);
}

/** 用于请假确认：这个日期之后的第一天，原本和请假后分别是什么。 */
export function nextDayShift(
  schedule: CycleSchedule,
  routines: Routine[],
  date: string,
): { before: CyclePlan; after: CyclePlan } {
  const next = addDays(date, 1);
  const before = planForDate(schedule, routines, next);
  const after = planForDate(
    { ...schedule, leaves: { ...schedule.leaves, [date]: { createdAt: Date.now() } } },
    routines,
    next,
  );
  return { before, after };
}

export function cycleDayNumber(schedule: CycleSchedule, date: string): number | null {
  if (!isValidISO(date) || !isValidISO(schedule.anchor) || date < schedule.anchor || !schedule.cycle.length) return null;
  if (schedule.leaves[date]) return null;
  let start = schedule.anchor;
  let offset = 0;
  for (const [day, index] of Object.entries(schedule.alignments ?? {})) {
    if (day >= start && day <= date) {
      start = day;
      offset = index;
    }
  }
  const skipped = Object.keys(schedule.leaves).filter(day => day >= start && day < date).length;
  return ((offset + diffDays(start, date) - skipped) % schedule.cycle.length) + 1;
}

/**
 * 创建一条新的周期（从 effectiveDate 起生效）。旧的请假与单日换课只保留在更早的日期，
 * 因为重新从今天起算后，之前那些“顺延 / 换课”不该继续影响新的节奏。
 */
export function restartCycle(
  schedule: CycleSchedule,
  cycle: CycleItem[],
  effectiveDate: string,
): CycleSchedule {
  const leaves = Object.fromEntries(
    Object.entries(schedule.leaves).filter(([date]) => date < effectiveDate),
  );
  const dayChoices = Object.fromEntries(
    Object.entries(schedule.dayChoices).filter(([date]) => date < effectiveDate),
  );
  return { anchor: effectiveDate, cycle, leaves, dayChoices };
}

export function daysUntil(date: string, from: string): number {
  return diffDays(from, date);
}
