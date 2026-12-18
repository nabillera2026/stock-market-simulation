import { describe, it, expect } from 'vitest';
import { ROUNDS } from '../data/rounds.js';
import { MONTHS } from '../data/fakePrices.js';
import { createGame, submitOrder, holdPosition, closeRound, nextRound, emptyOrder } from './game.js';
import {
  returnScore,
  effectiveN,
  diversificationScore,
  maxDrawdown,
  stabilityScore,
  round1,
  computeScore,
  simulateFirstInvestment,
} from './score.js';

const START = 10_000_000;

// 점수 계산에 필요한 부분만 가진 가짜 기록을 만든다
const rec = (action, weights, total) => ({ action, afterTrade: { weights }, end: { total } });
const W = {
  half: { deposit: 0.5, A: 0.5 },
  four: { deposit: 0.25, A: 0.25, B: 0.25, C: 0.25 },
  three: { deposit: 0.4, A: 0.3, B: 0.3 },
  bold: { deposit: 0.2, A: 0.8 },
  cash: { deposit: 1, A: 0 },
  allIn: { deposit: 0, A: 1 },
};

describe('수익률 점수 (50점)', () => {
  it.each([
    [0, 25],
    [30, 50],
    [45, 50], // 50점을 넘지 않는다
    [-30, 0],
    [-50, 0], // 0점 아래로 내려가지 않는다
    [10, 33.3], // 50 × 40 ÷ 60 = 33.33…
  ])('수익률 %s%% → %s점', (r, expected) => {
    expect(round1(returnScore(r))).toBe(expected);
  });
});

describe('분산투자 점수 (30점)', () => {
  it('4곳에 똑같이 나누면 N=4, 30점', () => {
    expect(effectiveN(W.four)).toBeCloseTo(4);
    expect(round1(diversificationScore(4))).toBe(30);
  });
  it('한 곳에 몰면 N=1, 0점', () => {
    expect(effectiveN(W.allIn)).toBe(1);
    expect(effectiveN(W.cash)).toBe(1);
    expect(diversificationScore(1)).toBe(0);
  });
  it('예금 50% + 한 종목 50%면 N=2, 10점', () => {
    expect(effectiveN(W.half)).toBeCloseTo(2);
    expect(round1(diversificationScore(2))).toBe(10);
  });
  it('5곳 이상으로 나눠도 30점을 넘지 않는다', () => {
    expect(diversificationScore(8)).toBe(30);
  });
});

describe('안정성 점수 (20점)', () => {
  it('한 번도 떨어지지 않으면 MDD 0%, 20점', () => {
    expect(maxDrawdown([10, 11, 12, 13])).toBe(0);
    expect(stabilityScore(0)).toBe(20);
  });
  it('1,200만 원 고점에서 960만 원까지 떨어지면 MDD 20%, 6.7점', () => {
    const mdd = maxDrawdown([10_000_000, 12_000_000, 9_600_000, 11_000_000]);
    expect(mdd).toBeCloseTo(20);
    expect(round1(stabilityScore(mdd))).toBe(6.7);
  });
  it('시작 자금보다 바로 떨어진 것도 낙폭에 들어간다', () => {
    expect(maxDrawdown([10_000_000, 8_500_000])).toBeCloseTo(15);
  });
  it('30% 이상 떨어지면 0점', () => {
    expect(stabilityScore(35)).toBe(0);
  });
});

describe('검산표(docs/점수_검산.md)의 예시 학생', () => {
  const history = [
    rec('trade', W.half, 10_500_000),
    rec('trade', W.four, 9_450_000),
    rec('hold', W.three, 9_975_000),
    rec('trade', W.bold, 11_000_000),
    rec('hold', W.bold, 10_450_000),
    rec('hold', W.bold, 11_200_000),
  ];
  const s = computeScore(history, START);

  it('수익률 12% → 35.0점', () => {
    expect(s.returnPct).toBeCloseTo(12);
    expect(s.scores.return).toBe(35);
  });
  it('평균 N 2.23 → 12.3점', () => {
    expect(s.nAvg).toBeCloseTo(2.2255, 3);
    expect(s.scores.diversification).toBe(12.3);
  });
  it('MDD 10% → 13.3점', () => {
    expect(s.mdd).toBeCloseTo(10);
    expect(s.scores.stability).toBe(13.3);
  });
  it('합계 60.6점', () => {
    expect(s.total).toBe(60.6);
  });
  it('배지: 강심장 승부사, 뚝심 투자자', () => {
    expect(s.boldRounds).toBe(3);
    expect(s.holdCount).toBe(3);
    expect(s.depositAvg).toBeCloseTo(0.2917, 3);
    expect(s.badges).toEqual(['bold', 'steady']);
  });
});

