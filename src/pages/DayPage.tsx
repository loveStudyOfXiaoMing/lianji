import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CalendarOff,
  Check,
  ChevronRight,
  CircleCheckBig,
  MoonStar,
  Plus,
  Scale,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { areaStyle, HERO_LINES, RECOVERY_TIPS } from '../constants';
import { applyNewCycle } from '../lib/actions';
import {
  addDays,
  dateWithWeekday,
  formatClock,
  greeting,
  shortDate,
  startOfWeek,
  weekdayFull,
  weekdayShort,
} from '../lib/date';
import { playRestChime, tapHaptic, unlockAudio } from '../lib/feedback';
import { uid } from '../lib/id';
import {
  cancelLeave,
  setDayChoice,
  clearDayChoice,
  withoutEmptyLocalDrafts,
} from '../lib/actions';
import {
  cycleDayNumber,
  planForDate,
} from '../lib/schedule';
import {
  createFreestyleSession,
  createSessionFromRoutine,
  defaultReps,
  doneSetCount,
  hasDoneSets,
  isSessionComplete,
  sessionVolume,
  sessionVolumeLabel,
  totalSetCount,
  withSetUpdated,
} from '../lib/session';
import {
  hasTrainingOn,
  latestWeighIn,
  planFor,
  rhythmStreak,
  sessionsInRange,
  sessionsOn,
  weekSummary,
  weightGoalText,
  weightRangeStats,
} from '../lib/stats';
import { useFitness } from '../store';
import type { ExerciseLog, RoutineExercise, Session, SetLog } from '../types';
import { ConfirmSheet } from '../components/Sheet';
import { ExerciseBlock } from '../components/ExerciseBlock';
import { ExercisePicker } from '../components/ExercisePicker';
import { LeaveSheet } from '../components/LeaveSheet';
import { ProgressBar, ProgressRing } from '../components/ProgressRing';
import { RoutinePickerSheet } from '../components/RoutinePickerSheet';
import { WeightDelta } from '../components/Charts';
import { WeightSheet } from '../components/WeightSheet';

