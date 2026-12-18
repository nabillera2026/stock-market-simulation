// 수업(여러 학생) 진행 계산. 교사 노트북에서만 실행한다.
// Firebase와 상관없는 순수 함수라서 자동 테스트로 확인할 수 있다.
//
// states: { [uid]: 학생 게임 상태 (게임 엔진 상태 + late, rank, rankCount) }
// orders: { [uid]: 주문 } — 이번 라운드에 제출한 학생만 있음
import { createGame, submitOrder, closeRound, nextRound, evaluateOrder, currentSnapshot } from './game.js';

/** 학생의 첫 게임 상태. 지각생은 참여한 라운드부터 시작하고 순위에서 빠진다. */
export function initPlayerState(stockIds, startMoney, roundIndex, late) {
  return { ...createGame(stockIds, startMoney, roundIndex), late, rank: null, rankCount: null };
}

/** 라운드 마감: 제출한 주문을 처리하고, 미제출은 기존 보유를 유지한 뒤, 이자·만기·평가와 순위를 계산한다. */
export function closeAll(states, orders, market) {
  const next = {};
  const rejected = [];
  for (const [uid, s] of Object.entries(states)) {
    let st = s;
    const order = orders[uid];
    if (order && st.phase === 'trade') {
      // 학생 화면에서 이미 검사하지만, 혹시 잘못된 주문이 오면 처리하지 않고 미제출로 본다.
      if (evaluateOrder(st, order, market).ok) st = submitOrder(st, order, market);
      else rejected.push(uid);
    }
    next[uid] = closeRound(st, market); // 미제출이면 '그대로 유지(none)'로 기록됨
  }
  return { states: withRanks(next, market), rejected };
}

/** 모든 학생을 다음 라운드로 (마지막 라운드였다면 게임 종료) */
export function advanceAll(states, market) {
  return Object.fromEntries(Object.entries(states).map(([uid, s]) => [uid, nextRound(s, market)]));
}

/** 총자산 순위. 지각생은 제외하고, 같은 금액은 같은 순위. */
export function withRanks(states, market) {
  const ranked = Object.entries(states)
    .filter(([, s]) => !s.late)
    .map(([uid, s]) => [uid, currentSnapshot(s, market).total])
    .sort((a, b) => b[1] - a[1]);
  const rankOf = {};
  ranked.forEach(([uid, total], i) => {
    rankOf[uid] = i > 0 && total === ranked[i - 1][1] ? rankOf[ranked[i - 1][0]] : i + 1;
  });
  return Object.fromEntries(
    Object.entries(states).map(([uid, s]) => [
      uid,
      { ...s, rank: s.late ? null : rankOf[uid], rankCount: ranked.length },
    ])
  );
}

/** 학생 화면에 내려보낼 공개 가격: 지금까지 알 수 있는 달(upToIdx)까지만 */
export function revealedPrices(fullData, upToIdx) {
  return {
    upToIdx,
    months: fullData.months.slice(0, upToIdx + 1),
    prices: Object.fromEntries(Object.entries(fullData.prices).map(([id, arr]) => [id, arr.slice(0, upToIdx + 1)])),
  };
}

/** 주문에서 0주인 항목을 빼서 작게 만든다 (저장용) */
export function compactOrder(order) {
  return {
    trades: Object.fromEntries(Object.entries(order.trades ?? {}).filter(([, q]) => q)),
    cancelDepositIds: order.cancelDepositIds ?? [],
    newDeposit: order.newDeposit ?? 0,
  };
}
