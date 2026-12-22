import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarOff,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheckBig,
  Dumbbell,
  MoonStar,
  RotateCcw,
} from 'lucide-react';
import { areaStyle, WEEKDAYS_SHORT } from '../constants';
import { clearDayChoice, setDayChoice } from '../lib/actions';
import {
  dateWithWeekday,
  getMonthGrid,
  monthTitle,
  parseISO,
  shortDate,
  toISODate,
  weekdayFull,
} from '../lib/date';
import {
  cycleDayNumber,
  planForDate,
} from '../lib/schedule';
import {
  doneSetCount,
  hasDoneSets,
  sessionVolume,
  sessionVolumeLabel,
} from '../lib/session';
import {
  hasTrainingOn,
  monthStats,
  planFor,
  sessionsOn,
} from '../lib/stats';
import { useFitness } from '../store';
import { LeaveSheet } from '../components/LeaveSheet';
import { RoutinePickerSheet } from '../components/RoutinePickerSheet';

interface CalendarPageProps {
  today: string;
  navigate: (path: string) => void;
}

export function CalendarPage({ today, navigate }: CalendarPageProps) {
  const { state, setState, notify } = useFitness();
  const todayDate = parseISO(today);
  const [cursor, setCursor] = useState({ year: todayDate.getFullYear(), monthIndex: todayDate.getMonth() });
  const [selectedDate, setSelectedDate] = useState(today);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [routinePickerOpen, setRoutinePickerOpen] = useState(false);

  const grid = useMemo(() => getMonthGrid(cursor.year, cursor.monthIndex), [cursor]);
  const monthKey = `${cursor.year}-${String(cursor.monthIndex + 1).padStart(2, '0')}`;
  const selectedPlan = planFor(state, selectedDate);
  const selectedRoutine =
    selectedPlan?.kind === 'routine'
      ? state.routines.find((routine) => routine.id === selectedPlan.routineId)
      : undefined;
  const selectedSessions = sessionsOn(state.sessions, selectedDate);
  const selectedDoneSessions = selectedSessions.filter(hasDoneSets);
  const selectedTrained = selectedDoneSessions.length > 0;
  const selectedLeave = state.schedule.leaves[selectedDate];
  const selectedChoice = Object.prototype.hasOwnProperty.call(state.schedule.dayChoices, selectedDate);
  const selectedDayTotalSets = selectedDoneSessions.reduce((sum, session) => sum + doneSetCount(session), 0);
  const selectedDayVolume = selectedDoneSessions.reduce((sum, session) => sum + sessionVolume(session), 0);
  const selectedStyle = areaStyle(selectedRoutine?.area ?? 'other');
  const selectedCycleDay = cycleDayNumber(state.schedule, selectedDate);
  const isFuture = selectedDate > today;
  const isToday = selectedDate === today;
  const isPast = selectedDate < today;
  const month = monthStats(state, cursor.year, cursor.monthIndex);

  const moveMonth = (delta: number) => {
    const next = new Date(cursor.year, cursor.monthIndex + delta, 1, 12);
    const nextYear = next.getFullYear();
    const nextMonth = next.getMonth();
    setCursor({ year: nextYear, monthIndex: nextMonth });
    if (nextYear === todayDate.getFullYear() && nextMonth === todayDate.getMonth()) {
      setSelectedDate(today);
    } else {
      setSelectedDate(`${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-01`);
    }
  };

  const goToday = () => {
    setCursor({ year: todayDate.getFullYear(), monthIndex: todayDate.getMonth() });
    setSelectedDate(today);
  };

  const selectDay = (date: string) => {
    setSelectedDate(date);
    const dateObj = parseISO(date);
    setCursor((current) =>
      current.year === dateObj.getFullYear() && current.monthIndex === dateObj.getMonth()
        ? current
        : { year: dateObj.getFullYear(), monthIndex: dateObj.getMonth() },
    );
  };

  const chooseRoutine = (routineId: string | null) => {
    const routine = routineId ? state.routines.find((item) => item.id === routineId) : undefined;
    setState((prev) => setDayChoice(prev, selectedDate, routineId));
    notify(routine ? `已为这天换上「${routine.name}」` : '已设为休息日，周期不变', 'success');
  };

  const resetChoice = () => {
    setState((prev) => clearDayChoice(prev, selectedDate));
    notify('已恢复周期原来的安排', 'success');
  };

  // 未来、今天和过去都可以请假（过去补记请假会把从那天开始的后续安排顺延）；
  // 只有已经开练或已经有请假记录的日期不需要重复设置。
  const showLeaveAction =
    !!selectedPlan && selectedPlan.kind === 'routine' && !selectedLeave && !selectedTrained;

  const openSelectedDay = () => {
    navigate(selectedDate === today ? '/today' : `/day/${selectedDate}`);
  };

  return (
    <div className="page calendar-page">
      <header className="page-intro">
        <p className="eyebrow">CALENDAR · 把节奏看在眼里</p>
        <h1>每一天，都有安排。</h1>
        <p className="page-sub">临时有事就请假，后面的训练自动顺延。</p>
      </header>

      <div className="calendar-layout">
        <section className="card calendar-card">
          <div className="calendar-toolbar">
            <button type="button" className="icon-btn calendar-arrow" onClick={() => moveMonth(-1)} aria-label="上个月">
              <ChevronLeft size={20} />
            </button>
            <h2>{monthTitle(cursor.year, cursor.monthIndex)}</h2>
            <button type="button" className="icon-btn calendar-arrow" onClick={() => moveMonth(1)} aria-label="下个月">
              <ChevronRight size={20} />
            </button>
            <button type="button" className="today-pill" onClick={goToday}>今天</button>
          </div>
          <div className="calendar-weekdays" aria-hidden="true">
            {WEEKDAYS_SHORT.map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="calendar-grid" role="group" aria-label={`${cursor.year} 年 ${cursor.monthIndex + 1} 月日历`}>
            {grid.map((day) => {
              const dayPlan = planFor(state, day);
              const dayRoutine =
                dayPlan?.kind === 'routine'
                  ? state.routines.find((routine) => routine.id === dayPlan.routineId)
                  : undefined;
              const dayStyle = areaStyle(dayRoutine?.area ?? 'other');
              const dayTrained = hasTrainingOn(state.sessions, day);
              const dayLeave = !!state.schedule.leaves[day];
              const isOutside = !day.startsWith(monthKey);
              const isSelected = day === selectedDate;
              const isActualToday = day === today;
              const label = dayTrained
                ? '已训练'
                : dayLeave
                  ? '请假'
                  : dayRoutine
                    ? dayRoutine.name
                    : dayPlan
                      ? '休息日'
                      : '暂无安排';
              return (
                <button
                  type="button"
                  key={day}
                  className={`calendar-cell ${isOutside ? 'is-outside' : ''} ${isSelected ? 'is-selected' : ''} ${isActualToday ? 'is-today' : ''}`}
                  onClick={() => selectDay(day)}
                  aria-label={`${dateWithWeekday(day)}，${label}`}
                  aria-pressed={isSelected}
                >
                  <span className="calendar-daynum">{Number(day.slice(8, 10))}</span>
                  <span
                    className={`calendar-tag ${dayTrained ? 'is-trained' : ''} ${dayLeave ? 'is-leave' : ''} ${dayPlan?.kind === 'rest' ? 'is-rest' : ''}`}
                    style={
                      !dayTrained && !dayLeave && dayRoutine
                        ? { background: dayStyle.soft, color: dayStyle.ink }
                        : undefined
                    }
                  >
                    {dayTrained ? <Check size={14} strokeWidth={3} /> : dayLeave ? '假' : dayRoutine ? dayStyle.short : dayPlan ? '休' : '·'}
                  </span>
                  {isActualToday && <i className="calendar-today-ring" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <div className="calendar-legend">
            <span><i className="legend-dot legend-done" />已完成</span>
            <span><i className="legend-dot legend-leave" />请假</span>
            <span><i className="legend-dot legend-rest" />休息</span>
            <span className="calendar-legend-note">点日期看当天安排</span>
          </div>
        </section>

        <aside className="calendar-side">
          <section className="card day-detail-card" aria-live="polite">
            <div className="detail-date-row">
              <div className="detail-date-big">{Number(selectedDate.slice(8, 10))}</div>
              <div>
                <p className="eyebrow">{isToday ? 'TODAY' : isFuture ? 'UPCOMING' : 'SELECTED DAY'}</p>
                <h2>{dateWithWeekday(selectedDate)}</h2>
                <p className="detail-sub">
                  {selectedLeave
                    ? '请假 · 后续顺延'
                    : selectedTrained
                      ? '已完成训练'
                      : selectedRoutine
                        ? `计划训练 · 本轮第 ${selectedCycleDay ?? '—'} 天`
                        : selectedPlan
                          ? '休息日'
                          : '暂无安排'}
                </p>
              </div>
              {selectedTrained ? (
                <span className="detail-state done"><CircleCheckBig size={17} />已完成</span>
              ) : selectedLeave ? (
                <span className="detail-state leave"><CalendarOff size={16} />请假</span>
              ) : selectedRoutine ? (
                <span className="detail-state plan"><Dumbbell size={16} />训练日</span>
              ) : (
                <span className="detail-state rest"><MoonStar size={16} />休息日</span>
              )}
            </div>

            {selectedTrained ? (
              <>
                <div className="detail-session-summary" style={{ background: selectedStyle.soft }}>
                  <span className="detail-session-mark" style={{ background: selectedStyle.color }}>
                    {selectedStyle.short}
                  </span>
                  <div>
                    <strong>{selectedDoneSessions[0]?.name || selectedRoutine?.name || '训练记录'}</strong>
                    <p>
                      {selectedDoneSessions.length > 1 ? `${selectedDoneSessions.length} 场训练 · ` : ''}
                      {selectedDayTotalSets} 组完成 · 容量 {sessionVolumeLabel(selectedDayVolume)}
                    </p>
                  </div>
                </div>
                <div className="detail-actions">
                  <button type="button" className="btn btn-primary" onClick={openSelectedDay}>
                    查看记录
                    <ArrowRight size={17} />
                  </button>
                </div>
                <p className="detail-footnote">打开当天可以继续编辑本机记录的重量、次数与备注。</p>
              </>
            ) : selectedLeave ? (
              <>
                <div className="detail-leave-box">
                  <CalendarOff size={20} />
                  <div>
                    <strong>这天请了假，训练没有丢。</strong>
                    <p>{selectedLeave.reason ? `备注：${selectedLeave.reason}` : '后面的训练已经整体顺延一天，取消请假会自动恢复。'}</p>
                  </div>
                </div>
                <div className="detail-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setLeaveOpen(true)}>
                    取消请假
                  </button>
                  <button type="button" className="btn btn-primary" onClick={openSelectedDay}>
                    打开这天
                    <ArrowRight size={17} />
                  </button>
                </div>
              </>
            ) : selectedRoutine ? (
              <>
                <div className="detail-routine" style={{ background: selectedStyle.soft }}>
                  <span className="detail-session-mark" style={{ background: selectedStyle.color }}>
                    {selectedStyle.short}
                  </span>
                  <div>
                    <p className="eyebrow" style={{ color: selectedStyle.ink }}>TRAINING DAY</p>
                    <h3>{selectedRoutine.name}</h3>
                    <p>{selectedRoutine.exercises.length} 个动作 · {selectedRoutine.exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0)} 组</p>
                  </div>
                  {selectedChoice && <span className="choice-tag">已调整</span>}
                </div>
                {selectedRoutine.exercises.length > 0 ? (
                  <div className="detail-exercise-list">
                    {selectedRoutine.exercises.slice(0, 5).map((exercise) => (
                      <div className="detail-exercise-row" key={exercise.id}>
                        <i style={{ background: areaStyle(exercise.area).color }} />
                        <span>{exercise.name}</span>
                        <strong>{exercise.targetSets} × {exercise.targetReps}</strong>
                      </div>
                    ))}
                    {selectedRoutine.exercises.length > 5 && (
                      <p className="detail-more">还有 {selectedRoutine.exercises.length - 5} 个动作</p>
                    )}
                  </div>
                ) : (
                  <p className="detail-empty-copy">这个模板里还没有动作。</p>
                )}
                <div className="detail-actions detail-actions-wrap">
                  {showLeaveAction && (
                    <button type="button" className="btn btn-ghost btn-small" onClick={() => setLeaveOpen(true)}>
                      <CalendarOff size={16} />
                      请假顺延
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => setRoutinePickerOpen(true)}
                  >
                    换个模板
                  </button>
                  <button type="button" className="btn btn-primary btn-small" onClick={openSelectedDay}>
                    {isFuture ? '查看当天' : isToday ? '去训练' : '打开并记录'}
                    <ArrowRight size={16} />
                  </button>
                </div>
                {selectedChoice && (
                  <button type="button" className="detail-reset" onClick={resetChoice}>
                    <RotateCcw size={14} />
                    恢复周期原来的安排
                  </button>
                )}
              </>
            ) : selectedPlan?.kind === 'rest' ? (
              <>
                <div className="detail-rest-box">
                  <span className="detail-rest-mark"><MoonStar size={24} /></span>
                  <div>
                    <strong>休息，也是训练的一部分。</strong>
                    <p>好好睡一觉，吃一顿有蛋白质的饭，散散步。想加练也可以，只改这一天。</p>
                  </div>
                </div>
                <div className="detail-actions detail-actions-wrap">
                  <button type="button" className="btn btn-primary btn-small" onClick={() => setRoutinePickerOpen(true)}>
                    {isFuture ? '排成训练日' : isPast ? '补录一次训练' : '今天想加练'}
                    <ArrowRight size={16} />
                  </button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={openSelectedDay}>
                    打开这天
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="detail-rest-box">
                  <span className="detail-rest-mark"><MoonStar size={24} /></span>
                  <div>
                    <strong>这一天还没有排期。</strong>
                    <p>周期从 {state.schedule.anchor} 开始。可以打开这天补录自由训练。</p>
                  </div>
                </div>
                <div className="detail-actions">
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => setRoutinePickerOpen(true)}>
                    排一个模板
                  </button>
                  <button type="button" className="btn btn-primary btn-small" onClick={openSelectedDay}>
                    打开这天
                    <ArrowRight size={16} />
                  </button>
                </div>
              </>
            )}
          </section>

          <section className="card month-summary-card">
            <div>
              <p className="eyebrow">THIS MONTH</p>
              <h2>{cursor.monthIndex + 1} 月的小结</h2>
            </div>
            <div className="month-summary-numbers">
              <span><strong>{month.trainingDays}</strong><small>天训练</small></span>
              <i />
              <span><strong>{month.sets}</strong><small>组完成</small></span>
            </div>
            <p>
              {month.trainingDays === 0
                ? '这个月还没有训练记录。从今天的一组开始，也算数。'
                : month.trainingDays >= 12
                  ? '这个月的节奏很稳，继续保持。'
                  : '不用追求满勤，稳定比一次练狠更重要。'}
            </p>
            <button type="button" className="link-btn" onClick={() => navigate('/trends')}>
              看看整体趋势
              <ArrowRight size={15} />
            </button>
          </section>

          <section className="calendar-rule-card">
            <p className="eyebrow">HOW IT WORKS</p>
            <p><strong>请假</strong>：当天跳过，后面的训练整体顺延一天。</p>
            <p><strong>换个模板</strong>：只改这一天，不动周期。</p>
            <p><strong>补录</strong>：回到任何一天，都能把练过的补上。</p>
          </section>
        </aside>
      </div>

      <LeaveSheet open={leaveOpen} onClose={() => setLeaveOpen(false)} date={selectedDate} />
      <RoutinePickerSheet
        open={routinePickerOpen}
        onClose={() => setRoutinePickerOpen(false)}
        routines={state.routines}
        onPick={chooseRoutine}
        currentId={selectedRoutine?.id}
        hasChoice={selectedChoice}
        onReset={resetChoice}
        title={`安排 ${shortDate(selectedDate)}`}
        description="只改这一天，不会改变你的周期；请假顺延请用“请假”按钮。"
        restLabel="临时休息（不顺延）"
      />
    </div>
  );
}
