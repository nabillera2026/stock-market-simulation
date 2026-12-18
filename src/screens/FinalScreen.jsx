import { useEffect, useMemo, useState } from 'react';
import { STOCKS, STOCK_IDS } from '../data/stocks.js';
import { ACHIEVEMENTS, earnedAchievements } from '../engine/achievements.js';
import { makePredictionHit } from '../fun/predict.js';
import { play } from '../fun/sound.js';
import { useCountUp } from '../components/Reaction.jsx';
import { won, signedPct, changeInfo } from '../format.js';
import { computeScore, simulateFirstInvestment, BADGES } from '../engine/score.js';
import Donut from '../components/Donut.jsx';
import CompareChart from '../components/CompareChart.jsx';
import { Term } from '../components/Term.jsx';

const ACTION_LABEL = { trade: '매매', hold: '그대로 두기', none: '미제출' };

function ScoreRow({ label, score, max, desc }) {
  return (
    <li className="score-row">
      <div className="weight-head">
        <span>{label}</span>
        <b>
          {score.toFixed(1)} <span className="muted small">/ {max}</span>
        </b>
      </div>
      <div className="bar">
        <div className="bar-fill" style={{ width: `${(score / max) * 100}%` }} />
      </div>
      <div className="muted small">{desc}</div>
    </li>
  );
}

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function FinalScreen({ state, market, onRestart = null, rankText = null, predictScope = null }) {
  const [revealed, setRevealed] = useState(false);
  const last = state.history[state.history.length - 1].end;

  // 두구두구: 이 게임에서 처음 볼 때만 1.8초 동안 긴장감을 준다
  const drumKey = `sms-drum:${predictScope ?? 'x'}:${state.history.length}:${last.total}`;
  const [stage, setStage] = useState(() => (reduceMotion() || sessionStorage.getItem(drumKey) ? 'done' : 'drum'));
  useEffect(() => {
    if (stage !== 'drum') return undefined;
    play('drum');
    const t = setTimeout(() => {
      sessionStorage.setItem(drumKey, '1');
      setStage('done');
      play('fanfare');
    }, 1800);
    return () => clearTimeout(t);
  }, [stage, drumKey]);
  const shownTotal = useCountUp(state.startMoney, last.total, stage === 'done' ? 1400 : 1e9);

  const earned = useMemo(
    () => earnedAchievements(state.history, market, STOCK_IDS, state.startMoney, makePredictionHit(predictScope, market, STOCK_IDS)),
    [state, market, predictScope]
  );
  const earnedCount = Object.keys(earned).length;

  const flipAll = () => {
    setRevealed(true);
    STOCKS.forEach((_, i) => setTimeout(() => play('flip'), i * 120));
  };
  const score = useMemo(() => computeScore(state.history, state.startMoney), [state]);
  const first = useMemo(
    () => simulateFirstInvestment(state.history, market, STOCK_IDS, state.startMoney),
    [state, market]
  );
  const rate = signedPct(score.returnPct);
  const firstRate = signedPct(first.returnPct);
  const firstIdx = market.rounds[0].tradeIdx;
  const lastIdx = market.rounds[market.rounds.length - 1].evalIdx;
  const diff = last.total - first.finalTotal;

  if (stage === 'drum') {
    return (
      <section className="screen">
        <button type="button" className="drumroll" onClick={() => setStage('done')} aria-label="최종 결과 바로 보기">
          <div className="drum-emoji">🥁</div>
          <div className="drum-text">두구두구두구…</div>
          <div className="muted small">6라운드의 결과는?</div>
        </button>
      </section>
    );
  }

  return (
    <section className="screen">
      <h2>최종 결과</h2>
      <div className="card total-card final-reveal">
        <div className="muted small">최종 자산 (시작 {won(state.startMoney)})</div>
        <div className="big-number">{won(shownTotal)}</div>
        <div className={`rate-pill ${rate.cls}`}>
          <Term name="수익률" /> {rate.text}
        </div>
        {rankText && <div className="rank-line">🏅 {rankText}</div>}
      </div>

      <div className="card">
        <div className="score-total">
          <span>내 점수</span>
          <b>
            {score.total.toFixed(1)}
            <span className="muted"> / 100</span>
          </b>
        </div>
        <ul className="score-list">
          <ScoreRow
            label={<Term name="수익성">수익률</Term>}
            score={score.scores.return}
            max={50}
            desc={`최종 수익률 ${rate.text} (+30% 이상이면 만점, −30% 이하면 0점)`}
          />
          <ScoreRow
            label={<Term name="분산투자" />}
            score={score.scores.diversification}
            max={30}
            desc={`매매 직후 평균 ${score.nAvg.toFixed(2)}곳에 나눠 투자 (4곳에 똑같이 나누면 만점, 예금은 합쳐서 1곳)`}
          />
          <ScoreRow
            label={<Term name="안전성">안정성</Term>}
            score={score.scores.stability}
            max={20}
            desc={
              score.mdd > 0 ? (
                <>
                  <Term name="최대 낙폭" /> {score.mdd.toFixed(1)}% (이전 최고점 대비, 30% 이상이면 0점)
                </>
              ) : (
                '자산이 이전 최고점 아래로 떨어진 적이 없어요'
              )
            }
          />
        </ul>
      </div>

      <div className="card">
        <h3>투자 성향 배지</h3>
        {score.badges.length === 0 ? (
          <p className="muted">이번에는 받은 배지가 없어요.</p>
        ) : (
          <ul className="badge-list">
            {score.badges.map((id, i) => (
              <li key={id} className="badge badge-pop" style={{ animationDelay: `${i * 0.25}s` }}>
                <span className="badge-icon">{BADGES[id].icon}</span>
                <div>
                  <b>{BADGES[id].name}</b>
                  <div className="small">{BADGES[id].rule}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">
          그대로 두기 {score.holdCount}번 · 한 종목 70% 이상 {score.boldRounds}번 · 예금 평균 비중{' '}
          {(score.depositAvg * 100).toFixed(1)}%
        </p>
      </div>

      <div className="card">
        <h3>
          업적 모음 <span className="muted small">{ACHIEVEMENTS.length}개 중 {earnedCount}개</span>
        </h3>
        <div className="bar">
          <div className="bar-fill achieve-fill" style={{ width: `${(earnedCount / ACHIEVEMENTS.length) * 100}%` }} />
        </div>
        <ul className="achieve-grid">
          {ACHIEVEMENTS.map((a) => {
            const got = a.id in earned;
            return (
              <li key={a.id} className={got ? 'got' : 'locked'}>
                <span className="achieve-icon">{got ? a.icon : '🔒'}</span>
                <b>{a.name}</b>
                <small>{got ? `${earned[a.id] + 1}라운드 달성` : a.rule}</small>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="card">
        <h3>{first.boughtStock ? '첫 투자를 끝까지 유지했다면?' : '처음부터 예금만 했다면?'}</h3>
        <p className="small muted">
          {first.boughtStock
            ? '처음 참여한 라운드에 고른 대로 끝까지 아무것도 바꾸지 않았을 때와 비교합니다.'
            : '처음 참여한 라운드에 주식을 사지 않았으니, 끝까지 예금만 했을 때와 비교합니다.'}
        </p>
        <div className="compare-row">
          <div>
            <div className="muted small">실제 내 결과</div>
            <b>{won(last.total)}</b>
            <div className={rate.cls}>{rate.text}</div>
          </div>
          <div>
            <div className="muted small">{first.boughtStock ? '첫 투자 유지' : '예금만'}</div>
            <b>{won(first.finalTotal)}</b>
            <div className={firstRate.cls}>{firstRate.text}</div>
          </div>
        </div>
        <CompareChart
          series={[
            { label: '실제 내 결과', values: score.series, color: 'var(--navy)' },
            { label: first.boughtStock ? '첫 투자 유지' : '예금만', values: [state.startMoney, ...first.totals], color: '#e0a100', dashed: true },
          ]}
          xLabels={['시작', ...state.history.map((h) => String(h.roundIndex + 1))]}
        />
        <p className="small center">
          {diff > 0 && `중간에 바꾼 선택 덕분에 ${won(diff)} 더 벌었어요.`}
          {diff < 0 && `처음 선택을 유지했다면 ${won(-diff)} 더 많았을 거예요.`}
          {diff === 0 && '두 결과가 같아요.'}
        </p>
      </div>

      <div className="card">
        <h3>기업 공개</h3>
        <div className={`flip-grid ${revealed ? 'revealed' : ''}`}>
          {STOCKS.map((s, i) => {
            const c = changeInfo(market.prices[s.id][firstIdx], market.prices[s.id][lastIdx]);
            return (
              <div key={s.id} className="flip-card" style={{ '--delay': `${i * 0.12}s` }}>
                <div className="flip-inner">
                  <div className="flip-face flip-front">
                    <span className="flip-q">?</span>
                    <span>{s.name}</span>
                  </div>
                  <div className="flip-face flip-back">
                    <small>{s.name}</small>
                    <b>{s.realName}</b>
                    <span className={c.cls}>{c.text}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {!revealed ? (
          <button className="btn primary big" onClick={flipAll}>
            어떤 기업이었을까? 카드 뒤집기
          </button>
        ) : (
          <p className="muted small center">
            전체 기간(2019.12 → 2022.12) 주가 변화{market.isFake ? ' · 가짜 데이터 기준' : ''}
          </p>
        )}
      </div>

      <div className="card">
        <h3>라운드별 기록</h3>
        <table className="history-table">
          <thead>
            <tr>
              <th>라운드</th>
              <th>선택</th>
              <th>라운드 말 자산</th>
              <th>변화</th>
            </tr>
          </thead>
          <tbody>
            {state.history.map((h) => {
              const c = changeInfo(h.before.total, h.end.total);
              return (
                <tr key={h.roundIndex}>
                  <td>
                    {h.roundIndex + 1}
                    <div className="muted small">{market.rounds[h.roundIndex].period}</div>
                  </td>
                  <td>{ACTION_LABEL[h.action]}</td>
                  <td>{won(h.end.total)}</td>
                  <td className={c.cls}>{c.text}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>마지막 자산 구성</h3>
        <Donut snap={last} />
      </div>

      <p className="disclaimer">과거의 결과는 미래 수익을 보장하지 않습니다. 이 게임은 특정 종목을 추천하지 않습니다.</p>

      {onRestart && (
        <button className="btn ghost big" onClick={onRestart}>
          처음부터 다시 하기
        </button>
      )}
    </section>
  );
}
