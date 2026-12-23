import { useState } from 'react';
import {
  ArrowRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ClipboardList,
  Dumbbell, History, Play, Scale, SlidersHorizontal, UserRound,
} from 'lucide-react';
import { ExerciseGuideSheet } from '../components/ExerciseGuideSheet';
import { ExercisePicker } from '../components/ExercisePicker';
import { WeightSheet } from '../components/WeightSheet';
import { Sheet } from '../components/Sheet';
import { ProfileSheet } from '../components/ProfileSheet';
import { AdjustTodaySheet } from '../components/AdjustTodaySheet';
import { addDays, dateWithWeekday, getMonthGrid, monthTitle, parseISO, startOfWeek, weekdayIndex, weekdayShort } from '../lib/date';
import { doneSetCount, sessionVolumeLabel } from '../lib/session';
import { hasTrainingOn, latestWeighIn, weekSummary } from '../lib/stats';
import { useWorkoutEntry } from '../lib/useWorkoutEntry';
import { useFitness } from '../store';

export function HomePage({ today, navigate }: { today: string; navigate: (path: string) => void }) {
  const { state } = useFitness();
  const [weightOpen, setWeightOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [guide, setGuide] = useState<string | null>(null);
  const [selected, setSelected] = useState(today);
  const [monthOpen, setMonthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const isToday = selected === today;
  const future = selected > today;
  const { plan, routine, pending, sessions, complete, started, canStart, startWorkout } = useWorkoutEntry(selected, navigate);
  const week = weekSummary(state, today);
  const monday = startOfWeek(selected);
  const weight = latestWeighIn(state.weighIns);
  const done = sessions.reduce((count, session) => count + doneSetCount(session), 0);
  const leave = !!state.schedule.leaves[selected];
  const rest = plan?.kind === 'rest';
  const area = pending?.area ?? routine?.area;
  const trainingType = area === 'cardio' ? '有氧训练' : area === 'other' || area === 'mixed' ? '今日训练' : '力量训练';
  const viewLog = () => navigate(isToday ? `/day/${today}` : `/calendar/${selected}/record`);
  const status = complete ? '训练完成' : leave ? '已请假' : started ? '训练进行中'
    : !isToday ? rest ? '休息日' : future ? routine ? '计划训练' : '暂无安排' : '暂无记录'
    : canStart ? trainingType : rest ? '休息日' : routine || pending ? '待添加动作' : '自由训练';
  const action = !isToday ? leave ? '查看请假' : future ? '查看安排' : done || started ? '查看记录' : '补录训练'
    : canStart ? (started ? '继续训练' : '开始训练') : complete ? '查看记录'
    : leave ? '查看请假' : rest ? '安排加练' : '添加动作';
  const startNow = isToday && canStart;
  const tools = [
    { label: '训练计划', icon: CalendarDays, tone: 'blue', open: () => navigate('/settings/plan') },
    { label: '训练历史', icon: History, tone: 'rose', open: () => navigate('/calendar') },
    { label: weight?.date === today ? '更新体重' : '记录体重', icon: Scale, tone: 'orange', open: () => setWeightOpen(true) },
    { label: '动作库', icon: Dumbbell, tone: 'green', open: () => setLibraryOpen(true) },
  ];

  return (
    <main className="page home-page">
      <section className="training-cover">
        <header className="cover-head">
          <h1>训练</h1>
          <button type="button" onClick={() => setMonthOpen(true)} aria-haspopup="dialog" aria-expanded={monthOpen}>
            {selected.slice(0, 4) !== today.slice(0, 4) && selected.slice(0, 4) + '年'}
            {Number(selected.slice(5, 7))}月 <ChevronDown size={16} />
          </button>
          {isToday && state.routines.length > 0 && (
            <button type="button" className="cover-adjust" aria-haspopup="dialog" onClick={() => setAdjustOpen(true)}>
              <SlidersHorizontal size={15} />调整今天
            </button>
          )}
          <button type="button" className="cover-profile" aria-label="个人设置" aria-haspopup="dialog" onClick={() => setProfileOpen(true)}>
            {state.settings.name.trim().slice(0, 1) || <UserRound size={20} />}
          </button>
        </header>
        <div className="cover-week" role="group" aria-label="选择日期">
          <div aria-hidden="true" className="week-highlight" style={{ transform: `translateX(${100 * weekdayIndex(selected)}%)` }} />
          {Array.from({ length: 7 }, (_, index) => {
            const day = addDays(monday, index);
            const trained = hasTrainingOn(state.sessions, day);
            return (
              <button key={day} type="button" onClick={() => setSelected(day)} aria-pressed={day === selected}
                aria-current={day === today ? 'date' : undefined}
                aria-label={dateWithWeekday(day) + (trained ? '，有训练记录' : '')}>
                <span>{weekdayShort(day)}</span>
                <strong>{Number(day.slice(8))}</strong>
                <i className={trained ? 'logged' : ''} />
              </button>
            );
          })}
        </div>
        <div className="cover-copy">
          <div key={selected} className="cover-summary" role="status">
            <h2>{status}</h2>
            <p>{dateWithWeekday(selected)}{started || done > 0 ? ` · 已完成 ${done} 组` : ''}</p>
          </div>
          <div className="cover-actions">
            <button type="button" onClick={startNow ? startWorkout : viewLog}>
              {startNow ? <Play size={17} fill="currentColor" /> : <ArrowRight size={18} />}{action}
            </button>
            <button type="button" onClick={!isToday ? () => setSelected(today) : startNow ? viewLog : () => navigate('/calendar')}>
              {startNow ? <><ClipboardList size={17} />今日记录</> : <><CalendarDays size={17} />{isToday ? '查看日历' : '回到今天'}</>}
            </button>
          </div>
        </div>
      </section>
      <div className="home-dock">
        <h2>训练工具</h2>
        <div className="home-tools">
          {tools.map(({ label, icon: Icon, tone, open }) => (
            <button type="button" key={tone} onClick={open}>
              <span className={`tool-${tone}`}><Icon size={21} strokeWidth={1.9} /></span>
              {label}
              <ChevronRight size={15} />
            </button>
          ))}
        </div>
        <button type="button" className="week-totals" onClick={() => navigate('/trends')}>
          <span>本周统计 <ChevronRight size={17} /></span>
          <span className="stat-values">
            <span><strong>{week.trainedDays}</strong>训练天数</span>
            <span><strong>{week.sets}</strong>完成组数</span>
            <span><strong>{sessionVolumeLabel(week.volume)}</strong>总容量</span>
          </span>
        </button>
      </div>
      {monthOpen && <HomeMonth today={today} selected={selected} onPick={setSelected} onClose={() => setMonthOpen(false)} />}
      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
      {adjustOpen && <AdjustTodaySheet today={today} onClose={() => setAdjustOpen(false)} />}
      <WeightSheet open={weightOpen} onClose={() => setWeightOpen(false)} date={today} />
      <ExercisePicker open={libraryOpen} browse title="动作库" onClose={() => setLibraryOpen(false)}
        onPick={exercise => setGuide(exercise.name)} />
      <ExerciseGuideSheet name={guide} onClose={() => { setGuide(null); setLibraryOpen(true); }} />
    </main>
  );
}

function HomeMonth({ today, selected, onPick, onClose }: {
  today: string; selected: string; onPick: (day: string) => void; onClose: () => void;
}) {
  const { state } = useFitness();
  const [cursor, setCursor] = useState(() => parseISO(selected));
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const move = (delta: number) => setCursor(new Date(year, month + delta, 1, 12));
  const pick = (day: string) => { onPick(day); onClose(); };
  const days = getMonthGrid(year, month);
  return (
    <Sheet open title="选择日期" size="auto" onClose={onClose}>
      <div className="home-month-head">
        <strong aria-live="polite">{monthTitle(year, month)}</strong>
        <button type="button" onClick={() => move(-1)} aria-label="上个月"><ChevronLeft size={18} /></button>
        <button type="button" onClick={() => move(1)} aria-label="下个月"><ChevronRight size={18} /></button>
        <button type="button" onClick={() => pick(today)}>今天</button>
      </div>
      <div className="home-month-grid">
        {days.slice(0, 7).map(day => <span key={day}>{weekdayShort(day)}</span>)}
        {days.map(day => {
          const trained = hasTrainingOn(state.sessions, day);
          return (
            <button type="button" key={day} onClick={() => pick(day)}
              aria-label={dateWithWeekday(day) + (trained ? '，有训练记录' : '')}
              aria-current={day === today ? 'date' : undefined} aria-pressed={day === selected}
              className={parseISO(day).getMonth() === month ? '' : 'outside'}>
              {Number(day.slice(8))}{trained && <i />}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
