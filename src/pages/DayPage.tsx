import {
  useEffect,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarOff,
  CircleCheckBig,
  MoonStar,
  Plus,
  Scale,
  Timer,
  X,
} from 'lucide-react';
import { areaStyle } from '../constants';
import {
  dateWithWeekday,
  formatClock,
} from '../lib/date';
import { tapHaptic, unlockAudio } from '../lib/feedback';
import { RestAlert, useRestScreenLock } from '../components/RestAlert';
import { inheritSets } from '../lib/trainingTools';
import { uid } from '../lib/id';
import { setDayChoice } from '../lib/actions';
import {
  planForDate,
} from '../lib/schedule';
import {
  createFreestyleSession,
  createSessionFromRoutine,
  defaultReps,
  doneSetCount,
  hasDoneSets,
  isSessionComplete,
  totalSetCount,
  withSetUpdated,
} from '../lib/session';
import {
  hasTrainingOn,
} from '../lib/stats';
import { useFitness } from '../store';
import type { ExerciseLog, RoutineExercise, Session, SetLog } from '../types';
import { ConfirmSheet } from '../components/Sheet';
import { ExerciseBlock } from '../components/ExerciseBlock';
import { ExercisePicker } from '../components/ExercisePicker';
import { LeaveSheet } from '../components/LeaveSheet';
import { useWorkoutEntry } from '../lib/useWorkoutEntry';
import { RoutinePickerSheet } from '../components/RoutinePickerSheet';
import { WeightSheet } from '../components/WeightSheet';
import { ExerciseGuideSheet } from '../components/ExerciseGuideSheet';

interface DayPageProps {
  source?: 'calendar' | 'trends';
  date: string;
  today: string;
  navigate: (path: string) => void;
}

interface RestTimerState {
  deadline: number;
  duration: number;
  label: string;
}

function recalculateCompletion(session: Session, now: number): Session {
  const complete = isSessionComplete(session);
  return {
    ...session,
    updatedAt: now,
    completedAt: complete ? session.completedAt ?? now : null,
  };
}

