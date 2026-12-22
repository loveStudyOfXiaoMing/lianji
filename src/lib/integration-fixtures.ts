import type { Session } from '../types';

export function makeDoneBenchSession(date: string): Session {
  const ts = Date.parse(`${date}T12:00:00+08:00`);
  return {
    id: `local-${date}`,
    date,
    routineId: 'seed-chest',
    name: '胸日 · 推力',
    area: 'chest',
    source: 'local',
    createdAt: ts,
    updatedAt: ts,
    completedAt: ts,
    exercises: [
      {
        id: `ex-${date}`,
        name: '杠铃卧推',
        area: 'chest',
        sets: [{ id: 's1', weight: 60, reps: 8, done: true }],
      },
    ],
  };
}
