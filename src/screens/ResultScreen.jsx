import { STOCKS, STOCK_IDS } from '../data/stocks.js';
import { buildReaction } from '../engine/reaction.js';
import { won, changeInfo, signedPct } from '../format.js';
import { returnRate } from '../engine/game.js';
import LineChart from '../components/LineChart.jsx';
import Reaction, { useCountUp } from '../components/Reaction.jsx';

/** onNext가 없으면(수업 모드) 버튼 대신 waitingText를 보여 준다. */
export default function ResultScreen({ state, market, onNext = null, waitingText = '', rankText = null }) {
  const round = market.rounds[state.roundIndex];
  const h = state.history[state.history.length - 1];
  const change = changeInfo(h.before.total, h.end.total);
  const total = signedPct(returnRate(h.end.total, state.startMoney));
  const isLast = state.roundIndex === market.rounds.length - 1;
  const reaction = buildReaction(state.history, market, round, STOCK_IDS);
  const shown = useCountUp(h.before.total, h.end.total);

  return (
    <section className="screen">
      <h2>
        {round.id}라운드 결과 <span className="muted">({round.period})</span>
      </h2>

      <Reaction key={state.roundIndex} reaction={reaction} />

      <div className="card total-card">
        <div className="muted small">라운드 말 총자산</div>
        <div className="big-number">{won(shown)}</div>
        <div>
          이번 라운드 <span className={change.cls}>{change.text}</span> · 누적 <span className={total.cls}>{total.text}</span>
        </div>
        <div className="muted small">
          시장 평균(8종목을 똑같이 샀다면) {reaction.marketPct >= 0 ? '+' : '−'}
          {Math.abs(reaction.marketPct).toFixed(1)}%
        </div>
        {rankText && <div className="rank-line">🏅 {rankText}</div>}
      </div>

      <div className="card">
        <h3>이 기간에 있었던 일</h3>
        <ul>
          {round.recap.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h3>종목별 움직임</h3>
        <ul className="result-list">
          {STOCKS.map((s) => {
            const from = market.prices[s.id][round.tradeIdx];
            const to = market.prices[s.id][round.evalIdx];
            const c = changeInfo(from, to);
            const held = h.afterTrade.holdings[s.id];
            return (
              <li key={s.id}>
                <div className="weight-head">
                  <span>
                    {s.name} {held > 0 && <span className="badge-mini">보유 {held}주</span>}
                  </span>
                  <span>
                    {won(to)} <span className={c.cls}>{c.text}</span>
                  </span>
                </div>
                <LineChart
                  values={market.prices[s.id].slice(0, round.evalIdx + 1)}
                  labels={market.months.slice(0, round.evalIdx + 1)}
                  highlightFrom={round.tradeIdx}
                  height={90}
                />
              </li>
            );
          })}
        </ul>
      </div>

      <div className="card">
        <h3>예금</h3>
        <p>보통예금 이자 +{won(h.savingsInterest)}</p>
        {h.tradeEvents
          .filter((e) => e.type === 'cancel')
          .map((e, i) => (
            <p key={`c${i}`}>
              정기예금 중도 해지 {won(e.principal)} · 이자 +{won(e.interest)}
            </p>
          ))}
        {h.matured.map((m, i) => (
          <p key={`m${i}`}>
            🎉 정기예금 만기 {won(m.principal)} · 이자 +{won(m.interest)} → 보통예금으로 입금
          </p>
        ))}
      </div>

      {onNext ? (
        <button className="btn primary big" onClick={onNext}>
          {isLast ? '최종 결과 보기' : '다음 라운드'}
        </button>
      ) : (
        <p className="waiting-note">{waitingText}</p>
      )}
    </section>
  );
}
