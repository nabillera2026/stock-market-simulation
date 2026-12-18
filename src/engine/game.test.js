import { describe, it, expect } from 'vitest';
import { ROUNDS } from '../data/rounds.js';
import { MONTHS, PRICES } from '../data/fakePrices.js';
import { STOCK_IDS } from '../data/stocks.js';
import {
  interest,
  createGame,
  emptyOrder,
  evaluateOrder,
  submitOrder,
  holdPosition,
  closeRound,
  nextRound,
} from './game.js';

// 테스트용 시장: 계산하기 쉬운 가격
// A는 매 달 50,000원, 3월(인덱스 3)부터 60,000원 / B는 늘 10,000원
const A = MONTHS.map((_, i) => (i >= 3 ? 60000 : 50000));
const B = MONTHS.map(() => 10000);
const market = { rounds: ROUNDS, months: MONTHS, prices: { A, B } };
const START = 10_000_000;

function newGame() {
  return createGame(['A', 'B'], START);
}

// 한 라운드를 처리: 주문 제출 → 마감 → 다음 라운드
function playRound(state, order) {
  let s = order ? submitOrder(state, order, market) : holdPosition(state, market);
  s = closeRound(s, market);
  return nextRound(s, market);
}

describe('이자 계산', () => {
  it('1,000만 원을 0.1%로 3개월 두면 2,500원', () => {
    expect(interest(10_000_000, 10, 3)).toBe(2500);
  });
  it('1원 미만은 버린다', () => {
    expect(interest(10_002_500, 10, 6)).toBe(5001); // 5001.25
  });
});

describe('6라운드 내내 현금만 둔 경우', () => {
  it('보통예금 이자만 붙어 10,030,034원이 된다', () => {
    let s = newGame();
    const expected = [10_002_500, 10_007_501, 10_012_504, 10_017_510, 10_022_518, 10_030_034];
    for (let r = 0; r < 6; r += 1) {
      s = holdPosition(s, market);
      s = closeRound(s, market);
      expect(s.history[r].end.total).toBe(expected[r]);
      s = nextRound(s, market);
    }
    expect(s.phase).toBe('final');
    expect(s.cash).toBe(10_030_034);
    expect(s.history.every((h) => h.action === 'hold')).toBe(true);
  });
});

describe('주식 매매', () => {
  it('10주를 50,000원에 사고 60,000원에 평가한다', () => {
    let s = submitOrder(newGame(), { ...emptyOrder(), trades: { A: 10 } }, market);
    expect(s.cash).toBe(START - 500_000);
    expect(s.holdings.A).toBe(10);
    s = closeRound(s, market);
    const cashAfterInterest = 9_500_000 + interest(9_500_000, 10, 3);
    expect(s.cash).toBe(cashAfterInterest);
    expect(s.history[0].end.total).toBe(cashAfterInterest + 600_000);
  });

  it('판 돈은 같은 라운드에 바로 다른 종목을 사는 데 쓸 수 있다', () => {
    let s = playRound(newGame(), { ...emptyOrder(), trades: { A: 200 } }); // 1,000만 원 전부
    expect(s.holdings.A).toBe(200);
    // 2라운드 가격 60,000원: A 100주 팔아 600만 원 → B 600주 구입
    const before = s.cash;
    s = submitOrder(s, { ...emptyOrder(), trades: { A: -100, B: 600 } }, market);
    expect(s.holdings).toEqual({ A: 100, B: 600 });
    expect(s.cash).toBe(before);
  });

  it('돈이 부족하면 거절한다', () => {
    const r = evaluateOrder(newGame(), { ...emptyOrder(), trades: { A: 201 } }, market);
    expect(r.ok).toBe(false);
    expect(r.errors).toContain('보통예금 잔액이 부족합니다.');
  });

  it('가진 것보다 많이 팔 수 없다', () => {
    const r = evaluateOrder(newGame(), { ...emptyOrder(), trades: { A: -1 } }, market);
    expect(r.ok).toBe(false);
  });

  it('1주 단위가 아니면 거절한다', () => {
    const r = evaluateOrder(newGame(), { ...emptyOrder(), trades: { A: 1.5 } }, market);
    expect(r.ok).toBe(false);
  });

  it('잘못된 주문은 상태를 바꾸지 않고 오류를 낸다', () => {
    const s = newGame();
    expect(() => submitOrder(s, { ...emptyOrder(), trades: { A: 999 } }, market)).toThrow();
    expect(s.cash).toBe(START);
  });

  it('같은 라운드에 두 번 제출해도 한 번만 처리한다', () => {
    const order = { ...emptyOrder(), trades: { A: 10 } };
    const once = submitOrder(newGame(), order, market);
    const twice = submitOrder(once, order, market);
    expect(twice).toBe(once);
    expect(twice.holdings.A).toBe(10);
  });
});

