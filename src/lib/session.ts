import { areaStyle } from '../constants';
import type { AreaOrMixed, ExerciseLog, Routine, Session, SetLog } from '../types';
import { uid } from './id';
import { inheritSets } from './trainingTools';

export function defaultReps(targetReps: string): number | null {
  const match = targetReps.match(/\d+/);
  return match ? Number(match[0]) : null;
}

export function createSessionFromRoutine(
  routine: Routine,
  date: string,
  now: number = Date.now(),
  options: { id?: string; history?: Session[] } = {},
): Session {
  const exercises: ExerciseLog[] = routine.exercises.map((exercise) => ({
    id: uid('ex'),
    routineExerciseId: exercise.id,
    name: exercise.name,
    area: exercise.area,
    targetReps: exercise.targetReps,
    restSec: exercise.restSec,
    note: exercise.note,
    sets: Array.from({ length: Math.max(1, exercise.targetSets) }, () => ({
      id: uid('set'),
      weight: exercise.targetWeight,
      reps: defaultReps(exercise.targetReps),
      done: false,
    })),
  }));
  const session: Session = {
    id: options.id ?? uid('session'),
    date,
    routineId: routine.id,
    name: routine.name,
    area: routine.area,
    exercises,
    note: '',
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  };
  if (options.history) session.exercises = exercises.map(ex => inheritSets(options.history!, session, ex));
  return session;
}

export function createFreestyleSession(date: string, now: number = Date.now()): Session {
  const area: AreaOrMixed = 'other';
  return {
    id: uid('session'),
    date,
    routineId: null,
    name: '自由训练',
    area,
    exercises: [
      {
        id: uid('ex'),
        name: '自定义动作',
        area: 'other',
        sets: [{ id: uid('set'), weight: null, reps: null, done: false }],
      },
    ],
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  };
}

export function hasDoneSets(session: Session): boolean {
  return session.exercises.some((exercise) => exercise.warmups?.length || exercise.sets.some((set) => set.done));
}

export function recordWarmup(session: Session, exerciseId: string, weight: number | null, reps: number | null, endedAt: number): Session {
  const entry: SetLog = { id: uid('warmup'), weight, reps, done: true, completedAt: endedAt };
  return {
    ...session,
    updatedAt: endedAt,
    exercises: session.exercises.map(exercise => exercise.id === exerciseId
      ? { ...exercise, warmupPlan:exercise.warmupPlan?.slice(1), warmups: [...(exercise.warmups ?? []), entry] }
      : exercise),
  };
}

export function doneSetCount(session: Session): number {
  return session.exercises.reduce(
    (total, exercise) => total + exercise.sets.filter((set) => set.done).length,
    0,
  );
}

export function totalSetCount(session: Session): number {
  return session.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
}

export function completionRate(session: Session): number {
  const total = totalSetCount(session);
  return total ? doneSetCount(session) / total : 0;
}

export function sessionVolume(session: Session): number {
  return session.exercises.reduce(
    (sum, exercise) =>
      sum +
      exercise.sets.reduce(
        (setSum, set) => setSum + (set.done ? Math.max(0, set.weight ?? 0) * Math.max(0, set.reps ?? 0) : 0),
        0,
      ),
    0,
  );
}

export function isSessionComplete(session: Session): boolean {
  const total = totalSetCount(session);
  return total > 0 && doneSetCount(session) === total;
}

/** 修改任意一组后，按“所有组都完成”维护 completedAt，并在取消勾选时撤回完成时间。 */
export function withSetUpdated(
  session: Session,
  exerciseId: string,
  setId: string,
  patch: Partial<Omit<SetLog, 'id'>>,
  now: number = Date.now(),
): Session {
  const exercises = session.exercises.map((exercise) => {
    if (exercise.id !== exerciseId) return exercise;
    if (exercise.warmups?.some(set => set.id === setId)) {
      return {
        ...exercise,
        warmups: exercise.warmups.map(set => set.id === setId ? { ...set, ...patch } : set).filter(set => set.done),
      };
    }
    return {
      ...exercise,
      sets: exercise.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
    };
  });
  const next: Session = { ...session, exercises, updatedAt: now };
  if (isSessionComplete(next)) {
    next.completedAt = session.completedAt ?? now;
  } else {
    next.completedAt = null;
  }
  return next;
}

export function sessionAreaSummary(session: Session): string {
  const names = Array.from(new Set(session.exercises.map((exercise) => areaStyle(exercise.area).full)));
  return names.slice(0, 2).join(' · ') || areaStyle(session.area).full;
}

export function sessionVolumeLabel(volume: number): string {
  if (volume >= 10000) return `${(volume / 1000).toFixed(1)}t`;
  return `${Math.round(volume).toLocaleString('zh-CN')} kg`;
}
