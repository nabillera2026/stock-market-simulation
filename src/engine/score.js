// 점수, 투자 성향 배지, "첫 투자를 끝까지 유지했다면" 비교 (PRD 4.5, 4.6, 5.1-6)
// 모든 값은 게임 기록(history)만으로 계산한다.
import { DEPOSIT_KEY, createGame, submitOrder, holdPosition, closeRound, nextRound, emptyOrder } from './game.js';

const EPS = 1e-9; // 소수 계산 오차 보정용

export const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

/** 소수 첫째 자리 반올림 */
export const round1 = (x) => Math.round(x * 10 + EPS) / 10;

/** 수익률 점수 (50점): 50 × (R+30)/60 */
export function returnScore(returnPct) {
  return clamp((50 * (returnPct + 30)) / 60, 0, 50);
}

/** 분산 정도 N = 1 ÷ (각 자산 비중의 제곱 합). 예금은 하나로 묶여 있다. */
export function effectiveN(weights) {
  const sumSq = Object.values(weights).reduce((s, w) => s + w * w, 0);
  return sumSq > 0 ? 1 / sumSq : 1;
}

/** 분산투자 점수 (30점): 30 × (N−1)/3 */
export function diversificationScore(nAvg) {
  return clamp((30 * (nAvg - 1)) / 3, 0, 30);
}

/** 최대 낙폭(MDD, %): 이전 최고점 대비 가장 크게 떨어진 비율 */
export function maxDrawdown(series) {
  let peak = series[0];
  let mdd = 0;
  for (const v of series) {
    if (v > peak) peak = v;
    if (peak > 0) mdd = Math.max(mdd, ((peak - v) / peak) * 100);
  }
  return mdd;
}

/** 안정성 점수 (20점): 20 × (1 − MDD/30) */
export function stabilityScore(mddPct) {
  return clamp(20 * (1 - mddPct / 30), 0, 20);
}

/** 그 라운드에서 비중이 가장 큰 '주식' 한 종목의 비중 (예금 제외) */
function maxStockWeight(weights) {
  return Math.max(0, ...Object.entries(weights).filter(([k]) => k !== DEPOSIT_KEY).map(([, w]) => w));
}

export const BADGES = {
  diversifier: { name: '분산의 달인', icon: '🧺', rule: '분산투자 점수 27점 이상' },
  bold: { name: '강심장 승부사', icon: '🔥', rule: '한 종목 비중 70% 이상인 라운드 3번 이상' },
  saver: { name: '든든한 저축가', icon: '🏦', rule: '예금 평균 비중 60% 이상' },
  steady: { name: '뚝심 투자자', icon: '🪨', rule: "'그대로 두기' 3번 이상" },
};

/**
 * 점수 계산.
 * history: 라운드별 기록 [{ action, afterTrade: { weights }, end: { total } }, ...]
 * 각 항목은 소수 첫째 자리로 반올림하고, 합계는 반올림한 세 점수를 더한다.
 */
export function computeScore(history, startMoney) {
  const finalTotal = history[history.length - 1].end.total;
  const returnPct = ((finalTotal - startMoney) / startMoney) * 100;

  const nList = history.map((h) => effectiveN(h.afterTrade.weights));
  const nAvg = nList.reduce((s, n) => s + n, 0) / nList.length;

  const series = [startMoney, ...history.map((h) => h.end.total)];
  const mdd = maxDrawdown(series);

  const scores = {
    return: round1(returnScore(returnPct)),
    diversification: round1(diversificationScore(nAvg)),
    stability: round1(stabilityScore(mdd)),
  };
  const total = round1(scores.return + scores.diversification + scores.stability);

  // 배지 판정에 쓰는 값
  const boldRounds = history.filter((h) => maxStockWeight(h.afterTrade.weights) >= 0.7 - EPS).length;
  const depositAvg = history.reduce((s, h) => s + (h.afterTrade.weights[DEPOSIT_KEY] ?? 0), 0) / history.length;
  const holdCount = history.filter((h) => h.action === 'hold').length;

  const badges = [];
  if (scores.diversification >= 27) badges.push('diversifier');
  if (boldRounds >= 3) badges.push('bold');
  if (depositAvg >= 0.6 - EPS) badges.push('saver');
  if (holdCount >= 3) badges.push('steady');

  return {
    finalTotal,
    returnPct,
    nList,
    nAvg,
    series,
    mdd,
    scores,
    total,
    boldRounds,
    depositAvg,
    holdCount,
    badges,
  };
}

/**
 * "첫 투자를 끝까지 유지했다면": 1라운드 주문만 내고 나머지는 모두 '그대로 두기'로 다시 계산한다.
 * 1단계 게임 엔진을 그대로 쓰므로 실제 게임과 같은 규칙(이자, 만기)이 적용된다.
 */
export function simulateFirstInvestment(history, market, stockIds, startMoney) {
  const firstOrder = history[0]?.order ?? emptyOrder();
  let g = createGame(stockIds, startMoney, history[0]?.roundIndex ?? 0); // 지각생은 참여한 첫 라운드부터
  g = submitOrder(g, firstOrder, market);
  g = nextRound(closeRound(g, market), market);
  while (g.phase === 'trade') {
    g = nextRound(closeRound(holdPosition(g, market), market), market);
  }
  return {
    boughtStock: Object.values(g.history[0].afterTrade.holdings).some((q) => q > 0),
    totals: g.history.map((h) => h.end.total),
    finalTotal: g.history[g.history.length - 1].end.total,
    returnPct: ((g.history[g.history.length - 1].end.total - startMoney) / startMoney) * 100,
  };
}
