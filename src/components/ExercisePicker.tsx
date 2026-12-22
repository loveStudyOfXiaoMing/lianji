import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { Sheet } from './Sheet';
import { areaStyle } from '../constants';
import { searchLibrary, type LibraryExercise } from '../data/library';
import type { Area, AreaOrMixed } from '../types';

interface ExercisePickerProps {
  open: boolean;
  onClose: () => void;
  onPick: (exercise: LibraryExercise | { name: string; area: Area }) => void;
  areaHint?: AreaOrMixed;
  title?: string;
}

export function ExercisePicker({
  open,
  onClose,
  onPick,
  areaHint = 'mixed',
  title = '添加动作',
}: ExercisePickerProps) {
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (open) setQuery('');
  }, [open]);
  const results = useMemo(() => searchLibrary(query), [query]);
  const customName = query.trim();
  const customExists = results.some((item) => item.name.toLowerCase() === customName.toLowerCase());
  const customArea: Area = areaHint === 'mixed' ? 'other' : areaHint;

  const pickCustom = (event?: FormEvent) => {
    event?.preventDefault();
    if (!customName) return;
    onPick({ name: customName, area: customArea });
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={title} eyebrow="EXERCISE LIBRARY" size="tall">
      <div className="picker-search">
        <Search size={18} aria-hidden="true" />
        <input
          className="input input-with-icon"
          type="search"
          placeholder="搜索动作，例如：卧推、划船、深蹲"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="搜索动作"
          autoFocus
        />
      </div>
      <p className="picker-hint">选择后会带入一份合理的起始组数与次数，你随时可以改。</p>
      <div className="picker-list">
        {results.map((exercise) => {
          const style = areaStyle(exercise.area);
          return (
            <button
              type="button"
              className="picker-item"
              key={exercise.name}
              onClick={() => {
                onPick(exercise);
                onClose();
              }}
            >
              <span className="picker-chip" style={{ background: style.soft, color: style.ink }}>
                {style.short}
              </span>
              <span className="picker-copy">
                <strong>{exercise.name}</strong>
                <small>
                  {style.full} · 建议 {exercise.targetSets} 组 × {exercise.targetReps}
                </small>
              </span>
              <Plus size={17} aria-hidden="true" />
            </button>
          );
        })}
        {!results.length && (
          <p className="picker-none">动作库里没有“{customName}”，可以直接把它加为自定义动作。</p>
        )}
      </div>
      {customName && !customExists && (
        <form className="picker-custom" onSubmit={pickCustom}>
          <div>
            <small>找不到？</small>
            <strong>添加自定义动作 “{customName}”</strong>
          </div>
          <button type="submit" className="btn btn-dark btn-small">
            <Plus size={16} />
            添加
          </button>
        </form>
      )}
    </Sheet>
  );
}
