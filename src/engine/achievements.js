// 업적: 라운드 기록(history)만 보고 계산한다. 따로 저장할 필요가 없어 수업 모드에서도 그대로 쓸 수 있다.
import { DEPOSIT_KEY } from './game.js';
import { marketAverage, currentStreak } from './reaction.js';

const pct = (from, to) => ((to - from) / from) * 100;

export const ACHIEVEMENTS = [
  { id: 'firstDeposit', icon: '🏦', name: '첫 정기예금', rule: '정기예금에 처음 가입하기' },
  { id: 'matured', icon: '💰', name: '기다림의 열매', rule: '정기예금을 만기까지 채우기' },
  { id: 'rainbow', icon: '🌈', name: '무지개 바구니', rule: '한 번에 5종목 이상 보유하기' },
  { id: 'balance', icon: '⚖️', name: '균형 감각', rule: '3곳 이상에 나누고 어느 것도 40%를 넘지 않기' },
  { id: 'survivor', icon: '🧗', name: '폭락장 생존자', rule: '시장 평균이 5% 넘게 떨어진 라운드에 손실 3% 이내로 버티기' },
  { id: 'rocket', icon: '🚀', name: '로켓 탑승', rule: '한 라운드에 +10% 이상 벌기' },
  { id: 'streak', icon: '🔥', name: '3연승', rule: '3라운드 연속으로 자산 늘리기' },
  { id: 'turtle', icon: '🐢', name: '뚝심이 통했다', rule: '그대로 두기를 선택하고 수익 내기' },
  { id: 'recover', icon: '🎉', name: '원금 회복', rule: '원금 아래로 떨어졌다가 다시 원금 넘기기' },
  { id: 'lesson', icon: '📉', name: '쓴맛도 공부', rule: '한 라운드에 10% 넘게 잃어 보기 (실패도 경험!)' },
  { id: 'prophet', icon: '🔮', name: '예언가', rule: '예측 퀴즈 2번 맞히기' },
];

export const ACHIEVEMENT_MAP = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/**
 * 업적마다 처음 얻은 라운드 번호를 돌려준다. { id: roundIndex }
 * @param predictionHit (roundIndex) => boolean  예측 퀴즈 적중 여부 (없으면 예언가 업적 없음)
 */
export function earnedAchievements(history, market, stockIds, startMoney, predictionHit = null) {
  const earned = {};
  const give = (id, r) => {
    if (!(id in earned)) earned[id] = r;
  };
  let wasBelow = false;
  let hits = 0;

  history.forEach((h, i) => {
    const r = h.roundIndex;
    const round = market.rounds[r];
    const roundPct = pct(h.before.total, h.end.total);
    const marketPct = marketAverage(market, round, stockIds);
    const w = h.afterTrade.weights;
    const held = stockIds.filter((id) => h.afterTrade.holdings[id] > 0);

    if (h.afterTrade.deposits.some((d) => d.startRound === r)) give('firstDeposit', r);
    if (h.matured.length > 0) give('matured', r);
    if (held.length >= 5) give('rainbow', r);
    const parts = [DEPOSIT_KEY, ...stockIds].filter((k) => (w[k] ?? 0) > 0);
    if (parts.length >= 3 && parts.every((k) => w[k] <= 0.4)) give('balance', r);
    if (marketPct <= -5 && roundPct >= -3) give('survivor', r);
    if (roundPct >= 10) give('rocket', r);
    if (currentStreak(history.slice(0, i + 1)).dir > 0 && currentStreak(history.slice(0, i + 1)).count >= 3) give('streak', r);
    if (h.action === 'hold' && roundPct > 0) give('turtle', r);
    if (h.end.total < startMoney) wasBelow = true;
    else if (wasBelow && h.end.total > startMoney) give('recover', r);
    if (roundPct < -10) give('lesson', r);
    if (predictionHit?.(r)) {
      hits++;
      if (hits >= 2) give('prophet', r);
    }
  });
  return earned;
}

/** 이번 라운드에 새로 얻은 업적 id 목록 */
export function newAchievements(earned, roundIndex) {
  return ACHIEVEMENTS.filter((a) => earned[a.id] === roundIndex).map((a) => a.id);
}
