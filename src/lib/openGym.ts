import { OG_EXERCISES } from '../data/openGymExercises';
import type {
  AppState,
  Area,
  AreaOrMixed,
  CycleItem,
  ExerciseLog,
  Routine,
  Session,
  WeighIn,
} from '../types';
import { todayISO, isValidISO, parseISO } from './date';
import { uid } from './id';
import { restartCycle } from './schedule';
import { hasDoneSets } from './session';

export class OpenGymError extends Error {
  code: 'url' | 'network' | 'auth' | 'scope' | 'not-found' | 'rate-limit' | 'server' | 'bad-response';
  status?: number;

  constructor(code: OpenGymError['code'], message: string, status?: number) {
    super(message);
    this.name = 'OpenGymError';
    this.code = code;
    this.status = status;
  }
}

export interface OpenGymRoutineSlot {
  id: string;
  sets?: number;
  reps?: number;
  repsMin?: number;
  setsMax?: number;
  sec?: number;
  m?: number;
  note?: string;
  [key: string]: unknown;
}

export interface OpenGymRoutine {
  id: string;
  name?: string;
  ex?: OpenGymRoutineSlot[];
  note?: string;
  emoji?: string;
  [key: string]: unknown;
}

export interface OpenGymWorkout {
  id: string;
  d: string;
  start?: number;
  end?: number;
  name?: string;
  routineId?: string | null;
  routineIds?: string[];
  note?: string;
  entries?: Array<{
    id: string;
    note?: string;
    sets?: Array<{ w?: number | null; r?: number | null; sec?: number | null; done?: boolean; [key: string]: unknown }>;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}

export interface OpenGymBodyweight {
  d: string;
  w: number;
  [key: string]: unknown;
}

/** OpenGym API token 能读到的 state 子集；其它键存在也不读取。 */
export interface OpenGymState {
  unit?: string;
  customEx?: Array<{ id: string; n?: string; bp?: string; [key: string]: unknown }>;
  routines?: OpenGymRoutine[];
  workouts?: OpenGymWorkout[];
  bodyweight?: OpenGymBodyweight[];
  exWeights?: Record<string, { w?: number; d?: string }>;
  rotation?: { sequence?: string[]; label?: string; id?: string } | null;
  queue?: { ids?: string[]; label?: string; rotationId?: string; startsOn?: string } | null;
  [key: string]: unknown;
}

export interface OpenGymSnapshot {
  baseUrl: string;
  token: string;
  user: { id: string; name: string };
  scopes: Record<string, string>;
  expiresAt: number | null;
  state: OpenGymState | null;
  rev: number;
  wid?: string;
  fetchedAt: number;
}

export interface OpenGymImportOptions {
  workouts: boolean;
  bodyweight: boolean;
  routines: boolean;
  cycle: boolean;
}

export interface OpenGymImportReceipt {
  workouts: number;
  weighIns: number;
  routines: number;
  cycleDays: number;
  skippedWorkouts: number;
  skippedWeighIns: number;
  cycleApplied: boolean;
}

export function normalizeOpenGymBaseUrl(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, '');
  if (!trimmed) throw new OpenGymError('url', '请填写 OpenGym 的服务器地址。');
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new OpenGymError('url', '服务器地址格式不正确，例如 https://opengym.ch。');
  }
  if (url.username || url.password) {
    throw new OpenGymError('url', '服务器地址里不要包含用户名或密码。');
  }
  const local = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new OpenGymError('url', 'OpenGym 地址必须是 HTTPS；本机调试时可用 http://localhost。');
  }
  if (url.search || url.hash) {
    throw new OpenGymError('url', '服务器地址只需要域名，不要带查询参数或 #。');
  }
  return url.origin + url.pathname.replace(/\/+$/, '');
}

