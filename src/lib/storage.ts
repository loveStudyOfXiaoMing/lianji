import { DEEPSEEK_BASE_URL, STORAGE_KEY } from '../constants';
import type {
  AppSettings,
  AppState,
  CycleItem,
  Routine,
  Session,
  WeighIn,
} from '../types';
import { isValidISO } from './date';
import { createInitialState } from './seed';

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function stringOr(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function normalizeRoutine(raw: unknown): Routine | null {
  const item = object(raw);
  if (typeof item.id !== 'string' || typeof item.name !== 'string') return null;
  const exercises = Array.isArray(item.exercises)
    ? item.exercises
        .map((entry) => {
          const ex = object(entry);
          if (typeof ex.id !== 'string' || typeof ex.name !== 'string') return null;
          return {
            id: ex.id,
            name: ex.name,
            area: (typeof ex.area === 'string' ? ex.area : 'other') as Routine['exercises'][number]['area'],
            targetSets: Math.max(1, Math.min(12, Number(ex.targetSets) || 3)),
            targetReps: stringOr(ex.targetReps, '10'),
            targetWeight: numberOrNull(ex.targetWeight),
            restSec: numberOrNull(ex.restSec) ?? undefined,
            note: stringOr(ex.note) || undefined,
          };
        })
        .filter(Boolean)
    : [];
  return {
    id: item.id,
    name: item.name,
    area: (typeof item.area === 'string' ? item.area : 'mixed') as Routine['area'],
    note: stringOr(item.note) || undefined,
    exercises: exercises as Routine['exercises'],
    updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
  };
}

function normalizeSession(raw: unknown): Session | null {
  const item = object(raw);
  if (typeof item.id !== 'string' || !isValidISO(item.date)) return null;
  const exercises = Array.isArray(item.exercises)
    ? item.exercises.map((entry) => {
        const ex = object(entry);
        const normalizeSets = (rows: unknown) => Array.isArray(rows)
          ? rows.map((s) => {
              const set = object(s);
              return {
                id: stringOr(set.id, `${Math.random().toString(36).slice(2)}`),
                weight: numberOrNull(set.weight),
                reps: numberOrNull(set.reps),
                done: set.done === true,
                completedAt: typeof set.completedAt === 'number' ? set.completedAt : undefined,
              };
            })
          : [];
        return {
          id: stringOr(ex.id, `${Math.random().toString(36).slice(2)}`),
          routineExerciseId: stringOr(ex.routineExerciseId) || undefined,
          name: stringOr(ex.name, '未命名动作'),
          area: (typeof ex.area === 'string' ? ex.area : 'other') as Session['exercises'][number]['area'],
          targetReps: stringOr(ex.targetReps) || undefined,
          restSec: numberOrNull(ex.restSec) ?? undefined,
          note: stringOr(ex.note) || undefined,
          sets: normalizeSets(ex.sets),
          ...(Array.isArray(ex.warmupPlan) ? {warmupPlan: ex.warmupPlan.slice(0,3).flatMap(row => {
            const {weight,reps} = object(row);
            return typeof weight === 'number' && Number.isFinite(weight) && weight > 0 &&
              typeof reps === 'number' && Number.isInteger(reps) && reps > 0 ? [{weight,reps}] : [];
          })} : {}),
          ...(Array.isArray(ex.warmups) ? { warmups: normalizeSets(ex.warmups).filter(set => set.done) } : {}),
        };
      })
    : [];
  return {
    id: item.id,
    date: item.date,
    routineId: typeof item.routineId === 'string' ? item.routineId : null,
    name: stringOr(item.name, '训练'),
    area: (typeof item.area === 'string' ? item.area : 'mixed') as Session['area'],
    exercises,
    note: stringOr(item.note) || undefined,
    startedAt: numberOrNull(item.startedAt) ?? undefined,
    completedAt: numberOrNull(item.completedAt) ?? undefined,
    createdAt: numberOrNull(item.createdAt) ?? Date.now(),
    updatedAt: numberOrNull(item.updatedAt) ?? Date.now(),
  };
}

/**
 * 把本地存档或备份文件整理为当前版本的 AppState；字段缺失时落回默认值，
 * 但绝不把非法的日期、数组或结构带进运行时。
 */
export function hydrateState(raw: unknown): AppState | null {
  const root = object(raw);
  if (Array.isArray(root.routines) === false || Array.isArray(root.sessions) === false) return null;
  const base = createInitialState();
  const settings = object(root.settings);
  const deepseek = object(settings.deepseek);
  const appSettings: AppSettings = {
    name: stringOr(settings.name),
    goalWeight: numberOrNull(settings.goalWeight),
    restSec: Math.max(15, Math.min(600, Number(settings.restSec) || 90)),
    restSound: settings.restSound !== false,
    restKeepAwake: settings.restKeepAwake === true,
    deepseek: {
      apiKey: stringOr(deepseek.apiKey),
      model: stringOr(deepseek.model, 'deepseek-chat'),
      baseUrl: stringOr(deepseek.baseUrl, DEEPSEEK_BASE_URL),
    },
  };
  const routines = (root.routines as unknown[])
    .map(normalizeRoutine)
    .filter((routine): routine is Routine => routine !== null);
  const schedule = object(root.schedule);
  if (!routines.length && ((root.routines as unknown[]).length || root.version !== 1 ||
    !isValidISO(schedule.anchor) || !Array.isArray(schedule.cycle))) return null;
  const leavesRaw = object(schedule.leaves);
  const leaves = Object.fromEntries(
    Object.entries(leavesRaw)
      .filter(([date]) => isValidISO(date))
      .map(([date, entry]) => {
        const leaf = object(entry);
        return [date, { reason: stringOr(leaf.reason) || undefined, createdAt: numberOrNull(leaf.createdAt) ?? Date.now() }];
      }),
  );
  const choicesRaw = object(schedule.dayChoices);
  const dayChoices = Object.fromEntries(
    Object.entries(choicesRaw)
      .filter(([date]) => isValidISO(date))
      .map(([date, value]) => [date, typeof value === 'string' ? value : null]),
  );
  const cycle = Array.isArray(schedule.cycle)
    ? (schedule.cycle as unknown[]).map((entry, index) => {
        const item = object(entry);
        return {
          id: stringOr(item.id, `cycle-${index}`),
          routineId: typeof item.routineId === 'string' ? item.routineId : null,
        } satisfies CycleItem;
      })
    : base.schedule.cycle;
  const alignments = Object.fromEntries(
    Object.entries(object(schedule.alignments)).filter((entry): entry is [string, number] => {
      const [day, index] = entry;
      return isValidISO(day) && typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < cycle.length;
    }),
  );
  const sessions = (root.sessions as unknown[])
    .map(normalizeSession)
    .filter((session): session is Session => session !== null);
  const weighInsRaw = Array.isArray(root.weighIns) ? root.weighIns : [];
  const weighIns: WeighIn[] = [];
  for (const entry of weighInsRaw) {
    const item = object(entry);
    if (typeof item.weight !== 'number' || !Number.isFinite(item.weight) || !isValidISO(item.date)) continue;
    weighIns.push({
      id: stringOr(item.id, `w-${item.date}`),
      date: item.date,
      weight: item.weight,
      note: stringOr(item.note) || undefined,
      createdAt: numberOrNull(item.createdAt) ?? Date.now(),
    });
  }
  const aiReports = Array.isArray(root.aiReports)
    ? root.aiReports
        .map((entry) => {
          const item = object(entry);
          if (typeof item.content !== 'string') return null;
          return {
            id: stringOr(item.id, `report-${Date.now()}`),
            createdAt: numberOrNull(item.createdAt) ?? Date.now(),
            content: item.content,
            model: stringOr(item.model, 'deepseek-chat'),
            rangeDays: Number(item.rangeDays) || 28,
          };
        })
        .filter(Boolean)
    : [];
  return {
    version: 1,
    settings: appSettings,
    routines,
    schedule: {
      anchor: isValidISO(schedule.anchor) ? schedule.anchor : base.schedule.anchor,
      cycle: cycle.length ? cycle : base.schedule.cycle,
      ...(Object.keys(alignments).length ? { alignments } : {}),
      leaves,
      dayChoices,
    },
    sessions,
    weighIns,
    aiReports: aiReports as AppState['aiReports'],
  };
}

export function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return hydrateState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveState(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function backupText(state: AppState): string {
  // 备份文件会被分享、放进云盘或发到其它设备，绝不应该顺带把 API Key 写进去。
  const safeState: AppState = {
    ...state,
    settings: {
      ...state.settings,
      deepseek: { ...state.settings.deepseek, apiKey: '' },
    },
  };
  return JSON.stringify(
    {
      app: '练迹',
      type: 'lianji-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      state: safeState,
    },
    null,
    2,
  );
}

export function parseBackup(text: string): AppState | null {
  try {
    const parsed: unknown = JSON.parse(text);
    const root = object(parsed);
    return hydrateState(root.type === 'lianji-backup' ? root.state : parsed);
  } catch {
    return null;
  }
}
