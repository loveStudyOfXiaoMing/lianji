import { describe, expect, it } from 'vitest';
import { EXERCISE_LIBRARY } from '../data/library';
import { pickerEntries } from './pickerEntries';
import {
  EXERCISE_GUIDE_ALIASES,
  EXERCISE_GUIDE_COUNT,
  getExerciseGuide,
  loadExerciseCatalog,
  searchExerciseCatalog,
} from './exerciseGuides';

describe('exercises-dataset 中文动作说明', () => {
  it('坐姿推胸的常用叫法在动作库、添加动作和说明中指向同一个动作', async () => {
    const catalog = await loadExerciseCatalog();
    for (const name of ['器械坐姿推胸', '坐姿平推', '坐姿器械推胸', '杠杆推胸', '0577']) {
      expect(pickerEntries(catalog, name).filter(row => row.id === '0577')).toHaveLength(1);
      expect((await getExerciseGuide(name))?.id).toBe('0577');
      expect((await searchExerciseCatalog(name)).items.some(row => row.id === '0577')).toBe(true);
    }
  });

  it('动作选择器保留常用训练目标，完整展示目录并按 ID 去重', async () => {
    const catalog = await loadExerciseCatalog();
    const entries = pickerEntries(catalog, '');
    expect(entries.map(row => row.id).sort()).toEqual(catalog.map(row => row.id).sort());
    expect(entries.slice(0, EXERCISE_LIBRARY.length).map(row => row.exercise)).toEqual(EXERCISE_LIBRARY);
    const filtered = pickerEntries(catalog, '哑铃');
    expect(filtered.length).toBeGreaterThan(60);
    expect(new Set(filtered.map(row => row.id)).size).toBe(filtered.length);
  });

  it('保留原目录并合入独立新条目，每个都有中文步骤和中文名称', async () => {
    const catalog = await loadExerciseCatalog();
    expect(catalog.filter(row => /^\d{4}$/.test(row.id))).toHaveLength(1324);
    expect(catalog).toHaveLength(EXERCISE_GUIDE_COUNT);
    for (const item of catalog) expect((await getExerciseGuide(item.name))?.id, item.name).toBe(item.id);
    for (const guide of catalog) {
      expect(guide.steps.length).toBeGreaterThan(0);
      expect(guide.name.trim().length).toBeGreaterThan(0);
      expect(guide.englishName.trim().length).toBeGreaterThan(0);
      expect(guide.steps.every((step) => step.trim().length > 0)).toBe(true);
    }
  });

  it('卧推 0025 能取到中文名、器械、肌群和 7 步中文说明', async () => {
    const guide = await getExerciseGuide('0025');
    expect(guide?.name).toBe('杠铃卧推');
    expect(guide?.englishName).toBe('barbell bench press');
    expect(guide?.equipment).toBe('杠铃');
    expect(guide?.target).toBe('胸大肌');
    expect(guide?.secondary).toContain('肱三头肌');
    expect(guide?.steps).toHaveLength(7);
    expect(guide?.steps[0]).toContain('平躺在长凳上');
  });

  it('自带动作库的 45 个动作都有可打开的动作说明', async () => {
    expect(EXERCISE_LIBRARY).toHaveLength(45);
    for (const exercise of EXERCISE_LIBRARY) {
      expect(EXERCISE_GUIDE_ALIASES[exercise.name], exercise.name).toBeTruthy();
      const guide = await getExerciseGuide(exercise.name);
      expect(guide, exercise.name).not.toBeNull();
      expect(guide?.steps.length ?? 0, exercise.name).toBeGreaterThan(1);
    }
  });

  it('中文名、英文名和大小写不敏感的名字都可以找到说明', async () => {
    expect((await getExerciseGuide('杠铃卧推'))?.id).toBe('0025');
    expect((await getExerciseGuide('Barbell Bench Press'))?.id).toBe('0025');
    expect((await getExerciseGuide('  0652  '))?.name).toBe('引体向上');
    expect(await getExerciseGuide('我自己起的动作名')).toBeNull();
    expect(await getExerciseGuide('')).toBeNull();
  });

  it('搜索标准动作库能按中文名、英文名和部位找到额外动作', async () => {
    const curls = await searchExerciseCatalog('集中弯举');
    expect(curls.total).toBeGreaterThan(10);
    expect(curls.items[0].name).toContain('集中弯举');
    expect(curls.items.every((guide) => guide.steps.length > 0)).toBe(true);

    const bench = await searchExerciseCatalog('barbell bench press');
    expect(bench.items.some((guide) => guide.id === '0025')).toBe(true);

    const withoutBench = await searchExerciseCatalog('barbell bench press', new Set(['0025']));
    expect(withoutBench.items.some((guide) => guide.id === '0025')).toBe(false);

    const cardio = await searchExerciseCatalog('有氧', new Set(), 200);
    expect(cardio.total).toBeGreaterThan(0);
    expect(cardio.items.every((guide) => guide.area === 'cardio')).toBe(true);

    expect(await searchExerciseCatalog('   ')).toEqual({ items: [], total: 0 });
    expect((await searchExerciseCatalog('这个动作不存在 xyz')).total).toBe(0);
  });

  it('动作目录只包含文字，不打包任何 Gym visual 媒体', async () => {
    const catalog = await loadExerciseCatalog();
    for (const guide of catalog) {
      expect('gif' in guide).toBe(false);
      expect('image' in guide).toBe(false);
      expect(guide.steps.join(' ')).not.toMatch(/\.(gif|mp4|jpg|webp)\b/i);
    }
  });
});
