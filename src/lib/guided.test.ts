import { describe, expect, it } from 'vitest';
import type { Session } from '../types';
import { locateCurrentSet, restSecondsFor } from './guided';
import { doneSetCount, hasDoneSets, isSessionComplete, recordWarmup, sessionVolume, totalSetCount, withSetUpdated } from './session';
import { backupText, parseBackup } from './storage';
import { createInitialState } from './seed';

it('热身组可重复保存、编辑、备份和移除，不改变正式组进度和容量', () => {
  const base = sessionFixture();
  const first = recordWarmup(base, 'ex-a', 20, 12, 10);
  const second = recordWarmup(first, 'ex-a', 40, 6, 20);
  expect(hasDoneSets(second)).toBe(true);
  expect(totalSetCount(second)).toBe(3);
  expect(doneSetCount(second)).toBe(0);
  expect(sessionVolume(second)).toBe(0);
  expect(locateCurrentSet(second)?.set).toEqual(base.exercises[0].sets[0]);
  const id = second.exercises[0].warmups![0].id;
  const edited = withSetUpdated(second, 'ex-a', id, { weight: 25 });
  const restored = parseBackup(backupText({ ...createInitialState(), sessions: [edited] }))!.sessions[0];
  expect(restored.exercises[0].warmups?.map(set => set.weight)).toEqual([25, 40]);
  expect(withSetUpdated(restored, 'ex-a', id, {done:false}).exercises[0].warmups).toHaveLength(1);
});

function sessionFixture(): Session {
  const ts = Date.parse('2026-12-22T19:00:00+08:00');
  return {
    id: 'guided-test',
    date: '2026-12-22',
    routineId: 'seed-chest',
    name: '胸日 · 推力',
    area: 'chest',
    createdAt: ts,
    updatedAt: ts,
    completedAt: null,
    exercises: [
      {
        id: 'ex-a',
        name: '杠铃卧推',
        area: 'chest',
        restSec: 150,
        sets: [
          { id: 'a1', weight: 60, reps: 8, done: false },
          { id: 'a2', weight: 60, reps: 8, done: false },
        ],
      },
      {
        id: 'ex-b',
        name: '双杠臂屈伸',
        area: 'chest',
        sets: [{ id: 'b1', weight: null, reps: 10, done: false }],
      },
    ],
  };
}

describe('开始训练引导流程', () => {
  it('从第一个动作的第一组开始', () => {
    const session = sessionFixture();
    const pending = locateCurrentSet(session);
    expect(pending?.exercise.name).toBe('杠铃卧推');
    expect(pending?.set.id).toBe('a1');
    expect(pending?.exerciseIndex).toBe(0);
    expect(pending?.setIndex).toBe(0);
    expect(pending?.flatIndex).toBe(0);
    expect(pending?.totalSets).toBe(3);
  });

  it('结束一组后，下一组指向同一动作的下一组', () => {
    const afterFirst = withSetUpdated(sessionFixture(), 'ex-a', 'a1', { done: true }, 1000);
    expect(locateCurrentSet(afterFirst)?.set.id).toBe('a2');
    expect(locateCurrentSet(afterFirst)?.setIndex).toBe(1);
  });

  it('完成一个动作后，自动跳到下一个动作的第一组', () => {
    let session = sessionFixture();
    session = withSetUpdated(session, 'ex-a', 'a1', { done: true }, 1000);
    session = withSetUpdated(session, 'ex-a', 'a2', { done: true }, 2000);
    const pending = locateCurrentSet(session);
    expect(pending?.exercise.name).toBe('双杠臂屈伸');
    expect(pending?.set.id).toBe('b1');
    expect(pending?.flatIndex).toBe(2);
  });

  it('最后结束时 session 标记完成，没有下一组', () => {
    let session = sessionFixture();
    session = withSetUpdated(session, 'ex-a', 'a1', { done: true }, 1000);
    session = withSetUpdated(session, 'ex-a', 'a2', { done: true }, 2000);
    session = withSetUpdated(session, 'ex-b', 'b1', { done: true }, 3000);
    expect(isSessionComplete(session)).toBe(true);
    expect(locateCurrentSet(session)).toBeNull();
    expect(session.completedAt).toBe(3000);
  });

  it('取消一组完成状态后会回到那一组', () => {
    let session = withSetUpdated(sessionFixture(), 'ex-a', 'a1', { done: true }, 1000);
    session = withSetUpdated(session, 'ex-a', 'a1', { done: false, completedAt: undefined }, 2000);
    expect(locateCurrentSet(session)?.set.id).toBe('a1');
  });

  it('组间休息使用动作自己的设置，并限制在合理范围', () => {
    expect(restSecondsFor({ restSec: 150 }, 90)).toBe(150);
    expect(restSecondsFor({ restSec: undefined }, 120)).toBe(120);
    expect(restSecondsFor(undefined, undefined)).toBe(90);
    expect(restSecondsFor({ restSec: 1 }, 0)).toBe(15);
    expect(restSecondsFor({ restSec: 9999 }, 0)).toBe(900);
    expect(restSecondsFor({ restSec: 0 }, 75)).toBe(75);
  });
});
