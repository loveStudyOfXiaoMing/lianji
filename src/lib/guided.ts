import type { ExerciseLog, Session, SetLog } from '../types';

export interface PendingSet {
  exercise: ExerciseLog;
  set: SetLog;
  exerciseIndex: number;
  setIndex: number;
  flatIndex: number;
  totalSets: number;
}

/**
 * 引导训练页面的“当前组”：按动作顺序、组顺序找到第一组还没完成的。
 * 全部完成时返回 null。
 */
export function locateCurrentSet(session: Session): PendingSet | null {
  let flatIndex = 0;
  let totalSets = 0;
  for (const exercise of session.exercises) totalSets += exercise.sets.length;
  for (let exerciseIndex = 0; exerciseIndex < session.exercises.length; exerciseIndex += 1) {
    const exercise = session.exercises[exerciseIndex];
    for (let setIndex = 0; setIndex < exercise.sets.length; setIndex += 1) {
      const set = exercise.sets[setIndex];
      if (!set.done) {
        return { exercise, set, exerciseIndex, setIndex, flatIndex, totalSets };
      }
      flatIndex += 1;
    }
  }
  return null;
}

/** 与快速打卡共用同一套组间休息时长边界：15 秒到 15 分钟。 */
export function restSecondsFor(
  exercise: Pick<ExerciseLog, 'restSec'> | undefined,
  fallback: number | undefined,
): number {
  const own = exercise?.restSec;
  const requested =
    typeof own === 'number' && Number.isFinite(own) && own > 0 ? own : fallback ?? 90;
  if (!Number.isFinite(requested) || requested <= 0) return 90;
  return Math.max(15, Math.min(900, Math.round(requested)));
}