export function DayPage({ source, date, today, navigate }: DayPageProps) {
  const { state, setState, notify } = useFitness();
  const isToday = date === today;
  const isFuture = date > today;
  const isPast = date < today;

  const { plan, routine: planRoutine, sessions, complete: fullyDone, canStart, started, startWorkout } = useWorkoutEntry(date, navigate);
  const trained = hasTrainingOn(state.sessions, date);
  const leave = state.schedule.leaves[date];
  const [weightOpen, setWeightOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [routinePickerOpen, setRoutinePickerOpen] = useState(false);
  const [pickerSessionId, setPickerSessionId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ sessionId: string; exercise: ExerciseLog } | null>(null);
  const [restTimer, setRestTimer] = useState<RestTimerState | null>(null);
  const [restTick, setRestTick] = useState(Date.now());
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [guideName, setGuideName] = useState<string | null>(null);

  const plannedSets =
    sessions.length > 0
      ? sessions.reduce((sum, session) => sum + totalSetCount(session), 0)
      : planRoutine?.exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0) ?? 0;
  const localDoneSets = sessions.reduce((sum, session) => sum + doneSetCount(session), 0);
  /** “今天”的安排在打开页面时落成一份本地草稿，这样勾选、改重量、加动作都有地方保存。 */
  useEffect(() => {
    if (!isToday || isFuture) return;
    if (leave || trained || plan?.kind !== 'routine') return;
    if (sessions.length > 0) return;
    setState((prev) => {
      if (
        prev.sessions.some((session) => session.date === date) ||
        prev.schedule.leaves[date]
      ) {
        return prev;
      }
      const currentPlan = planForDate(prev.schedule, prev.routines, date);
      if (currentPlan?.kind !== 'routine') return prev;
      const routine = prev.routines.find((item) => item.id === currentPlan.routineId);
      if (!routine) return prev;
      return {
        ...prev,
        sessions: [...prev.sessions, createSessionFromRoutine(routine, date, Date.now(), {history:prev.sessions})],
      };
    });
  }, [isToday, isFuture, leave, trained, plan, sessions, date, setState]);

  useEffect(() => {
    if (!restTimer) return;
    const tick = () => {
      const now = Date.now();
      setRestTick(now);
      if (now >= restTimer.deadline) window.clearInterval(handle);
    };
    const handle = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(handle);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [restTimer]);

  useEffect(() => {
    if (celebrateKey === 0) return;
    const timer = window.setTimeout(() => setCelebrateKey(0), 3000);
    return () => window.clearTimeout(timer);
  }, [celebrateKey]);

  const startRest = (seconds: number, label = '组间休息') => {
    const safe = Math.max(15, Math.min(900, Math.round(seconds || state.settings.restSec || 90)));
    if (state.settings.restSound) unlockAudio();
    const now = Date.now();
    setRestTick(now);
    setRestTimer({ deadline: now + safe * 1000, duration: safe, label });
  };

  const addRestTime = (seconds: number) => {
    setRestTimer((current) => {
      if (!current) return current;
      const now = Date.now();
      return {
        ...current,
        deadline: Math.max(now, current.deadline) + seconds * 1000,
        duration: current.duration + seconds,
      };
    });
  };

  const handleRestDayPick = (routineId: string | null) => {
    const now = Date.now();
    setState((prev) => {
      let next = setDayChoice(prev, date, routineId, now);
      if (routineId && date <= today) {
        const alreadyLocal = next.sessions.some(
          (session) => session.date === date && !hasDoneSets(session),
        );
        const routine = next.routines.find((item) => item.id === routineId);
        if (routine && !alreadyLocal) {
          // 如果这天已经有一场已完成的同步记录，加练仍然会新建一份本地草稿。
          next = {
            ...next,
            sessions: [...next.sessions, createSessionFromRoutine(routine, date, now, {history:next.sessions})],
          };
        }
      }
      return next;
    });
    if (routineId) {
      const routine = state.routines.find((item) => item.id === routineId);
      notify(`已换上「${routine?.name ?? '训练模板'}」`, 'success');
      window.setTimeout(
        () => document.getElementById('session-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        60,
      );
    } else {
      notify('已设置为休息日，周期不变');
    }
  };

  const changeSet = (
    sessionId: string,
    exerciseId: string,
    setId: string,
    patch: Partial<Omit<SetLog, 'id'>>,
  ) => {
    const current = state.sessions.find((session) => session.id === sessionId);
    if (!current) return;
    const now = Date.now();
    const updated = withSetUpdated(current, exerciseId, setId, patch, now);
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) => (session.id === sessionId ? updated : session)),
    }));
  };

  const toggleSet = (sessionId: string, exerciseId: string, setId: string, nextDone: boolean) => {
    const current = state.sessions.find((session) => session.id === sessionId);
    if (!current) return;
    const exercise = current.exercises.find((item) => item.id === exerciseId);
    const now = Date.now();
    const wasComplete = isSessionComplete(current);
    const updated = withSetUpdated(
      current,
      exerciseId,
      setId,
      nextDone ? { done: true, completedAt: now } : { done: false, completedAt: undefined },
      now,
    );
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) => (session.id === sessionId ? updated : session)),
    }));
    if (!nextDone) {
      setRestTimer(null);
      return;
    }
    tapHaptic(10);
    if (!wasComplete && isSessionComplete(updated)) {
      setRestTimer(null);
      setCelebrateKey((key) => key + 1);
      notify('训练完成，做得漂亮！', 'success');
      return;
    }
    if (isToday && !isSessionComplete(updated)) {
      startRest(exercise?.restSec ?? state.settings.restSec, '组间休息');
    }
  };

  const addSet = (sessionId: string, exerciseId: string) => {
    const current = state.sessions.find((session) => session.id === sessionId);
    if (!current) return;
    const now = Date.now();
    const next: Session = {
      ...current,
      exercises: current.exercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        const last = exercise.sets[exercise.sets.length - 1];
        return {
          ...exercise,
          sets: [
            ...exercise.sets,
            {
              id: uid('set'),
              weight: last?.weight ?? null,
              reps: last?.reps ?? defaultReps(exercise.targetReps ?? ''),
              done: false,
            },
          ],
        };
      }),
    };
    const updated = recalculateCompletion(next, now);
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) => (session.id === sessionId ? updated : session)),
    }));
  };

  const removeLastSet = (sessionId: string, exerciseId: string) => {
    const current = state.sessions.find((session) => session.id === sessionId);
    if (!current) return;
    const now = Date.now();
    const next: Session = {
      ...current,
      exercises: current.exercises.map((exercise) => {
        if (exercise.id !== exerciseId || exercise.sets.length <= 1) return exercise;
        return { ...exercise, sets: exercise.sets.slice(0, -1) };
      }),
    };
    const updated = recalculateCompletion(next, now);
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) => (session.id === sessionId ? updated : session)),
    }));
  };

  const confirmRemoveExercise = () => {
    if (!removeTarget) return;
    const current = state.sessions.find((session) => session.id === removeTarget.sessionId);
    if (!current) {
      setRemoveTarget(null);
      return;
    }
    const now = Date.now();
    const updated = recalculateCompletion(
      {
        ...current,
        exercises: current.exercises.filter((exercise) => exercise.id !== removeTarget.exercise.id),
      },
      now,
    );
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) => (session.id === removeTarget.sessionId ? updated : session)),
    }));
    notify(`已移除「${removeTarget.exercise.name}」`);
    setRemoveTarget(null);
  };

  const handlePickExercise = (
    picked:
      | {
          name: string;
          area: ExerciseLog['area'];
          targetSets: number;
          targetReps: string;
          targetWeight: number | null;
          restSec: number;
        }
      | { name: string; area: ExerciseLog['area'] },
  ) => {
    const sessionId = pickerSessionId;
    if (!sessionId) return;
    const current = sessionId === 'new'
      ? { ...createFreestyleSession(date), exercises: [] }
      : state.sessions.find(session => session.id === sessionId);
    if (!current) return;
    const template: RoutineExercise =
      'targetSets' in picked
        ? {
            id: uid('routine-ex'),
            name: picked.name,
            area: picked.area,
            targetSets: picked.targetSets,
            targetReps: picked.targetReps,
            targetWeight: picked.targetWeight,
            restSec: picked.restSec,
          }
        : {
            id: uid('routine-ex'),
            name: picked.name,
            area: picked.area,
            targetSets: 3,
            targetReps: '10',
            targetWeight: null,
            restSec: state.settings.restSec,
          };
    const exercise: ExerciseLog = {
      id: uid('ex'),
      routineExerciseId: template.id,
      name: template.name,
      area: template.area,
      targetReps: template.targetReps,
      restSec: template.restSec,
      sets: Array.from({ length: template.targetSets }, () => ({
        id: uid('set'),
        weight: template.targetWeight,
        reps: defaultReps(template.targetReps),
        done: false,
      })),
    };
    const now = Date.now();
    const updated = recalculateCompletion(
      { ...current, exercises: [...current.exercises, inheritSets(state.sessions, current, exercise)] },
      now,
    );
    setState((prev) => ({
      ...prev,
      sessions: sessionId === 'new' ? [...prev.sessions, updated]
        : prev.sessions.map(session => session.id === sessionId ? updated : session),
    }));
    notify(`已添加「${exercise.name}」`, 'success');
    setPickerSessionId(null);
  };

  const updateNote = (sessionId: string, note: string) => {
    const current = state.sessions.find((session) => session.id === sessionId);
    if (!current) return;
    const updated = { ...current, note, updatedAt: Date.now() };
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) => (session.id === sessionId ? updated : session)),
    }));
  };

  const canLeave = plan?.kind === 'routine' && !trained && !started && !leave;

  const restRemaining = restTimer ? Math.max(0, restTimer.deadline - restTick) : 0;
  useRestScreenLock(restRemaining > 0);
  const restProgress = restTimer ? Math.max(0, Math.min(1, restRemaining / (restTimer.duration * 1000))) : 0;

  const hasAnyLocal = sessions.length > 0;
  const showPreview = !hasAnyLocal && !leave && !!planRoutine;
  const showRestCard = !hasAnyLocal && !leave && plan?.kind === 'rest';
  const showLeaveCard = !hasAnyLocal && !!leave;
  const showNoneCard = !hasAnyLocal && !leave && !plan;
  const showSessionHeading = hasAnyLocal || showPreview;
  const calendar = source === 'calendar' || (!source && !isToday);
  const backPath = source === 'trends' ? '/trends' : calendar ? `/calendar/${date}` : '/today';
  const addAction = () => setPickerSessionId('new');

  return (
    <div className="page day-page record-page">
      {celebrateKey > 0 && <ConfettiBurst burstKey={celebrateKey} />}

      <div className="day-topline">
        <button type="button" className="back-link" onClick={() => navigate(backPath)}>
          <ArrowLeft size={18} />
          {source === 'trends' ? '趋势' : calendar ? '日历' : '今天'}
        </button>
        <div>

          <h1>{dateWithWeekday(date)}</h1>
        </div>
        <span className="day-topline-spacer" />
      </div>

      <main className="day-main" id="session-list">
        {showSessionHeading && (
          <section className="record-summary">
            <div>
              <h2>{sessions[0]?.name ?? planRoutine?.name}</h2>
              <p>{isFuture ? `共 ${plannedSets} 组` : `已完成 ${localDoneSets} / ${plannedSets} 组`}</p>
            </div>
            {!isFuture && plannedSets > 0 && (
              <progress className="record-progress" aria-label="训练进度" value={localDoneSets} max={plannedSets} />
            )}
            <div className="record-actions">
              {canLeave && (
                <button type="button" className="text-btn" onClick={() => setLeaveOpen(true)}>
                  请假顺延
                </button>
              )}
              {!isFuture && canStart && (
                <button type="button" className="btn btn-primary" onClick={startWorkout}>
                  {started ? '继续训练' : isPast ? '补录训练' : '开始训练'}
                </button>
              )}
              {fullyDone && <span className="hero-done-mark"><CircleCheckBig size={16} />已完成</span>}
            </div>
          </section>
        )}

        {hasAnyLocal &&
          sessions.map((session) => (
            <section className="session-block" key={session.id}>
              {sessions.length > 1 && (
                <div className="session-caption">
                  <span className="local-badge">本机记录</span>
                  <span>{session.name}</span>
                </div>
              )}
              {session.exercises.length === 0 ? (
                <div className="card session-empty">
                  <p>暂无动作。</p>
                </div>
              ) : (
                session.exercises.map((exercise, index) => (
                  <ExerciseBlock
                    key={exercise.id}
                    exercise={exercise}
                    index={index}
                    onChangeSet={(exerciseId, setId, patch) =>
                      changeSet(session.id, exerciseId, setId, patch)
                    }
                    onToggleSet={(exerciseId, setId, nextDone) =>
                      toggleSet(session.id, exerciseId, setId, nextDone)
                    }
                    onAddSet={(exerciseId) => addSet(session.id, exerciseId)}
                    onRemoveLastSet={(exerciseId) => removeLastSet(session.id, exerciseId)}
                    onRemoveExercise={(exercise) =>
                      setRemoveTarget({ sessionId: session.id, exercise })
                    }
                    onShowGuide={(exercise) => setGuideName(exercise.name)}
                  />
                ))
              )}
              <button
                type="button"
                className="add-exercise-btn"
                onClick={() => setPickerSessionId(session.id)}
              >
                <Plus size={18} />
                添加动作
                <span>自定义也可以</span>
              </button>
              <div className="session-note-card">
                <label htmlFor={`note-${session.id}`}>
                  训练备注
                  <span>选填 · 自动保存</span>
                </label>
                <textarea
                  id={`note-${session.id}`}
                  className="textarea note-textarea"
                  rows={2}
                  maxLength={300}
                  placeholder="睡眠、手感、哪一组最吃力…留给下次的自己看。"
                  value={session.note ?? ''}
                  onChange={(event) => updateNote(session.id, event.target.value)}
                />
              </div>
            </section>
          ))}

        {showPreview && planRoutine && (
          <section className="plan-preview">
            {planRoutine.note && <p className="preview-note">{planRoutine.note}</p>}
            {planRoutine.exercises.length === 0 ? (
              <div className="card empty-panel small-empty">
                <p>这个模板里还没有动作。</p>
                <button
                  type="button"
                  className="btn btn-soft btn-small"
                  onClick={() => navigate(`/settings/routines/${encodeURIComponent(planRoutine.id)}`)}
                >
                  去编辑模板
                </button>
              </div>
            ) : (
              <div className="card preview-card">
                {planRoutine.exercises.map((exercise, index) => {
                  const exStyle = areaStyle(exercise.area);
                  return (
                    <div className="preview-row" key={exercise.id}>
                      <span className="preview-index">{String(index + 1).padStart(2, '0')}</span>
                      <span className="preview-dot" style={{ background: exStyle.color }} />
                      <div className="preview-copy">
                        <strong>{exercise.name}</strong>
                        <small>{exStyle.full} · 组间休息 {exercise.restSec ?? state.settings.restSec}s</small>
                      </div>
                      <div className="preview-target">
                        <strong>{exercise.targetSets}<small> 组</small></strong>
                        <span>× {exercise.targetReps}{/\d/.test(exercise.targetReps) && !/秒|分钟|米/.test(exercise.targetReps) ? ' 次' : ''}</span>
                        {exercise.targetWeight != null && <em>{exercise.targetWeight} kg</em>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {showRestCard && (
          <section className="card recovery-card">
            <div className="recovery-top">
              <span className="recovery-symbol"><MoonStar size={24} /></span>
              <div>
                <h2>休息日</h2>
                <p>临时加练只影响这一天，原有周期保持不变。</p>
              </div>
            </div>
            <div className="recovery-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setRoutinePickerOpen(true)}
              >
                {isFuture ? '安排训练' : '选择训练模板'}
                <ArrowRight size={17} />
              </button>
              {!isFuture && (
                <button type="button" className="btn btn-ghost" onClick={() => setWeightOpen(true)}>
                  <Scale size={17} />
                  记录体重
                </button>
              )}
            </div>
          </section>
        )}

        {showLeaveCard && (
          <section className="card leave-info-card">
            <span className="recovery-symbol"><CalendarOff size={24} /></span>
            <div>
              <h2>已请假</h2>
              <p>
                后续安排已顺延一天。
                {leave?.reason ? ` 备注：${leave.reason}` : ''}
              </p>
            </div>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setLeaveOpen(true)}>
              取消请假
            </button>
          </section>
        )}

        {showNoneCard && (
          <section className="card empty-panel">
            <h2>这一天还没有安排</h2>
            <p>{isFuture ? '可在日历中选择当天的训练模板。' : '选择动作，记录一次自由训练。'}</p>
            {!isFuture && (
              <button type="button" className="btn btn-primary" onClick={addAction}>
                <Plus size={17} />
                添加动作
              </button>
            )}
          </section>
        )}

      </main>

      {restTimer && restRemaining === 0 && (
        <RestAlert
          blocked={weightOpen || leaveOpen || routinePickerOpen || pickerSessionId !== null || !!removeTarget || guideName !== null}
          message="准备好后，继续下一组。"
          onDismiss={() => setRestTimer(null)}
          onExtend={() => startRest(30)}
        />
      )}
      {restTimer && restRemaining > 0 && (
        <div className="rest-timer" role="timer" aria-live="off">
          <div className="rest-timer-top">
            <span className="rest-timer-icon"><Timer size={18} /></span>
            <div className="rest-timer-copy">
              <strong>{restTimer.label}</strong>
              <span>让自己缓一缓，下一组再来</span>
            </div>
            <span className="rest-timer-clock">{formatClock(restRemaining)}</span>
            <button
              type="button"
              className="rest-timer-close"
              onClick={() => setRestTimer(null)}
              aria-label="跳过休息"
            >
              <X size={16} />
            </button>
          </div>
          <div className="rest-timer-track"><span style={{ width: `${Math.round(restProgress * 100)}%` }} /></div>
          <div className="rest-timer-actions">
            <button type="button" className="text-btn" onClick={() => addRestTime(30)}>
              <Plus size={14} />
              加 30 秒
            </button>
            <button type="button" className="text-btn text-btn-muted" onClick={() => setRestTimer(null)}>
              跳过休息
            </button>
          </div>
        </div>
      )}

      <WeightSheet open={weightOpen} onClose={() => setWeightOpen(false)} date={date <= today ? date : today} />
      <LeaveSheet open={leaveOpen} onClose={() => setLeaveOpen(false)} date={date} />
      <RoutinePickerSheet
        open={routinePickerOpen}
        onClose={() => setRoutinePickerOpen(false)}
        routines={state.routines}
        onPick={handleRestDayPick}
        title={isFuture ? '把这一天排成训练日' : '选择训练模板'}
        description="选一个模板，只会改这一天，不影响原来的周期。"
        allowRest={false}
      />
      <ExercisePicker
        open={pickerSessionId !== null}
        onClose={() => setPickerSessionId(null)}
        onPick={handlePickExercise}
        areaHint={planRoutine?.area ?? 'mixed'}
        title="添加动作"
      />
      <ConfirmSheet
        open={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        title="移除这个动作？"
        eyebrow="REMOVE EXERCISE"
        confirmLabel="移除动作"
        danger
        onConfirm={confirmRemoveExercise}
      >
        <p>
          「{removeTarget?.exercise.name}」的组数和已填写记录会从这次训练中移除。模板不会受影响。
        </p>
      </ConfirmSheet>
      <ExerciseGuideSheet
        name={guideName}
        onClose={() => setGuideName(null)}
      />
    </div>
  );
}

function ConfettiBurst({ burstKey }: { burstKey: number }) {
  const colors = ['#D7F36A', '#E56A49', '#4078D6', '#8B6FE8', '#F4F1EA'];
  const pieces = Array.from({ length: 28 }, (_, index) => ({
    left: `${(index * 37 + 7) % 100}%`,
    delay: `${(index % 7) * 0.045}s`,
    duration: `${1.5 + (index % 5) * 0.16}s`,
    color: colors[index % colors.length],
    rotate: `${(index * 47) % 360}deg`,
    round: index % 4 === 0,
  }));
  return (
    <div className="confetti-layer" key={burstKey} aria-hidden="true">
      {pieces.map((piece, index) => (
        <i
          key={index}
          style={{
            left: piece.left,
            background: piece.color,
            animationDelay: piece.delay,
            animationDuration: piece.duration,
            transform: `rotate(${piece.rotate})`,
            borderRadius: piece.round ? '999px' : '2px',
          }}
        />
      ))}
    </div>
  );
}