interface DayPageProps {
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

export function DayPage({ date, today, navigate }: DayPageProps) {
  const { state, setState, notify } = useFitness();
  const isToday = date === today;
  const isFuture = date > today;
  const isPast = date < today;

  const plan = planFor(state, date);
  const planRoutine =
    plan?.kind === 'routine' ? state.routines.find((routine) => routine.id === plan.routineId) : undefined;
  const sessions = sessionsOn(state.sessions, date);
  const localSessions = sessions.filter((session) => session.source === 'local');
  const importedSessions = sessions.filter((session) => session.source === 'opengym');
  const trained = hasTrainingOn(state.sessions, date);
  const leave = state.schedule.leaves[date];
  const hasDone = sessions.some(hasDoneSets);

  const fullyDone =
    (localSessions.length > 0 && localSessions.every(isSessionComplete)) ||
    (localSessions.length === 0 && trained);
  const mode: 'done' | 'leave' | 'routine' | 'rest' | 'none' = fullyDone
    ? 'done'
    : leave && !trained
      ? 'leave'
      : planRoutine
        ? 'routine'
        : plan
          ? 'rest'
          : 'none';

  const [weightOpen, setWeightOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [routinePickerOpen, setRoutinePickerOpen] = useState(false);
  const [pickerSessionId, setPickerSessionId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ sessionId: string; exercise: ExerciseLog } | null>(null);
  const [restTimer, setRestTimer] = useState<RestTimerState | null>(null);
  const [restTick, setRestTick] = useState(Date.now());
  const [celebrateKey, setCelebrateKey] = useState(0);
  const scrolledOnMount = useRef(false);

  const cycleDay = cycleDayNumber(state.schedule, date);
  const style = areaStyle(planRoutine?.area ?? 'other');
  const weekStart = startOfWeek(date);
  const todayWeekStart = startOfWeek(today);
  const weekSummaryData = weekSummary(state, today);
  const streak = rhythmStreak(state, today);

  const plannedSets =
    localSessions.length > 0
      ? localSessions.reduce((sum, session) => sum + totalSetCount(session), 0)
      : planRoutine?.exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0) ?? 0;
  const localDoneSets = localSessions.reduce((sum, session) => sum + doneSetCount(session), 0);
  const allDoneSets = sessions.reduce((sum, session) => sum + doneSetCount(session), 0);
  const allVolume = sessions.reduce((sum, session) => sum + sessionVolume(session), 0);
  const progress = fullyDone
    ? 1
    : plannedSets > 0
      ? Math.min(1, localDoneSets / plannedSets)
      : 0;
  const percent = Math.round(progress * 100);

  const latestWeight = latestWeighIn(state.weighIns);
  const weightChange = weightRangeStats(state.weighIns, 30, today);
  const goalText = latestWeight
    ? weightGoalText(latestWeight.weight, state.settings.goalWeight)
    : null;

  /**
   * “今天”的安排在打开页面时落成一份本地草稿，这样勾选、改重量、加动作都有地方保存；
   * 如果 OpenGym 已经同步了当天的已完成记录，就不再生成草稿。
   */
  useEffect(() => {
    if (!isToday || isFuture) return;
    if (leave || trained || plan?.kind !== 'routine') return;
    if (sessions.some((session) => session.source === 'local')) return;
    setState((prev) => {
      if (
        prev.sessions.some(
          (session) =>
            session.date === date && (session.source === 'local' || hasDoneSets(session)),
        ) ||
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
        sessions: [...prev.sessions, createSessionFromRoutine(routine, date)],
      };
    });
  }, [isToday, isFuture, leave, trained, plan, sessions, date, setState]);

  useEffect(() => {
    if (scrolledOnMount.current) return;
    scrolledOnMount.current = true;
    // 从其它页面通过 hash 跳到某一天时，回到顶部而不是延续上一个页面的滚动位置。
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [date]);

  useEffect(() => {
    if (!restTimer) return;
    const handle = window.setInterval(() => {
      const now = Date.now();
      setRestTick(now);
      if (now >= restTimer.deadline) {
        playRestChime();
        tapHaptic(120);
        notify('休息结束，准备下一组', 'success');
        setRestTimer(null);
      }
    }, 250);
    return () => window.clearInterval(handle);
  }, [restTimer, notify]);

  useEffect(() => {
    if (celebrateKey === 0) return;
    const timer = window.setTimeout(() => setCelebrateKey(0), 3000);
    return () => window.clearTimeout(timer);
  }, [celebrateKey]);

  const startRest = (seconds: number, label = '组间休息') => {
    const safe = Math.max(15, Math.min(900, Math.round(seconds || state.settings.restSec || 90)));
    unlockAudio();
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

  const startBackfill = () => {
    const now = Date.now();
    setState((prev) => {
      if (prev.sessions.some((session) => session.date === date && session.source === 'local')) {
        return prev;
      }
      const currentPlan = planForDate(prev.schedule, prev.routines, date);
      const routine =
        currentPlan?.kind === 'routine'
          ? prev.routines.find((item) => item.id === currentPlan.routineId)
          : undefined;
      const session = routine ? createSessionFromRoutine(routine, date, now) : createFreestyleSession(date, now);
      return { ...prev, sessions: [...prev.sessions, session] };
    });
    window.setTimeout(
      () => document.getElementById('session-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      60,
    );
  };

  const startExtraSession = () => {
    const now = Date.now();
    setState((prev) => {
      const routine = planRoutine ?? undefined;
      const session = routine
        ? createSessionFromRoutine(routine, date, now)
        : createFreestyleSession(date, now);
      return { ...prev, sessions: [...prev.sessions, session] };
    });
    notify('已新建一场本机训练，慢慢记录', 'success');
    window.setTimeout(
      () => document.getElementById('session-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      60,
    );
  };

  const handleRestDayPick = (routineId: string | null) => {
    const now = Date.now();
    setState((prev) => {
      let next = setDayChoice(prev, date, routineId, now);
      if (routineId && date <= today) {
        const alreadyLocal = next.sessions.some(
          (session) => session.date === date && session.source === 'local' && !hasDoneSets(session),
        );
        const routine = next.routines.find((item) => item.id === routineId);
        if (routine && !alreadyLocal) {
          // 如果这天已经有一场已完成的同步记录，加练仍然会新建一份本地草稿。
          next = {
            ...next,
            sessions: [...next.sessions, createSessionFromRoutine(routine, date, now)],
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
    if (!nextDone) return;
    tapHaptic(10);
    if (!wasComplete && isSessionComplete(updated)) {
      setRestTimer(null);
      setCelebrateKey((key) => key + 1);
      notify('训练完成，做得漂亮！', 'success');
      return;
    }
    if (!isSessionComplete(updated)) {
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
    const current = state.sessions.find((session) => session.id === sessionId);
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
      { ...current, exercises: [...current.exercises, exercise] },
      now,
    );
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) => (session.id === sessionId ? updated : session)),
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

  const heroTitle =
    mode === 'done'
      ? isToday
        ? '今天，练得漂亮。'
        : '这天，练得漂亮。'
      : mode === 'leave'
        ? '请个假，节奏不丢。'
        : mode === 'routine' && planRoutine
          ? HERO_LINES[planRoutine.area]
          : mode === 'none'
            ? '这一天，还没有排期。'
            : '休息，也是训练。';
  const heroEyebrow =
    mode === 'done'
      ? isToday
        ? 'TODAY · COMPLETED'
        : 'COMPLETED'
      : mode === 'leave'
        ? 'OFF · AUTO RESCHEDULE'
        : mode === 'routine'
          ? `${isToday ? 'TODAY' : isFuture ? 'UPCOMING' : 'PLAN'} · ${style.label}日`
          : mode === 'none'
            ? 'NO PLAN'
            : `${isToday ? 'TODAY' : 'PLAN'} · REST DAY`;
  const heroGhost =
    mode === 'done'
      ? 'DONE'
      : mode === 'leave'
        ? 'OFF'
        : mode === 'routine'
          ? ({ chest: 'PUSH', back: 'PULL', shoulders: 'PRESS', legs: 'LOWER', arms: 'ARMS', core: 'CORE', glutes: 'GLUTES', cardio: 'CARDIO', other: 'TRAIN', mixed: 'TRAIN' } as Record<string, string>)[planRoutine?.area ?? 'other']
          : mode === 'none'
            ? 'FREE'
            : 'REST';

  const heroMeta =
    mode === 'done'
      ? `${allDoneSets} 组完成 · 容量 ${sessionVolumeLabel(allVolume)}`
      : mode === 'leave'
        ? `${leave?.reason ? `原因：${leave.reason} · ` : ''}后面的安排已自动顺延`
        : mode === 'routine' && planRoutine
          ? `${planRoutine.exercises.length} 个动作 · ${plannedSets} 组${localDoneSets > 0 ? ` · 已完成 ${localDoneSets} 组` : ''}`
          : mode === 'none'
            ? date < state.schedule.anchor
              ? `周期从 ${state.schedule.anchor} 开始。试试直接补录一次训练。`
              : '可以从设置里调整周期，或者直接补录一次训练。'
            : '不安排力量训练，睡好、吃好、走一走。';

  const canLeave =
    !!plan &&
    plan.kind === 'routine' &&
    !hasTrainingOn(state.sessions, date) &&
    !leave &&
    !fullyDone;

  const handleHeroAction = () => {
    if (isFuture) return;
    if (mode === 'routine') {
      if (localSessions.length === 0) startBackfill();
      else {
        document.getElementById('session-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else if (mode === 'none') {
      startBackfill();
    }
  };

  const restRemaining = restTimer ? Math.max(0, restTimer.deadline - restTick) : 0;
  const restProgress = restTimer ? Math.max(0, Math.min(1, restRemaining / (restTimer.duration * 1000))) : 0;

  const sideCards = (
    <>
      <section className="card rhythm-card">
        <div className="side-card-head">
          <div>
            <p className="eyebrow">WEEKLY RHYTHM</p>
            <h2>这周的节奏</h2>
          </div>
          <span className="streak-badge">连续 {streak} 天</span>
        </div>
        <div className="rhythm-numbers">
          <strong>{weekSummaryData.plannedDone}<small> / {weekSummaryData.plannedDue}</small></strong>
          <span>训练日跟上计划</span>
        </div>
        <ProgressBar
          value={weekSummaryData.plannedDue ? weekSummaryData.plannedDone / weekSummaryData.plannedDue : 0}
          color="var(--ink)"
          label="本周训练日完成进度"
        />
        <div className="rhythm-mini-stats">
          <span><strong>{weekSummaryData.sets}</strong> 组完成</span>
          <span><strong>{sessionVolumeLabel(weekSummaryData.volume)}</strong> 容量</span>
          {weekSummaryData.bonusDays > 0 && <span><strong>{weekSummaryData.bonusDays}</strong> 天加练</span>}
        </div>
        <div className="cycle-preview" aria-label="当前周期">
          {state.schedule.cycle.map((item, index) => {
            const routine = item.routineId
              ? state.routines.find((entry) => entry.id === item.routineId)
              : undefined;
            const itemStyle = areaStyle(routine?.area ?? 'other');
            const isCurrent = plan?.kind === 'routine' && plan.routineId === routine?.id;
            return (
              <span key={item.id} className="cycle-step-wrap">
                <span
                  className={`cycle-step ${!routine ? 'is-rest' : ''} ${isCurrent ? 'is-current' : ''}`}
                  style={routine ? { background: itemStyle.soft, color: itemStyle.ink } : undefined}
                >
                  {routine ? itemStyle.label : '休'}
                </span>
                {index < state.schedule.cycle.length - 1 && <ChevronRight size={13} aria-hidden="true" />}
              </span>
            );
          })}
        </div>
        <p className="side-card-foot">临时有事请个假，后面的安排会自动顺延。</p>
      </section>

      <section className="card weight-mini-card">
        <div className="side-card-head">
          <div>
            <p className="eyebrow">BODY</p>
            <h2>身体记录</h2>
          </div>
          <span className="side-icon"><Scale size={18} /></span>
        </div>
        {latestWeight ? (
          <>
            <div className="weight-mini-value">
              <strong>{latestWeight.weight}<small> kg</small></strong>
              <WeightDelta delta={weightChange.delta} />
            </div>
            <p>{shortDate(latestWeight.date)}记录{goalText ? ` · ${goalText}` : ' · 还没有设置目标体重'}</p>
          </>
        ) : (
          <p className="side-empty">还没有体重记录。固定在晨起空腹时称重，趋势会更清楚。</p>
        )}
        <button type="button" className="btn btn-soft btn-small btn-block" onClick={() => setWeightOpen(true)}>
          {latestWeight?.date === today ? '更新今天的体重' : '记录今天的体重'}
        </button>
      </section>

      <section className="ai-mini-card">
        <div className="ai-mini-orb"><Sparkles size={20} /></div>
        <p className="eyebrow">DEEPSEEK REVIEW</p>
        <h2>训练之外，<br />让数据替你复盘。</h2>
        <p>只发送聚合训练摘要，不上传昵称或原始备注。</p>
        <button type="button" className="ai-mini-link" onClick={() => navigate('/trends')}>
          查看训练洞察
          <ArrowRight size={16} />
        </button>
      </section>
    </>
  );

  const hasAnyLocal = localSessions.length > 0;
  const showPreview = !hasAnyLocal && !trained && !leave && mode === 'routine' && planRoutine;
  const showRestCard = !hasAnyLocal && !trained && !leave && mode === 'rest';
  const showLeaveCard = !hasAnyLocal && !trained && mode === 'leave';
  const showNoneCard = !hasAnyLocal && !trained && !leave && mode === 'none';
  const showSessionHeading = hasAnyLocal || (showPreview && !!planRoutine);
  const previewSets = planRoutine?.exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0) ?? 0;

  return (
    <div className="page day-page">
      {celebrateKey > 0 && <ConfettiBurst burstKey={celebrateKey} />}

      {isToday ? (
        <header className="page-intro">
          <p className="eyebrow">{greeting()} · {dateWithWeekday(today)}</p>
          <h1>{state.settings.name ? `${greeting()}，${state.settings.name}。` : '今天，按你的节奏来。'}</h1>
        </header>
      ) : (
        <div className="day-topline">
          <button type="button" className="back-link" onClick={() => navigate('/calendar')}>
            <ArrowLeft size={18} />
            日历
          </button>
          <div>
            <p className="eyebrow">{isFuture ? 'UPCOMING DAY' : 'BACKFILL DAY'}</p>
            <h1>{dateWithWeekday(date)}</h1>
          </div>
          <span className="day-topline-spacer" />
        </div>
      )}

      <section className={`hero-card hero-${mode}`}>
        <span className="hero-ghost" aria-hidden="true">{heroGhost}</span>
        <div className="hero-copy">
          <p className="hero-eyebrow"><i />{heroEyebrow}</p>
          <h2>{heroTitle}</h2>
          <p className="hero-meta">{heroMeta}</p>
          {mode === 'routine' && planRoutine && (
            <div className="hero-actions">
              {!isFuture ? (
                <button type="button" className="hero-cta" onClick={handleHeroAction}>
                  {localDoneSets > 0 ? '继续训练' : isPast ? '补录这天的训练' : '开始训练'}
                  <ArrowDown size={16} />
                </button>
              ) : (
                <span className="hero-hold">到当天再开始勾选</span>
              )}
            </div>
          )}
          {mode === 'done' && !isFuture && (
            <div className="hero-actions">
              <button
                type="button"
                className="hero-cta hero-cta-soft"
                onClick={() => document.getElementById('session-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              >
                看看今天的记录
                <ArrowDown size={16} />
              </button>
            </div>
          )}
          {mode === 'none' && !isFuture && (
            <div className="hero-actions">
              <button type="button" className="hero-cta" onClick={startBackfill}>
                {isPast ? '补录一次自由训练' : '开始自由训练'}
                <ArrowDown size={16} />
              </button>
            </div>
          )}
        </div>
        <div className="hero-side">
          {mode === 'routine' || mode === 'done' ? (
            <ProgressRing
              value={progress}
              size={92}
              stroke={9}
              ariaLabel={`训练完成 ${percent}%`}
            >
              <strong className="hero-ring-number">{percent}<small>%</small></strong>
              <span className="hero-ring-label">完成</span>
            </ProgressRing>
          ) : (
            <div className={`hero-roundel hero-roundel-${mode}`} aria-hidden="true">
              {mode === 'leave' ? '假' : mode === 'rest' ? '休' : '·'}
              <span>{mode === 'leave' ? 'OFF' : mode === 'rest' ? 'REST' : 'FREE'}</span>
            </div>
          )}
        </div>
      </section>

      <div className="hero-underbar">
        <span className="hero-step">
          {leave
            ? '已请假 · 后面的安排自动顺延'
            : cycleDay
              ? `本轮第 ${cycleDay} 天`
              : mode === 'none'
                ? '尚未排期'
                : '按自己的节奏'}
        </span>
        <div className="hero-under-actions">
          {leave && !fullyDone && (
            <button type="button" className="subtle-action" onClick={() => setLeaveOpen(true)}>
              <CalendarOff size={15} />
              取消请假
            </button>
          )}
          {canLeave && (
            <button type="button" className="subtle-action" onClick={() => setLeaveOpen(true)}>
              <CalendarOff size={15} />
              请假顺延
            </button>
          )}
          {fullyDone && (
            <span className="hero-done-mark"><CircleCheckBig size={15} />已完成</span>
          )}
        </div>
      </div>

      <div className="week-card">
        {Array.from({ length: 7 }, (_, offset) => {
          const day = addDays(weekStart, offset);
          const dayPlan = planFor(state, day);
          const dayRoutine =
            dayPlan?.kind === 'routine'
              ? state.routines.find((routine) => routine.id === dayPlan.routineId)
              : undefined;
          const dayStyle = areaStyle(dayRoutine?.area ?? 'other');
          const dayTrained = hasTrainingOn(state.sessions, day);
          const dayLeave = !!state.schedule.leaves[day];
          const active = day === date;
          const isActualToday = day === today;
          return (
            <button
              type="button"
              key={day}
              className={`week-cell ${active ? 'is-active' : ''} ${isActualToday ? 'is-today' : ''}`}
              onClick={() => navigate(day === today ? '/today' : `/day/${day}`)}
              aria-label={`${dateWithWeekday(day)}，${dayTrained ? '已训练' : dayLeave ? '请假' : dayRoutine ? dayRoutine.name : dayPlan ? '休息日' : '暂无安排'}`}
              aria-pressed={active}
            >
              <span className="week-day">{weekdayShort(day)}</span>
              <span className="week-date">{Number(day.slice(8, 10))}</span>
              <span
                className={`week-plan ${dayTrained ? 'is-trained' : dayLeave ? 'is-leave' : ''}`}
                style={!dayTrained && !dayLeave && dayRoutine ? { background: dayStyle.soft, color: dayStyle.ink } : undefined}
              >
                {dayTrained ? <Check size={13} strokeWidth={3} /> : dayLeave ? '假' : dayRoutine ? dayStyle.short : '休'}
              </span>
              {isActualToday && <span className="week-today-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <div className="day-layout">
        <main className="day-main" id="session-list">
          {showSessionHeading && (
            <div className="section-heading list-heading">
              <div>
                <p className="eyebrow">{hasAnyLocal ? 'TRAINING LOG' : 'TODAY’S PLAN'}</p>
                <h2>{hasAnyLocal ? (isToday ? '今天的训练' : '训练记录') : isToday ? '今天的安排' : '这天的安排'}</h2>
              </div>
              <span className="count-pill">
                {hasAnyLocal ? `${localDoneSets}/${plannedSets} 组` : `${previewSets} 组`}
              </span>
            </div>
          )}

          {hasAnyLocal &&
            localSessions.map((session) => (
              <section className="session-block" key={session.id}>
                {(localSessions.length > 1 || importedSessions.length > 0) && (
                  <div className="session-caption">
                    <span className="local-badge">本机记录</span>
                    <span>{session.name}</span>
                  </div>
                )}
                {session.exercises.length === 0 ? (
                  <div className="card session-empty">
                    <p>这个训练日还没有动作。</p>
                    <button
                      type="button"
                      className="btn btn-dark btn-small"
                      onClick={() => setPickerSessionId(session.id)}
                    >
                      <Plus size={16} />
                      添加一个动作
                    </button>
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
                    今天的状态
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
                {isSessionComplete(session) && (
                  <div className="session-complete-line">
                    <CircleCheckBig size={17} />
                    这个训练日已全部完成
                  </div>
                )}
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
                          <span>× {exercise.targetReps}{/\d/.test(exercise.targetReps) && !/秒|米/.test(exercise.targetReps) ? ' 次' : ''}</span>
                          {exercise.targetWeight != null && <em>{exercise.targetWeight} kg</em>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {isPast && (
                <button type="button" className="btn btn-primary btn-block preview-action" onClick={startBackfill}>
                  <Plus size={18} />
                  补录这天的训练
                </button>
              )}
              {isFuture && (
                <p className="future-note">先看看安排。到了这一天，组数和重量都会变成可勾选的清单。</p>
              )}
            </section>
          )}

          {showRestCard && (
            <section className="card recovery-card">
              <div className="recovery-top">
                <span className="recovery-symbol"><MoonStar size={24} /></span>
                <div>
                  <p className="eyebrow">RECOVERY DAY</p>
                  <h2>今天，安心恢复。</h2>
                  <p>肌肉是在休息时变强的。今天不需要补课，把恢复做好，明天才有力气。</p>
                </div>
              </div>
              <div className="recovery-tips">
                {RECOVERY_TIPS.map((tip, index) => (
                  <div className="recovery-tip" key={tip.title}>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    <div>
                      <strong>{tip.title}</strong>
                      <p>{tip.text}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="recovery-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setRoutinePickerOpen(true)}
                >
                  {isFuture ? '把这一天排成训练日' : isPast ? '补录一次训练' : '今天想加练'}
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
                <p className="eyebrow">OFF DAY</p>
                <h2>这天请了假，后面的安排已顺延。</h2>
                <p>
                  请假当天不会消耗周期位置。等你回来，下一场训练还在原来的位置等你。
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
              <p className="eyebrow">NO PLAN YET</p>
              <h2>这一天还没有安排</h2>
              <p>它可能在当前周期开始之前。你仍然可以补录一次自由训练；或者到设置里调整周期起点。</p>
              {!isFuture && (
                <button type="button" className="btn btn-primary" onClick={startBackfill}>
                  <Plus size={17} />
                  补录一次自由训练
                </button>
              )}
            </section>
          )}

          {importedSessions.length > 0 && (
            <section className="imported-wrap">
              <div className="imported-head">
                <span className="imported-badge">OpenGym</span>
                <span>同步记录 · 只读{hasAnyLocal ? '（同日的本机训练在上方）' : ''}</span>
              </div>
              {importedSessions.map((session) => (
                <div className="imported-session" key={session.id}>
                  <div className="imported-session-head">
                    <div>
                      <strong>{session.name}</strong>
                      <span>{session.exercises.length} 个动作 · {doneSetCount(session)} 组 · 容量 {sessionVolumeLabel(sessionVolume(session))}</span>
                    </div>
                    {session.exercises.length > 0 && <CircleCheckBig size={20} />}
                  </div>
                  {session.exercises.map((exercise, index) => (
                    <ExerciseBlock
                      key={exercise.id}
                      exercise={exercise}
                      index={index}
                      readOnly
                      onChangeSet={() => undefined}
                      onToggleSet={() => undefined}
                      onAddSet={() => undefined}
                      onRemoveLastSet={() => undefined}
                    />
                  ))}
                </div>
              ))}
              {!isFuture && (
                <button type="button" className="btn btn-ghost btn-small imported-add" onClick={startExtraSession}>
                  <Plus size={16} />
                  {planRoutine ? `用「${planRoutine.name}」再记一场` : '在本机再记一场'}
                </button>
              )}
            </section>
          )}

          {fullyDone && (
            <div className="completion-card">
              <span className="completion-icon"><CircleCheckBig size={24} /></span>
              <div>
                <p className="eyebrow">SESSION COMPLETE</p>
                <h2>{isToday ? '今天，做得漂亮。' : '这天，做得漂亮。'}</h2>
                <p>{allDoneSets} 组完成 · 容量 {sessionVolumeLabel(allVolume)} · 已自动保存在这台设备</p>
              </div>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setWeightOpen(true)}>
                <Scale size={16} />
                记体重
              </button>
            </div>
          )}

          <div className="today-extras mobile-only">
            {sideCards}
          </div>
        </main>

        <aside className="day-aside desktop-only" aria-label="本周概览与快捷入口">
          {sideCards}
        </aside>
      </div>

      {restTimer && (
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
        title={isFuture ? '把这一天排成训练日' : '今天想加练？'}
        description="选一个模板，只会改这一天，不影响原来的周期。"
        allowRest={false}
      />
      <ExercisePicker
        open={pickerSessionId !== null}
        onClose={() => setPickerSessionId(null)}
        onPick={handlePickExercise}
        areaHint={planRoutine?.area ?? 'mixed'}
        title="给今天加个动作"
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
