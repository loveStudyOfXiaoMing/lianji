import { describe, expect, it } from 'vitest';
import type { AppState, Session } from '../types';
import {
  addDays,
  endOfWeek,
  getMonthGrid,
  isValidISO,
  startOfWeek,
  weekdayIndex,
} from './date';
import { createInitialState } from './seed';
import sample from '../../scripts/sample-state.json';
import {
  adjustToday,
  applyNewCycle,
  cancelLeave,
  markLeave,
  setDayChoice,
  upsertWeighIn,
} from './actions';
import { cycleDayNumber, planForDate, restartCycle } from './schedule';
import {
  areaDistribution,
  buildDeepSeekSummary,
  estimateOneRm,
  latestWeighIn,
  rhythmStreak,
  topLifts,
  trainingTotals,
  weightSeries,
  weeklyBuckets,
  weekSummary,
} from './stats';
import { backupText, hydrateState, parseBackup } from './storage';

const SEED_ROUTINE_IDS = { chest: 'seed-chest', back: 'seed-back', shoulders: 'seed-shoulders', legs: 'seed-legs' };

it('新建及清空后无预置周期，空模板也能保存和恢复体重', () => {
  const state = createInitialState();
  expect(state.routines).toEqual([]);
  expect(state.schedule.cycle).toEqual([]);
  expect(planForDate(state.schedule, [], state.schedule.anchor)).toBeNull();
  state.weighIns.push({ id: 'w', weight: 70, date: state.schedule.anchor, createdAt: 1 });
  expect(parseBackup(backupText(state))?.weighIns).toEqual(state.weighIns);
});

function baseState(): AppState {
  const state = hydrateState(sample)!;
  state.schedule.anchor = '2026-12-22';
  return state;
}

function routineAt(state: AppState, date: string): string | null {
  const plan = planForDate(state.schedule, state.routines, date);
  return plan?.kind === 'routine' ? plan.routineId : null;
}

describe('调整今天', () => {
  const rest = '2026-12-26';
  const { chest, back, shoulders, legs } = SEED_ROUTINE_IDS;
  const sequence = (state: AppState) => Array.from({ length: 5 }, (_, i) => routineAt(state, addDays(rest, i)));

  it('休息日改练胸，从今天对齐，保留过去的排期及备份', () => {
    const state = baseState();
    expect(routineAt(state, rest)).toBeNull();
    const next = adjustToday(state, rest, { mode: 'align', index: 0 });
    expect(sequence(next)).toEqual([chest, back, shoulders, legs, null]);
    expect(routineAt(next, '2026-12-25')).toBe(legs);
    expect(cycleDayNumber(next.schedule, rest)).toBe(1);
    expect(sequence(parseBackup(backupText(next))!)).toEqual(sequence(next));
  });

  it('临时加练只改今天，即使当天原本已请假', () => {
    for (const state of [baseState(), markLeave(baseState(), rest, '')]) {
      const next = adjustToday(state, rest, { mode: 'single', routineId: chest });
      expect(sequence(next)).toEqual([chest, ...sequence(state).slice(1)]);
    }
  });

  it('从背日开始，保留未来单日调整和请假顺延', () => {
    const state = setDayChoice(markLeave(baseState(), '2026-12-27', ''), '2026-12-28', chest);
    const next = adjustToday(state, rest, { mode: 'align', index: 1 });
    expect(sequence(next)).toEqual([back, null, chest, legs, null]);
  });

  it('今天休息只顺延一次，取消后恢复', () => {
    const date = '2026-12-22';
    const next = adjustToday(baseState(), date, { mode: 'delay' });
    expect(routineAt(next, date)).toBeNull();
    expect(routineAt(next, '2026-12-23')).toBe(chest);
    expect(adjustToday(next, date, { mode: 'delay' })).toBe(next);
    expect(routineAt(cancelLeave(next, date), '2026-12-23')).toBe(back);
  });

  it('已记录胸部时可按胸日对齐，不允许清除记录或改到背日', () => {
    const state = baseState();
    state.sessions.push(makeSession(rest));
    expect(adjustToday(state, rest, { mode: 'delay' })).toBe(state);
    expect(adjustToday(state, rest, { mode: 'align', index: 1 })).toBe(state);
    const next = adjustToday(state, rest, { mode: 'align', index: 0 });
    expect(next.sessions).toEqual(state.sessions);
    expect(routineAt(next, '2026-12-27')).toBe(back);
  });
});

