import type { ExerciseLog, Session, SetLog } from '../types';
import { essentialGuides, EXERCISE_GUIDE_ALIASES, type ExerciseGuide } from './exerciseGuides';
import { uid } from './id';

const guideIds = new Map(essentialGuides.map(guide => [guide.name, guide.id]));
function identity(name: string) {
  const text = name.trim();
  return EXERCISE_GUIDE_ALIASES[text] ?? guideIds.get(text) ?? text.toLowerCase();
}

export function strengthExercise(ex: ExerciseLog) {
  return ex.area !== 'cardio' && !/分钟|秒|米|小时/.test(ex.targetReps ?? '');
}

export type Previous = { date: string; exercise: ExerciseLog };
export function historyFor(sessions: Session[], session: Session, exercise: ExerciseLog): Previous[] {
  const key = identity(exercise.name);
  return sessions.filter(other => other.id !== session.id && (other.date < session.date ||
    (other.date === session.date && other.createdAt < session.createdAt)))
    .sort((a,b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .flatMap(other => {
      const match = other.exercises.find(item => identity(item.name) === key &&
        strengthExercise(item) === strengthExercise(exercise) && item.sets.some(set => set.done));
      return match ? [{date: other.date, exercise: match}] : [];
    }).slice(0, 2);
}

// Apply only to newly created sets. Opening a saved session never rewrites its inputs.
export function inheritSets(sessions: Session[], session: Session, exercise: ExerciseLog): ExerciseLog {
  if (!strengthExercise(exercise)) return exercise;
  const last = historyFor(sessions, session, exercise)[0]?.exercise;
  if (!last) return exercise;
  return { ...exercise, sets: exercise.sets.map((set, index) => {
    const prior = last.sets[index];
    if (!prior?.done || set.done) return set;
    return { ...set, weight: prior.weight ?? set.weight, reps: prior.reps ?? set.reps };
  }) };
}

export function progressHint(history: Previous[], exercise: ExerciseLog) {
  if (!strengthExercise(exercise) || !history.length) return '';
  const range = exercise.targetReps?.trim().match(/^(\d+)(?:\s*[-~–至]\s*(\d+))?\s*次?$/);
  if (!range) return '';
  const low = Number(range[1]), high = Number(range[2] ?? range[1]);
  if (low <= 0 || high < low) return '';
  const sets = history[0].exercise.sets;
  if (sets.length !== exercise.sets.length || sets.some(s => !s.done || !s.reps)) {
    return '上次记录不完整或组数有变化，先按本次目标练。';
  }
  if (sets.some(s => s.reps! < low)) return '上次有组未达目标，先不加重。';
  const repeat = history[1]?.exercise.sets;
  const steady = repeat?.length === sets.length && sets.every((s,i) =>
    (s.weight ?? 0) > 0 && s.weight === repeat[i].weight && repeat[i].done &&
    (repeat[i].reps ?? 0) >= high && s.reps! >= high);
  if (steady) {
    return '连续两次达到目标，动作稳定且有余力时可尝试最小档加重。';
  }
  const index = sets.findIndex(s => s.reps! < high);
  if (index >= 0) return '保持重量，试试第 ' + (index + 1) + ' 组多做 1 次。';
  return '已达到目标，保持重量，有余力时末组可多做 1 次。';
}

export function warmupSteps(weight: number, increment = 2.5) {
  if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(increment) || increment <= 0) return [];
  const steps: {weight:number; reps:number}[] = [];
  for (const [ratio, reps] of [[0.4,10],[0.6,6],[0.8,3]]) {
    const value = Number((Math.round(weight * ratio / increment) * increment).toFixed(2));
    if (value > 0 && value < weight && value > (steps.at(-1)?.weight ?? 0)) steps.push({weight:value, reps});
  }
  return steps;
}

function muscles(target: string) {
  const aliases: Record<string, string> = {胸肌:'胸大肌', 腹肌:'腹直肌', 三头肌:'肱三头肌', 二头肌:'肱二头肌', 臀肌:'臀大肌'};
  return target.split('、').map(name => aliases[name] ?? name);
}

export function replacementChoices(catalog: ExerciseGuide[], exercise: ExerciseLog, others: ExerciseLog[]) {
  const key = identity(exercise.name);
  const source = catalog.find(g => g.id === key) ?? catalog.find(g => g.name === exercise.name);
  const excluded = new Set(others.map(item => identity(item.name)));
  const targets = source ? muscles(source.target) : [];
  return catalog.filter(g => g.area !== 'cardio' && !excluded.has(g.id) && !excluded.has(identity(g.name)) &&
    (source ? muscles(g.target).some(t => targets.includes(t)) : g.area === exercise.area));
}

export function replaceRemaining(session: Session, sessions: Session[], id: string, guide: ExerciseGuide): Session {
  const old = session.exercises.find(ex => ex.id === id);
  if (!old || !old.sets.some(set => !set.done)) return session;
  const finished = old.sets.filter(s => s.done);
  const replacement = inheritSets(sessions, session, {
    id: uid('ex'), name: guide.name, area: guide.area, targetReps: old.targetReps, restSec: old.restSec,
    sets: old.sets.filter(s => !s.done).map((): SetLog => ({
      id:uid('set'), weight:null, reps:Number(old.targetReps?.match(/\d+/)?.[0]) || null, done:false,
    })),
  });
  const keep = finished.length || old.warmups?.length ? [{ ...old, warmupPlan:undefined, sets: finished }] : [];
  return { ...session, updatedAt: Date.now(), exercises: session.exercises.flatMap(ex =>
    ex.id === id ? [...keep, replacement] : [ex]) };
}
