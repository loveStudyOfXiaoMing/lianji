import { EXERCISE_LIBRARY, searchLibrary, type LibraryExercise } from '../data/library';
import { EXERCISE_GUIDE_ALIASES, matchesGuide, type ExerciseGuide } from './exerciseGuides';

export interface PickerEntry {
  id: string;
  exercise: LibraryExercise;
  equipment?: string;
}

const presets = new Map(EXERCISE_LIBRARY.map(item => [EXERCISE_GUIDE_ALIASES[item.name], item]));

/** 常用动作保留原来的训练目标，同一个标准 ID 只出现一次。 */
export function pickerEntries(catalog: ExerciseGuide[], query: string): PickerEntry[] {
  const text = query.trim();
  const guides = new Map(catalog.map(guide => [guide.id, guide]));
  const aliases = new Set(searchLibrary(text));
  const entries: PickerEntry[] = [];
  for (const [id, exercise] of presets) {
    const guide = guides.get(id);
    if (aliases.has(exercise) || (guide && matchesGuide(guide, text))) {
      entries.push({ id, exercise, equipment: guide?.equipment });
    }
  }
  for (const guide of catalog) {
    if (presets.has(guide.id) || !matchesGuide(guide, text)) continue;
    entries.push({
      id: guide.id,
      equipment: guide.equipment,
      exercise: {
        name: guide.name, area: guide.area, targetSets: 3, targetReps: '10',
        targetWeight: null, restSec: 90,
      },
    });
  }
  return entries;
}