function makeSession(date: string, overrides: Partial<Session> = {}): Session {
  const ts = Date.parse(`${date}T12:00:00+08:00`);
  return {
    id: `session-${date}`,
    date,
    routineId: SEED_ROUTINE_IDS.chest,
    name: '胸日 · 推力',
    area: 'chest',
    createdAt: ts,
    updatedAt: ts,
    completedAt: ts,
    exercises: [
      {
        id: `ex-${date}`,
        name: '杠铃卧推',
        area: 'chest',
        targetReps: '8',
        sets: [
          { id: `set-a-${date}`, weight: 60, reps: 8, done: true },
          { id: `set-b-${date}`, weight: 60, reps: 8, done: true },
        ],
      },
    ],
    ...overrides,
  };
}

describe('日期工具', () => {
  it('按本地时区生成 ISO 日期，并正确计算周一起始的周', () => {
    expect(weekdayIndex('2026-12-22')).toBe(1); // Tuesday
    expect(startOfWeek('2026-12-22')).toBe('2026-12-21');
    expect(endOfWeek('2026-12-22')).toBe('2026-12-27');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(isValidISO('2026-02-29')).toBe(false);
    expect(isValidISO('2028-02-29')).toBe(true);
  });

  it('月份网格从周一开始并固定为 42 天', () => {
    const grid = getMonthGrid(2026, 11);
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe('2026-11-30');
    expect(grid[1]).toBe('2026-12-01');
    expect(grid[41]).toBe('2027-01-10');
  });
});

