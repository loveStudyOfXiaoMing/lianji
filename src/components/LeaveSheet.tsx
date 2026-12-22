import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, CalendarOff, RotateCcw } from 'lucide-react';
import { Sheet } from './Sheet';
import { useFitness } from '../store';
import { cancelLeave, markLeave } from '../lib/actions';
import { dateWithWeekday } from '../lib/date';
import { planForDate, planWithoutLeaveOnDate, nextDayShift } from '../lib/schedule';

interface LeaveSheetProps {
  open: boolean;
  onClose: () => void;
  date: string;
}

export function LeaveSheet({ open, onClose, date }: LeaveSheetProps) {
  const { state, setState, notify } = useFitness();
  const [reason, setReason] = useState('');
  const existing = state.schedule.leaves[date];
  const plan = planForDate(state.schedule, state.routines, date);

  useEffect(() => {
    if (open) setReason(existing?.reason ?? '');
    // 只在打开时带入原备注。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, date]);

  const routineName = (kindPlan: typeof plan): string => {
    if (kindPlan?.kind === 'routine') {
      return state.routines.find((routine) => routine.id === kindPlan.routineId)?.name ?? '训练日';
    }
    if (kindPlan?.kind === 'rest') return '休息日';
    return '暂无安排';
  };

  const skipped = planWithoutLeaveOnDate(state.schedule, state.routines, date);
  const shift = nextDayShift(state.schedule, state.routines, date);

  const confirmLeave = (event: FormEvent) => {
    event.preventDefault();
    setState((prev) => markLeave(prev, date, reason));
    notify('已请假，后面的安排自动顺延', 'success');
    onClose();
  };

  const confirmCancel = () => {
    setState((prev) => cancelLeave(prev, date));
    notify('请假已取消，节奏已恢复', 'success');
    onClose();
  };

  if (existing) {
    return (
      <Sheet
        open={open}
        onClose={onClose}
        eyebrow="BACK ON TRACK"
        title="取消这天的请假？"
        size="auto"
        footer={
          <div className="sheet-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>保留请假</button>
            <button type="button" className="btn btn-primary" onClick={confirmCancel}>
              <RotateCcw size={17} />
              取消请假
            </button>
          </div>
        }
      >
        <div className="leave-recap">
          <div className="leave-date-row">
            <span className="leave-date-icon"><CalendarOff size={20} /></span>
            <div>
              <strong>{dateWithWeekday(date)}</strong>
              <p>{existing.reason ? `备注：${existing.reason}` : '这天已请假'}</p>
            </div>
          </div>
        </div>
        <p className="confirm-copy">
          取消后，系统会把这个位置放回周期，后面的训练安排也会相应前移。当天已有的训练记录会原样保留。
        </p>
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="AUTO RESCHEDULE"
      title="这天请个假？"
      size="auto"
    >
      <form className="form-stack" onSubmit={confirmLeave}>
        <div className="leave-flow">
          <div className="leave-flow-node is-skip">
            <span>{dateWithWeekday(date)}</span>
            <strong><CalendarOff size={17} />请假 · 跳过「{routineName(skipped)}」</strong>
          </div>
          <span className="leave-flow-arrow" aria-hidden="true"><ArrowDown size={17} /></span>
          <div className="leave-flow-node">
            <span>后续安排 · 整体顺延 1 天</span>
            <strong>
              {dateWithWeekday(nextDateOf(date))}
              <small>
                {routineName(shift.before)} <ArrowDown size={12} className="inline-arrow" /> {routineName(shift.after)}
              </small>
            </strong>
          </div>
        </div>
        <div className="field">
          <label htmlFor="leave-reason">请假原因 <span className="label-optional">选填</span></label>
          <input
            id="leave-reason"
            className="input"
            maxLength={50}
            placeholder="加班、出差、身体不舒服…"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
        <p className="form-hint">
          请假当天不消耗周期位置，所以后面的训练会整体晚一天；休息日也会跟着顺延。取消请假会自动恢复，已有训练记录不会被删除。
        </p>
        <div className="sheet-actions sheet-actions-inline">
          <button type="button" className="btn btn-ghost" onClick={onClose}>再想想</button>
          <button type="submit" className="btn btn-primary">
            <CalendarOff size={17} />
            请假并顺延
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function nextDateOf(date: string): string {
  // 仅用于展示，不参与排期计算。
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(year, month - 1, day + 1, 12);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
}
