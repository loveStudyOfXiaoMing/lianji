import { Check, Dumbbell, MoonStar, RotateCcw } from 'lucide-react';
import { Sheet } from './Sheet';
import { areaStyle } from '../constants';
import type { Routine } from '../types';

interface RoutinePickerSheetProps {
  open: boolean;
  onClose: () => void;
  routines: Routine[];
  onPick: (routineId: string | null) => void;
  title?: string;
  description?: string;
  currentId?: string | null;
  hasChoice?: boolean;
  allowRest?: boolean;
  restLabel?: string;
  onReset?: () => void;
}

export function RoutinePickerSheet({
  open,
  onClose,
  routines,
  onPick,
  title = '选一个训练模板',
  description = '只会改这一天，不会打乱你的周期。',
  currentId = null,
  hasChoice = false,
  allowRest = true,
  restLabel = '设为休息日',
  onReset,
}: RoutinePickerSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title} eyebrow="PICK A SESSION" size="tall">
      {description && <p className="picker-hint">{description}</p>}
      <div className="routine-pick-list">
        {routines.map((routine) => {
          const style = areaStyle(routine.area);
          const sets = routine.exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0);
          const selected = currentId === routine.id;
          return (
            <button
              type="button"
              className={`routine-pick-item ${selected ? 'is-selected' : ''}`}
              key={routine.id}
              onClick={() => {
                onPick(routine.id);
                onClose();
              }}
            >
              <span className="routine-pick-mark" style={{ background: style.soft, color: style.ink }}>
                {style.short}
              </span>
              <span className="routine-pick-copy">
                <strong>{routine.name}</strong>
                <small>{routine.exercises.length} 个动作 · {sets} 组 · {style.full}</small>
              </span>
              {selected ? <Check size={18} /> : <Dumbbell size={17} className="routine-pick-arrow" />}
            </button>
          );
        })}
      </div>
      {allowRest && (
        <button
          type="button"
          className="routine-pick-extra"
          onClick={() => {
            onPick(null);
            onClose();
          }}
        >
          <span className="routine-pick-mark routine-pick-rest"><MoonStar size={19} /></span>
          <span className="routine-pick-copy">
            <strong>{restLabel}</strong>
            <small>不顺延周期，只是这一天不训练</small>
          </span>
        </button>
      )}
      {hasChoice && onReset && (
        <button
          type="button"
          className="routine-pick-reset"
          onClick={() => {
            onReset();
            onClose();
          }}
        >
          <RotateCcw size={15} />
          恢复周期原来的安排
        </button>
      )}
    </Sheet>
  );
}
