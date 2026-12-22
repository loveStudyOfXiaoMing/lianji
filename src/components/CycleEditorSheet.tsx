import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Sheet } from './Sheet';
import { areaStyle } from '../constants';
import { applyNewCycle } from '../lib/actions';
import { uid } from '../lib/id';
import { SEED_ROUTINE_IDS } from '../lib/seed';
import { useFitness } from '../store';
import type { CycleItem } from '../types';

interface CycleEditorSheetProps {
  open: boolean;
  onClose: () => void;
  today: string;
}

export function CycleEditorSheet({ open, onClose, today }: CycleEditorSheetProps) {
  const { state, setState, notify } = useFitness();
  const [items, setItems] = useState<CycleItem[]>([]);
  const [error, setError] = useState('');
  const [confirmRestart, setConfirmRestart] = useState(false);

  useEffect(() => {
    if (!open) return;
    setItems(state.schedule.cycle.map((item) => ({ ...item })));
    setError('');
    setConfirmRestart(false);
  }, [open, state.schedule.cycle]);

  const selectedIds = useMemo(
    () => items.map((item) => item.routineId ?? 'rest'),
    [items],
  );
  const beforeIds = state.schedule.cycle.map((item) => item.routineId ?? 'rest');
  const changed = selectedIds.join('|') !== beforeIds.join('|');
  const trainingCount = items.filter((item) => item.routineId !== null).length;

  const setItemRoutine = (index: number, routineId: string | null) => {
    setItems((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, routineId } : item)),
    );
    setError('');
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    setItems((current) => {
      const next = current.slice();
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeItem = (index: number) => {
    setItems((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const addTraining = () => {
    if (items.length >= 14) {
      setError('一个周期最多 14 天，太长会很难坚持。');
      return;
    }
    const firstRoutine = state.routines[0];
    if (!firstRoutine) {
      setError('还没有训练模板，请先新建一个模板。');
      return;
    }
    setItems((current) => [...current, { id: uid('cycle'), routineId: firstRoutine.id }]);
  };

  const addRest = () => {
    if (items.length >= 14) {
      setError('一个周期最多 14 天，太长会很难坚持。');
      return;
    }
    setItems((current) => [...current, { id: uid('cycle'), routineId: null }]);
  };

  const useRecommended = () => {
    const existing = new Set(state.routines.map((routine) => routine.id));
    const recommended = [
      SEED_ROUTINE_IDS.chest,
      SEED_ROUTINE_IDS.back,
      SEED_ROUTINE_IDS.shoulders,
      SEED_ROUTINE_IDS.legs,
    ].filter((id) => existing.has(id));
    if (!recommended.length) {
      notify('推荐模板已被删除，请手动选择你现在的模板', 'warn');
      return;
    }
    setItems([
      ...recommended.map((routineId) => ({ id: uid('cycle'), routineId })),
      { id: uid('cycle'), routineId: null },
    ]);
    setError('');
  };

  const save = () => {
    if (!trainingCount) {
      setError('周期里至少留一个训练日，不然就没有地方可练了。');
      return;
    }
    if (!changed) {
      notify('周期没有改动');
      onClose();
      return;
    }
    setState((prev) => applyNewCycle(prev, items, today));
    notify('新周期已保存，从今天开始按新节奏走', 'success');
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="CYCLE BUILDER"
      title="编辑你的周期"
      size="tall"
      footer={
        confirmRestart ? (
          <div className="sheet-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmRestart(false)}>再看看</button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setState((prev) => applyNewCycle(prev, items, today));
                notify('新周期已保存，从今天开始按新节奏走', 'success');
                onClose();
              }}
            >
              保存并从今天起算
            </button>
          </div>
        ) : (
          <div className="sheet-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => (changed ? setConfirmRestart(true) : save())}
            >
              {changed ? '保存新周期' : '完成'}
            </button>
          </div>
        )
      }
    >
      <p className="sheet-lead">
        按顺序循环，训练日和休息日都算一天。临时请假不会消耗周期位置，所以后面的安排会自动顺延。
      </p>
      <div className="cycle-editor-list">
        {items.map((item, index) => {
          const routine = item.routineId
            ? state.routines.find((entry) => entry.id === item.routineId)
            : undefined;
          const itemStyle = areaStyle(routine?.area ?? 'other');
          return (
            <div className="cycle-editor-row" key={item.id}>
              <span className="cycle-editor-index">{String(index + 1).padStart(2, '0')}</span>
              <span
                className="cycle-editor-mark"
                style={routine ? { background: itemStyle.soft, color: itemStyle.ink } : undefined}
              >
                {routine ? itemStyle.short : '休'}
              </span>
              <select
                className="select cycle-editor-select"
                value={item.routineId ?? ''}
                onChange={(event) => setItemRoutine(index, event.target.value || null)}
                aria-label={`周期第 ${index + 1} 天`}
              >
                <option value="">休息日</option>
                {state.routines.map((entry) => (
                  <option key={entry.id} value={entry.id}>{entry.name}</option>
                ))}
              </select>
              <div className="cycle-editor-actions">
                <button
                  type="button"
                  className="icon-btn icon-btn-small"
                  onClick={() => moveItem(index, -1)}
                  disabled={index === 0}
                  aria-label={`上移第 ${index + 1} 天`}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn-small"
                  onClick={() => moveItem(index, 1)}
                  disabled={index === items.length - 1}
                  aria-label={`下移第 ${index + 1} 天`}
                >
                  <ArrowDown size={16} />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn-small icon-btn-danger"
                  onClick={() => removeItem(index)}
                  disabled={items.length <= 1}
                  aria-label={`移除第 ${index + 1} 天`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="cycle-editor-add">
        <button type="button" className="btn btn-soft btn-small" onClick={addTraining}>
          <Plus size={16} />
          添加训练日
        </button>
        <button type="button" className="btn btn-ghost btn-small" onClick={addRest}>
          <Plus size={16} />
          添加休息日
        </button>
        <button type="button" className="text-btn text-btn-muted cycle-reset-btn" onClick={useRecommended}>
          <RotateCcw size={14} />
          用推荐节奏
        </button>
      </div>
      <div className="cycle-editor-tip">
        <strong>试试常见的 5 天节奏</strong>
        <p>胸 → 背 → 肩 → 腿 → 休。两次同一部位之间大约隔 5 天，适合大多数刚开始系统训练的人；不必照搬，按自己的恢复来。</p>
      </div>

      {confirmRestart && (
        <div className="inline-confirm cycle-confirm" role="alert">
          <p className="eyebrow">A NEW START</p>
          <strong>从今天起按新周期走？</strong>
          <p>
            新周期会从今天重新开始，今天起的请假记录和单日换课会被清除。已经练过的记录、体重和历史数据都会保留。
          </p>
          <div className="confirm-note">
            新节奏：{items.map((item) => {
              const routine = item.routineId ? state.routines.find((entry) => entry.id === item.routineId) : undefined;
              return routine ? areaStyle(routine.area).label : '休';
            }).join(' → ')}
          </div>
        </div>
      )}
    </Sheet>
  );
}
