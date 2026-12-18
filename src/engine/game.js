// 게임 엔진: 화면과 상관없는 계산만 모아 둔 곳.
// 모든 함수는 기존 상태를 바꾸지 않고 새 상태를 돌려준다.
//
// market = { rounds: ROUNDS, prices: { A: [...], ... }, months: [...] }
//
// 라운드 진행 단계(phase):
//   'trade'     뉴스 확인과 매매 중
//   'submitted' 주문 제출(또는 그대로 두기) 완료, 마감 대기
//   'result'    마감 후 결과 공개
//   'final'     6라운드가 모두 끝남

export const DEPOSIT_KEY = 'deposit'; // 분산 계산에서 예금(보통+정기)을 묶어 부르는 이름

/** 이자 = 원금 × 연이율(bp) × 개월 / 12, 1원 미만 버림. 정수로만 계산해 오차가 없다. */
export function interest(principal, bp, months) {
  return Math.floor((principal * bp * months) / 120000);
}

/** startRound: 지각생은 0이 아닌 라운드부터 시작한다. */
export function createGame(stockIds, startMoney, startRound = 0) {
  return {
    version: 1,
    startMoney,
    startRound,
    roundIndex: startRound,
    phase: 'trade',
    cash: startMoney, // 보통예금
    holdings: Object.fromEntries(stockIds.map((id) => [id, 0])),
    deposits: [], // 정기예금 [{ id, principal, termBp, startRound, maturityRound }]
    nextDepositId: 1,
    history: [], // 라운드별 기록 (2단계 점수 계산에 사용)
  };
}

export function emptyOrder() {
  return { trades: {}, cancelDepositIds: [], newDeposit: 0 };
}

export function isEmptyOrder(order) {
  return (
    Object.values(order.trades ?? {}).every((q) => !q) &&
    (order.cancelDepositIds ?? []).length === 0 &&
    !order.newDeposit
  );
}

/** 정기예금이 만기 때 받는 이자 */
export function termInterest(deposit, rounds) {
  const months = rounds[deposit.startRound].months + rounds[deposit.maturityRound].months;
  return interest(deposit.principal, deposit.termBp, months);
}

/** 중도 해지 때 받는 이자: 가입 후 지난 라운드들의 보통예금 이자만 */
export function earlyCancelInterest(deposit, currentRound, rounds) {
  let bpMonths = 0;
  for (let r = deposit.startRound; r < currentRound; r += 1) {
    bpMonths += rounds[r].savingsBp * rounds[r].months;
  }
  return Math.floor((deposit.principal * bpMonths) / 120000);
}

export function tradePrice(market, roundIndex, stockId) {
  return market.prices[stockId][market.rounds[roundIndex].tradeIdx];
}

export function evalPrice(market, roundIndex, stockId) {
  return market.prices[stockId][market.rounds[roundIndex].evalIdx];
}

/** 특정 시점 가격으로 자산을 평가한다. 예금은 원금 기준으로 센다. */
export function snapshot({ cash, holdings, deposits }, market, priceIdx) {
  const stockValues = {};
  let stockTotal = 0;
  for (const [id, qty] of Object.entries(holdings)) {
    const value = qty * market.prices[id][priceIdx];
    stockValues[id] = value;
    stockTotal += value;
  }
  const depositPrincipal = deposits.reduce((sum, d) => sum + d.principal, 0);
  const depositTotal = cash + depositPrincipal;
  const total = stockTotal + depositTotal;
  const weights = { [DEPOSIT_KEY]: total > 0 ? depositTotal / total : 0 };
  for (const [id, value] of Object.entries(stockValues)) {
    weights[id] = total > 0 ? value / total : 0;
  }
  return {
    cash,
    holdings: { ...holdings },
    deposits: deposits.map((d) => ({ ...d })),
    stockValues,
    stockTotal,
    depositPrincipal,
    depositTotal,
    total,
    weights,
  };
}

/**
 * 주문을 적용해 보고 결과를 돌려준다. 상태는 바꾸지 않는다. (화면에서 미리보기로도 사용)
 * 처리 순서: 정기예금 해지 → 팔기 → 사기 → 정기예금 가입
 */
