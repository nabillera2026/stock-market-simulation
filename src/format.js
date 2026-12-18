export function won(n) {
  return `${Math.round(n).toLocaleString('ko-KR')}원`;
}

/** 등락 표시: 상승 빨강 ▲, 하락 파랑 ▼ */
export function changeInfo(from, to) {
  const pct = from > 0 ? ((to - from) / from) * 100 : 0;
  if (pct > 0.005) return { pct, cls: 'up', text: `▲ ${pct.toFixed(1)}%` };
  if (pct < -0.005) return { pct, cls: 'down', text: `▼ ${Math.abs(pct).toFixed(1)}%` };
  return { pct: 0, cls: 'flat', text: '0.0%' };
}

export function signedPct(pct) {
  const cls = pct > 0.005 ? 'up' : pct < -0.005 ? 'down' : 'flat';
  const text = `${pct > 0 ? '+' : ''}${pct.toFixed(2)}%`;
  return { cls, text };
}

export function monthLabel(m) {
  const [y, mm] = m.split('-');
  return `${y}.${Number(mm)}`;
}
