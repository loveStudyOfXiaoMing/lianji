import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CircleCheckBig,
  Play,
  Plus,
  ListChecks,
  Minus,
  Square,
  Timer,
  X,
} from 'lucide-react';
import { routeToPath, type AppRoute } from '../routes';
import { areaStyle } from '../constants';
import { formatClock } from '../lib/date';
import { tapHaptic, unlockAudio } from '../lib/feedback';
import { RestAlert, useRestScreenLock } from '../components/RestAlert';
import { getExerciseGuide, type ExerciseGuide } from '../lib/exerciseGuides';
import { locateCurrentSet, restSecondsFor } from '../lib/guided';
import {
  doneSetCount,
  isSessionComplete,
  recordWarmup,
  totalSetCount,
  withSetUpdated,
} from '../lib/session';
import { useFitness } from '../store';
import type { Session, SetLog } from '../types';
import { ExerciseGuideSheet } from '../components/ExerciseGuideSheet';
import { Sheet } from '../components/Sheet';
import { ExerciseImages } from '../components/ExerciseImages';
import { TrainingTools, type Tool } from '../components/TrainingTools';
import { replaceRemaining, strengthExercise } from '../lib/trainingTools';
import { ProgressBar, ProgressRing } from '../components/ProgressRing';

interface WorkoutPageProps {
  origin: AppRoute | null;
  sessionId: string;
  today: string;
  navigate: (path: string) => void;
}

type RunPhase = 'ready' | 'working' | 'logging' | 'rest' | 'complete';

interface RunState {
  phase: RunPhase;
  restDeadline: number | null;
  restDurationMs: number;
  setStartedAt: number | null;
  reminder: boolean;
  warmup?: boolean;
  draft?: Pick<SetLog, 'id' | 'weight' | 'reps'> & { endedAt: number; acknowledged?: boolean };
}

function freshRun(): RunState {
  return {
    phase: 'ready',
    restDeadline: null,
    restDurationMs: 0,
    setStartedAt: null,
    reminder: false,
  };
}

function runStorageKey(sessionId: string): string {
  return `lianji.workout-run.${sessionId}`;
}

/** 刷新或从主屏幕切回时接回进行中的这一组 / 休息倒计时。 */
function readSavedRun(sessionId: string, setId?: string): RunState | null {
  try {
    const raw = sessionStorage.getItem(runStorageKey(sessionId));
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<RunState>;
    const draft = saved.draft;
    if (saved.phase === 'ready' && saved.reminder === true) return { ...freshRun(), reminder: true };
    if (saved.phase === 'logging' && draft && draft.id === setId && Number.isFinite(draft.endedAt)
      && (draft.weight === null || Number.isFinite(draft.weight))
      && (draft.reps === null || Number.isInteger(draft.reps))) {
      return { ...freshRun(), phase: 'logging', warmup: saved.warmup === true, draft };
    }
    if (saved.phase === 'working' && typeof saved.setStartedAt === 'number') {
      return { ...freshRun(), phase: 'working', warmup: saved.warmup === true, setStartedAt: saved.setStartedAt };
    }
    if (
      saved.phase === 'rest' &&
      typeof saved.restDeadline === 'number' &&
      typeof saved.restDurationMs === 'number'
    ) {
      if (saved.restDeadline <= Date.now()) {
        return { ...freshRun(), reminder: true };
      }
      return {
        ...freshRun(),
        phase: 'rest',
        restDeadline: saved.restDeadline,
        restDurationMs: saved.restDurationMs,
      };
    }
  } catch {
    // 无痕模式或损坏数据：本次从第一组未完成组开始。
  }
  return null;
}

function previousDoneSet(
  session: Session,
  current: NonNullable<ReturnType<typeof locateCurrentSet>>,
): SetLog | null {
  let previous: SetLog | null = null;
  for (const exercise of session.exercises) {
    for (const set of exercise.sets) {
      if (exercise.id === current.exercise.id && set.id === current.set.id) return previous;
      if (set.done) previous = set;
    }
  }
  return previous;
}

function targetLabel(targetReps: string | undefined): string {
  if (!targetReps) return '—';
  if (/\d/.test(targetReps) && !/秒|分钟|米/.test(targetReps)) return `${targetReps} 次`;
  return targetReps;
}

