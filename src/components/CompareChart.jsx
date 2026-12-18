/**
 * 두 자산 흐름을 겹쳐 그리는 꺾은선 차트.
 * series: [{ label, values, color, dashed }]  — 모든 values의 길이가 같아야 한다.
 * xLabels: 아래쪽 눈금 글자 (values와 같은 길이)
 */
export default function CompareChart({ series, xLabels, height = 170 }) {
  const width = 320;
  const pad = { top: 12, right: 10, bottom: 22, left: 10 };
  const all = series.flatMap((s) => s.values);
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const n = series[0].values.length;
  const x = (i) => pad.left + (i / (n - 1)) * (width - pad.left - pad.right);
  const y = (v) => pad.top + (1 - (v - min) / span) * (height - pad.top - pad.bottom);

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="chart" role="img" aria-label="자산 비교 차트">
        {series.map((s) => (
          <polyline
            key={s.label}
            points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
            fill="none"
            stroke={s.color}
            strokeWidth="3"
            strokeDasharray={s.dashed ? '6 5' : undefined}
          />
        ))}
        {xLabels.map((l, i) => (
          <text key={l} x={x(i)} y={height - 6} className="chart-label" textAnchor="middle">
            {l}
          </text>
        ))}
      </svg>
      <div className="legend">
        {series.map((s) => (
          <span key={s.label}>
            <i style={{ background: s.color }} /> {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}
