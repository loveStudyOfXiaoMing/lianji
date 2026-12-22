import { useId } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { AreaSlice, LiftBest, WeeklyBucket, WeightPoint } from '../lib/stats';
import { numericShortDate, parseISO, shortDate } from '../lib/date';
import { areaStyle } from '../constants';

function smoothLine(points: Array<[number, number]>): string {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
  let path = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return path;
}

export function WeightChart({
  points,
  goalWeight,
}: {
  points: WeightPoint[];
  goalWeight: number | null;
}) {
  const gradientId = useId().replace(/:/g, '');
  if (!points.length) {
    return (
      <div className="chart-empty">
        <div className="chart-empty-lines" aria-hidden="true">
          <span />
          <span />
          <span />
          <i />
        </div>
        <p>还没有体重曲线</p>
        <span>记录一次，就能开始看见趋势。</span>
      </div>
    );
  }
  const width = 360;
  const height = 196;
  const left = 34;
  const right = 12;
  const top = 16;
  const bottom = 30;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const values = points.flatMap((p) => [p.weight, p.average ?? p.weight]);
  if (goalWeight != null) values.push(goalWeight);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max - min < 1) {
    min -= 0.8;
    max += 0.8;
  } else {
    const padding = (max - min) * 0.16;
    min -= padding;
    max += padding;
  }
  const firstTime = parseISO(points[0].date).getTime();
  const lastTime = parseISO(points[points.length - 1].date).getTime();
  const xAt = (date: string) => {
    if (firstTime === lastTime) return left + plotW / 2;
    return left + ((parseISO(date).getTime() - firstTime) / (lastTime - firstTime)) * plotW;
  };
  const yAt = (value: number) => top + ((max - value) / (max - min)) * plotH;
  const coords: Array<[number, number]> = points.map((point) => [xAt(point.date), yAt(point.weight)]);
  const line = smoothLine(coords);
  const areaLine = `${line} L ${coords[coords.length - 1][0]} ${top + plotH} L ${coords[0][0]} ${top + plotH} Z`;
  const avgCoords: Array<[number, number]> = points.map((point) => [xAt(point.date), yAt(point.average ?? point.weight)]);
  const avgLine = smoothLine(avgCoords);
  const ticks = [min + (max - min) * 0.12, (min + max) / 2, max - (max - min) * 0.12];
  const xTickPoints =
    points.length === 1
      ? [points[0]]
      : [points[0], points[Math.floor((points.length - 1) / 2)], points[points.length - 1]];
  return (
    <div className="weight-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`体重趋势，从 ${points[0].weight} 千克到 ${points[points.length - 1].weight} 千克`}>
        <defs>
          <linearGradient id={`area-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#151B16" stopOpacity=".13" />
            <stop offset="100%" stopColor="#151B16" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={left} x2={width - right} y1={yAt(tick)} y2={yAt(tick)} stroke="currentColor" strokeOpacity=".08" strokeDasharray="3 5" />
            <text x={left - 7} y={yAt(tick) + 3.5} textAnchor="end" className="chart-text">{tick.toFixed(1)}</text>
          </g>
        ))}
        {goalWeight != null && (
          <g>
            <line x1={left} x2={width - right} y1={yAt(goalWeight)} y2={yAt(goalWeight)} stroke="#E56A49" strokeOpacity=".75" strokeDasharray="4 5" strokeWidth="1.4" />
            <text x={width - right} y={yAt(goalWeight) - 6} textAnchor="end" className="chart-text chart-goal">目标 {goalWeight}</text>
          </g>
        )}
        <path d={areaLine} fill={`url(#area-${gradientId})`} />
        <path d={avgLine} fill="none" stroke="#4078D6" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="1 0" opacity=".85" />
        <path d={line} fill="none" stroke="#151B16" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map(([x, y], index) => (
          <g key={points[index].date}>
            {index === coords.length - 1 && <circle cx={x} cy={y} r="7" fill="#151B16" fillOpacity=".08" />}
            <circle cx={x} cy={y} r={index === coords.length - 1 ? 4 : 2.8} fill={index === coords.length - 1 ? '#D7F36A' : '#FFFEFA'} stroke="#151B16" strokeWidth="2" />
          </g>
        ))}
        {xTickPoints.map((point) => (
          <text key={point.date} x={xAt(point.date)} y={height - 8} textAnchor={xAt(point.date) > width - 50 ? 'end' : xAt(point.date) < left + 20 ? 'start' : 'middle'} className="chart-text chart-x">
            {numericShortDate(point.date)}
          </text>
        ))}
      </svg>
      <div className="chart-legend">
        <span><i className="legend-line legend-weight" />体重</span>
        <span><i className="legend-line legend-average" />7 次均线</span>
        {goalWeight != null && <span><i className="legend-line legend-goal" />目标</span>}
      </div>
    </div>
  );
}

