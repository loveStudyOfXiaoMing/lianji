import { cycleDayNumber } from '../lib/schedule';
import { useState } from 'react';
import { ArrowLeft, ChevronRight, Plus, Sparkles } from 'lucide-react';
import { CycleEditorSheet } from '../components/CycleEditorSheet';
import { ExerciseThumbnail } from '../components/ExerciseImages';
import { areaStyle } from '../constants';
import { useFitness } from '../store';

export function PlanPage({ today, navigate, fromHome }: { today: string; fromHome: boolean; navigate: (path: string) => void }) {
  const { state } = useFitness();
  const cycleDay = cycleDayNumber(state.schedule, today);
  const [cycleOpen, setCycleOpen] = useState(false);
  const openAiTemplate = () => {
    try {
      sessionStorage.setItem('lianji.open-advisor', '1');
    } catch {
      // sessionStorage 不可用时，进入编辑页后仍可手动点「AI 推荐」。
    }
    navigate('/settings/routines/new');
  };

  return (
    <main className="page plan-page">
      <header className="day-topline">
        <button type="button" className="back-link" onClick={() => navigate(fromHome ? '/today' : '/settings')}>
          <ArrowLeft size={17} />{fromHome ? '今天' : '设置'}
        </button>
        <h1 className="sr-only">训练计划</h1>
          <div className="record-actions">
            <button type="button" className="text-btn" onClick={openAiTemplate}>
              <Sparkles size={16} />AI 推荐
            </button>
            <button type="button" aria-label="新建训练模板" className="btn btn-primary btn-small" onClick={() => navigate('/settings/routines/new')}>
              <Plus size={16} />新建
            </button>
          </div>
      </header>
      <section className="plan-section cycle-panel">
        <div className="section-heading">
          <h2>周期安排</h2>
          <button type="button" className="text-btn" onClick={() => setCycleOpen(true)}>编辑周期</button>
        </div>
        {state.schedule.cycle.length ? <p>每 {state.schedule.cycle.length} 天循环 · {state.schedule.anchor} 起</p> : <p>尚未安排周期</p>}
        <ol className="plan-cycle">
          {state.schedule.cycle.map((day, i) => {
            const routine = state.routines.find(item => item.id === day.routineId);
            return (
              <li key={day.id} aria-current={cycleDay === i + 1 ? 'step' : undefined}>
                <span>{cycleDay === i + 1 ? '今天' : `第 ${i + 1} 天`}</span>
                <strong title={routine?.name}>{routine ? areaStyle(routine.area).full : '休息'}</strong>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="plan-section template-section">
        <div className="section-heading">
          <h2>训练模板 <small>{state.routines.length}</small></h2>

        </div>

        {state.routines.length === 0 ? (
          <div className="empty-panel small-empty card">
            <p>还没有模板。点「新建」添加模板。</p>
          </div>
        ) : (
          <div className="routine-template-list">
            {state.routines.map((routine) => {
              const routineStyle = areaStyle(routine.area);
              const cycleSlots = state.schedule.cycle.flatMap((day, index) => day.routineId === routine.id ? [index + 1] : []);
              const sets = routine.exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0);
              return (
                <button
                  type="button"
                  className="routine-template-row"
                  key={routine.id}
                  onClick={() => navigate(`/settings/routines/${encodeURIComponent(routine.id)}`)}
                >
                  <span className="routine-template-mark">
                    <ExerciseThumbnail name={routine.exercises[0]?.name} fallback={routineStyle.short} />
                  </span>
                  <span className="routine-template-copy">
                    <strong>{routine.name}</strong>
                    <small>{routine.exercises.length} 个动作 · {sets} 组</small>
                  </span>
                  <span className="routine-template-edit">{cycleSlots.length ? `第 ${cycleSlots.join('、')} 天` : '未排期'}<ChevronRight size={15} /></span>
                </button>
              );
            })}
          </div>
        )}
      </section>
      {state.routines.length > 0 && <p className="plan-foot">在「编辑周期」中安排新模板。</p>}
      <CycleEditorSheet open={cycleOpen} onClose={() => setCycleOpen(false)} today={today} />
    </main>
  );
}
