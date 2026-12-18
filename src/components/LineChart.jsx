import { monthLabel } from '../format.js';

/**
 * 간단한 꺾은선 차트.
 * values: 숫자 배열, labels: 같은 길이의 'YYYY-MM' 배열
 * highlightFrom: 이 인덱스부터 선을 굵게(이번 라운드 구간) 표시
 */
export default function LineChart({ values, labels, highlightFrom = null, height = 140 }) {
  if (!values || values.length < 2) return null;
  const width = 320;
  const pad = { top: 10, right: 8, bottom: 22, left: 8 };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i) => pad.left + (i / (values.length - 1)) * (width - pad.left - pad.right);
  const y = (v) => pad.top + (1 - (v - min) / span) * (height - pad.top - pad.bottom);
  const points = values.map((v, i) => `${x(i)},${y(v)}`);
  const rising = values[values.length - 1] >= values[highlightFrom ?? 0];
  const color = rising ? 'var(--up)' : 'var(--down)';

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="chart" role="img" aria-label="주가 차트">
      <polyline points={points.join(' ')} fill="none" stroke="var(--line)" strokeWidth="2" />
      {highlightFrom !== null && (
        <polyline
          points={points.slice(highlightFrom).join(' ')}
          fill="none"
          stroke={color}
          strokeWidth="3"
          className="chart-draw"
        />
      )}
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r="4" fill={highlightFrom !== null ? color : 'var(--navy)'} />
      <text x={pad.left} y={height - 6} className="chart-label">
        {monthLabel(labels[0])}
      </text>
      <text x={width - pad.right} y={height - 6} className="chart-label" textAnchor="end">
        {monthLabel(labels[labels.length - 1])}
      </text>
    </svg>
  );
}
