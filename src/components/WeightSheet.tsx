import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Scale, Trash2 } from 'lucide-react';
import { Sheet } from './Sheet';
import { useFitness } from '../store';
import { deleteWeighIn, upsertWeighIn } from '../lib/actions';
import { todayISO } from '../lib/date';

interface WeightSheetProps {
  open: boolean;
  onClose: () => void;
  date?: string;
}

export function WeightSheet({ open, onClose, date }: WeightSheetProps) {
  const { state, setState, notify } = useFitness();
  const [recordDate, setRecordDate] = useState(date ?? todayISO());
  const [weight, setWeight] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const today = todayISO();

  const existing = useMemo(
    () => state.weighIns.find((entry) => entry.date === recordDate),
    [state.weighIns, recordDate],
  );

  useEffect(() => {
    if (!open) return;
    const initialDate = date ?? todayISO();
    setRecordDate(initialDate);
    const found = state.weighIns.find((entry) => entry.date === initialDate);
    const latest = [...state.weighIns].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
    setWeight(found ? String(found.weight) : latest ? String(latest.weight) : '');
    setNote(found?.note ?? '');
    setError('');
    // 只在打开弹层时初始化，避免输入中被外部状态覆盖。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, date]);

  const changeDate = (nextDate: string) => {
    setRecordDate(nextDate);
    const found = state.weighIns.find((entry) => entry.date === nextDate);
    if (found) {
      setWeight(String(found.weight));
      setNote(found.note ?? '');
    }
    setError('');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = Number(weight.replace(',', '.'));
    if (!Number.isFinite(value) || value < 20 || value > 400) {
      setError('请输入 20–400 kg 之间的体重。');
      return;
    }
    if (recordDate > today) {
      setError('体重不能记在未来日期。');
      return;
    }
    setState((prev) => upsertWeighIn(prev, recordDate, Math.round(value * 10) / 10, note));
    notify(existing ? '体重已更新' : '体重已记录', 'success');
    onClose();
  };

  const remove = () => {
    if (!existing) return;
    setState((prev) => deleteWeighIn(prev, existing.id));
    notify('这条体重记录已删除');
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={existing ? '更新体重' : '记录体重'}
      eyebrow="BODY WEIGHT"
      size="auto"
    >
      <form className="form-stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="weight-date">日期</label>
          <input
            id="weight-date"
            className="input"
            type="date"
            max={today}
            value={recordDate}
            onChange={(event) => changeDate(event.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="weight-value">体重</label>
          <div className="input-suffix-wrap">
            <Scale size={18} aria-hidden="true" />
            <input
              id="weight-value"
              className="input input-with-icon input-with-suffix"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="例如 72.5"
              value={weight}
              onChange={(event) => {
                setWeight(event.target.value);
                setError('');
              }}
              autoFocus
            />
            <span className="input-suffix">kg</span>
          </div>
        </div>
        <div className="field">
          <label htmlFor="weight-note">备注 <span className="label-optional">选填</span></label>
          <input
            id="weight-note"
            className="input"
            type="text"
            maxLength={60}
            placeholder="空腹、训练后、状态如何…"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <p className="form-hint">建议固定在晨起、空腹、如厕后称重；看 7 日均线，不被单日波动影响。</p>
        <div className="sheet-actions sheet-actions-inline">
          {existing ? (
            <button type="button" className="btn btn-ghost btn-icon-danger" onClick={remove}>
              <Trash2 size={17} />
              删除
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn btn-primary">
            {existing ? '保存更新' : '记录体重'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
