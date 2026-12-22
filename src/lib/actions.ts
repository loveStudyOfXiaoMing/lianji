import type {
  AIReport,
  AppState,
  CycleItem,
  WeighIn,
} from '../types';
import { uid } from './id';
import { restartCycle } from './schedule';
import { hasDoneSets } from './session';

export function withoutEmptyLocalDrafts(state: AppState, date: string): AppState {
  const sessions = state.sessions.filter(
    (session) => !(session.source === 'local' && session.date === date && !hasDoneSets(session)),
  );
  return sessions.length === state.sessions.length ? state : { ...state, sessions };
}

export function markLeave(state: AppState, date: string, reason: string, now: number = Date.now()): AppState {
  const trimmed = reason.trim();
  const next: AppState = {
    ...state,
    schedule: {
      ...state.schedule,
      leaves: {
        ...state.schedule.leaves,
        [date]: { reason: trimmed || undefined, createdAt: now },
      },
      dayChoices: Object.fromEntries(
        Object.entries(state.schedule.dayChoices).filter(([key]) => key !== date),
      ),
    },
  };
  return withoutEmptyLocalDrafts(next, date);
}

export function cancelLeave(state: AppState, date: string): AppState {
  if (!state.schedule.leaves[date]) return state;
  const leaves = { ...state.schedule.leaves };
  delete leaves[date];
  return { ...state, schedule: { ...state.schedule, leaves } };
}

export function setDayChoice(
  state: AppState,
  date: string,
  routineId: string | null,
  now: number = Date.now(),
): AppState {
  const cleaned = withoutEmptyLocalDrafts(state, date);
  const leaves = { ...cleaned.schedule.leaves };
  delete leaves[date];
  return {
    ...cleaned,
    schedule: {
      ...cleaned.schedule,
      leaves,
      dayChoices: { ...cleaned.schedule.dayChoices, [date]: routineId },
    },
  };
}

export function clearDayChoice(state: AppState, date: string): AppState {
  if (!Object.prototype.hasOwnProperty.call(state.schedule.dayChoices, date)) return state;
  const dayChoices = { ...state.schedule.dayChoices };
  delete dayChoices[date];
  return { ...withoutEmptyLocalDrafts(state, date), schedule: { ...state.schedule, dayChoices } };
}

export function applyNewCycle(
  state: AppState,
  cycle: CycleItem[],
  effectiveDate: string,
): AppState {
  const sessions = state.sessions.filter(
    (session) => !(session.source === 'local' && !hasDoneSets(session) && session.date >= effectiveDate),
  );
  return {
    ...state,
    sessions,
    schedule: restartCycle(state.schedule, cycle, effectiveDate),
  };
}

export function deleteRoutine(state: AppState, routineId: string, now: number = Date.now()): AppState {
  const cycle = state.schedule.cycle.map((item) =>
    item.routineId === routineId ? { ...item, routineId: null } : item,
  );
  const dayChoices = Object.fromEntries(
    Object.entries(state.schedule.dayChoices).filter(([, choice]) => choice !== routineId),
  );
  const sessions = state.sessions.filter(
    (session) =>
      !(session.source === 'local' && session.routineId === routineId && !hasDoneSets(session)),
  );
  return {
    ...state,
    routines: state.routines.filter((routine) => routine.id !== routineId),
    sessions,
    schedule: { ...state.schedule, cycle, dayChoices },
  };
  void now;
}

export function upsertWeighIn(
  state: AppState,
  date: string,
  weight: number,
  note: string = '',
  now: number = Date.now(),
): AppState {
  const existing = state.weighIns.find((entry) => entry.date === date);
  const trimmed = note.trim();
  if (existing) {
    const next: WeighIn = {
      ...existing,
      weight,
      note: trimmed || undefined,
      source: 'local',
      externalId: undefined,
      createdAt: existing.createdAt || now,
    };
    return {
      ...state,
      weighIns: state.weighIns.map((entry) => (entry.date === date ? next : entry)),
    };
  }
  const entry: WeighIn = {
    id: uid('weight'),
    date,
    weight,
    note: trimmed || undefined,
    source: 'local',
    createdAt: now,
  };
  return { ...state, weighIns: [...state.weighIns, entry] };
}

export function deleteWeighIn(state: AppState, id: string): AppState {
  return { ...state, weighIns: state.weighIns.filter((entry) => entry.id !== id) };
}

export function addAiReport(state: AppState, report: Omit<AIReport, 'id'>): AppState {
  const next: AIReport = { ...report, id: uid('report') };
  return { ...state, aiReports: [next, ...state.aiReports].slice(0, 8) };
}

export function deleteAiReport(state: AppState, id: string): AppState {
  return { ...state, aiReports: state.aiReports.filter((report) => report.id !== id) };
}
