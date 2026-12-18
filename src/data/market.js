// 게임에 쓰는 시장 데이터 묶음. 6단계에서 실제 데이터로 바꿀 때 이 파일의 import만 바꾼다.
import { FAKE_MARKET_DATA } from './fakePrices.js';
import { ROUNDS } from './rounds.js';

export const MARKET = {
  isFake: FAKE_MARKET_DATA.isFake,
  months: FAKE_MARKET_DATA.months,
  prices: FAKE_MARKET_DATA.prices,
  rounds: ROUNDS,
};
