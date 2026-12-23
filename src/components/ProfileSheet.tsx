import { useEffect, useState, type FormEvent } from 'react';
import { Sheet } from './Sheet';
import { useFitness } from '../store';

interface ProfileSheetProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileSheet({ open, onClose }: ProfileSheetProps) {
  const { state, setState, notify } = useFitness();
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [restSec, setRestSec] = useState('90');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(state.settings.name);
    setGoal(state.settings.goalWeight == null ? '' : String(state.settings.goalWeight));
    setRestSec(String(state.settings.restSec));
    setError('');
  }, [open, state.settings]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim().slice(0, 16);
    const goalValue = goal.trim() === '' ? null : Number(goal.replace(',', '.'));
    if (goalValue !== null && (!Number.isFinite(goalValue) || goalValue < 30 || goalValue > 300)) {
      setError('目标体重请填 30–300 kg，或留空不设置。');
      return;
    }
    const rest = Number(restSec);
    if (!Number.isFinite(rest) || rest < 15 || rest > 600) {
      setError('默认组间休息请填 15–600 秒。');
      return;
    }
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        name: trimmedName,
        goalWeight: goalValue === null ? null : Math.round(goalValue * 10) / 10,
        restSec: Math.round(rest),
      },
    }));
    notify('个人设置已保存', 'success');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="训练者资料" size="auto" footer={(
        <div className="sheet-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="submit" form="profile-form" className="btn btn-primary">保存资料</button>
        </div>
      )}>
      <form id="profile-form" className="form-stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="profile-name">怎么称呼你 <span className="label-optional">选填</span></label>
          <input
            id="profile-name"
            className="input"
            maxLength={16}
            placeholder="例如：小明"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <p className="field-hint">仅在本机显示。</p>
        </div>
        <div className="field">
          <label htmlFor="profile-goal">目标体重 <span className="label-optional">kg · 选填</span></label>
          <input
            id="profile-goal"
            className="input"
            type="text"
            inputMode="decimal"
            placeholder="例如 70"
            value={goal}
            onChange={(event) => setGoal(event.target.value)}
          />
          <p className="field-hint">在趋势图上显示为参考线。</p>
        </div>
        <div className="field">
          <label htmlFor="profile-rest">默认组间休息 <span className="label-optional">秒</span></label>
          <input
            id="profile-rest"
            className="input"
            type="number"
            min={15}
            max={600}
            inputMode="numeric"
            value={restSec}
            onChange={(event) => setRestSec(event.target.value)}
          />
          <p className="field-hint">单独设置的动作优先使用自己的休息时间。</p>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Sheet>
  );
}
