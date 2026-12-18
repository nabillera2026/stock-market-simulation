import { describe, it, expect } from 'vitest';
import { earnedAchievements, newAchievements } from './achievements.js';

// 두 종목짜리 작은 시장, 라운드 3개
const IDS = ['A', 'B'];
const market = {
  prices: { A: [100, 80, 90, 120], B: [100, 95, 100, 100] },
  rounds: [
    { tradeIdx: 0, evalIdx: 1 },
    { tradeIdx: 1, evalIdx: 2 },
    { tradeIdx: 2, evalIdx: 3 },
  ],
};
const rec = (roundIndex, before, end, opts = {}) => ({
  roundIndex,
  action: opts.action ?? 'trade',
  before: { total: before },
  end: { total: end },
  matured: opts.matured ?? [],
  afterTrade: {
    weights: opts.weights ?? { deposit: 1, A: 0, B: 0 },
    holdings: opts.holdings ?? { A: 0, B: 0 },
    deposits: opts.deposits ?? [],
  },
});

describe('업적', () => {
  it('첫 정기예금과 만기', () => {
    const h = [rec(0, 1000, 1000, { deposits: [{ startRound: 0 }] }), rec(1, 1000, 1010, { matured: [{}] })];
    const e = earnedAchievements(h, market, IDS, 1000);
    expect(e.firstDeposit).toBe(0);
    expect(e.matured).toBe(1);
  });

  it('폭락장 생존 (1라운드 시장 평균 −12.5%)', () => {
    const e = earnedAchievements([rec(0, 1000, 990)], market, IDS, 1000);
    expect(e.survivor).toBe(0);
  });

  it('균형 감각: 3곳 이상, 모두 40% 이하', () => {
    const ok = rec(0, 1000, 1000, { weights: { deposit: 0.4, A: 0.3, B: 0.3 } });
    const no = rec(0, 1000, 1000, { weights: { deposit: 0.5, A: 0.25, B: 0.25 } });
    expect(earnedAchievements([ok], market, IDS, 1000).balance).toBe(0);
    expect(earnedAchievements([no], market, IDS, 1000).balance).toBeUndefined();
  });

  it('쓴맛, 원금 회복, 로켓, 뚝심', () => {
    const h = [rec(0, 1000, 850), rec(1, 850, 900, { action: 'hold' }), rec(2, 900, 1100)];
    const e = earnedAchievements(h, market, IDS, 1000);
    expect(e.lesson).toBe(0);
    expect(e.turtle).toBe(1);
    expect(e.recover).toBe(2);
    expect(e.rocket).toBe(2);
    expect(e.streak).toBeUndefined(); // 연속 상승은 2번뿐
  });

  it('3연승', () => {
    const h = [rec(0, 1000, 1010), rec(1, 1010, 1020), rec(2, 1020, 1030)];
    expect(earnedAchievements(h, market, IDS, 1000).streak).toBe(2);
  });

  it('예언가: 예측 2번 적중', () => {
    const h = [rec(0, 1000, 1000), rec(1, 1000, 1000), rec(2, 1000, 1000)];
    const hit = (r) => r !== 1;
    expect(earnedAchievements(h, market, IDS, 1000, hit).prophet).toBe(2);
  });

  it('이번 라운드에 새로 얻은 것만 골라냄 (한 번 얻은 업적은 다시 안 나옴)', () => {
    const h = [rec(0, 1000, 1200), rec(1, 1200, 1400)];
    const e = earnedAchievements(h, market, IDS, 1000);
    expect(newAchievements(e, 0)).toContain('rocket');
    expect(newAchievements(e, 1)).not.toContain('rocket');
  });
});
