import { useEffect, useState, type FormEvent } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { Sheet } from './Sheet';
import { AREA_OPTIONS, areaStyle } from '../constants';
import type { Area, RoutineExercise } from '../types';

interface ExerciseEditSheetProps {
  open: boolean;
  onClose: () => void;
  exercise: RoutineExercise | null;
  onSave: (exercise: RoutineExercise) => void;
  onDelete?: (id: string) => void;
  title?: string;
}

const REP_PRESETS = ['8', '10', '12', '8-12', '10-15', '15', '力竭'];

export function ExerciseEditSheet({
  open,
  onClose,
  exercise,
  onSave,
  onDelete,
  title = '动作设置',
}: ExerciseEditSheetProps) {
  const [name, setName] = useState('');
  const [area, setArea] = useState<Area>('chest');
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState('10');
  const [weight, setWeight] = useState('');
  const [restSec, setRestSec] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !exercise) return;
    setName(exercise.name);
    setArea(exercise.area);
    setSets(exercise.targetSets);
    setReps(exercise.targetReps);
    setWeight(exercise.targetWeight == null ? '' : String(exercise.targetWeight));
    setRestSec(exercise.restSec == null ? '' : String(exercise.restSec));
    setError('');
  }, [open, exercise]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!exercise) return;
    if (!name.trim()) {
      setError('请填写动作名称。');
      return;
    }
    const cleanReps = reps.trim() || '10';
    const weightValue = weight.trim() === '' ? null : Number(weight.replace(',', '.'));
    if (weightValue !== null && (!Number.isFinite(weightValue) || weightValue < 0 || weightValue > 2000)) {
      setError('重量请填写 0–2000 kg 之间的数字，自重动作可留空。');
      return;
    }
    const restValue = restSec.trim() === '' ? undefined : Number(restSec);
    if (restValue !== undefined && (!Number.isFinite(restValue) || restValue < 0 || restValue > 900)) {
      setError('休息时间请填写 0–900 秒。');
      return;
    }
    onSave({
      ...exercise,
      name: name.trim(),
      area,
      targetSets: Math.max(1, Math.min(12, Math.round(sets))),
      targetReps: cleanReps,
      targetWeight: weightValue === null ? null : Math.round(weightValue * 100) / 100,
      restSec: restValue,
    });
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={title} eyebrow="EXERCISE" size="tall">
      <form className="form-stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="exercise-name">动作名称</label>
          <input
            id="exercise-name"
            className="input"
            value={name}
            maxLength={40}
            onChange={(event) => {
              setName(event.target.value);
              setError('');
            }}
          />
        </div>
        <div className="field">
          <label>主要部位</label>
          <div className="chip-wrap" role="group" aria-label="选择主要部位">
            {AREA_OPTIONS.map((option) => {
              const style = areaStyle(option);
              const active = option === area;
              return (
                <button
                  key={option}
                  type="button"
                  className={`area-chip ${active ? 'is-active' : ''}`}
                  style={
                    active
                      ? { background: style.soft, color: style.ink, borderColor: style.color }
                      : undefined
                  }
                  onClick={() => setArea(option)}
                  aria-pressed={active}
                >
                  <i style={{ background: style.color }} />
                  {style.full}
                </button>
              );
            })}
          </div>
        </div>
        <div className="field-grid">
          <div className="field">
            <label htmlFor="exercise-sets">目标组数</label>
            <div className="stepper">
              <button type="button" onClick={() => setSets((value) => Math.max(1, value - 1))} aria-label="减少一组">
                <Minus size={16} />
              </button>
              <input
                id="exercise-sets"
                type="number"
                inputMode="numeric"
                min={1}
                max={12}
                value={sets}
                onChange={(event) => setSets(Math.max(1, Math.min(12, Number(event.target.value) || 1)))}
              />
              <button type="button" onClick={() => setSets((value) => Math.min(12, value + 1))} aria-label="增加一组">
                <Plus size={16} />
              </button>
            </div>
          </div>
          <div className="field">
            <label htmlFor="exercise-weight">参考重量 <span className="label-optional">kg</span></label>
            <input
              id="exercise-weight"
              className="input"
              type="text"
              inputMode="decimal"
              placeholder="自重留空"
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="exercise-reps">目标次数</label>
          <input
            id="exercise-reps"
            className="input"
            value={reps}
            maxLength={16}
            onChange={(event) => setReps(event.target.value)}
            placeholder="例如 8、8-12、力竭"
          />
          <div className="chip-wrap chip-wrap-small">
            {REP_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`mini-chip ${reps === preset ? 'is-active' : ''}`}
                onClick={() => setReps(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="exercise-rest">组间休息 <span className="label-optional">秒 · 留空用全局默认</span></label>
          <input
            id="exercise-rest"
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            max={900}
            placeholder="例如 90"
            value={restSec}
            onChange={(event) => setRestSec(event.target.value)}
          />
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="sheet-actions sheet-actions-inline">
          {onDelete && exercise && (
            <button
              type="button"
              className="btn btn-ghost btn-icon-danger"
              onClick={() => {
                onDelete(exercise.id);
                onClose();
              }}
            >
              <Trash2 size={17} />
              移除
            </button>
          )}
          <button type="submit" className="btn btn-primary">
            保存这个动作
          </button>
        </div>
      </form>
    </Sheet>
  );
}
