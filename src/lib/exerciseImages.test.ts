/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import poses from '../data/poseIndex.json';
import { describe, expect, it } from 'vitest';
import illustrations from '../data/exerciseImages.json';
import { getExerciseGuide } from './exerciseGuides';
import sample from '../../scripts/sample-state.json';
import { EXERCISE_LIBRARY } from '../data/library';
import { essentialGuides } from './exerciseGuides';
import { hasIllustration, localPreview, poses as resolved } from './poseMedia';
import { pickerEntries } from './pickerEntries';

describe('训练示范图', () => {
  it('离线目录中的常用动作及旧版同名动作都保留正确的示范图', async () => {
    const items = pickerEntries(essentialGuides, '');
    expect(items.slice(0, 45).map(row => row.exercise)).toEqual(EXERCISE_LIBRARY);
    expect(new Set([...Object.keys(resolved), ...Object.keys(illustrations)]).size).toBe(1163);
    for (const {id, equipment, exercise} of items) {
      expect(equipment).toBeTruthy();
      expect(hasIllustration(id)).toBe(true);
      expect((await getExerciseGuide(exercise.name))?.id).toBe(id);
      const slug = resolved[id];
      expect(await localPreview(slug)).toBe('data:image/webp;base64,' + readFileSync('public/poses/thumb/' + slug + '.webp').toString('base64'));
    }
    expect(resolved['0857']).toBe('ab-wheel-rollout');
    expect(resolved['0194']).toBe('cable-overhead-triceps-extension');
    expect(resolved['0857']).toBe(resolved['oe-ab-wheel-rollout']);
    expect(resolved['0857']).not.toBe(resolved['oe-ab-wheel-standing-rollout']);
  });
  it('动画与预览完整，旧目录中的编号和新动作都能打开说明', async () => {
    expect(new Set(Object.values(poses)).size).toBe(1157);
    expect(Object.keys(poses).filter(id => /^\d{4}$/.test(id))).toHaveLength(416);
    expect(new Set([...Object.keys(poses), ...Object.keys(illustrations)]).size).toBe(1161);
    for (const [id, slug] of Object.entries(poses)) {
      expect((await getExerciseGuide(id))?.id).toBe(id);
      const buffer = readFileSync('public/poses/' + slug + '.webp');
      expect(buffer.indexOf('ANMF'), slug).toBeGreaterThan(0);
      expect(buffer.lastIndexOf('ANMF'), slug).toBeGreaterThan(buffer.indexOf('ANMF'));
      expect(existsSync('public/poses/thumb/' + slug + '.webp'), slug).toBe(true);
    }
  }, 45000);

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
