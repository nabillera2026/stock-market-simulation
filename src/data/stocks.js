// 게임 속 종목 목록.
// realName은 게임이 끝난 뒤에만 공개한다. (PRD 4.2 — 실제 기업은 교사 확인 필요)
export const STOCKS = [
  { id: 'A', name: 'A 반도체', realName: '삼성전자' },
  { id: 'B', name: 'B 플랫폼', realName: '카카오' },
  { id: 'C', name: 'C 바이오', realName: '셀트리온' },
  { id: 'D', name: 'D 자동차', realName: '현대차' },
  { id: 'E', name: 'E 배터리', realName: '삼성SDI' },
  { id: 'F', name: 'F 항공', realName: '대한항공' },
  { id: 'G', name: 'G 금융', realName: 'KB금융' },
  { id: 'H', name: 'H 식품', realName: '농심' },
];

export const STOCK_IDS = STOCKS.map((s) => s.id);

export const START_MONEY = 10_000_000;