describe('배지 경계값', () => {
  const flat = (action, weights) => Array.from({ length: 6 }, () => rec(action, weights, START));

  it('4곳 분산을 6라운드 유지하면 분산의 달인', () => {
    expect(computeScore(flat('trade', W.four), START).badges).toContain('diversifier');
  });
  it('분산 점수가 정확히 27점이면 받는다 (N = 3.7)', () => {
    expect(round1(diversificationScore(3.7))).toBe(27);
  });
  it('한 종목 정확히 70%도 강심장 승부사 횟수에 들어간다', () => {
    const h = flat('trade', { deposit: 0.3, A: 0.7 });
    expect(computeScore(h, START).boldRounds).toBe(6);
  });
  it('한 종목 69.9%는 세지 않는다', () => {
    const h = flat('trade', { deposit: 0.301, A: 0.699 });
    expect(computeScore(h, START).boldRounds).toBe(0);
  });
  it('예금 100%면 든든한 저축가지만, 강심장 승부사는 아니다 (예금은 종목이 아님)', () => {
    const s = computeScore(flat('trade', W.cash), START);
    expect(s.badges).toContain('saver');
    expect(s.badges).not.toContain('bold');
  });
  it('예금 정확히 60%면 든든한 저축가', () => {
    expect(computeScore(flat('trade', { deposit: 0.6, A: 0.4 }), START).badges).toContain('saver');
  });
  it("'그대로 두기' 2번은 뚝심 투자자가 아니고, 미제출은 세지 않는다", () => {
    const h = [
      rec('hold', W.half, START),
      rec('hold', W.half, START),
      rec('none', W.half, START),
      rec('none', W.half, START),
      rec('trade', W.half, START),
      rec('trade', W.half, START),
    ];
    const s = computeScore(h, START);
    expect(s.holdCount).toBe(2);
    expect(s.badges).not.toContain('steady');
  });
  it('조건을 하나도 못 채우면 배지가 없다', () => {
    expect(computeScore(flat('trade', W.half), START).badges).toEqual([]);
  });
});

describe('게임 엔진과 함께 계산', () => {
  // A: 50,000원 → 3월부터 60,000원 / B: 늘 10,000원
  const A = MONTHS.map((_, i) => (i >= 3 ? 60000 : 50000));
  const B = MONTHS.map(() => 10000);
  const market = { rounds: ROUNDS, months: MONTHS, prices: { A, B } };

  function play(orders) {
    let g = createGame(['A', 'B'], START);
    for (const o of orders) {
      g = o ? submitOrder(g, { ...emptyOrder(), ...o }, market) : holdPosition(g, market);
      g = nextRound(closeRound(g, market), market);
    }
    return g;
  }

  it('6라운드를 마친 게임 기록으로 점수를 낸다', () => {
    // 1라운드: A 100주(500만 원) + 예금 500만 원 → 이후 그대로
    const g = play([{ trades: { A: 100 } }, null, null, null, null, null]);
    const s = computeScore(g.history, START);
    expect(s.nList[0]).toBeCloseTo(2); // 매매 직후 A 50% · 예금 50%
    expect(s.mdd).toBe(0); // 자산이 줄어든 적 없음
    expect(s.scores.stability).toBe(20);
    expect(s.holdCount).toBe(5);
    expect(s.badges).toContain('steady');
  });

  it('첫 투자를 끝까지 유지한 결과는, 실제로 계속 그대로 둔 게임과 같다', () => {
    const kept = play([{ trades: { A: 100 }, newDeposit: 2_000_000 }, null, null, null, null, null]);
    const changed = play([{ trades: { A: 100 }, newDeposit: 2_000_000 }, { trades: { A: -100 } }, null, null, null, null]);
    const sim = simulateFirstInvestment(changed.history, market, ['A', 'B'], START);
    expect(sim.finalTotal).toBe(kept.history[5].end.total);
    expect(sim.totals).toEqual(kept.history.map((h) => h.end.total));
    expect(sim.boughtStock).toBe(true);
  });

  it('1라운드에 아무것도 안 샀으면 예금만 한 결과와 비교한다', () => {
    const g = play([null, { trades: { A: 10 } }, null, null, null, null]);
    const sim = simulateFirstInvestment(g.history, market, ['A', 'B'], START);
    expect(sim.boughtStock).toBe(false);
    expect(sim.finalTotal).toBe(10_030_034); // 1단계 테스트의 '현금만 6라운드' 결과
  });
});
