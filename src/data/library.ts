import type { Area } from '../types';

export interface LibraryExercise {
  name: string;
  area: Area;
  targetSets: number;
  targetReps: string;
  targetWeight: number | null;
  restSec: number;
}

export const EXERCISE_LIBRARY: LibraryExercise[] = [
  // 胸
  { name: '杠铃卧推', area: 'chest', targetSets: 4, targetReps: '8', targetWeight: 60, restSec: 150 },
  { name: '上斜杠铃卧推', area: 'chest', targetSets: 4, targetReps: '8', targetWeight: 50, restSec: 150 },
  { name: '哑铃卧推', area: 'chest', targetSets: 4, targetReps: '10', targetWeight: 22.5, restSec: 90 },
  { name: '上斜哑铃卧推', area: 'chest', targetSets: 4, targetReps: '10', targetWeight: 22.5, restSec: 90 },
  { name: '哑铃飞鸟', area: 'chest', targetSets: 3, targetReps: '12', targetWeight: 12.5, restSec: 75 },
  { name: '绳索夹胸', area: 'chest', targetSets: 3, targetReps: '12', targetWeight: 15, restSec: 60 },
  { name: '双杠臂屈伸', area: 'chest', targetSets: 3, targetReps: '10', targetWeight: null, restSec: 90 },
  { name: '俯卧撑', area: 'chest', targetSets: 3, targetReps: '12', targetWeight: null, restSec: 60 },
  { name: '蝴蝶机夹胸', area: 'chest', targetSets: 3, targetReps: '12', targetWeight: 35, restSec: 60 },
  // 背
  { name: '引体向上', area: 'back', targetSets: 4, targetReps: '8', targetWeight: null, restSec: 120 },
  { name: '高位下拉', area: 'back', targetSets: 3, targetReps: '10', targetWeight: 50, restSec: 90 },
  { name: '杠铃划船', area: 'back', targetSets: 4, targetReps: '8', targetWeight: 50, restSec: 120 },
  { name: '坐姿划船', area: 'back', targetSets: 3, targetReps: '12', targetWeight: 40, restSec: 90 },
  { name: '哑铃单臂划船', area: 'back', targetSets: 3, targetReps: '10', targetWeight: 24, restSec: 90 },
  { name: '直臂下压', area: 'back', targetSets: 3, targetReps: '12', targetWeight: 20, restSec: 60 },
  { name: '反向划船', area: 'back', targetSets: 3, targetReps: '10', targetWeight: null, restSec: 90 },
  // 肩
  { name: '坐姿哑铃肩推', area: 'shoulders', targetSets: 4, targetReps: '8', targetWeight: 17.5, restSec: 120 },
  { name: '杠铃推举', area: 'shoulders', targetSets: 4, targetReps: '8', targetWeight: 35, restSec: 120 },
  { name: '哑铃侧平举', area: 'shoulders', targetSets: 4, targetReps: '12', targetWeight: 7.5, restSec: 75 },
  { name: '俯身反向飞鸟', area: 'shoulders', targetSets: 3, targetReps: '15', targetWeight: 7.5, restSec: 60 },
  { name: '绳索面拉', area: 'shoulders', targetSets: 3, targetReps: '15', targetWeight: 15, restSec: 60 },
  { name: '阿诺德推举', area: 'shoulders', targetSets: 3, targetReps: '10', targetWeight: 12.5, restSec: 90 },
  { name: '器械肩推', area: 'shoulders', targetSets: 3, targetReps: '10', targetWeight: 35, restSec: 90 },
  // 腿 / 臀
  { name: '杠铃深蹲', area: 'legs', targetSets: 4, targetReps: '8', targetWeight: 70, restSec: 180 },
  { name: '前蹲', area: 'legs', targetSets: 4, targetReps: '8', targetWeight: 50, restSec: 180 },
  { name: '罗马尼亚硬拉', area: 'legs', targetSets: 4, targetReps: '8', targetWeight: 60, restSec: 120 },
  { name: '腿举', area: 'legs', targetSets: 3, targetReps: '10', targetWeight: 120, restSec: 120 },
  { name: '保加利亚分腿蹲', area: 'legs', targetSets: 3, targetReps: '10', targetWeight: 16, restSec: 90 },
  { name: '坐姿腿屈伸', area: 'legs', targetSets: 3, targetReps: '12', targetWeight: 40, restSec: 75 },
  { name: '坐姿腿弯举', area: 'legs', targetSets: 3, targetReps: '12', targetWeight: 40, restSec: 75 },
  { name: '站姿提踵', area: 'legs', targetSets: 3, targetReps: '15', targetWeight: 40, restSec: 60 },
  { name: '杠铃臀推', area: 'glutes', targetSets: 4, targetReps: '10', targetWeight: 80, restSec: 120 },
  { name: '相扑硬拉', area: 'glutes', targetSets: 4, targetReps: '8', targetWeight: 70, restSec: 180 },
  { name: '坐姿髋外展', area: 'glutes', targetSets: 3, targetReps: '15', targetWeight: 35, restSec: 60 },
  // 手臂
  { name: '杠铃弯举', area: 'arms', targetSets: 3, targetReps: '10', targetWeight: 25, restSec: 75 },
  { name: '哑铃交替弯举', area: 'arms', targetSets: 3, targetReps: '12', targetWeight: 10, restSec: 60 },
  { name: '锤式弯举', area: 'arms', targetSets: 3, targetReps: '12', targetWeight: 10, restSec: 60 },
  { name: '绳索下压', area: 'arms', targetSets: 3, targetReps: '12', targetWeight: 20, restSec: 60 },
  { name: '仰卧臂屈伸', area: 'arms', targetSets: 3, targetReps: '10', targetWeight: 25, restSec: 75 },
  { name: '过头绳索臂屈伸', area: 'arms', targetSets: 3, targetReps: '12', targetWeight: 20, restSec: 60 },
  // 核心
  { name: '卷腹', area: 'core', targetSets: 3, targetReps: '15', targetWeight: null, restSec: 45 },
  { name: '悬垂举腿', area: 'core', targetSets: 3, targetReps: '12', targetWeight: null, restSec: 60 },
  { name: '俄罗斯转体', area: 'core', targetSets: 3, targetReps: '20', targetWeight: null, restSec: 45 },
  { name: '死虫式', area: 'core', targetSets: 3, targetReps: '12', targetWeight: null, restSec: 45 },
  { name: '健腹轮', area: 'core', targetSets: 3, targetReps: '10', targetWeight: null, restSec: 60 },
];

export function searchLibrary(query: string): LibraryExercise[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return EXERCISE_LIBRARY;
  return EXERCISE_LIBRARY.filter(
    (item) => item.name.toLowerCase().includes(trimmed) || item.area.includes(trimmed),
  );
}
