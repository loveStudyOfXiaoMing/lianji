import { DEEPSEEK_BASE_URL, STORAGE_KEY } from '../constants';
import type { AppState, CycleItem, Routine, RoutineExercise } from '../types';
import { todayISO } from './date';

function exercise(
  id: string,
  name: string,
  area: RoutineExercise['area'],
  targetSets: number,
  targetReps: string,
  targetWeight: number | null,
  restSec = 90,
): RoutineExercise {
  return { id, name, area, targetSets, targetReps, targetWeight, restSec };
}

export const SEED_ROUTINE_IDS = {
  chest: 'seed-chest',
  back: 'seed-back',
  shoulders: 'seed-shoulders',
  legs: 'seed-legs',
};

export function makeDefaultRoutines(now: number = Date.now()): Routine[] {
  return [
    {
      id: SEED_ROUTINE_IDS.chest,
      name: '胸日 · 推力',
      area: 'chest',
      note: '推起时沉肩、稳住肩胛；每组留 1–2 次余力。',
      updatedAt: now,
      exercises: [
        exercise('seed-chest-1', '杠铃卧推', 'chest', 4, '8', 60, 150),
        exercise('seed-chest-2', '上斜哑铃卧推', 'chest', 4, '10', 22.5, 90),
        exercise('seed-chest-3', '双杠臂屈伸', 'chest', 3, '10', null, 90),
        exercise('seed-chest-4', '绳索夹胸', 'chest', 3, '12', 15, 60),
      ],
    },
    {
      id: SEED_ROUTINE_IDS.back,
      name: '背日 · 拉力',
      area: 'back',
      note: '先想着把肩胛骨动起来，再用手臂拉。',
      updatedAt: now,
      exercises: [
        exercise('seed-back-1', '引体向上', 'back', 4, '8', null, 120),
        exercise('seed-back-2', '杠铃划船', 'back', 4, '8', 50, 120),
        exercise('seed-back-3', '高位下拉', 'back', 3, '10', 50, 90),
        exercise('seed-back-4', '坐姿划船', 'back', 3, '12', 40, 90),
      ],
    },
    {
      id: SEED_ROUTINE_IDS.shoulders,
      name: '肩日 · 立体',
      area: 'shoulders',
      note: '侧平举别耸肩；小重量也可以很有效。',
      updatedAt: now,
      exercises: [
        exercise('seed-shoulders-1', '坐姿哑铃肩推', 'shoulders', 4, '8', 17.5, 120),
        exercise('seed-shoulders-2', '哑铃侧平举', 'shoulders', 4, '12', 7.5, 75),
        exercise('seed-shoulders-3', '俯身反向飞鸟', 'shoulders', 3, '15', 7.5, 60),
        exercise('seed-shoulders-4', '绳索面拉', 'shoulders', 3, '15', 15, 60),
      ],
    },
    {
      id: SEED_ROUTINE_IDS.legs,
      name: '腿日 · 根基',
      area: 'legs',
      note: '下蹲时膝盖跟着脚尖方向，起身先稳住核心。',
      updatedAt: now,
      exercises: [
        exercise('seed-legs-1', '杠铃深蹲', 'legs', 4, '8', 70, 180),
        exercise('seed-legs-2', '罗马尼亚硬拉', 'legs', 4, '8', 60, 120),
        exercise('seed-legs-3', '腿举', 'legs', 3, '10', 120, 120),
        exercise('seed-legs-4', '坐姿腿弯举', 'legs', 3, '12', 40, 90),
        exercise('seed-legs-5', '站姿提踵', 'legs', 3, '15', 40, 60),
      ],
    },
  ];
}

export function makeDefaultCycle(): CycleItem[] {
  return [
    { id: 'cycle-chest', routineId: SEED_ROUTINE_IDS.chest },
    { id: 'cycle-back', routineId: SEED_ROUTINE_IDS.back },
    { id: 'cycle-shoulders', routineId: SEED_ROUTINE_IDS.shoulders },
    { id: 'cycle-legs', routineId: SEED_ROUTINE_IDS.legs },
    { id: 'cycle-rest', routineId: null },
  ];
}

export function createInitialState(now: Date = new Date()): AppState {
  const timestamp = now.getTime();
  return {
    version: 1,
    settings: {
      name: '',
      goalWeight: null,
      restSec: 90,
      deepseek: {
        apiKey: '',
        model: 'deepseek-chat',
        baseUrl: DEEPSEEK_BASE_URL,
      },
    },
    routines: makeDefaultRoutines(timestamp),
    schedule: {
      anchor: todayISO(now),
      cycle: makeDefaultCycle(),
      leaves: {},
      dayChoices: {},
    },
    sessions: [],
    weighIns: [],
    aiReports: [],
  };
}

export function clearLocalState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 忽略无痕模式等环境下的存储错误
  }
  try {
    if (typeof sessionStorage === 'undefined') return;
    for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
      const key = sessionStorage.key(index);
      if (key?.startsWith('lianji.workout-run.')) sessionStorage.removeItem(key);
    }
  } catch {
    // 忽略无痕模式等环境下的存储错误
  }
}
