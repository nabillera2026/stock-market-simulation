import { STOCKS } from '../data/stocks.js';
import { DEPOSIT_KEY } from '../engine/game.js';
import { won } from '../format.js';
import { Term } from './Term.jsx';

// 자산별 색. 상승(빨강)·하락(파랑)과 헷갈리지 않는 색을 쓴다.
export const ASSET_COLORS = {
  [DEPOSIT_KEY]: '#9aa3c2',
  A: '#1f2a5a',
  B: '#14a38b',
  C: '#8e5bd6',
  D: '#f08c2e',
  E: '#2e9e4f',
  F: '#d6467e',
  G: '#6b7a1f',
  H: '#a0672b',
};

/** 자산 구성 도넛 차트 + 목록. snap은 게임 엔진의 snapshot 결과. */
export default function Donut({ snap }) {
  const rows = [
    { key: DEPOSIT_KEY, name: '예금 (보통+정기)', value: snap.depositTotal },
    ...STOCKS.filter((s) => snap.holdings[s.id] > 0).map((s) => ({ key: s.id, name: s.name, value: snap.stockValues[s.id] })),
  ]
    .map((r) => ({ ...r, weight: snap.weights[r.key] ?? 0 }))
    .filter((r) => r.weight > 0);

  const size = 160;
  const stroke = 26;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const heavy = rows.find((row) => row.weight >= 0.7);

  return (
    <div>
      {heavy && (
        <p className="egg-warn">
          🥚 달걀이 한 바구니에! <b>{heavy.name}</b> 비중이 {(heavy.weight * 100).toFixed(1)}%예요. <Term name="분산투자" />를 생각해 보세요.
        </p>
      )}
      <div className="donut-wrap">
        <svg viewBox={`0 0 ${size} ${size}`} className="donut" role="img" aria-label="자산 구성 도넛 차트">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eceef3" strokeWidth={stroke} />
          {rows.map((row) => {
            const len = row.weight * c;
            const seg = (
              <circle
                key={row.key}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={ASSET_COLORS[row.key]}
                strokeWidth={stroke}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                className="donut-seg"
              />
            );
            offset += len;
            return seg;
          })}
          <text x="50%" y="46%" textAnchor="middle" className="donut-center-sub">
            총자산
          </text>
          <text x="50%" y="60%" textAnchor="middle" className="donut-center">
            {(snap.total / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}만
          </text>
        </svg>
        <ul className="donut-legend">
          {rows.map((row) => (
            <li key={row.key}>
              <i style={{ background: ASSET_COLORS[row.key] }} />
              <span className="legend-name">{row.name}</span>
              <span className="legend-val">
                {(row.weight * 100).toFixed(1)}%<small>{won(row.value)}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