function setSummary(set: SetLog | null): string {
  if (!set) return '';
  if (set.weight == null) return (set.reps ?? '—') + ' 次';
  const weight = `${set.weight} kg`;
  return `${weight} × ${set.reps ?? '—'} 次`;
}

export function WorkoutPage({ sessionId, today, navigate, origin }: WorkoutPageProps) {
  const { state } = useFitness();
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) {
    return (
      <div className="page workout-page">
        <div className="card workout-missing-card">
          <h1>没找到这场训练</h1>
          <p>它可能已经被移除，或者保存在另一台设备上。回到今天再开始一场吧。</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/today')}>
            回到今天
          </button>
        </div>
      </div>
    );
  }
  return (
    <GuidedWorkout
      key={session.id}
      session={session}
      origin={origin}
      today={today}
      navigate={navigate}
    />
  );
}

function GuidedWorkout({
  session,
  origin,
  today,
  navigate,
}: {
  session: Session;
  origin: AppRoute | null;
  today: string;
  navigate: (path: string) => void;
}) {
  const { state, setState, notify } = useFitness();
  const current = locateCurrentSet(session);
  const minutes = current?.exercise.targetReps?.includes('分钟') ?? false;
  const [run, setRun] = useState<RunState>(() => readSavedRun(session.id, current?.set.id) ?? freshRun());
  const [now, setNow] = useState(() => Date.now());
  const [queueOpen, setQueueOpen] = useState(false);
  const [tool, openTool] = useState<Tool>(null);
  const [guideName, setGuideName] = useState<string | null>(null);

  const sessionComplete = isSessionComplete(session);
  const phase: RunPhase = sessionComplete
    ? 'complete'
    : run.phase === 'complete'
      ? 'ready'
      : run.phase;
  const totalSets = totalSetCount(session);
  const doneSets = doneSetCount(session);
  const canWarmup = !!current && strengthExercise(current.exercise);
  const step = current?.exercise.warmupPlan?.[0];
  const warmup = canWarmup && (!!run.warmup || !!step);
  const nextLabel = step ? '热身 ' + step.weight + ' kg × ' + step.reps + ' 次' : '第 ' + ((current?.setIndex ?? 0)+1) + ' 组';
  function planWarmups(warmupPlan?: {weight:number;reps:number}[]) {
    if (!current) return;
    setState(prev=>({...prev,sessions:prev.sessions.map(s=>s.id!==session.id ? s : {
      ...s,updatedAt:Date.now(),exercises:s.exercises.map(ex=>ex.id===current.exercise.id ? {...ex,warmupPlan} : ex)
    })}));
    setRun(prev=>({...prev,warmup:!!warmupPlan}));
    openTool(null);
  }
  const warmupCount = session.exercises.reduce((n, ex) => n + (ex.warmups?.length ?? 0), 0);
  const lastSet = !warmup && totalSets === doneSets + 1;
  const restMs = restSecondsFor(current?.exercise, state.settings.restSec) * 1000;
  const loggingRest = run.draft ? Math.max(0, run.draft.endedAt + restMs - now) : 0;
  const loggingAlert = phase === 'logging' && !lastSet && !loggingRest && !run.draft?.acknowledged;
  useRestScreenLock(phase === 'rest' || (phase === 'logging' && !lastSet && loggingRest > 0));
  const progress = totalSets > 0 ? doneSets / totalSets : 0;
  const isToday = session.date === today;
  const exitPath = origin?.name === 'calendar' ? `/calendar/${session.date}`
    : origin?.name === 'day' && origin.date === session.date ? routeToPath(origin)
    : isToday ? '/today' : `/day/${session.date}`;
  const exitLabel = exitPath === '/today' ? '回到今天'
    : origin?.name === 'calendar' ? '返回日历' : '返回训练记录';
  const startedAt = session.startedAt ?? session.createdAt;
  const endAt = phase === 'complete' ? session.completedAt ?? now : lastSet && run.draft ? run.draft.endedAt : now;
  const totalMs = Math.max(0, endAt - startedAt);
  const restRemainingMs = run.restDeadline ? Math.max(0, run.restDeadline - now) : 0;
  const restFraction =
    run.restDurationMs > 0 ? Math.max(0, Math.min(1, restRemainingMs / run.restDurationMs)) : 0;
  const workingElapsedMs = run.setStartedAt ? Math.max(0, now - run.setStartedAt) : 0;
  const lastWarmup = current?.exercise.warmups?.at(-1);
  const previousWork = current ? previousDoneSet(session, current) : null;
  const previous = lastWarmup && (lastWarmup.completedAt ?? 0) >= (previousWork?.completedAt ?? 0) ? lastWarmup : previousWork;
  const previousLabel = previous && previous === lastWarmup ? '热身组' : '上一组';

  useEffect(() => {
    setNow(Date.now());
    if (phase === 'complete') return;
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, phase === 'ready' ? 1000 : 250);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'rest' || !run.restDeadline || now < run.restDeadline) return;
    setRun({ ...freshRun(), reminder: true });
  }, [now, phase, run.restDeadline]);

  useEffect(() => {
    const key = runStorageKey(session.id);
    try {
      if ((phase === 'ready' && !run.reminder) || phase === 'complete') {
        sessionStorage.removeItem(key);
      } else {
        sessionStorage.setItem(key, JSON.stringify(run));
      }
    } catch {
      // sessionStorage 不可用时，计时仍留在当前页面的内存里。
    }
  }, [phase, run, session.id]);

  const patchCurrentSet = (patch: Partial<Pick<SetLog, 'weight' | 'reps'>>) => {
    setRun(prev => prev.draft ? { ...prev, draft: { ...prev.draft, ...patch } } : prev);
  };

  const startSet = () => {
    if (!current || phase !== 'ready') return;
    const timestamp = Date.now();
    if (state.settings.restSound) unlockAudio();
    tapHaptic(8);
    setNow(timestamp);
    setRun({
      ...freshRun(),
      phase: 'working',
      warmup,
      setStartedAt: timestamp,
    });
  };

  const finishSet = () => {
    if (!current || phase !== 'working') return;
    if (state.settings.restSound) unlockAudio();
    const endedAt = Date.now();
    const { id, weight, reps } = current.set;
    setNow(endedAt);
    tapHaptic(12);
    setRun({ ...freshRun(), phase: 'logging', warmup, draft: {
      id, weight: warmup ? step?.weight ?? lastWarmup?.weight ?? null : weight,
      reps: warmup ? step?.reps ?? lastWarmup?.reps ?? null : reps, endedAt,
    } });
  };

  const saveSet = () => {
    if (!current || phase !== 'logging' || run.draft?.id !== current.set.id) return;
    const { weight, reps, endedAt } = run.draft;
    const timestamp = Date.now();
    const updated = warmup ? recordWarmup(session, current.exercise.id, weight, reps, endedAt) : withSetUpdated(
      session,
      current.exercise.id,
      current.set.id,
      { weight, reps, done: true, completedAt: endedAt },
      endedAt,
    );
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((item) => (item.id === session.id ? updated : item)),
    }));
    setNow(timestamp);
    tapHaptic(20);
    if (state.settings.restSound) unlockAudio();
    if (isSessionComplete(updated)) {
      setRun({ ...freshRun(), phase: 'complete' });
      notify('训练完成，做得漂亮！', 'success');
      return;
    }
    if (timestamp >= endedAt + restMs) {
      setRun({ ...freshRun(), reminder: !run.draft.acknowledged });
      return;
    }
    setRun({
      ...freshRun(),
      phase: 'rest',
      restDeadline: endedAt + restMs,
      restDurationMs: restMs,
    });
  };

  const addRestTime = () => {
    setNow(Date.now());
    setRun((prev) =>
      prev.phase === 'rest' && prev.restDeadline
        ? {
            ...prev,
            restDeadline: prev.restDeadline + 30_000,
            restDurationMs: prev.restDurationMs + 30_000,
          }
        : prev,
    );
  };

  const skipRest = () => {
    setNow(Date.now());
    setRun({ ...freshRun(), phase: 'ready', reminder: false });
  };

  const extendAfterAlert = () => {
    const timestamp = Date.now();
    if (state.settings.restSound) unlockAudio();
    setNow(timestamp);
    setRun({ ...freshRun(), phase: 'rest', restDeadline: timestamp + 30_000, restDurationMs: 30_000 });
  };

  return (
    <div className="page workout-page">
      <header className="workout-top">
        <button
          type="button"
          className="workout-exit"
          onClick={() => navigate(exitPath)}
          aria-label={`退出训练，${exitLabel}`}
        >
          <X size={20} />
        </button>
        <div className="workout-top-copy">
          <strong>{session.name}</strong>
          <span className="workout-total" aria-label={`本次训练已用 ${formatClock(totalMs)}`}>
            <Timer size={14} />{formatClock(totalMs)}
          </span>
        </div>
        {current && phase !== 'complete' && (
          <button type="button" className="workout-list" aria-label="训练清单" onClick={() => setQueueOpen(true)}>
            <ListChecks size={21} />
          </button>
        )}
      </header>

      {phase === 'complete' ? (
        <section className="workout-complete-card">
          <span className="workout-complete-icon"><CircleCheckBig size={34} /></span>
          <h1>训练完成</h1>
          <p>{session.name} · 已保存到本机</p>
          {warmupCount > 0 && <p>另完成 {warmupCount} 组热身</p>}
          <div className="workout-complete-stats">
            <div><strong>{doneSets}</strong><span>完成组数</span></div>
            <div><strong>{formatClock(totalMs)}</strong><span>训练用时</span></div>
          </div>
          <button type="button" className="workout-done-btn" onClick={() => navigate(exitPath)}>
            {exitLabel}
            <ArrowRight size={17} />
          </button>
        </section>
      ) : (
        <div className="workout-layout">
          <main className="workout-stage-wrap">
            {current && ((phase === 'ready' && run.reminder) || loggingAlert) && (
              <RestAlert
                blocked={queueOpen || guideName !== null || !!tool}
                message={loggingAlert ? '本组还没确认，请先填写实际重量和次数。'
                  : `${current.exercise.name} · ${nextLabel}`}
                onDismiss={loggingAlert ? () => setRun(prev => prev.draft
                  ? { ...prev, draft: { ...prev.draft, acknowledged: true } } : prev) : skipRest}
                onStart={loggingAlert ? undefined : startSet}
                onExtend={loggingAlert ? undefined : extendAfterAlert}
              />
            )}

            <div className="workout-progress">
              <div className="workout-progress-copy">
                <span>已完成 <strong>{doneSets}</strong> / {totalSets} 组</span>
                <span>{Math.round(progress * 100)}%</span>
              </div>
              <ProgressBar value={progress} color="#9ad8ff" label="本次训练完成进度" />
            </div>

            {current ? (
              <section className={`workout-stage is-${phase}`}>
                {phase !== 'rest' && (
                  <div className="workout-demo">
                    <div className="workout-step">
                      {areaStyle(current.exercise.area).full} · 动作 {current.exerciseIndex + 1} / {session.exercises.length}
                    </div>
                    <h1>{current.exercise.name}</h1>
                    <WorkoutDemo key={current.exercise.name} name={current.exercise.name} />
                    <div className="training-actions">
                    <button type="button" className="workout-guide-link" onClick={() => setGuideName(current.exercise.name)}>
                      <BookOpen size={16} />怎么练
                    </button>
                    {canWarmup && <TrainingTools session={session} sessions={state.sessions} exercise={current.exercise}
                      index={current.setIndex} ready={phase==='ready'} tool={tool} open={openTool}
                      onPlan={planWarmups} onSwap={guide=>{
                        setState(prev=>({...prev,sessions:prev.sessions.map(s=>s.id===session.id
                          ? replaceRemaining(s,prev.sessions,current.exercise.id,guide) : s)}));
                        setRun(freshRun());
                        openTool(null);
                        notify('仅本次换为'+guide.name,'success');
                      }}/>}
                    </div>
                  </div>
                )}

                {phase === 'rest' ? (
                  <div className="workout-rest card">
                    <h1>组间休息</h1>
                    <ProgressRing
                      value={restFraction}
                      size={184}
                      stroke={10}
                      color="#afe1ff"
                      trackColor="#ffffff20"
                      ariaLabel={`休息还剩 ${formatClock(restRemainingMs)}`}
                    >
                      <strong className="workout-countdown">{formatClock(restRemainingMs)}</strong>
                      <span className="workout-countdown-label">剩余时间</span>
                    </ProgressRing>
                    {previous && <p className="rest-result">{previousLabel} · {setSummary(previous)}</p>}
                    <p className="workout-next">
                      下一组：<strong>{current.exercise.name}</strong> · {nextLabel}
                    </p>
                    <div className="workout-rest-actions">
                      <button type="button" className="workout-ghost-btn" onClick={addRestTime}>
                        <Plus size={15} />
                        加 30 秒
                      </button>
                      <button type="button" className="workout-ghost-btn" onClick={skipRest}>
                        跳过休息
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="workout-controls card" aria-label="本组操作">
                    <div className="workout-set-line">
                      {warmup ? <strong>热身第 {(current.exercise.warmups?.length ?? 0) + 1} 组</strong>
                        : <strong>第 {current.setIndex + 1} 组 <small>/ {current.exercise.sets.length}</small></strong>}
                      {canWarmup && <div role="group" aria-label="组别" className="set-kind">
                        <button type="button" aria-pressed={!warmup} onClick={() => step ? planWarmups() : setRun(prev => ({ ...prev, warmup:false }))}>正式组</button>
                        <button type="button" aria-pressed={warmup} onClick={() => setRun(prev => ({ ...prev, warmup:true }))}>热身组</button>
                      </div>}
                      <span className={canWarmup ? 'sr-only' : undefined} role="status">{phase === 'logging' ? '练后记录' : phase === 'working' ? '进行中' : '本组目标'}</span>
                    </div>
                    {phase !== 'logging' && warmup && <div className="warmup-caption">
                      <strong>{step ? step.weight+' kg × '+step.reps+' 次' : '不计入正式组'}</strong>
                      <span>{step ? '切回正式组结束热身计划' : '热身后继续第 '+(current.setIndex + 1)+' 组'}</span>
                    </div>}
                    {phase !== 'logging' && !warmup && (
                      <div className="set-target">
                        {!minutes && <div><span>重量</span>{current.set.weight == null ? <strong className="unset-weight">未设定</strong> : <><strong>{current.set.weight}</strong><small>kg</small></>}</div>}
                        <div><span>目标</span><strong>{targetLabel(current.exercise.targetReps).replace(/\s*(次|分钟)$/, '')}</strong>
                          {minutes ? <small>分钟</small> : targetLabel(current.exercise.targetReps).endsWith(' 次') && <small>次</small>}
                        </div>
                      </div>
                    )}
                    {phase === 'logging' && run.draft && (
                      <SetInputs
                        minutes={minutes}
                        key={current.set.id}
                        initialWeight={run.draft.weight}
                        initialReps={run.draft.reps}
                        onPatch={patchCurrentSet}
                      />
                    )}
                    <div className="workout-context">
                      {phase === 'logging' ? (
                        <span>{lastSet ? '最后一组，确认后完成训练' : loggingRest ? `休息剩余 ${formatClock(loggingRest)}` : '休息结束，确认后进入下一组'}</span>
                      ) : phase === 'working' ? (
                        <span className="workout-set-clock">本组用时 <strong>{formatClock(workingElapsedMs)}</strong></span>
                      ) : previous ? (
                        <span>{previousLabel} · {setSummary(previous)}</span>
                      ) : (
                        <span>组间休息 {formatClock(restMs)}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="workout-main-btn"
                      onClick={phase === 'logging' ? saveSet : phase === 'working' ? finishSet : startSet}
                    >
                      {phase === 'logging' ? (
                        <><Check size={19} />{warmup ? '确认热身记录' : '确认记录'}</>
                      ) : phase === 'working' ? (
                        <>
                          <Square size={17} fill="currentColor" />
                          结束本组
                        </>
                      ) : (
                        <>
                          <Play size={19} fill="currentColor" />
                          {warmup ? '开始热身' : '开始本组'}
                        </>
                      )}
                    </button>
                  </div>
                )}
              </section>
            ) : (
              <section className="workout-stage workout-empty">
                <span className="workout-empty-icon"><Plus size={25} /></span>
                <h1>这场训练还没有动作</h1>
                <p>先回到当天，给这次训练添加一个动作，再开始练。</p>
                <button type="button" className="workout-main-btn" onClick={() => navigate(`/day/${session.date}`)}>
                  回到当天添加动作
                  <ArrowRight size={17} />
                </button>
              </section>
            )}
          </main>

          {current && (
            <Sheet open={queueOpen} onClose={() => setQueueOpen(false)} title="训练清单" size="auto">
              <div className="workout-queue-head">
                <strong>{session.name}</strong>
                <span className="workout-queue-count">{doneSets} / {totalSets} 组</span>
              </div>
              <div className="workout-queue-rows">
                {session.exercises.map((exercise, index) => {
                  const finished = exercise.sets.filter((set) => set.done).length;
                  const isDone = exercise.sets.length > 0 && finished === exercise.sets.length;
                  const isCurrent = current.exercise.id === exercise.id;
                  return (
                    <div
                      key={exercise.id}
                      className={`workout-queue-row ${isCurrent ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`}
                    >
                      <span className="workout-queue-index">{String(index + 1).padStart(2, '0')}</span>
                      <div className="workout-queue-copy">
                        <strong>{exercise.name}</strong>
                        <small>
                          {finished} / {exercise.sets.length} 组
                          {!!exercise.warmups?.length && ` · 热身 ${exercise.warmups.length} 组`}
                          {isCurrent && warmup ? ' · 热身组' : isCurrent
                            ? phase === 'rest'
                              ? ` · 下一组第 ${current.setIndex + 1} 组`
                              : phase === 'working'
                                ? ` · 正在做第 ${current.setIndex + 1} 组`
                                : phase === 'logging'
                                  ? ` · 待记录第 ${current.setIndex + 1} 组`
                                  : ` · 准备第 ${current.setIndex + 1} 组`
                            : isDone
                              ? ' · 已完成'
                              : ''}
                        </small>
                      </div>
                      <span className="workout-queue-check" aria-hidden="true">
                        {isDone ? <Check size={13} strokeWidth={3} /> : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Sheet>
          )}
        </div>
      )}

      <ExerciseGuideSheet name={guideName} onClose={() => setGuideName(null)} />
    </div>
  );
}

function SetInputs({
  minutes,
  initialWeight,
  initialReps,
  onPatch,
}: {
  minutes: boolean;
  initialWeight: number | null;
  initialReps: number | null;
  onPatch: (patch: Partial<Pick<SetLog, 'weight' | 'reps'>>) => void;
}) {
  const [weight, setWeight] = useState(initialWeight == null ? '' : String(initialWeight));
  const [reps, setReps] = useState(initialReps == null ? '' : String(initialReps));

  const changeWeight = (raw: string) => {
    const next = raw.replace(',', '.').trim();
    if (!/^\d*(\.\d*)?$/.test(next)) return;
    setWeight(next);
    const value = next === '' ? null : Number(next);
    onPatch({ weight: value != null && Number.isFinite(value) ? Math.max(0, value) : null });
  };
  const changeReps = (raw: string) => {
    const next = raw.replace(/\D/g, '').slice(0, 4);
    setReps(next);
    onPatch({ reps: next === '' ? null : Math.max(0, Math.round(Number(next))) });
  };

  return (
    <div className="workout-entry-grid" style={minutes ? { gridTemplateColumns: '1fr' } : undefined}>
      {(['weight', 'reps'] as const).filter(field => !minutes || field === 'reps').map(field => {
        const isWeight = field === 'weight';
        const label = isWeight ? '重量' : minutes ? '时长（分钟）' : '次数';
        const value = isWeight ? weight : reps;
        const change = isWeight ? changeWeight : changeReps;
        const adjust = (sign: number) => {
          const next = Math.max(0, (Number(value) || 0) + sign * (isWeight ? 2.5 : 1));
          if (Number.isFinite(next) && (isWeight || next <= 9999)) change(String(Number(next.toFixed(3))));
        };
        return (
          <div className="workout-field" key={field}>
            <label htmlFor={`workout-${field}-input`}>实际{label}{isWeight && ' (kg)'}</label>
            <div>
              <button type="button" aria-label={`减少${label}`} onClick={() => adjust(-1)}><Minus size={18} /></button>
              <input
                onFocus={event => event.currentTarget.select()}
                id={`workout-${field}-input`}
                type="text"
                data-length={value.length > 4 ? "long" : undefined}
                inputMode={isWeight ? 'decimal' : 'numeric'}
                autoComplete="off"
                placeholder="—"
                value={value}
                onChange={(event) => change(event.target.value)}
              />
              <button type="button" aria-label={`增加${label}`} onClick={() => adjust(1)}><Plus size={18} /></button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function WorkoutDemo({ name }: { name: string }) {
  const [guide, setGuide] = useState<ExerciseGuide | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setGuide(null);
    getExerciseGuide(name)
      .then((result) => {
        if (alive) setGuide(result);
      })
      .catch(() => {
        if (alive) setGuide(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [name]);

  if (loading) return <div className="pose-fallback" role="status">正在加载动作…</div>;
  if (!guide) return <div className="pose-fallback">自定义动作 · 暂无图示</div>;
  return <ExerciseImages guide={guide} />;
}