describe('周期、请假与顺延', () => {
  it('默认周期按 胸→背→肩→腿→休 循环', () => {
    const state = baseState();
    expect(routineAt(state, '2026-12-22')).toBe(SEED_ROUTINE_IDS.chest);
    expect(routineAt(state, '2026-12-23')).toBe(SEED_ROUTINE_IDS.back);
    expect(routineAt(state, '2026-12-24')).toBe(SEED_ROUTINE_IDS.shoulders);
    expect(routineAt(state, '2026-12-25')).toBe(SEED_ROUTINE_IDS.legs);
    expect(routineAt(state, '2026-12-26')).toBeNull();
    expect(routineAt(state, '2026-12-27')).toBe(SEED_ROUTINE_IDS.chest);
    expect(routineAt(state, '2026-12-21')).toBeNull();
  });

  it('请假当天不消耗周期位置，后面的训练、休息日整体顺延', () => {
    const state = baseState();
    const withLeave = markLeave(state, '2026-12-23', '出差', 1000);
    expect(withLeave.schedule.leaves['2026-12-23'].reason).toBe('出差');
    expect(routineAt(withLeave, '2026-12-23')).toBeNull();
    expect(routineAt(withLeave, '2026-12-24')).toBe(SEED_ROUTINE_IDS.back);
    expect(routineAt(withLeave, '2026-12-25')).toBe(SEED_ROUTINE_IDS.shoulders);
    expect(routineAt(withLeave, '2026-12-26')).toBe(SEED_ROUTINE_IDS.legs);
    expect(routineAt(withLeave, '2026-12-27')).toBeNull();
    expect(routineAt(withLeave, '2026-12-28')).toBe(SEED_ROUTINE_IDS.chest);
    const restored = cancelLeave(withLeave, '2026-12-23');
    expect(routineAt(restored, '2026-12-24')).toBe(SEED_ROUTINE_IDS.shoulders);
  });

  it('连续两天请假则顺延两天', () => {
    let state = markLeave(baseState(), '2026-12-23', '', 1);
    state = markLeave(state, '2026-12-24', '', 2);
    expect(routineAt(state, '2026-12-25')).toBe(SEED_ROUTINE_IDS.back);
    expect(routineAt(state, '2026-12-26')).toBe(SEED_ROUTINE_IDS.shoulders);
    expect(routineAt(state, '2026-12-27')).toBe(SEED_ROUTINE_IDS.legs);
    expect(routineAt(state, '2026-12-28')).toBeNull();
    expect(routineAt(state, '2026-12-29')).toBe(SEED_ROUTINE_IDS.chest);
  });

  it('单日换课只改当天，不影响之后的周期', () => {
    const state = setDayChoice(baseState(), '2026-12-24', SEED_ROUTINE_IDS.legs);
    expect(routineAt(state, '2026-12-24')).toBe(SEED_ROUTINE_IDS.legs);
    expect(routineAt(state, '2026-12-25')).toBe(SEED_ROUTINE_IDS.legs);
    expect(routineAt(state, '2026-12-26')).toBeNull();
    expect(routineAt(state, '2026-12-27')).toBe(SEED_ROUTINE_IDS.chest);
    const rest = setDayChoice(state, '2026-12-25', null);
    expect(routineAt(rest, '2026-12-25')).toBeNull();
    expect(routineAt(rest, '2026-12-26')).toBeNull();
    expect(routineAt(rest, '2026-12-27')).toBe(SEED_ROUTINE_IDS.chest);
  });

  it('重新起算周期会清理生效日及之后的请假和换课，保留更早的记录', () => {
    let state = baseState();
    state = markLeave(state, '2026-12-20', '', 1); // 早于起算日，仍保留
    state = markLeave(state, '2026-12-23', '', 2);
    state = setDayChoice(state, '2026-12-24', SEED_ROUTINE_IDS.legs);
    state = markLeave(state, '2026-12-25', '', 3);
    const shortened = state.schedule.cycle.slice(0, 2).map((item, index) => ({ ...item, id: `new-${index}` }));
    const next = applyNewCycle(state, shortened, '2026-12-24');
    expect(next.schedule.anchor).toBe('2026-12-24');
    expect(next.schedule.cycle).toHaveLength(2);
    expect(next.schedule.leaves['2026-12-20']).toBeTruthy();
    expect(next.schedule.leaves['2026-12-23']).toBeTruthy();
    expect(next.schedule.leaves['2026-12-25']).toBeUndefined();
    expect(next.schedule.dayChoices['2026-12-24']).toBeUndefined();
    expect(routineAt(next, '2026-12-24')).toBe(SEED_ROUTINE_IDS.chest);
    expect(routineAt(next, '2026-12-25')).toBe(SEED_ROUTINE_IDS.back);
    expect(routineAt(next, '2026-12-26')).toBe(SEED_ROUTINE_IDS.chest);
  });

  it('restartCycle 不会保留生效日及之后的旧事件', () => {
    const state = baseState();
    const s = markLeave(state, '2026-12-23', '', 1);
    const restarted = restartCycle(s.schedule, state.schedule.cycle, '2026-12-22');
    expect(Object.keys(restarted.leaves)).toHaveLength(0);
    expect(restarted.anchor).toBe('2026-12-22');
  });
});

