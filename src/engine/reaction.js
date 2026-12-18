// 라운드 결과 리액션 조건 (화면과 떼어 둔 순수 계산)
import { DEPOSIT_KEY } from './game.js';

const pct = (from, to) => ((to - from) / from) * 100;

/** 수익률만으로 고르는 기본 5단계 */
export const TIERS = [
  {
    min: 10,
    kind: 'rocket',
    emoji: '🚀',
    title: '대박! 로켓 발사!',
    note: '운이 좋았던 걸까요, 판단이 좋았던 걸까요? 다음에도 그럴지 생각해 봐요.',
    particles: ['🎉', '✨', '💰', '🎊'],
  },
  {
    min: 3,
    kind: 'happy',
    emoji: '😄',
    title: '좋아요! 자산이 늘었어요',
    note: '어떤 선택이 수익을 만들었는지 종목별 움직임을 확인해 봐요.',
    particles: ['🪙', '💵', '✨'],
  },
  {
    min: -3,
    kind: 'calm',
    emoji: '😌',
    title: '잔잔한 바다',
    note: '크게 오르지도 떨어지지도 않았어요. 안정적인 것도 하나의 전략이에요.',
    particles: ['🌊', '☁️'],
  },
  {
    min: -10,
    kind: 'sad',
    emoji: '😢',
    title: '아쉬워요, 자산이 줄었어요',
    note: '떨어진 이유를 뉴스에서 찾아봐요. 다음 라운드에 다시 기회가 있어요.',
    particles: ['💧', '💧', '☔'],
  },
  {
    min: -Infinity,
    kind: 'shock',
    emoji: '😱',
    title: '폭락! 멘탈 꽉 잡아요!',
    note: '한 곳에 몰려 있었나요? 분산투자가 왜 중요한지 떠올려 봐요.',
    particles: ['💥', '📉', '😵'],
  },
];

export function pickTier(p) {
  return TIERS.find((t) => p >= t.min);
}

/** 8종목을 똑같이 나눠 샀다고 칠 때의 이번 라운드 시장 평균 변화(%) */
export function marketAverage(market, round, stockIds) {
  const sum = stockIds.reduce((s, id) => s + pct(market.prices[id][round.tradeIdx], market.prices[id][round.evalIdx]), 0);
  return sum / stockIds.length;
}

/** 마지막 라운드부터 거꾸로 세어 같은 방향(수익/손실)이 몇 번 이어졌는지 */
export function currentStreak(history) {
  let dir = 0;
  let count = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const d = Math.sign(history[i].end.total - history[i].before.total);
    if (d === 0) break;
    if (dir === 0) dir = d;
    if (d !== dir) break;
    count++;
  }
  return { dir, count };
}

const fmt = (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}%`;

/**
 * 이번 라운드 리액션을 고른다.
 * 하락장일 때는 기본 5단계보다 '방패(예금)'나 '선방(시장보다 덜 잃음)'을 먼저 보여 준다.
 * @returns {{ main: object, streak: object|null, roundPct: number, marketPct: number }}
 */
export function buildReaction(history, market, round, stockIds) {
  const h = history[history.length - 1];
  const roundPct = pct(h.before.total, h.end.total);
  const marketPct = marketAverage(market, round, stockIds);
  const depositWeight = h.afterTrade.weights[DEPOSIT_KEY] ?? 0;
  const bearMarket = marketPct <= -3;

  let main;
  if (bearMarket && depositWeight >= 0.5 && roundPct >= -3) {
    main = {
      kind: 'shield',
      emoji: '🛡️',
      title: '방패 성공! 예금이 지켜 줬어요',
      note: `주식 시장 평균이 ${fmt(marketPct)} 움직이는 동안 예금 비중 ${(depositWeight * 100).toFixed(0)}%가 자산을 지켰어요. 이것이 안전성이에요.`,
      particles: ['🛡️', '✨'],
    };
  } else if (bearMarket && roundPct - marketPct >= 5 && roundPct < 3) {
    main = {
      kind: 'defend',
      emoji: '💪',
      title: '선방했어요!',
      note: `시장 평균(${fmt(marketPct)})보다 ${(roundPct - marketPct).toFixed(1)}%p 덜 잃었어요. 무엇이 손실을 줄였을까요?`,
      particles: ['💪', '⭐'],
    };
  } else {
    main = pickTier(roundPct);
  }

  const { dir, count } = currentStreak(history);
  let streak = null;
  if (count >= 3 && dir > 0) {
    streak = { kind: 'win', text: `🔥 ${count}연승!`, note: '연승이 계속될까요? 시장은 늘 바뀌어요.' };
  } else if (count >= 3 && dir < 0) {
    streak = { kind: 'lose', text: `🌧️ ${count}연패… 장마철이에요`, note: '버티는 것도, 전략을 바꾸는 것도 선택이에요.' };
  }

  return { main, streak, roundPct, marketPct };
}
