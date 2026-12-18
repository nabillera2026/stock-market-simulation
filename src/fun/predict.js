// 예측 퀴즈: 점수와 상관없는 재미 요소라 서버에 보내지 않고 이 기기에만 저장한다.
// scope: 게임 하나를 구분하는 이름 (혼자 해보기는 시작 시각, 수업은 수업 코드)
const key = (scope, roundId) => `sms-pred:${scope}:${roundId}`;

export function getPrediction(scope, roundId) {
  if (!scope) return null;
  try {
    return localStorage.getItem(key(scope, roundId));
  } catch {
    return null;
  }
}

export function setPrediction(scope, roundId, stockId) {
  if (!scope) return;
  try {
    if (stockId) localStorage.setItem(key(scope, roundId), stockId);
    else localStorage.removeItem(key(scope, roundId));
  } catch {
    /* 저장 못 해도 게임은 계속된다 */
  }
}

/** 업적 계산용: 라운드 번호를 넣으면 예측이 맞았는지 알려 주는 함수 */
export function makePredictionHit(scope, market, stockIds) {
  if (!scope) return null;
  return (r) => {
    const p = getPrediction(scope, market.rounds[r].id);
    return !!p && roundWinners(market, market.rounds[r], stockIds).winners.includes(p);
  };
}

/** 이번 라운드 종목별 변화율(%)과 가장 많이 오른 종목들(같은 값이면 여럿) */
export function roundWinners(market, round, stockIds) {
  const changes = Object.fromEntries(
    stockIds.map((id) => [id, ((market.prices[id][round.evalIdx] - market.prices[id][round.tradeIdx]) / market.prices[id][round.tradeIdx]) * 100])
  );
  const best = Math.max(...Object.values(changes));
  const winners = stockIds.filter((id) => Math.abs(changes[id] - best) < 1e-9);
  return { changes, best, winners };
}
