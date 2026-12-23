export type Area =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'legs'
  | 'arms'
  | 'core'
  | 'glutes'
  | 'cardio'
  | 'other';

export type AreaOrMixed = Area | 'mixed';

export interface RoutineExercise {
  id: string;
  name: string;
  area: Area;
  targetSets: number;
  /** 可为 "8"、"8-12" 或 "力竭" */
  targetReps: string;
  targetWeight: number | null;
  restSec?: number;
  note?: string;
}

export interface Routine {
  id: string;
  name: string;
  area: AreaOrMixed;
  exercises: RoutineExercise[];
  note?: string;
  updatedAt: number;
}

/** routineId 为 null 时表示休息日。 */
export interface CycleItem {
  id: string;
  routineId: string | null;
}

export type CyclePlan =
  | { kind: 'routine'; routineId: string }
  | { kind: 'rest' }
  | null;

export interface LeaveEntry {
  reason?: string;
  createdAt: number;
}

export interface CycleSchedule {
  anchor: string;
  cycle: CycleItem[];
  /** 从指定日期重新对齐到周期中的某一天（从 0 开始）。 */
  alignments?: Record<string, number>;
  leaves: Record<string, LeaveEntry>;
  /** 单日换课：routineId，或 null 表示临时休息（不顺延）。 */
  dayChoices: Record<string, string | null>;
}

export interface SetLog {
  id: string;
  weight: number | null;
  reps: number | null;
  done: boolean;
  completedAt?: number;
}

export interface ExerciseLog {
  id: string;
  routineExerciseId?: string;
  name: string;
  area: Area;
  targetReps?: string;
  restSec?: number;
  note?: string;
  sets: SetLog[];
  /** 已确认的热身记录，独立于正式组进度和训练容量。 */
  warmups?: SetLog[];
  warmupPlan?: {weight:number; reps:number}[];
}

export interface Session {
  id: string;
  date: string;
  routineId?: string | null;
  name: string;
  area: AreaOrMixed;
  exercises: ExerciseLog[];
  note?: string;
  startedAt?: number;
  completedAt?: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface WeighIn {
  id: string;
  date: string;
  weight: number;
  note?: string;
  createdAt: number;
}

export interface AIReport {
  id: string;
  createdAt: number;
  content: string;
  model: string;
  rangeDays: number;
}

export interface DeepSeekSettings {
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface AppSettings {
  name: string;
  goalWeight: number | null;
  restSec: number;
  restSound: boolean;
  restKeepAwake?: boolean;
  deepseek: DeepSeekSettings;
}

export interface AppState {
  version: 1;
  settings: AppSettings;
  routines: Routine[];
  schedule: CycleSchedule;
  sessions: Session[];
  weighIns: WeighIn[];
  aiReports: AIReport[];
}

export type ToastTone = 'default' | 'success' | 'warn';

export interface ToastMessage {
  id: number;
  text: string;
  tone: ToastTone;
}
