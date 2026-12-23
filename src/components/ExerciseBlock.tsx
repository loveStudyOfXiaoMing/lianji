import { useState } from 'react';
import { ConfirmSheet } from './Sheet';
import { ExerciseThumbnail } from './ExerciseImages';
import { BookOpen, Check, Minus, Plus, Trash2 } from 'lucide-react';
import type { ExerciseLog, SetLog } from '../types';

interface ExerciseBlockProps {
  exercise: ExerciseLog;
  index: number;
  readOnly?: boolean;
  onChangeSet: (exerciseId: string, setId: string, patch: Partial<Omit<SetLog, 'id'>>) => void;
  onToggleSet: (exerciseId: string, setId: string, nextDone: boolean) => void;
  onAddSet: (exerciseId: string) => void;
  onRemoveLastSet: (exerciseId: string) => void;
  onRemoveExercise?: (exercise: ExerciseLog) => void;
  onShowGuide?: (exercise: ExerciseLog) => void;
}

export function ExerciseBlock({
  exercise,
  index,
  readOnly = false,
  onChangeSet,
  onToggleSet,
  onAddSet,
  onRemoveLastSet,
  onRemoveExercise,
  onShowGuide,
}: ExerciseBlockProps) {
  const done = exercise.sets.filter((set) => set.done).length;
  const complete = exercise.sets.length > 0 && done === exercise.sets.length;
  const [removing, setRemoving] = useState<SetLog | null>(null);
  const warmups = exercise.warmups ?? [];

  return (
    <article className={`exercise-block ${complete ? 'is-complete' : ''}`}>
      <header className="exercise-head">
        <span className="exercise-index">
          <ExerciseThumbnail name={exercise.name} fallback={String(index + 1).padStart(2, '0')} />
        </span>
        <div className="exercise-title-wrap">
          <div className="exercise-title-row">
            <h3>
              {onShowGuide ? (
                <button
                  type="button"
                  className="exercise-name-btn"
                  onClick={() => onShowGuide(exercise)}
                  aria-label={`查看 ${exercise.name} 的动作说明`}
                >
                  {exercise.name}
                  <BookOpen size={13} />
                </button>
              ) : (
                exercise.name
              )}
            </h3>
          </div>
          <p className="exercise-meta">
            {exercise.sets.length} 组
            {exercise.targetReps ? ` · 目标 ${exercise.targetReps}${/\d/.test(exercise.targetReps) && !/秒|分钟|米/.test(exercise.targetReps) ? ' 次' : ''}` : ''}
            <span className="exercise-done-count"> · 已完成 {done}/{exercise.sets.length}</span>
          </p>
        </div>
        {!readOnly && onRemoveExercise && (
          <button
            type="button"
            className="icon-btn exercise-remove"
            onClick={() => onRemoveExercise(exercise)}
            aria-label={`移除 ${exercise.name}`}
            title="移除动作"
          >
            <Trash2 size={16} />
          </button>
        )}
      </header>

      {exercise.note && <p className="exercise-note">{exercise.note}</p>}

      <div className="set-table">
        <div className="set-head" aria-hidden="true">
          <span>组</span>
          <span>重量 <small>kg</small></span>
          <span>{exercise.targetReps?.includes('分钟') ? '分钟' : '次数'}</span>
          <span>{readOnly ? '已做' : '完成'}</span>
        </div>
        {[...warmups, ...exercise.sets].map((set, row) => {
          const warmup = row < warmups.length;
          const number = row + 1 - (warmup ? 0 : warmups.length);
          const label = warmup ? `热身第 ${number} 组` : `第 ${number} 组`;
          return (
          <div key={set.id} className={`set-row ${set.done ? 'is-done' : ''} ${warmup ? 'warmup-row' : ''}`}>
            <span className="set-number" aria-label={label}>{warmup ? '热身' : number}</span>
            {readOnly ? (
              <>
                <span className="set-readonly">{set.weight ?? '—'}</span>
                <span className="set-readonly">{set.reps ?? '—'}</span>
                <span className="set-done-static" aria-label="已完成"><Check size={17} strokeWidth={2.8} /></span>
              </>
            ) : (
              <>
                <label className="sr-only" htmlFor={`${set.id}-weight`}>
                  {exercise.name} {label}重量，千克
                </label>
                <input
                  id={`${set.id}-weight`}
                  className="set-input"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.5"
                  placeholder="—"
                  value={set.weight ?? ''}
                  onChange={(event) =>
                    onChangeSet(exercise.id, set.id, {
                      weight:
                        event.target.value === '' || !Number.isFinite(Number(event.target.value))
                          ? null
                          : Math.max(0, Number(event.target.value)),
                    })
                  }
                />
                <label className="sr-only" htmlFor={`${set.id}-reps`}>
                  {exercise.name} {label}{exercise.targetReps?.includes('分钟') ? '时长（分钟）' : '次数'}
                </label>
                <input
                  id={`${set.id}-reps`}
                  className="set-input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step="1"
                  placeholder="—"
                  value={set.reps ?? ''}
                  onChange={(event) =>
                    onChangeSet(exercise.id, set.id, {
                      reps:
                        event.target.value === '' || !Number.isFinite(Number(event.target.value))
                          ? null
                          : Math.max(0, Math.round(Number(event.target.value))),
                    })
                  }
                />
                {warmup ? <button type="button" className="icon-btn" aria-label={`删除${label}`}
                  onClick={() => setRemoving(set)}><Trash2 size={16} /></button> : <button
                  type="button"
                  className={`set-check ${set.done ? 'is-done' : ''}`}
                  aria-pressed={set.done}
                  aria-label={`${label}${set.done ? '取消完成' : '标记完成'}`}
                  onClick={() => onToggleSet(exercise.id, set.id, !set.done)}
                >
                  <Check size={19} strokeWidth={3} />
                </button>}
              </>
            )}
          </div>
        );
        })}
      </div>

      {removing && (
        <ConfirmSheet open danger title="删除这组热身？" confirmLabel="删除热身组"
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            onChangeSet(exercise.id, removing.id, { done: false });
            setRemoving(null);
          }}>
          <p>{exercise.name} · {removing.weight == null ? '' : `${removing.weight} kg × `}{removing.reps ?? '—'} 次</p>
        </ConfirmSheet>
      )}
      {!readOnly && (
        <div className="exercise-footer">
          <button type="button" className="text-btn" onClick={() => onAddSet(exercise.id)}>
            <Plus size={15} />
            加一组
          </button>
          {exercise.sets.length > 1 && (
            <button
              type="button"
              className="text-btn text-btn-muted"
              onClick={() => onRemoveLastSet(exercise.id)}
              aria-label={`移除 ${exercise.name} 的最后一组`}
            >
              <Minus size={15} />
              减一组
            </button>
          )}
        </div>
      )}
    </article>
  );
}