describe('统计与趋势', () => {
  it('一周计划完成数只统计截止今天的到期训练日', () => {
    const state = baseState();
    state.sessions = [
      makeSession('2026-12-22', { area: 'chest' }),
      makeSession('2026-12-23', { area: 'back', name: '背日 · 拉力' }),
    ];
    const summary = weekSummary(state, '2026-12-24'); // Thursday, plans: 22,23,24 due
    expect(summary.plannedDue).toBe(3);
    expect(summary.plannedDone).toBe(2);
    expect(summary.trainedDays).toBe(2);
    expect(summary.sets).toBe(4);
    expect(summary.volume).toBe(1920);
    expect(summary.start).toBe('2026-12-21');
    expect(summary.end).toBe('2026-12-27');
  });

  it('连续节奏：今天未练不提前算失败，漏练未请假会中断', () => {
    const state = baseState();
    state.sessions = [makeSession('2026-12-22')];
    // 23 号是背日，今天（23）还没练，先不扣分；22 号已完成
    expect(rhythmStreak(state, '2026-12-23')).toBe(1);
    state.sessions = [makeSession('2026-12-21'), makeSession('2026-12-22')]; // anchor 外边也无所谓
    // 23 号不练，24 号来看：23 已漏练 -> 中断
    expect(rhythmStreak(state, '2026-12-24')).toBe(0);
  });

  it('体重序列按日期排序并计算滑动均线', () => {
    const state = baseState();
    state.weighIns = [
      { id: 'w4', date: '2026-12-04', weight: 71, createdAt: 4 },
      { id: 'w1', date: '2026-12-01', weight: 74, createdAt: 1 },
      { id: 'w3', date: '2026-12-03', weight: 72, createdAt: 3 },
      { id: 'w2', date: '2026-12-02', weight: 73, createdAt: 2 },
    ];
    const points = weightSeries(state.weighIns, 30, '2026-12-22');
    expect(points.map((point) => point.date)).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
    expect(points.map((point) => point.average)).toEqual([74, 73.5, 73, 72.5]);
    expect(latestWeighIn(state.weighIns)?.date).toBe('2026-12-04');
  });

  it('同一天再次记体重会更新那天而不是新增一条', () => {
    const state = baseState();
    const once = upsertWeighIn(state, '2026-12-22', 72.5, '晨起', 100);
    const twice = upsertWeighIn(once, '2026-12-22', 72.1, '复称', 200);
    expect(twice.weighIns).toHaveLength(1);
    expect(twice.weighIns[0].weight).toBe(72.1);
    expect(twice.weighIns[0].note).toBe('复称');
  });

  it('容量、肌群分布与 1RM 估算只统计已完成组', () => {
    const state = baseState();
    const session = makeSession('2026-12-22');
    session.exercises[0].sets.push({ id: 'skip', weight: 200, reps: 10, done: false });
    state.sessions = [session];
    const totals = trainingTotals(state.sessions, '2026-12-16', '2026-12-22');
    expect(totals.trainingDays).toBe(1);
    expect(totals.sets).toBe(2);
    expect(totals.plannedSets).toBe(3);
    expect(totals.volume).toBe(960);
    const areas = areaDistribution(state.sessions, '2026-12-16', '2026-12-22');
    expect(areas[0].area).toBe('chest');
    expect(areas[0].sets).toBe(2);
    expect(areas[0].percent).toBe(1);
    expect(estimateOneRm(60, 8)).toBeCloseTo(76, 5);
    const lifts = topLifts(state.sessions, '2026-12-16', '2026-12-22');
    expect(lifts[0].name).toBe('杠铃卧推');
    expect(lifts[0].e1rm).toBe(76);
  });

  it('周容量桶按周一到周日聚合', () => {
    const state = baseState();
    state.sessions = [makeSession('2026-12-22'), makeSession('2026-12-27')];
    const buckets = weeklyBuckets(state.sessions, '2026-12-27', 2);
    expect(buckets).toHaveLength(2);
    expect(buckets[1].weekStart).toBe('2026-12-21');
    expect(buckets[1].sets).toBe(4);
    expect(buckets[1].volume).toBe(1920);
    expect(buckets[0].sets).toBe(0);
  });

  it('给 DeepSeek 的摘要只含聚合数字，不含昵称、备注和机密', () => {
    const state = baseState();
    state.settings.name = '私密昵称';
    state.settings.deepseek.apiKey = 'sk-secret-value';
    state.routines[0].note = '只属于自己的训练提示';
    state.sessions = [
      makeSession('2026-12-22', { note: '今天状态很差，这是私密备注' }),
      makeSession('2026-12-18'),
    ];
    state.weighIns = [
      { id: 'w1', date: '2026-12-01', weight: 74, createdAt: 1, note: '晨起空腹私密备注' },
      { id: 'w2', date: '2026-12-22', weight: 72.5, createdAt: 2 },
    ];
    const summary = buildDeepSeekSummary(state, '2026-12-22', 28);
    expect(summary).toContain('2026-11-25 至 2026-12-22');
    expect(summary).toContain('杠铃卧推');
    expect(summary).toContain('72.5 kg');
    expect(summary).not.toContain('私密昵称');
    expect(summary).not.toContain('私密备注');
    expect(summary).not.toContain('只属于自己的训练提示');
    expect(summary).not.toContain('sk-secret-value');
  });
});

