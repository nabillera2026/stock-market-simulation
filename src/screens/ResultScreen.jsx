import { useEffect, useMemo } from 'react';
import { STOCKS, STOCK_IDS } from '../data/stocks.js';
import { buildReaction } from '../engine/reaction.js';
import { earnedAchievements, newAchievements, ACHIEVEMENT_MAP } from '../engine/achievements.js';
import { won, changeInfo, signedPct } from '../format.js';
import { returnRate } from '../engine/game.js';
import { getPrediction, makePredictionHit, roundWinners } from '../fun/predict.js';
import { play } from '../fun/sound.js';
import LineChart from '../components/LineChart.jsx';
import Reaction, { useCountUp } from '../components/Reaction.jsx';

const fmt = (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}%`;
const nameOf = (id) => STOCKS.find((s) => s.id === id)?.name ?? id;

/**
 * onNext가 없으면(수업 모드) 버튼 대신 waitingText를 보여 준다.
 * predictScope: 예측 퀴즈를 저장한 이름 (없으면 예측 결과를 보여 주지 않음)
 */
export default function ResultScreen({ state, market, onNext = null, waitingText = '', rankText = null, predictScope = null }) {
  const round = market.rounds[state.roundIndex];
  const h = state.history[state.history.length - 1];
  const change = changeInfo(h.before.total, h.end.total);
  const total = signedPct(returnRate(h.end.total, state.startMoney));
  const isLast = state.roundIndex === market.rounds.length - 1;
  const reaction = buildReaction(state.history, market, round, STOCK_IDS);
  const shown = useCountUp(h.before.total, h.end.total);

  const { changes, winners } = useMemo(() => roundWinners(market, round, STOCK_IDS), [market, round]);
  const prediction = getPrediction(predictScope, round.id);
  const predictionHit = prediction ? winners.includes(prediction) : null;
  const fresh = useMemo(() => {
    const earned = earnedAchievements(state.history, market, STOCK_IDS, state.startMoney, makePredictionHit(predictScope, market, STOCK_IDS));
    return newAchievements(earned, state.roundIndex);
  }, [state, market, predictScope]);

  // 내가 가진 종목 중 가장 많이 오른 것 👑, 가장 많이 떨어진 것 💔
  const heldIds = STOCK_IDS.filter((id) => h.afterTrade.holdings[id] > 0);
  const bestHeld = heldIds.length ? heldIds.reduce((a, b) => (changes[b] > changes[a] ? b : a)) : null;
  const worstHeld = heldIds.length ? heldIds.reduce((a, b) => (changes[b] < changes[a] ? b : a)) : null;
  const crown = bestHeld && changes[bestHeld] > 0 ? bestHeld : null;
  const broken = worstHeld && changes[worstHeld] < 0 ? worstHeld : null;

  // 리액션 소리 → 예측 결과 소리 → 업적 소리 순서로
  useEffect(() => {
    play(reaction.main.kind);
    const timers = [];
    if (predictionHit !== null) timers.push(setTimeout(() => play(predictionHit ? 'achieve' : 'wrong'), 900));
    if (fresh.length) timers.push(setTimeout(() => play('achieve'), 1600));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.roundIndex]);

  return (
    <section className="screen">
      <h2>
        {round.id}라운드 결과 <span className="muted">({round.period})</span>
      </h2>

      <Reaction key={state.roundIndex} reaction={reaction} />

      {predictionHit !== null && (
        <div className={`predict-result ${predictionHit ? 'hit' : 'miss'}`}>
          {predictionHit ? (
            <>
              <b>🎯 예측 적중!</b> {nameOf(prediction)}이(가) {fmt(changes[prediction])}로 가장 많이 올랐어요.
            </>
          ) : (
            <>
              <b>😅 아깝다!</b> 정답은 {winners.map(nameOf).join(', ')} ({fmt(changes[winners[0]])}). 내 예측 {nameOf(prediction)}은(는){' '}
              {fmt(changes[prediction])}.
            </>
          )}
        </div>
      )}

      {fresh.length > 0 && (
        <div className="achieve-toasts">
          {fresh.map((id, i) => (
            <div key={id} className="achieve-toast" style={{ animationDelay: `${0.9 + i * 0.3}s` }}>
              <span className="achieve-icon">{ACHIEVEMENT_MAP[id].icon}</span>
              <div>
                <small>업적 달성!</small>
                <b>{ACHIEVEMENT_MAP[id].name}</b>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card total-card">
        <div className="muted small">라운드 말 총자산</div>
        <div className="big-number">{won(shown)}</div>
        <div>
          이번 라운드 <span className={change.cls}>{change.text}</span> · 누적 <span className={total.cls}>{total.text}</span>
        </div>
        <div className="muted small">시장 평균(8종목을 똑같이 샀다면) {fmt(reaction.marketPct)}</div>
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
              <li key={s.id} className={s.id === crown ? 'mark-crown' : s.id === broken ? 'mark-broken' : ''}>
                {s.id === crown && <div className="held-mark">👑 내 종목 중 최고</div>}
                {s.id === broken && <div className="held-mark">💔 내 종목 중 최저</div>}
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