export function evaluateOrder(state, order, market) {
  const { rounds } = market;
  const roundIndex = state.roundIndex;
  const errors = [];
  const events = [];
  let cash = state.cash;
  const holdings = { ...state.holdings };
  let deposits = state.deposits.map((d) => ({ ...d }));
  let nextDepositId = state.nextDepositId;

  // 1. 정기예금 중도 해지
  for (const id of order.cancelDepositIds ?? []) {
    const d = deposits.find((x) => x.id === id);
    if (!d) {
      errors.push('해지할 정기예금을 찾을 수 없습니다.');
      continue;
    }
    const earned = earlyCancelInterest(d, roundIndex, rounds);
    cash += d.principal + earned;
    deposits = deposits.filter((x) => x.id !== id);
    events.push({ type: 'cancel', principal: d.principal, interest: earned });
  }

  // 2. 팔기, 3. 사기
  const entries = Object.entries(order.trades ?? {}).filter(([, q]) => q);
  for (const [id, qty] of entries) {
    if (!(id in holdings)) errors.push(`없는 종목입니다: ${id}`);
    else if (!Number.isInteger(qty)) errors.push('주식은 1주 단위로만 거래할 수 있습니다.');
  }
  if (errors.length === 0) {
    for (const [id, qty] of entries.filter(([, q]) => q < 0)) {
      if (-qty > holdings[id]) {
        errors.push(`${id}: 가진 주식(${holdings[id]}주)보다 많이 팔 수 없습니다.`);
        continue;
      }
      holdings[id] += qty;
      cash += -qty * tradePrice(market, roundIndex, id);
    }
    for (const [id, qty] of entries.filter(([, q]) => q > 0)) {
      holdings[id] += qty;
      cash -= qty * tradePrice(market, roundIndex, id);
    }
  }

  // 4. 정기예금 가입
  const amount = order.newDeposit ?? 0;
  if (amount) {
    if (!Number.isInteger(amount) || amount < 0) {
      errors.push('정기예금 금액이 올바르지 않습니다.');
    } else if (roundIndex >= rounds.length - 1) {
      errors.push('마지막 라운드에는 만기를 채울 수 없어 정기예금에 가입할 수 없습니다.');
    } else {
      cash -= amount;
      deposits.push({
        id: nextDepositId,
        principal: amount,
        termBp: rounds[roundIndex].termBp,
        startRound: roundIndex,
        maturityRound: roundIndex + 1,
      });
      nextDepositId += 1;
    }
  }

  if (cash < 0) errors.push('보통예금 잔액이 부족합니다.');

  return { ok: errors.length === 0, errors, events, cash, holdings, deposits, nextDepositId };
}

function applyOrder(state, order, market, action) {
  if (state.phase !== 'trade') return state; // 이미 제출했으면 다시 처리하지 않는다 (중복 클릭 방지)
  const result = evaluateOrder(state, order, market);
  if (!result.ok) throw new Error(result.errors.join('\n'));
  const tradeIdx = market.rounds[state.roundIndex].tradeIdx;
  const next = {
    ...state,
    phase: 'submitted',
    cash: result.cash,
    holdings: result.holdings,
    deposits: result.deposits,
    nextDepositId: result.nextDepositId,
  };
  next.history = [
    ...state.history,
    {
      roundIndex: state.roundIndex,
      action, // 'trade' | 'hold'(그대로 두기 버튼) | 'none'(미제출)
      order,
      tradeEvents: result.events,
      before: snapshot(state, market, tradeIdx),
      afterTrade: snapshot(next, market, tradeIdx),
      end: null,
    },
  ];
  return next;
}

/** 주문 제출. 아무것도 바꾸지 않은 주문은 '그대로 두기'와 같다. */
export function submitOrder(state, order, market) {
  return applyOrder(state, order, market, isEmptyOrder(order) ? 'hold' : 'trade');
}

/** '그대로 두기' 버튼 */
export function holdPosition(state, market) {
  return applyOrder(state, emptyOrder(), market, 'hold');
}

/** 라운드 마감: 이자 지급, 정기예금 만기 처리, 평가 가격으로 자산 평가 */
export function closeRound(state, market) {
  let s = state;
  if (s.phase === 'trade') s = applyOrder(s, emptyOrder(), market, 'none'); // 미제출은 기존 보유 유지
  if (s.phase !== 'submitted') return s;

  const round = market.rounds[s.roundIndex];
  const savingsInterest = interest(s.cash, round.savingsBp, round.months);
  let cash = s.cash + savingsInterest;

  const matured = [];
  const deposits = [];
  for (const d of s.deposits) {
    if (d.maturityRound === s.roundIndex) {
      const earned = termInterest(d, market.rounds);
      cash += d.principal + earned;
      matured.push({ principal: d.principal, interest: earned });
    } else {
      deposits.push(d);
    }
  }

  const next = { ...s, phase: 'result', cash, deposits };
  const history = [...s.history];
  const last = history.length - 1;
  history[last] = {
    ...history[last],
    savingsInterest,
    matured,
    end: snapshot(next, market, round.evalIdx),
  };
  next.history = history;
  return next;
}

/** 다음 라운드로. 마지막 라운드였다면 게임 종료. */
export function nextRound(state, market) {
  if (state.phase !== 'result') return state;
  if (state.roundIndex >= market.rounds.length - 1) return { ...state, phase: 'final' };
  return { ...state, roundIndex: state.roundIndex + 1, phase: 'trade' };
}

/** 현재 총자산 (결과 공개 전에는 매매 가격, 공개 후에는 평가 가격 기준) */
export function currentSnapshot(state, market) {
  const round = market.rounds[state.roundIndex];
  const idx = state.phase === 'trade' || state.phase === 'submitted' ? round.tradeIdx : round.evalIdx;
  return snapshot(state, market, idx);
}

export function returnRate(total, startMoney) {
  return ((total - startMoney) / startMoney) * 100;
}
