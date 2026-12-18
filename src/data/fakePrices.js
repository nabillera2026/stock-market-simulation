// ⚠️ 가짜 데이터 ⚠️
// 개발용 임시 주가입니다. 실제 주가가 아닙니다.
// 6단계에서 실제 수정종가(2019년 12월~2022년 12월 월말)로 교체하고 검산합니다.
//
// 형식: { isFake, months: ['2019-12', ...], prices: { A: [월말가격, ...], ... } }
// 실제 데이터도 같은 형식으로 만들면 이 파일만 바꿔 끼우면 됩니다.

export const IS_FAKE_DATA = true;

// 2019-12 ~ 2022-12, 총 37개월
export const MONTHS = Array.from({ length: 37 }, (_, i) => {
  const total = 2019 * 12 + 11 + i; // 2019년 12월부터 i개월 뒤
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
});

// 라운드 경계(각 라운드 마지막 달)의 인덱스: 2019-12, 2020-03, 2020-09, 2021-03, 2021-09, 2022-03, 2022-12
const ANCHOR_INDEX = [0, 3, 9, 15, 21, 27, 36];

// 종목별 시작 가격과, 경계 시점의 가격 배수(시작 = 1). 대략적인 흐름만 흉내 낸 임의 값.
const SHAPES = {
  A: { start: 55800, anchors: [1, 0.86, 1.04, 1.46, 1.33, 1.25, 0.99] },
  B: { start: 30000, anchors: [1, 0.93, 2.6, 3.0, 4.2, 3.2, 1.75] },
  C: { start: 150000, anchors: [1, 1.15, 1.95, 1.75, 1.6, 1.05, 1.15] },
  D: { start: 120000, anchors: [1, 0.68, 1.48, 1.95, 1.75, 1.45, 1.3] },
  E: { start: 240000, anchors: [1, 1.12, 1.53, 2.65, 3.1, 2.7, 2.85] },
  F: { start: 25000, anchors: [1, 0.62, 0.72, 1.05, 1.15, 1.1, 1.08] },
  G: { start: 47000, anchors: [1, 0.72, 0.85, 1.15, 1.18, 1.25, 1.05] },
  H: { start: 230000, anchors: [1, 1.4, 1.25, 1.2, 1.25, 1.15, 1.35] },
};

// 항상 같은 값이 나오는 난수 (데이터가 실행할 때마다 바뀌지 않도록)
function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function roundToTick(price) {
  const tick = price < 10000 ? 10 : price < 50000 ? 50 : 100;
  return Math.max(tick, Math.round(price / tick) * tick);
}

function buildSeries(shape, seed) {
  const rand = seededRandom(seed);
  const series = [];
  for (let a = 0; a < ANCHOR_INDEX.length - 1; a += 1) {
    const i0 = ANCHOR_INDEX[a];
    const i1 = ANCHOR_INDEX[a + 1];
    for (let i = i0; i < i1; i += 1) {
      const t = (i - i0) / (i1 - i0);
      const base = shape.anchors[a] + (shape.anchors[a + 1] - shape.anchors[a]) * t;
      const noise = i === i0 ? 0 : (rand() - 0.5) * 0.08; // 경계 달은 정확히, 중간 달은 ±4% 흔들림
      series.push(roundToTick(shape.start * base * (1 + noise)));
    }
  }
  series.push(roundToTick(shape.start * shape.anchors[shape.anchors.length - 1]));
  return series;
}

export const PRICES = Object.fromEntries(
  Object.entries(SHAPES).map(([id, shape], k) => [id, buildSeries(shape, 1000 + k * 77)])
);

export const FAKE_MARKET_DATA = { isFake: IS_FAKE_DATA, months: MONTHS, prices: PRICES };
