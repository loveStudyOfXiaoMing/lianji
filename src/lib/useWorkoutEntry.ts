import { todayISO } from './date';
import { useFitness } from '../store';
import { createSessionFromRoutine, hasDoneSets, isSessionComplete } from './session';
import { planFor, sessionsOn } from './stats';

/** All entry points resume the same unfinished workout. */
export function useWorkoutEntry(date: string, navigate: (path: string) => void) {
  const { state, setState } = useFitness();
  const plan = planFor(state, date);
  const routine = plan?.kind === 'routine' ? state.routines.find(item => item.id === plan.routineId) : undefined;
  const sessions = sessionsOn(state.sessions, date);
  const pending = sessions.find(session => !isSessionComplete(session));
  const complete = sessions.length > 0 && !pending;
  const started = !!pending && (pending.startedAt != null || hasDoneSets(pending));
  const canStart = date <= todayISO() && !complete && !state.schedule.leaves[date] &&
    (pending ? pending.exercises.length > 0 : !!routine?.exercises.length);

  function startWorkout() {
    if (!canStart) return;
    const now = Date.now();
    const session = pending ?? (routine && createSessionFromRoutine(routine, date, now, {history: state.sessions}));
    if (!session) return;
    if (session.startedAt == null) {
      const active = { ...session, startedAt: now, updatedAt: now };
      setState(prev => ({
        ...prev,
        sessions: pending
          ? prev.sessions.map(item => item.id === active.id ? active : item)
          : [...prev.sessions, active],
      }));
    }
    navigate(`/workout/${encodeURIComponent(session.id)}`);
  }

  return { plan, routine, sessions, pending, complete, started, canStart, startWorkout };
}
