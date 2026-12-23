import { useState } from 'react';
import { Check } from 'lucide-react';
import { adjustToday, type TodayChange } from '../lib/actions';
import { addDays, shortDate, weekdayShort } from '../lib/date';
import { hasDoneSets } from '../lib/session';
import { cycleDayNumber } from '../lib/schedule';
import { planFor } from '../lib/stats';
import { useFitness } from '../store';
import { Sheet } from './Sheet';

const modes = [
  ['single', '仅修改今天', '明天照原计划继续'],
  ['align', '从今天重新排期', '从选中的训练日接着循环'],
  ['delay', '今天休息', '今天不占周期，后续顺延一天'],
] as const;

export function AdjustTodaySheet({ today, onClose }: { today: string; onClose: () => void }) {
  const { state, setState, notify } = useFitness();
  const { schedule, routines } = state;
  const active = state.sessions.filter(s => s.date === today && (s.startedAt != null || hasDoneSets(s)));
  const slots = schedule.cycle.flatMap((item, index) => {
    const routine = routines.find(r => r.id === item.routineId);
    if (!routine || (active.length && !active.some(s => s.routineId === routine.id))) return [];
    return [{ index, routine }];
  });
  const position = (cycleDayNumber(schedule, today) ?? 1) - 1;
  const plan = planFor(state, today);
  const currentId = plan?.kind === 'routine' ? plan.routineId : undefined;
  const initial = slots.find(slot => slot.index === position && slot.routine.id === currentId)
    ?? slots.find(slot => slot.routine.id === currentId) ?? slots[0];
  const [mode, setMode] = useState<TodayChange['mode']>(slots.length ? 'align' : 'single');
  const [index, setIndex] = useState(initial?.index ?? -1);
  const [routineId, setRoutineId] = useState(currentId ?? routines[0]?.id ?? '');
  const change: TodayChange = mode === 'align' ? { mode, index } : mode === 'single' ? { mode, routineId } : { mode };
  const preview = adjustToday(state, today, change);
  const removedDraft = preview.sessions.length < state.sessions.length;
  const dates = Array.from({ length: 5 }, (_, i) => addDays(today, i));
  const names = dates.map(day => {
    if (preview.schedule.leaves[day]) return '休息 · 顺延';
    const plan = planFor(preview, day);
    if (!plan) return '未排期';
    return plan.kind === 'rest' ? '休息' : routines.find(r => r.id === plan.routineId)?.name ?? '休息';
  });
  const save = () => {
    if (preview === state) return;
    setState(prev => adjustToday(prev, today, change));
    notify(mode === 'delay' ? '今天休息，周期已顺延' : mode === 'single' ? '仅今天改为' + names[0] : '已从' + names[0] + '重新排期', 'success');
    onClose();
  };

  return (
    <Sheet open title="调整今天" size="auto" onClose={onClose} footer={
      <div className="sheet-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
        <button type="button" className="btn btn-primary" disabled={preview === state} onClick={save}>确认调整</button>
      </div>
    }>
      <div className="adjust-options" role="group" aria-label="调整方式">
        {modes.map(([key, label, hint]) => (
          <button key={key} type="button" aria-pressed={key === mode} aria-label={label}
            disabled={key === 'align' ? !slots.length : !!active.length || (key === 'delay' && (!schedule.cycle.length || !!schedule.leaves[today]))}
            onClick={() => setMode(key)}>
            <span>{label}<small>{key === 'delay' && schedule.leaves[today] ? '今天已经顺延' : hint}</small></span>
            {key === mode && <Check size={19} />}
          </button>
        ))}
      </div>
      {active.length > 0 && <p className="adjust-notice">今天已开练，只能按已练的模板对齐周期，训练记录不变。</p>}
      {!slots.length && <p className="adjust-notice">周期中没有可对齐的训练日，请先在「训练计划」里安排模板。</p>}
      {mode === 'align' && slots.length > 0 && (
        <select className="select" aria-label="从哪一天开始" value={index} onChange={e => setIndex(Number(e.target.value))}>
          {slots.map(slot => <option key={slot.index} value={slot.index}>{slot.routine.name}（周期第 {slot.index + 1} 天）</option>)}
        </select>
      )}
      {mode === 'single' && !active.length && (
        <select className="select" aria-label="今天练什么" value={routineId} onChange={e => setRoutineId(e.target.value)}>
          {routines.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      )}
      {preview !== state && (
        <div className="adjust-preview" aria-live="polite">
          <h3>调整后</h3>
          {dates.map((day, i) => (
            <div key={day}><span>{shortDate(day)} · {i === 0 ? '今天' : '周' + weekdayShort(day)}</span><strong>{names[i]}</strong></div>
          ))}
          {removedDraft && <p className="adjust-notice">确认后会替换今天尚未开练的草稿。</p>}
          {schedule.leaves[today] && <p className="adjust-notice">今天的请假会取消。</p>}
        </div>
      )}
    </Sheet>
  );
}
