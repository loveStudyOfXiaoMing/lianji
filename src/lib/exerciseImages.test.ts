/// <reference types="node" />
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import illustrations from '../data/exerciseImages.json';
import { getExerciseGuide } from './exerciseGuides';
import sample from '../../scripts/sample-state.json';

describe('训练示范图', () => {
  it('每个图片编号都有对应的动作和两张示范图', async () => {
    for (const [id, slug] of Object.entries(illustrations)) {
      expect((await getExerciseGuide(id))?.id).toBe(id);
      const ext = slug.startsWith('lianji-') ? 'svg' : 'webp';
      for (const frame of [1, 2]) {
        const file = `public/exercises/${id}-${frame}.${ext}`;
        expect(existsSync(file), file).toBe(true);
      }
    }
  });

  it('测试样例模板动作都能找到示范图', async () => {
    for (const routine of sample.routines) {
      for (const exercise of routine.exercises) {
        const guide = await getExerciseGuide(exercise.name);
        expect(guide && Object.hasOwn(illustrations, guide.id), exercise.name).toBe(true);
      }
    }
  });
});
