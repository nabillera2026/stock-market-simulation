import { describe, it, expect } from 'vitest';
import { ROUNDS } from '../data/rounds.js';
import { MONTHS } from '../data/fakePrices.js';
import { submitOrder, holdPosition, closeRound, nextRound, emptyOrder, createGame } from './game.js';
import { computeScore, simulateFirstInvestment } from './score.js';
import { initPlayerState, closeAll, advanceAll, withRanks, revealedPrices, compactOrder } from './classroom.js';

const A = MONTHS.map((_, i) => (i >= 3 ? 60000 : 50000));
const B = MONTHS.map((_, i) => (i >= 3 ? 8000 : 10000));
const market = { rounds: ROUNDS, months: MONTHS, prices: { A, B } };
const IDS = ['A', 'B'];
const START = 10_000_000;
const buy = (trades) => ({ ...emptyOrder(), trades });

describe('수업 진행 계산', () => {
  it('여러 학생의 주문을 한꺼번에 처리한 결과가 혼자 해보기 엔진과 같다', () => {
    let states = { s1: initPlayerState(IDS, START, 0, false), s2: initPlayerState(IDS, START, 0, false) };
    const { states: closed } = closeAll(states, { s1: buy({ A: 100 }) }, market); // s2는 미제출

    // 같은 주문을 혼자 해보기 엔진으로 직접 계산
    const solo = closeRound(submitOrder(createGame(IDS, START), buy({ A: 100 }), market), market);
    expect(closed.s1.cash).toBe(solo.cash);
    expect(closed.s1.history[0].end.total).toBe(solo.history[0].end.total);

    expect(closed.s2.history[0].action).toBe('none');
    expect(closed.s2.phase).toBe('result');
  });

  it('순위: 총자산이 큰 순서, 같은 금액은 같은 순위, 지각생은 제외', () => {
    const states = {
      s1: initPlayerState(IDS, START, 0, false),
      s2: initPlayerState(IDS, START, 0, false),
      s3: initPlayerState(IDS, START, 0, false),
      late: initPlayerState(IDS, START, 0, true),
    };
    const orders = { s1: buy({ A: 100 }), s2: buy({ B: 500 }), late: buy({ A: 200 }) };
    const { states: closed } = closeAll(states, orders, market);
    // s1: A 올라 이익, s3: 현금, s2: B 떨어져 손해
    expect(closed.s1.rank).toBe(1);
    expect(closed.s3.rank).toBe(2);
    expect(closed.s2.rank).toBe(3);
    expect(closed.late.rank).toBe(null);
    expect(closed.s1.rankCount).toBe(3);
  });

  it('같은 금액이면 같은 순위', () => {
    const s = { a: initPlayerState(IDS, START, 0, false), b: initPlayerState(IDS, START, 0, false) };
    const r = withRanks(s, market);
    expect(r.a.rank).toBe(1);
    expect(r.b.rank).toBe(1);
  });

  it('잘못된 주문(돈 부족)은 처리하지 않고 미제출로 본다', () => {
    const states = { s1: initPlayerState(IDS, START, 0, false) };
    const { states: closed, rejected } = closeAll(states, { s1: buy({ A: 99999 }) }, market);
    expect(rejected).toEqual(['s1']);
    expect(closed.s1.history[0].action).toBe('none');
    expect(closed.s1.cash).toBeGreaterThanOrEqual(START);
  });

  it('마감을 두 번 눌러도 한 번만 처리된다', () => {
    const states = { s1: initPlayerState(IDS, START, 0, false) };
    const once = closeAll(states, { s1: buy({ A: 10 }) }, market).states;
    const twice = closeAll(once, { s1: buy({ A: 10 }) }, market).states;
    expect(twice.s1.holdings.A).toBe(10);
    expect(twice.s1.history).toHaveLength(1);
  });

  it('6라운드를 끝까지 진행하면 모두 게임 종료가 되고 점수를 낼 수 있다', () => {
    let states = { s1: initPlayerState(IDS, START, 0, false), s2: initPlayerState(IDS, START, 0, false) };
    for (let r = 0; r < 6; r += 1) {
      states = closeAll(states, r === 0 ? { s1: buy({ A: 50 }) } : {}, market).states;
      states = advanceAll(states, market);
    }
    expect(states.s1.phase).toBe('final');
    expect(states.s2.phase).toBe('final');
    expect(computeScore(states.s1.history, START).total).toBeGreaterThan(0);
  });
});

describe('지각생', () => {
  it('3라운드에 들어오면 현금 1,000만 원으로 3라운드부터 시작한다', () => {
    let s = initPlayerState(IDS, START, 2, true);
    expect(s.roundIndex).toBe(2);
    expect(s.cash).toBe(START);
    for (let r = 2; r < 6; r += 1) s = nextRound(closeRound(holdPosition(s, market), market), market);
    expect(s.phase).toBe('final');
    expect(s.history).toHaveLength(4);
    expect(s.history[0].roundIndex).toBe(2);
  });

  it('지각생의 "첫 투자 유지" 비교는 참여한 첫 라운드 가격으로 계산한다', () => {
    // 2라운드(인덱스 1)에 들어와 A 100주를 60,000원에 산 뒤 그대로 둠
    let s = initPlayerState(IDS, START, 1, true);
    s = nextRound(closeRound(submitOrder(s, buy({ A: 100 }), market), market), market);
    while (s.phase === 'trade') s = nextRound(closeRound(holdPosition(s, market), market), market);
    const sim = simulateFirstInvestment(s.history, market, IDS, START);
    expect(sim.finalTotal).toBe(s.history[s.history.length - 1].end.total);
  });
});

describe('공개 가격과 주문 저장 형식', () => {
  it('정해진 달까지만 잘라서 공개한다', () => {
    const r = revealedPrices({ months: MONTHS, prices: { A, B } }, 3);
    expect(r.months).toEqual(MONTHS.slice(0, 4));
    expect(r.prices.A).toHaveLength(4);
    expect(r.upToIdx).toBe(3);
  });

  it('0주 항목을 뺀다', () => {
    expect(compactOrder({ trades: { A: 0, B: 3 }, cancelDepositIds: [], newDeposit: 0 })).toEqual({
      trades: { B: 3 },
      cancelDepositIds: [],
      newDeposit: 0,
    });
  });
});
