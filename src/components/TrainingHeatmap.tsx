import { useMemo } from 'react';
import { addDays, startOfWeek, weekdayIndex } from '../lib/date';
import { doneSetCount, hasDoneSets } from '../lib/session';
import type { AppState } from '../types';
import { planFor } from '../lib/stats';
import { areaStyle } from '../constants';

export function TrainingHeatmap({ state, today }: { state: AppState; today: string }) {
  const cells = useMemo(() => {
    const currentWeek = startOfWeek(today);
    const firstWeek = addDays(currentWeek, -7 * 11);
    return Array.from({ length: 12 }, (_, weekIndex) => {
      const weekStart = addDays(firstWeek, weekIndex * 7);
      return Array.from({ length: 7 }, (_, dayIndex) => {
        const date = addDays(weekStart, dayIndex);
        const sessions = state.sessions.filter((session) => session.date === date && hasDoneSets(session));
        const sets = sessions.reduce((sum, session) => sum + doneSetCount(session), 0);
        const plan = planFor(state, date);
        const planName =
          plan?.kind === 'routine'
            ? state.routines.find((routine) => routine.id === plan.routineId)?.name
            : plan?.kind === 'rest'
              ? '休息日'
              : '';
        return {
          date,
          sets,
          future: date > today,
          isToday: date === today,
          level: sets === 0 ? 0 : sets < 5 ? 1 : sets < 10 ? 2 : sets < 16 ? 3 : 4,
          label:
            sets > 0
              ? `${date} 已练 ${sets} 组`
              : state.schedule.leaves[date]
                ? `${date} 请假`
                : `${date} ${planName || '暂无安排'}`,
          color: sets > 0 && sessions[0] ? areaStyle(sessions[0].area).color : undefined,
        };
      });
    });
  }, [state, today]);

  return (
    <div className="heatmap-wrap">
      <div className="heatmap-weekdays" aria-hidden="true">
        <span>一</span>
        <span />
        <span>三</span>
        <span />
        <span>五</span>
        <span />
        <span>日</span>
      </div>
      <div className="heatmap" role="img" aria-label="最近 12 周训练热力图">
        {cells.map((week, weekIndex) => (
          <div className="heatmap-col" key={weekIndex}>
            {week.map((cell) => (
              <span
                key={cell.date}
                className={`heatmap-cell level-${cell.level} ${cell.future ? 'is-future' : ''} ${cell.isToday ? 'is-today' : ''}`}
                style={cell.sets > 0 && cell.color ? { background: cell.color, opacity: 0.42 + cell.level * 0.145 } : undefined}
                title={cell.label}
                aria-label={cell.label}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="heatmap-legend" aria-hidden="true">
        <span>颜色 = 部位</span>
        <span>深浅 = 完成组数 · 少 → 多</span>
      </div>
    </div>
  );
}
