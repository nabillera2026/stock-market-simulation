import { describe, it, expect } from 'vitest';
import { pickTier, buildReaction, currentStreak, marketAverage } from './reaction.js';

describe('기본 5단계', () => {
  it.each([
    [25, 'rocket'],
    [10, 'rocket'],
    [9.99, 'happy'],
    [3, 'happy'],
    [2.99, 'calm'],
    [0, 'calm'],
    [-3, 'calm'],
    [-3.01, 'sad'],
    [-10, 'sad'],
    [-10.01, 'shock'],
    [-60, 'shock'],
  ])('%s%% → %s', (pct, kind) => {
    expect(pickTier(pct).kind).toBe(kind);
  });
});

// 두 종목짜리 작은 시장: 가격을 바꿔 가며 상승장/하락장을 만든다
const IDS = ['A', 'B'];
const round = { tradeIdx: 0, evalIdx: 1 };
const marketOf = (a, b) => ({ prices: { A: [100, a], B: [100, b] } });
const rec = (before, end, depositWeight = 0) => ({
  before: { total: before },
  end: { total: end },
  afterTrade: { weights: { deposit: depositWeight } },
});

describe('시장 평균', () => {
  it('종목별 변화율의 단순 평균', () => {
    expect(marketAverage(marketOf(80, 90), round, IDS)).toBeCloseTo(-15);
  });
});

describe('방패와 선방 (하락장)', () => {
  it('하락장 + 예금 50% 이상 + 손실 3% 이내면 방패', () => {
    const r = buildReaction([rec(1000, 990, 0.6)], marketOf(80, 90), round, IDS);
    expect(r.main.kind).toBe('shield');
  });
  it('예금이 50% 미만이면 방패가 아니라 선방 (시장보다 5%p 이상 덜 잃음)', () => {
    const r = buildReaction([rec(1000, 950, 0.3)], marketOf(80, 90), round, IDS);
    expect(r.main.kind).toBe('defend');
    expect(r.main.note).toContain('10.0%p');
  });
  it('시장보다 덜 잃었어도 차이가 5%p 미만이면 기본 단계', () => {
    const r = buildReaction([rec(1000, 880, 0)], marketOf(80, 90), round, IDS);
    expect(r.main.kind).toBe('shock');
  });
  it('상승장에서는 방패·선방이 나오지 않음', () => {
    const r = buildReaction([rec(1000, 1000, 1)], marketOf(110, 120), round, IDS);
    expect(r.main.kind).toBe('calm');
  });
  it('하락장에서 3% 이상 벌었으면 기본 단계(수익)로', () => {
    const r = buildReaction([rec(1000, 1050, 0.2)], marketOf(80, 90), round, IDS);
    expect(r.main.kind).toBe('happy');
  });
});

describe('연속 기록', () => {
  it('3연승부터 표시', () => {
    const h = [rec(100, 110), rec(110, 120), rec(120, 130)];
    expect(currentStreak(h)).toEqual({ dir: 1, count: 3 });
    expect(buildReaction(h, marketOf(110, 110), round, IDS).streak.text).toBe('🔥 3연승!');
  });
  it('2연승은 표시하지 않음', () => {
    const h = [rec(100, 90), rec(90, 100), rec(100, 110)];
    expect(buildReaction(h, marketOf(110, 110), round, IDS).streak).toBeNull();
  });
  it('4연패', () => {
    const h = [rec(100, 90), rec(90, 80), rec(80, 70), rec(70, 60)];
    expect(buildReaction(h, marketOf(90, 90), round, IDS).streak.text).toContain('4연패');
  });
  it('변화 없는 라운드에서 기록이 끊김', () => {
    const h = [rec(100, 110), rec(110, 120), rec(120, 120), rec(120, 130)];
    expect(currentStreak(h).count).toBe(1);
  });
});