describe('本地存档与备份', () => {
  it('导出再导入后保留核心数据', () => {
    let state = baseState();
    state.settings.name = '小明';
    state = upsertWeighIn(state, '2026-12-22', 72.5, '');
    state.sessions = [makeSession('2026-12-22')];
    const text = backupText(state);
    const restored = parseBackup(text);
    expect(restored).not.toBeNull();
    expect(restored?.settings.name).toBe('小明');
    expect(restored?.weighIns).toHaveLength(1);
    expect(restored?.sessions).toHaveLength(1);
    expect(restored?.schedule.cycle).toHaveLength(5);
    expect(restored?.routines).toHaveLength(4);
  });

  it('损坏或结构不对的存档不会进入运行时', () => {
    expect(parseBackup('{bad json')).toBeNull();
    expect(hydrateState({})).toBeNull();
    expect(hydrateState({ routines: [], sessions: [] })).toBeNull();
    expect(parseBackup(JSON.stringify({ routines: [], sessions: [] }))).toBeNull();
  });

  it('导出的备份会去掉 DeepSeek API Key，恢复后需要重新填写', () => {
    const state = baseState();
    state.settings.deepseek.apiKey = 'sk-should-not-be-exported';
    const text = backupText(state);
    expect(text).not.toContain('sk-should-not-be-exported');
    const restored = parseBackup(text);
    expect(restored).not.toBeNull();
    expect(restored?.settings.deepseek.apiKey).toBe('');
    expect(restored?.settings.deepseek.model).toBe('deepseek-chat');
    // 原状态中的 Key 不受导出函数影响
    expect(state.settings.deepseek.apiKey).toBe('sk-should-not-be-exported');
  });

  it('缺少新字段的旧存档会补默认值', () => {
    const state = baseState();
    const raw = JSON.parse(JSON.stringify(state));
    delete raw.aiReports;
    delete raw.settings.deepseek;
    delete raw.schedule.dayChoices;
    const restored = hydrateState(raw);
    expect(restored).not.toBeNull();
    expect(restored?.aiReports).toEqual([]);
    expect(restored?.settings.deepseek.baseUrl).toBe('https://api.deepseek.com');
    expect(restored?.schedule.dayChoices).toEqual({});
  });
});

it('周期天数在新一轮重新从 1 开始，跳过请假日', () => {
  const { schedule } = baseState();
  const next = addDays(schedule.anchor, schedule.cycle.length);
  expect(cycleDayNumber(schedule, next)).toBe(1);
  schedule.leaves[next] = { createdAt: 1 };
  expect(cycleDayNumber(schedule, next)).toBeNull();
  expect(cycleDayNumber(schedule, addDays(next, 1))).toBe(1);
  expect(cycleDayNumber({ ...schedule, cycle: [] }, next)).toBeNull();
});