describe('정기예금', () => {
  it('1라운드 가입 → 2라운드 끝에 만기, 9개월치 1.5% 이자', () => {
    let s = submitOrder(newGame(), { ...emptyOrder(), newDeposit: 5_000_000 }, market);
    expect(s.deposits).toHaveLength(1);
    s = closeRound(s, market);
    expect(s.history[0].end.total).toBe(10_001_250); // 보통예금 이자 1,250원만 반영
    s = nextRound(s, market);
    s = closeRound(holdPosition(s, market), market);
    // 보통예금 5,001,250 + 이자 2,500 + 만기 5,000,000 + 이자 56,250
    expect(s.deposits).toHaveLength(0);
    expect(s.history[1].matured).toEqual([{ principal: 5_000_000, interest: 56_250 }]);
    expect(s.cash).toBe(10_060_000);
  });

  it('중도 해지하면 보통예금 이자만 받는다', () => {
    let s = playRound(newGame(), { ...emptyOrder(), newDeposit: 5_000_000 });
    expect(s.cash).toBe(5_001_250);
    const id = s.deposits[0].id;
    s = submitOrder(s, { ...emptyOrder(), cancelDepositIds: [id] }, market);
    expect(s.cash).toBe(5_001_250 + 5_000_000 + 1_250);
    expect(s.deposits).toHaveLength(0);
  });

  it('5라운드 가입은 6라운드 끝에 15개월치 1.2% 이자로 만기', () => {
    let s = newGame();
    for (let r = 0; r < 4; r += 1) s = playRound(s);
    s = playRound(s, { ...emptyOrder(), newDeposit: 1_000_000 });
    s = closeRound(holdPosition(s, market), market);
    expect(s.history[5].matured).toEqual([{ principal: 1_000_000, interest: 15_000 }]);
  });

  it('6라운드에는 가입할 수 없다', () => {
    let s = newGame();
    for (let r = 0; r < 5; r += 1) s = playRound(s);
    const r = evaluateOrder(s, { ...emptyOrder(), newDeposit: 1_000_000 }, market);
    expect(r.ok).toBe(false);
  });

  it('보통예금보다 많이 가입할 수 없다', () => {
    const r = evaluateOrder(newGame(), { ...emptyOrder(), newDeposit: START + 1 }, market);
    expect(r.ok).toBe(false);
  });
});

describe('기록과 진행', () => {
  it('미제출로 마감하면 기존 보유를 유지하고 미제출로 기록한다', () => {
    let s = playRound(newGame(), { ...emptyOrder(), trades: { A: 10 } });
    s = closeRound(s, market); // 제출 없이 마감
    expect(s.history[1].action).toBe('none');
    expect(s.holdings.A).toBe(10);
  });

  it('매매 직후 비중을 기록한다 (예금은 하나로 묶음)', () => {
    const s = submitOrder(newGame(), { ...emptyOrder(), trades: { A: 100 }, newDeposit: 1_000_000 }, market);
    const w = s.history[0].afterTrade.weights;
    expect(w.A).toBeCloseTo(0.5);
    expect(w.deposit).toBeCloseTo(0.5);
    expect(w.B).toBe(0);
  });
});

describe('가짜 데이터', () => {
  it('8개 종목 모두 37개월 가격이 있고 0보다 크다', () => {
    expect(MONTHS).toHaveLength(37);
    expect(MONTHS[0]).toBe('2019-12');
    expect(MONTHS[36]).toBe('2022-12');
    for (const id of STOCK_IDS) {
      expect(PRICES[id]).toHaveLength(37);
      expect(PRICES[id].every((p) => Number.isInteger(p) && p > 0)).toBe(true);
    }
  });

  it('가짜 데이터로 6라운드를 끝까지 진행할 수 있다', () => {
    const fake = { rounds: ROUNDS, months: MONTHS, prices: PRICES };
    let s = createGame(STOCK_IDS, START);
    for (let r = 0; r < 6; r += 1) {
      s = submitOrder(s, { ...emptyOrder(), trades: r === 0 ? { A: 10, H: 5 } : {} }, fake);
      s = nextRound(closeRound(s, fake), fake);
    }
    expect(s.phase).toBe('final');
    expect(s.history).toHaveLength(6);
  });
});