async function openGymRequest<T>(
  baseUrl: string,
  path: string,
  token: string,
  fetchImpl: typeof fetch,
  timeoutMs = 20_000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetchImpl(`${baseUrl}${path}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
      credentials: 'omit',
      cache: 'no-store',
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') {
      throw new OpenGymError('network', '连接 OpenGym 超时，请检查服务器地址或稍后再试。');
    }
    throw new OpenGymError(
      'network',
      '无法连接到 OpenGym。请确认地址正确、实例支持 HTTPS，并允许当前网页跨域访问。',
    );
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    if (response.status === 401) {
      throw new OpenGymError(
        'auth',
        'Token 无效、已撤销或已过期。请到 OpenGym → 设置 → 集成 → API tokens 重新生成。',
        401,
      );
    }
    if (response.status === 403) {
      throw new OpenGymError('scope', '这个 Token 没有读取训练、计划或体重的权限，请检查它的权限范围。', 403);
    }
    if (response.status === 404) {
      throw new OpenGymError('not-found', '这个地址没有 OpenGym 的 Token API，可能是实例版本过旧或地址填错了。', 404);
    }
    if (response.status === 429) {
      const retry = response.headers.get('Retry-After');
      throw new OpenGymError('rate-limit', `OpenGym 暂时限流${retry ? `，请 ${retry} 秒后再试` : '，请稍后再试'}。`, 429);
    }
    throw new OpenGymError('server', `OpenGym 返回了 ${response.status} 错误，请稍后再试。`, response.status);
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new OpenGymError('bad-response', 'OpenGym 返回了无法解析的内容，请确认地址指向的是 OpenGym 实例。');
  }
}

export async function fetchOpenGymSnapshot(
  rawBaseUrl: string,
  rawToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<OpenGymSnapshot> {
  const baseUrl = normalizeOpenGymBaseUrl(rawBaseUrl);
  const token = rawToken.trim();
  if (!token) throw new OpenGymError('auth', '请填写 OpenGym API Token。');
  const me = await openGymRequest<{
    user?: { id?: string; name?: string };
    token?: { scopes?: Record<string, string>; exp?: number | null };
  }>(baseUrl, '/api/token/me', token, fetchImpl);
  if (!me.user) {
    throw new OpenGymError('bad-response', 'OpenGym 的身份响应不完整。');
  }
  const data = await openGymRequest<{ state?: OpenGymState | null; rev?: number; wid?: string }>(
    baseUrl,
    '/api/token/data',
    token,
    fetchImpl,
  );
  return {
    baseUrl,
    token,
    user: { id: String(me.user.id ?? ''), name: me.user.name || 'OpenGym 用户' },
    scopes: me.token?.scopes ?? {},
    expiresAt: typeof me.token?.exp === 'number' ? me.token.exp : null,
    state: data.state && typeof data.state === 'object' ? data.state : null,
    rev: typeof data.rev === 'number' ? data.rev : 0,
    wid: data.wid,
    fetchedAt: Date.now(),
  };
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function areaFromOpenGymBodyPart(bodyPart: unknown): Area {
  const raw = String(bodyPart ?? '').trim().toLowerCase();
  if (raw === 'chest' || raw.includes('胸')) return 'chest';
  if (raw === 'back' || raw.includes('背')) return 'back';
  if (raw === 'shoulders' || raw.includes('肩')) return 'shoulders';
  if (raw === 'upper arms' || raw === 'lower arms' || raw.includes('手臂') || raw.includes('肱')) return 'arms';
  if (raw === 'upper legs' || raw === 'lower legs' || raw.includes('腿')) return 'legs';
  if (raw === 'glutes' || raw.includes('臀')) return 'glutes';
  if (raw === 'waist' || raw.includes('核心') || raw.includes('腹')) return 'core';
  if (raw === 'cardio' || raw.includes('有氧') || raw.includes('心肺')) return 'cardio';
  return 'other';
}

function convertUnitValue(value: number | null, unit: string): number | null {
  if (value === null) return null;
  if (unit === 'lb') return Math.round(value * 0.45359237 * 10) / 10;
  return Math.round(value * 100) / 100;
}

interface ResolvedExercise {
  name: string;
  area: Area;
}

function resolveOpenGymExercise(
  id: string,
  customExercises: Map<string, { n?: string; bp?: string }>,
): ResolvedExercise {
  const custom = customExercises.get(id);
  const mapped = OG_EXERCISES[id];
  const name = custom?.n?.trim() || mapped?.[0] || `动作 ${id}`;
  const area = areaFromOpenGymBodyPart(custom?.bp ?? mapped?.[1]);
  return { name, area };
}

function dominantArea(areas: Area[]): AreaOrMixed {
  if (!areas.length) return 'mixed';
  const counts = new Map<Area, number>();
  areas.forEach((area) => counts.set(area, (counts.get(area) ?? 0) + 1));
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted.length === 1) return sorted[0][0];
  return sorted[0][1] / areas.length >= 0.7 ? sorted[0][0] : 'mixed';
}

function convertOpenGymRoutine(
  routine: OpenGymRoutine,
  customExercises: Map<string, { n?: string; bp?: string }>,
  state: OpenGymState,
  unit: string,
): Routine {
  const exercises = (Array.isArray(routine.ex) ? routine.ex : []).map((slot) => {
    const resolved = resolveOpenGymExercise(String(slot.id), customExercises);
    const targetSets = Math.max(1, Math.min(12, Number(slot.sets ?? slot.setsMax ?? 3) || 3));
    const targetReps =
      numberOrNull(slot.reps) !== null
        ? String(slot.reps)
        : numberOrNull(slot.repsMin) !== null
          ? `${slot.repsMin}${slot.setsMax ? '+' : ''}`
          : numberOrNull(slot.sec) !== null
            ? `${slot.sec} 秒`
            : numberOrNull(slot.m) !== null
              ? `${slot.m} 米`
              : '10';
    const lastWeight = numberOrNull(state.exWeights?.[String(slot.id)]?.w);
    return {
      id: `og-ex-${String(routine.id)}-${String(slot.id)}`,
      name: resolved.name,
      area: resolved.area,
      targetSets,
      targetReps,
      targetWeight: convertUnitValue(lastWeight, unit),
      restSec: 90,
      note: typeof slot.note === 'string' && slot.note.trim() ? slot.note.trim() : undefined,
    };
  });
  return {
    id: `og:${String(routine.id)}`,
    name: routine.name?.trim() || 'OpenGym 模板',
    // 很多计划是“主部位 + 辅助肌群”（例如卧推 + 臂屈伸）；没有明显多数派时，
    // 用第一个动作的部位作为日程标签，比在日历上显示“综合”更有信息量。
    area: (() => {
      const dominant = dominantArea(exercises.map((exercise) => exercise.area));
      return dominant === 'mixed' && exercises[0] ? exercises[0].area : dominant;
    })(),
    note: typeof routine.note === 'string' && routine.note.trim() ? routine.note.trim() : undefined,
    exercises,
    updatedAt: Date.now(),
  };
}

function convertOpenGymWorkout(
  workout: OpenGymWorkout,
  routinesById: Map<string, Routine>,
  customExercises: Map<string, { n?: string; bp?: string }>,
  unit: string,
): Session | null {
  if (!isValidISO(workout.d)) return null;
  const routineKey = workout.routineId ?? workout.routineIds?.[0] ?? null;
  const routine = routineKey ? routinesById.get(`og:${String(routineKey)}`) : undefined;
  const exercises: ExerciseLog[] = [];
  const areas: Area[] = [];
  for (const entry of Array.isArray(workout.entries) ? workout.entries : []) {
    const resolved = resolveOpenGymExercise(String(entry.id), customExercises);
    const sets = (Array.isArray(entry.sets) ? entry.sets : [])
      .filter((set) => set && set.done !== false)
      .map((set) => {
        const seconds = numberOrNull(set.sec);
        const reps = numberOrNull(set.r);
        const rawWeight = numberOrNull(set.w);
        return {
          id: uid('set'),
          weight: convertUnitValue(rawWeight, unit),
          reps,
          done: true,
          completedAt: numberOrNull(workout.end) ?? undefined,
          ...(reps === null && seconds !== null ? { _seconds: seconds } : {}),
        };
      });
    if (!sets.length) continue;
    const extraNote = [
      typeof entry.note === 'string' ? entry.note : '',
      sets.some((set) => '_seconds' in set)
        ? `原记录为计时组：${(entry.sets ?? [])
            .map((set, index) => `${index + 1}:${numberOrNull(set.sec) ?? '—'}秒`)
            .join('、')}`
        : '',
    ]
      .filter(Boolean)
      .join(' · ');
    exercises.push({
      id: uid('ex'),
      name: resolved.name,
      area: resolved.area,
      targetReps: sets.find((set) => set.reps !== null)?.reps?.toString(),
      sets: sets.map(({ _seconds: _unused, ...set }) => set),
      note: extraNote || undefined,
    });
    areas.push(resolved.area);
  }
  if (!exercises.length) return null;
  const timestamp = Date.now();
  const start = numberOrNull(workout.start) ?? parseISO(workout.d).getTime();
  const end = numberOrNull(workout.end);
  return {
    id: `og:${String(workout.id)}`,
    date: workout.d,
    routineId: routine?.id ?? null,
    name: workout.name?.trim() || routine?.name || 'OpenGym 训练',
    area: routine?.area ?? dominantArea(areas),
    exercises,
    note: workout.note?.trim() || undefined,
    source: 'opengym',
    externalId: String(workout.id),
    startedAt: start,
    completedAt: end ?? start,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function customMapOf(state: OpenGymState): Map<string, { n?: string; bp?: string }> {
  const map = new Map<string, { n?: string; bp?: string }>();
  (Array.isArray(state.customEx) ? state.customEx : []).forEach((exercise) => {
    if (exercise && typeof exercise.id === 'string') {
      map.set(exercise.id, { n: exercise.n, bp: exercise.bp });
    }
  });
  return map;
}

/** 根据 OpenGym 的 rotation.sequence（优先）或 queue.ids 得到可导入的周期。 */
export function deriveOpenGymCycle(state: OpenGymState | null, routines: Routine[]): CycleItem[] {
  if (!state) return [];
  const valid = new Set(routines.filter((routine) => routine.id.startsWith('og:')).map((routine) => routine.id));
  const raw: Array<string | null> = [];
  const sequence = state.rotation?.sequence;
  if (Array.isArray(sequence) && sequence.length) {
    for (const id of sequence) {
      if (id === 'rest') raw.push(null);
      else if (valid.has(`og:${String(id)}`)) raw.push(`og:${String(id)}`);
    }
  } else if (Array.isArray(state.queue?.ids) && state.queue.ids.length) {
    for (const id of state.queue.ids) {
      if (valid.has(`og:${String(id)}`)) raw.push(`og:${String(id)}`);
    }
  }
  return raw
    .slice(0, 14)
    .map((routineId, index) => ({ id: `og-cycle-${index}-${routineId ? 'train' : 'rest'}`, routineId }));
}

export function openGymImportPreview(snapshot: OpenGymSnapshot, state: AppState) {
  const og = snapshot.state;
  const custom = customMapOf(og ?? {});
  const unit = og?.unit === 'lb' ? 'lb' : 'kg';
  const convertedRoutines = (Array.isArray(og?.routines) ? og!.routines : []).map((routine) =>
    convertOpenGymRoutine(routine, custom, og ?? {}, unit),
  );
  const allRoutines = [
    ...state.routines,
    ...convertedRoutines.filter((routine) => !state.routines.some((existing) => existing.id === routine.id)),
  ];
  const derived = deriveOpenGymCycle(og, allRoutines);
  const existingWeights = new Set(state.weighIns.map((entry) => entry.date));
  const newWeights = (Array.isArray(og?.bodyweight) ? og!.bodyweight : []).filter(
    (entry) =>
      isValidISO(entry.d) &&
      typeof entry.w === 'number' &&
      Number.isFinite(entry.w) &&
      !existingWeights.has(entry.d),
  );
  return {
    routineCount: convertedRoutines.length,
    workoutCount: Array.isArray(og?.workouts) ? og!.workouts.length : 0,
    weightCount: Array.isArray(og?.bodyweight) ? og!.bodyweight.length : 0,
    newWeightCount: newWeights.length,
    cycle: derived,
    unit,
    hasState: !!og,
    hasCycle: derived.some((item) => item.routineId !== null),
  };
}

export function applyOpenGymImport(
  state: AppState,
  snapshot: OpenGymSnapshot,
  options: OpenGymImportOptions,
  now: number = Date.now(),
): { state: AppState; receipt: OpenGymImportReceipt } {
  const og = snapshot.state;
  const custom = customMapOf(og ?? {});
  const unit = og?.unit === 'lb' ? 'lb' : 'kg';
  let routines = state.routines.slice();
  let routineAdded = 0;
  const convertedRoutines = (Array.isArray(og?.routines) ? og!.routines : []).map((routine) =>
    convertOpenGymRoutine(routine, custom, og ?? {}, unit),
  );
  if (options.routines) {
    for (const routine of convertedRoutines) {
      if (!routines.some((existing) => existing.id === routine.id)) {
        routines.push(routine);
        routineAdded += 1;
      }
    }
  }
  const routinesById = new Map(routines.map((routine) => [routine.id, routine]));
  const convertedWorkouts = (Array.isArray(og?.workouts) ? og!.workouts : [])
    .map((workout) => convertOpenGymWorkout(workout, routinesById, custom, unit))
    .filter((session): session is Session => session !== null)
    .sort((a, b) => a.date.localeCompare(b.date));

  let sessions = state.sessions.slice();
  let importedWorkouts = 0;
  let skippedWorkouts = 0;
  if (options.workouts) {
    for (const incoming of convertedWorkouts) {
      const previousExternal = sessions.find(
        (session) => session.source === 'opengym' && session.externalId === incoming.externalId,
      );
      if (previousExternal) {
        sessions = sessions.filter((session) => session.id !== previousExternal.id);
        sessions.push(incoming);
        importedWorkouts += 1;
        continue;
      }
      const sameDateLocal = sessions.filter(
        (session) => session.date === incoming.date && session.source === 'local',
      );
      if (sameDateLocal.some(hasDoneSets)) {
        skippedWorkouts += 1;
        continue;
      }
      // 当天还没开练的自动草稿被真实同步记录替代，避免同一天出现两条“今日训练”。
      sessions = sessions.filter(
        (session) => !(session.date === incoming.date && session.source === 'local' && !hasDoneSets(session)),
      );
      sessions.push(incoming);
      importedWorkouts += 1;
    }
  }

  let weighIns = state.weighIns.slice();
  let importedWeights = 0;
  let skippedWeights = 0;
  if (options.bodyweight) {
    for (const entry of Array.isArray(og?.bodyweight) ? og!.bodyweight : []) {
      if (!isValidISO(entry.d) || !Number.isFinite(entry.w)) continue;
      const weight = convertUnitValue(entry.w, unit);
      if (weight === null || weight <= 0) continue;
      if (weighIns.some((existing) => existing.date === entry.d)) {
        skippedWeights += 1;
        continue;
      }
      const converted: WeighIn = {
        id: `og:${entry.d}`,
        date: entry.d,
        weight,
        source: 'opengym',
        externalId: `og-weight-${entry.d}`,
        createdAt: now,
      };
      weighIns.push(converted);
      importedWeights += 1;
    }
  }

  let schedule = state.schedule;
  let cycleApplied = false;
  const cycle = deriveOpenGymCycle(og, routines);
  if (options.cycle && cycle.some((item) => item.routineId !== null)) {
    schedule = restartCycle(schedule, cycle, todayISO(new Date(now)));
    cycleApplied = true;
  }

  return {
    state: {
      ...state,
      routines,
      sessions,
      weighIns,
      schedule,
      settings: {
        ...state.settings,
        openGym: {
          baseUrl: snapshot.baseUrl,
          token: snapshot.token,
          userName: snapshot.user.name,
          scopes: snapshot.scopes,
          lastSyncAt: now,
        },
      },
    },
    receipt: {
      workouts: importedWorkouts,
      weighIns: importedWeights,
      routines: routineAdded,
      cycleDays: cycle.length,
      skippedWorkouts,
      skippedWeighIns: skippedWeights,
      cycleApplied,
    },
  };
}

export function describeScopes(scopes: Record<string, string> | undefined): string {
  if (!scopes) return '';
  const labels: Record<string, string> = {
    workouts: '训练',
    plans: '计划',
    bodyweight: '体重',
    measurements: '围度',
    notes: '备注',
  };
  const levels: Record<string, string> = { off: '关', view: '只读', apply: '可写' };
  return Object.entries(scopes)
    .filter(([, value]) => value !== 'off')
    .map(([key, value]) => `${labels[key] ?? key}·${levels[value] ?? value}`)
    .join(' / ');
}
