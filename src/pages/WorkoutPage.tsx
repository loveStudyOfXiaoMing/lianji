import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  CircleCheckBig,
  Play,
  Plus,
  Sparkles,
  Square,
  Timer,
  X,
} from 'lucide-react';
import { areaStyle } from '../constants';
import { formatClock } from '../lib/date';
import { playRestChime, tapHaptic, unlockAudio } from '../lib/feedback';
import { getExerciseGuide, type ExerciseGuide } from '../lib/exerciseGuides';
import { locateCurrentSet, restSecondsFor } from '../lib/guided';
import {
  doneSetCount,
  isSessionComplete,
  totalSetCount,
  withSetUpdated,
} from '../lib/session';
import { useFitness } from '../store';
import type { ExerciseLog, Session, SetLog } from '../types';
import { ExerciseGuideSheet } from '../components/ExerciseGuideSheet';
import { ProgressBar, ProgressRing } from '../components/ProgressRing';

interface WorkoutPageProps {
  sessionId: string;
  today: string;
  navigate: (path: string) => void;
}

type RunPhase = 'ready' | 'working' | 'rest' | 'complete';

interface RunState {
  phase: RunPhase;
  restDeadline: number | null;
  restDurationMs: number;
  setStartedAt: number | null;
  reminder: boolean;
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
function readSavedRun(sessionId: string): RunState | null {
  try {
    const raw = sessionStorage.getItem(runStorageKey(sessionId));
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<RunState>;
    if (saved.phase === 'working' && typeof saved.setStartedAt === 'number') {
      return { ...freshRun(), phase: 'working', setStartedAt: saved.setStartedAt };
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
  if (/\d/.test(targetReps) && !/秒|米/.test(targetReps)) return `${targetReps} 次`;
  return targetReps;
}

function setSummary(set: SetLog | null): string {
  if (!set) return '';
  const weight = set.weight == null ? '自重' : `${set.weight} kg`;
  return `${weight} × ${set.reps ?? '—'} 次`;
}

export function WorkoutPage({ sessionId, today, navigate }: WorkoutPageProps) {
  const { state } = useFitness();
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) {
    return (
      <div className="page workout-page">
        <div className="card workout-missing-card">
          <p className="eyebrow">WORKOUT NOT FOUND</p>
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
      today={today}
      navigate={navigate}
    />
  );
}

function GuidedWorkout({
  session,
  today,
  navigate,
}: {
  session: Session;
  today: string;
  navigate: (path: string) => void;
}) {
  const { state, setState, notify } = useFitness();
  const [run, setRun] = useState<RunState>(() => readSavedRun(session.id) ?? freshRun());
  const [now, setNow] = useState(() => Date.now());
  const [guideName, setGuideName] = useState<string | null>(null);

  const sessionComplete = isSessionComplete(session);
  const phase: RunPhase = sessionComplete
    ? 'complete'
    : run.phase === 'complete'
      ? 'ready'
      : run.phase;
  const current = locateCurrentSet(session);
  const totalSets = totalSetCount(session);
  const doneSets = doneSetCount(session);
  const progress = totalSets > 0 ? doneSets / totalSets : 0;
  const isToday = session.date === today;
  const exitPath = isToday ? '/today' : `/day/${session.date}`;
  const startedAt = session.startedAt ?? session.createdAt;
  const endAt = phase === 'complete' ? session.completedAt ?? now : now;
  const totalMs = Math.max(0, endAt - startedAt);
  const restRemainingMs = run.restDeadline ? Math.max(0, run.restDeadline - now) : 0;
  const restFraction =
    run.restDurationMs > 0 ? Math.max(0, Math.min(1, restRemainingMs / run.restDurationMs)) : 0;
  const workingElapsedMs = run.setStartedAt ? Math.max(0, now - run.setStartedAt) : 0;
  const previous = current ? previousDoneSet(session, current) : null;

  useEffect(() => {
    setNow(Date.now());
    if (phase === 'complete') return;
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, phase === 'ready' ? 1000 : 250);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'rest' || !run.restDeadline || now < run.restDeadline) return;
    setRun({ ...freshRun(), reminder: true });
    playRestChime();
    tapHaptic(120);
    notify('休息结束，开始下一组', 'success');
  }, [now, phase, run.restDeadline, notify]);

  useEffect(() => {
    const key = runStorageKey(session.id);
    try {
      if (phase === 'ready' || phase === 'complete') {
        sessionStorage.removeItem(key);
      } else {
        sessionStorage.setItem(
          key,
          JSON.stringify({
            phase: run.phase,
            setStartedAt: run.setStartedAt,
            restDeadline: run.restDeadline,
            restDurationMs: run.restDurationMs,
          }),
        );
      }
    } catch {
      // sessionStorage 不可用时，计时仍留在当前页面的内存里。
    }
  }, [phase, run.phase, run.setStartedAt, run.restDeadline, run.restDurationMs, session.id]);

  const patchCurrentSet = (patch: Partial<Pick<SetLog, 'weight' | 'reps'>>) => {
    if (!current) return;
    const timestamp = Date.now();
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((item) =>
        item.id === session.id
          ? withSetUpdated(item, current.exercise.id, current.set.id, patch, timestamp)
          : item,
      ),
    }));
  };

  const startSet = () => {
    if (!current || phase !== 'ready') return;
    const timestamp = Date.now();
    unlockAudio();
    tapHaptic(8);
    setNow(timestamp);
    setRun({
      ...freshRun(),
      phase: 'working',
      setStartedAt: timestamp,
    });
  };

  const finishSet = () => {
    if (!current || phase !== 'working') return;
    const timestamp = Date.now();
    const updated = withSetUpdated(
      session,
      current.exercise.id,
      current.set.id,
      { done: true, completedAt: timestamp },
      timestamp,
    );
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((item) => (item.id === session.id ? updated : item)),
    }));
    setNow(timestamp);
    tapHaptic(20);
    unlockAudio();
    if (isSessionComplete(updated)) {
      setRun({ ...freshRun(), phase: 'complete' });
      notify('训练完成，做得漂亮！', 'success');
      return;
    }
    const restMs = restSecondsFor(current.exercise, state.settings.restSec) * 1000;
    setRun({
      ...freshRun(),
      phase: 'rest',
      restDeadline: timestamp + restMs,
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

  const kicker = phase === 'complete'
    ? isToday ? '今天 · 已完成' : '补录 · 已完成'
    : isToday ? '今天 · 训练中' : '补录 · 训练中';

  return (
    <div className="page workout-page">
      <header className="workout-top">
        <button
          type="button"
          className="workout-exit"
          onClick={() => navigate(exitPath)}
          aria-label={isToday ? '退出训练，回到今天' : '退出训练，回到当天'}
        >
          <X size={20} />
        </button>
        <div className="workout-top-copy">
          <span>{kicker}</span>
          <strong>{session.name}</strong>
        </div>
        <div className="workout-total" aria-label={`本次训练已用 ${formatClock(totalMs)}`}>
          <Timer size={15} />
          <span>{formatClock(totalMs)}</span>
        </div>
      </header>

      {phase === 'complete' ? (
        <section className="workout-complete-card">
          <span className="workout-complete-icon"><CircleCheckBig size={34} /></span>
          <p className="eyebrow">SESSION COMPLETE</p>
          <h1>练完了，收工。</h1>
          <p>{isToday ? '今天的训练' : '这一天的训练'}已经全部完成，记录已保存在这台设备。</p>
          <div className="workout-complete-stats">
            <div><strong>{doneSets}</strong><span>完成组数</span></div>
            <div><strong>{formatClock(totalMs)}</strong><span>训练用时</span></div>
          </div>
          <button type="button" className="workout-done-btn" onClick={() => navigate(exitPath)}>
            {isToday ? '回到今天' : '查看这一天的记录'}
            <ArrowRight size={17} />
          </button>
        </section>
      ) : (
        <div className="workout-layout">
          <main className="workout-stage-wrap">
            {phase === 'ready' && run.reminder && current && (
              <div className="workout-reminder" role="alert" aria-live="assertive">
                <span className="workout-reminder-icon"><Bell size={18} /></span>
                <div>
                  <strong>休息结束，开始下一组</strong>
                  <span>{current.exercise.name} · 第 {current.setIndex + 1} 组</span>
                </div>
              </div>
            )}

            <div className="workout-progress">
              <div className="workout-progress-copy">
                <span>已完成 <strong>{doneSets}</strong> / {totalSets} 组</span>
                <span>{Math.round(progress * 100)}%</span>
              </div>
              <ProgressBar value={progress} color="var(--ink)" label="本次训练完成进度" />
            </div>

            {current ? (
              <section className={`workout-stage is-${phase}`}>
                <div className="workout-stage-top">
                  <span className="workout-step">
                    动作 {String(current.exerciseIndex + 1).padStart(2, '0')} / {String(session.exercises.length).padStart(2, '0')}
                  </span>
                  <span
                    className="workout-area-chip"
                    style={{
                      background: areaStyle(current.exercise.area).soft,
                      color: areaStyle(current.exercise.area).ink,
                    }}
                  >
                    {areaStyle(current.exercise.area).full}
                  </span>
                </div>

                <div className="workout-exercise-head">
                  <h1>{current.exercise.name}</h1>
                  <button
                    type="button"
                    className="workout-guide-link"
                    onClick={() => setGuideName(current.exercise.name)}
                  >
                    <BookOpen size={15} />
                    怎么练
                  </button>
                </div>
                <div className="workout-set-line">
                  <strong>第 {current.setIndex + 1} 组</strong>
                  <span>共 {current.exercise.sets.length} 组</span>
                  <span className="workout-target">目标 {targetLabel(current.exercise.targetReps)}</span>
                </div>

                {phase !== 'rest' && <WorkoutExerciseAnalysis name={current.exercise.name} />}

                {phase === 'rest' ? (
                  <div className="workout-rest">
                    <ProgressRing
                      value={restFraction}
                      size={184}
                      stroke={10}
                      color="var(--lime)"
                      trackColor="rgba(249, 246, 239, 0.13)"
                      ariaLabel={`休息还剩 ${formatClock(restRemainingMs)}`}
                    >
                      <strong className="workout-countdown">{formatClock(restRemainingMs)}</strong>
                      <span className="workout-countdown-label">休息倒计时</span>
                    </ProgressRing>
                    <p className="workout-next">
                      下一组：<strong>{current.exercise.name}</strong> · 第 {current.setIndex + 1} 组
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
                  <>
                    <SetInputs
                      key={current.set.id}
                      initialWeight={current.set.weight}
                      initialReps={current.set.reps}
                      onPatch={patchCurrentSet}
                    />
                    {phase === 'working' && (
                      <div className="workout-set-clock" aria-label="这一组已用时间">
                        <span>这一组用时</span>
                        <strong>{formatClock(workingElapsedMs)}</strong>
                      </div>
                    )}
                    {phase === 'ready' && previous && (
                      <p className="workout-last">上一组完成：{setSummary(previous)}</p>
                    )}
                    <button
                      type="button"
                      className="workout-main-btn"
                      onClick={phase === 'working' ? finishSet : startSet}
                    >
                      {phase === 'working' ? (
                        <>
                          <Square size={17} fill="currentColor" />
                          结束本组
                        </>
                      ) : (
                        <>
                          <Play size={19} fill="currentColor" />
                          开始本组
                        </>
                      )}
                    </button>
                    <p className="workout-helper">
                      {phase === 'working'
                        ? '练完这一组点「结束本组」，会马上开始休息计时。'
                        : '准备好就开始；练完点结束，时间到了会提醒你下一组。'}
                    </p>
                  </>
                )}
              </section>
            ) : (
              <section className="workout-stage workout-empty">
                <span className="workout-empty-icon"><Plus size={25} /></span>
                <h1>这场训练还没有动作</h1>
                <p>先回到当天，给这次训练添加一个动作，再开始练。</p>
                <button type="button" className="workout-main-btn" onClick={() => navigate(exitPath)}>
                  回到当天添加动作
                  <ArrowRight size={17} />
                </button>
              </section>
            )}
            <p className="workout-save-note">
              进度自动保存在这台设备；退出后回来可以接着练。
            </p>
          </main>

          {current && (
            <aside className="card workout-queue" aria-label="本次训练清单">
              <div className="workout-queue-head">
                <div>
                  <p className="eyebrow">SESSION PLAN</p>
                  <h2>训练清单</h2>
                </div>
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
                          {isCurrent
                            ? phase === 'rest'
                              ? ` · 下一组第 ${current.setIndex + 1} 组`
                              : phase === 'working'
                                ? ` · 正在做第 ${current.setIndex + 1} 组`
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
            </aside>
          )}
        </div>
      )}

      <ExerciseGuideSheet name={guideName} onClose={() => setGuideName(null)} />
    </div>
  );
}

function SetInputs({
  initialWeight,
  initialReps,
  onPatch,
}: {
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
    <div className="workout-entry-grid">
      <label className="workout-field" htmlFor="workout-weight-input">
        <span>重量 <small>kg</small></span>
        <input
          id="workout-weight-input"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="—"
          value={weight}
          onChange={(event) => changeWeight(event.target.value)}
        />
      </label>
      <label className="workout-field" htmlFor="workout-reps-input">
        <span>次数</span>
        <input
          id="workout-reps-input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="—"
          value={reps}
          onChange={(event) => changeReps(event.target.value)}
        />
      </label>
    </div>
  );
}

/** 动作解析直接展开在训练页里，不必再点「怎么练」才看得到步骤。 */
function WorkoutExerciseAnalysis({ name }: { name: string }) {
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

  return (
    <section className="workout-analysis" aria-label="动作解析">
      <div className="workout-analysis-head">
        <span className="workout-analysis-title">
          <Sparkles size={13} />
          动作解析
        </span>
        {guide && <span className="workout-analysis-meta">{guide.steps.length} 步 · 可上下滑动</span>}
      </div>
      {loading ? (
        <p className="workout-analysis-loading">正在加载动作解析…</p>
      ) : guide ? (
        <>
          <div className="workout-analysis-tags">
            <span className="workout-analysis-tag">目标 {guide.target}</span>
            <span className="workout-analysis-tag">{guide.equipment}</span>
            {guide.secondary.length > 0 && (
              <span className="workout-analysis-tag">辅助 {guide.secondary.join('、')}</span>
            )}
          </div>
          <ol className="workout-analysis-steps">
            {guide.steps.map((step, index) => (
              <li key={index}>
                <span>{index + 1}</span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="workout-analysis-loading">
          这个自定义动作暂时没有步骤说明。可以从动作库里选择标准动作，会有中文解析。
        </p>
      )}
    </section>
  );
}
