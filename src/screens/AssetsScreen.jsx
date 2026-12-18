import { STOCKS } from '../data/stocks.js';
import { currentSnapshot, returnRate, DEPOSIT_KEY } from '../engine/game.js';
import { won, signedPct } from '../format.js';

export function WeightBars({ snap }) {
  const rows = [
    { key: DEPOSIT_KEY, name: '예금 (보통+정기)', value: snap.depositTotal },
    ...STOCKS.filter((s) => snap.holdings[s.id] > 0).map((s) => ({ key: s.id, name: s.name, value: snap.stockValues[s.id] })),
  ];
  return (
    <ul className="weight-list">
      {rows.map((r) => {
        const w = (snap.weights[r.key] ?? 0) * 100;
        return (
          <li key={r.key}>
            <div className="weight-head">
              <span>{r.name}</span>
              <span>
                {won(r.value)} · {w.toFixed(1)}%
              </span>
            </div>
            <div className="bar">
              <div className={`bar-fill ${r.key === DEPOSIT_KEY ? 'deposit' : ''}`} style={{ width: `${w}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function AssetsScreen({ state, market, rankText = null }) {
  const snap = currentSnapshot(state, market);
  const rate = signedPct(returnRate(snap.total, state.startMoney));
  const maxWeight = Math.max(...Object.values(snap.weights));
  return (
    <section className="screen">
      <h2>내 자산</h2>
      <div className="card total-card">
        <div className="muted small">총자산</div>
        <div className="big-number">{won(snap.total)}</div>
        <div className={rate.cls}>수익률 {rate.text}</div>
        {rankText && <div className="rank-line">{rankText}</div>}
      </div>
      <div className="card">
        <h3>자산 구성</h3>
        {maxWeight >= 0.7 && <p className="warn">🥚 달걀이 한 바구니에! 한 자산이 70% 이상이에요.</p>}
        <WeightBars snap={snap} />
      </div>
      <div className="card">
        <h3>예금</h3>
        <p>보통예금 {won(snap.cash)}</p>
        {snap.deposits.length === 0 ? (
          <p className="muted small">가입한 정기예금이 없습니다.</p>
        ) : (
          snap.deposits.map((d) => (
            <p key={d.id}>
              정기예금 {won(d.principal)} · 연 {(d.termBp / 100).toFixed(1)}% · {d.maturityRound + 1}라운드 끝 만기
            </p>
          ))
        )}
      </div>
    </section>
  );
}