export function WeightDelta({ delta }: { delta: number | null }) {
  if (delta == null) return <span className="delta delta-flat"><Minus size={13} />暂无对比</span>;
  if (Math.abs(delta) < 0.05) return <span className="delta delta-flat"><Minus size={13} />持平</span>;
  const down = delta < 0;
  return (
    <span className={`delta ${down ? 'delta-down' : 'delta-up'}`}>
      {down ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}
      {down ? '' : '+'}{delta.toFixed(1)} kg
    </span>
  );
}

export function WeeklyBars({
  buckets,
  metric,
}: {
  buckets: WeeklyBucket[];
  metric: 'sets' | 'volume';
}) {
  const values = buckets.map((bucket) => bucket[metric]);
  const max = Math.max(1, ...values);
  return (
    <div className="weekly-bars" role="img" aria-label={`近 ${buckets.length} 周每周${metric === 'sets' ? '完成组数' : '训练容量'}`}>
      {buckets.map((bucket, index) => {
        const value = values[index];
        const height = value > 0 ? Math.max(6, Math.round((value / max) * 100)) : 2;
        return (
          <div className={`bar-col ${index === buckets.length - 1 ? 'is-current' : ''}`} key={bucket.weekStart} title={`${bucket.weekStart} 周：${value}${metric === 'sets' ? ' 组' : ' kg'}`}>
            <span className="bar-value">{value > 0 ? (metric === 'volume' && value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value) : '·'}</span>
            <div className="bar-track">
              <span className="bar-fill" style={{ height: `${height}%` }} />
            </div>
            <span className="bar-label">{bucket.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function MuscleBars({ slices }: { slices: AreaSlice[] }) {
  if (!slices.length) {
    return <p className="section-empty-copy">完成几组训练后，这里会显示你的肌群训练分布。</p>;
  }
  const total = slices.reduce((sum, slice) => sum + slice.sets, 0) || 1;
  return (
    <div className="muscle-bars">
      {slices.map((slice) => (
        <div className="muscle-row" key={slice.area}>
          <span className="muscle-name"><i style={{ background: slice.color }} />{slice.label}</span>
          <div className="muscle-track"><span style={{ width: `${(slice.sets / total) * 100}%`, background: slice.color }} /></div>
          <span className="muscle-value">{slice.sets}<small>组</small></span>
        </div>
      ))}
    </div>
  );
}

export function LiftList({ lifts }: { lifts: LiftBest[] }) {
  if (!lifts.length) {
    return <p className="section-empty-copy">记录带重量的正式组后，会在这里估算你的力量进步。</p>;
  }
  return (
    <div className="lift-list">
      {lifts.map((lift, index) => {
        const style = areaStyle(lift.area);
        return (
          <div className="lift-row" key={`${lift.name}-${index}`}>
            <span className="lift-index">{String(index + 1).padStart(2, '0')}</span>
            <span className="lift-chip" style={{ background: style.soft, color: style.ink }}>{style.short}</span>
            <div className="lift-main">
              <strong>{lift.name}</strong>
              <small>{lift.weight} kg × {lift.reps} · {shortDate(lift.date)}</small>
            </div>
            <div className="lift-number">
              <strong>{lift.e1rm}</strong>
              <small>估算 1RM</small>
            </div>
          </div>
        );
      })}
    </div>
  );
}
