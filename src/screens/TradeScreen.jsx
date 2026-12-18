import { useMemo, useState } from 'react';
import { STOCKS } from '../data/stocks.js';
import { evaluateOrder, emptyOrder, isEmptyOrder, tradePrice } from '../engine/game.js';
import { won, changeInfo } from '../format.js';
import LineChart from '../components/LineChart.jsx';
import { Term } from '../components/Term.jsx';

const DEPOSIT_STEPS = [1_000_000, 5_000_000];

/**
 * initialOrder: 이미 낸 주문을 고칠 때 처음 값 (수업 모드)
 * busy: 전송 중이면 버튼을 잠근다 (중복 클릭 방지)
 */
export default function TradeScreen({ state, market, onSubmit, onHold, initialOrder = null, busy = false }) {
  const [order, setOrder] = useState(() => ({ ...emptyOrder(), ...(initialOrder ?? {}) }));
  const [openChart, setOpenChart] = useState(null);
  const round = market.rounds[state.roundIndex];
  const isLastRound = state.roundIndex === market.rounds.length - 1;
  const preview = useMemo(() => evaluateOrder(state, order, market), [state, order, market]);

  if (state.phase === 'submitted') {
    return (
      <section className="screen">
        <div className="notice">
          <p className="big-text">✅ {round.id}라운드 제출 완료</p>
          <p className="muted">혼자 해보기에서는 직접 마감합니다. (수업에서는 선생님이 마감합니다.)</p>
        </div>
      </section>
    );
  }

  const setQty = (id, qty) => {
    const q = Number.isFinite(qty) ? Math.trunc(qty) : 0;
    setOrder((o) => ({ ...o, trades: { ...o.trades, [id]: q } }));
  };
  const toggleCancel = (depositId) =>
    setOrder((o) => {
      const has = o.cancelDepositIds.includes(depositId);
      return {
        ...o,
        cancelDepositIds: has ? o.cancelDepositIds.filter((x) => x !== depositId) : [...o.cancelDepositIds, depositId],
      };
    });
  const setDeposit = (amount) => setOrder((o) => ({ ...o, newDeposit: Math.max(0, Math.trunc(amount) || 0) }));
  const orderCount = Object.values(order.trades).filter((q) => q).length;

  return (
    <section className="screen trade">
      <div className="ticker" aria-label={`이번 라운드 뉴스: ${round.news.join(', ')}`}>
        <span className="ticker-tag">속보</span>
        <div className="ticker-window">
          <div className="ticker-track" aria-hidden="true">
            {[0, 1].map((k) => (
              <span key={k}>
                {round.news.map((n) => (
                  <span key={n} className="ticker-item">
                    📢 {n}
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>
      <h2>
        {round.id}라운드 투자 <span className="muted">({round.period})</span>
      </h2>
      <p className="muted small">
        가격은 라운드 시작 직전 거래일의 <Term name="수정주가" />입니다. 주식은 1주 단위로 거래합니다.
      </p>

      <ul className="stock-list">
        {STOCKS.map((s) => {
          const price = tradePrice(market, state.roundIndex, s.id);
          const prevIdx = state.roundIndex > 0 ? market.rounds[state.roundIndex - 1].tradeIdx : null;
          const change = prevIdx !== null ? changeInfo(market.prices[s.id][prevIdx], price) : null;
          const qty = order.trades[s.id] ?? 0;
          const held = state.holdings[s.id];
          const maxBuy = qty + Math.max(0, Math.floor(preview.cash / price));
          const chartOpen = openChart === s.id;
          return (
            <li key={s.id} className={`stock-item ${qty > 0 ? 'buying' : qty < 0 ? 'selling' : ''}`}>
              <div className="stock-head">
                <span className="stock-name">{s.name}</span>
                <span className="stock-price">
                  <b>{won(price)}</b>
                  {change && <span className={`chg ${change.cls}`}>{change.text}</span>}
                </span>
              </div>
              <div className="stock-sub">
                <span className="muted small">
                  보유 {held}주{held > 0 && ` · ${won(held * price)}`}
                </span>
                <button className="link-btn" onClick={() => setOpenChart(chartOpen ? null : s.id)} aria-expanded={chartOpen}>
                  차트 {chartOpen ? '▲' : '▼'}
                </button>
              </div>
              {chartOpen && (
                <LineChart
                  values={market.prices[s.id].slice(0, round.tradeIdx + 1)}
                  labels={market.months.slice(0, round.tradeIdx + 1)}
                />
              )}
              <div className="qty-row">
                <div className="stepper">
                  <button onClick={() => setQty(s.id, qty - 1)} aria-label={`${s.name} 1주 줄이기`}>
                    −
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={qty}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setQty(s.id, Number(e.target.value))}
                    aria-label={`${s.name} 주문 수량`}
                  />
                  <button onClick={() => setQty(s.id, qty + 1)} aria-label={`${s.name} 1주 늘리기`}>
                    +
                  </button>
                </div>
                <button className="chip" onClick={() => setQty(s.id, maxBuy)}>
                  최대
                </button>
                <button className="chip" onClick={() => setQty(s.id, -held)} disabled={held === 0}>
                  모두 팔기
                </button>
              </div>
              {qty !== 0 && (
                <div className={`order-line ${qty > 0 ? 'up' : 'down'}`}>
                  {qty > 0 ? `${qty}주 사기 · ${won(qty * price)}` : `${-qty}주 팔기 · ${won(-qty * price)}`}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="card">
        <h3>예금</h3>
        <div className="rate-grid">
          <div>
            <Term name="보통예금" />
            <b>연 {(round.savingsBp / 100).toFixed(1)}%</b>
            <small>언제든 사용 · <Term name="유동성" /> 높음</small>
          </div>
          <div>
            <Term name="정기예금" />
            <b>연 {(round.termBp / 100).toFixed(1)}%</b>
            <small>2라운드 묶어 둠 · 이자 더 높음</small>
          </div>
        </div>
        <p className="muted small">금리는 수업용으로 단순화한 게임 설정값입니다.</p>
        {state.deposits.length > 0 && (
          <ul className="deposit-list">
            {state.deposits.map((d) => (
              <li key={d.id}>
                <label className="check-row">
                  <input type="checkbox" checked={order.cancelDepositIds.includes(d.id)} onChange={() => toggleCancel(d.id)} />
                  <span>
                    정기예금 {won(d.principal)} (연 {(d.termBp / 100).toFixed(1)}%, {d.maturityRound + 1}라운드 끝 만기)
                    <br />
                    <b>중도 해지하기</b> <span className="muted small">— 보통예금 이자만 받아요</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {isLastRound ? (
          <p className="muted small">마지막 라운드에는 만기를 채울 수 없어 정기예금에 새로 가입할 수 없습니다.</p>
        ) : (
          <>
            <p className="small">정기예금 새로 가입 <span className="muted">(다음 라운드 끝에 원금과 이자 입금)</span></p>
            <div className="qty-row">
              <input
                className="money-input"
                type="number"
                inputMode="numeric"
                step="100000"
                value={order.newDeposit}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setDeposit(Number(e.target.value))}
                aria-label="정기예금 가입 금액"
              />
              {DEPOSIT_STEPS.map((a) => (
                <button key={a} className="chip" onClick={() => setDeposit(order.newDeposit + a)}>
                  +{a / 10000}만
                </button>
              ))}
              <button className="chip" onClick={() => setDeposit(0)}>
                0
              </button>
            </div>
          </>
        )}
      </div>

      <div className="order-bar">
        <div className="order-summary">
          <span>
            주문 후 보통예금 {orderCount > 0 && <span className="muted small">· {orderCount}종목 주문</span>}
          </span>
          <b className={preview.cash < 0 ? 'down' : ''}>{won(preview.cash)}</b>
        </div>
        {!preview.ok && (
          <ul className="errors">
            {preview.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        <div className="btn-row">
          <button className="btn ghost big" onClick={onHold} disabled={busy}>
            그대로 두기
          </button>
          <button className="btn primary big" disabled={busy || !preview.ok || isEmptyOrder(order)} onClick={() => onSubmit(order)}>
            {busy ? '보내는 중…' : '주문 제출'}
          </button>
        </div>
      </div>
    </section>
  );
}
