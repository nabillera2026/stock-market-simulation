import { useEffect, useMemo, useState } from 'react';

/** 숫자가 from에서 to까지 올라가거나 내려가는 효과 ('동작 줄이기' 설정이면 바로 표시) */
export function useCountUp(from, to, ms = 1200) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [value, setValue] = useState(reduce ? to : from);
  useEffect(() => {
    if (reduce) {
      setValue(to);
      return undefined;
    }
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - (1 - t) ** 3;
      setValue(Math.round(from + (to - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, ms, reduce]);
  return value;
}

/** reaction: engine/reaction.js의 buildReaction 결과 */
export default function Reaction({ reaction }) {
  const { main: r, streak } = reaction;
  // 매번 같은 자리에 뿌려지도록 순서로 위치를 정한다 (화면이 다시 그려져도 흔들리지 않음)
  const bits = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        ch: r.particles[i % r.particles.length],
        left: (i * 37 + 11) % 100,
        delay: ((i * 53) % 10) / 10,
        size: 16 + ((i * 7) % 12),
      })),
    [r]
  );

  return (
    <>
      <div className={`reaction reaction-${r.kind}`} role="status">
        <div className="reaction-particles" aria-hidden="true">
          {bits.map((b, i) => (
            <span key={i} style={{ left: `${b.left}%`, animationDelay: `${b.delay}s`, fontSize: b.size }}>
              {b.ch}
            </span>
          ))}
        </div>
        <div className="reaction-emoji" aria-hidden="true">
          {r.emoji}
        </div>
        <div className="reaction-text">
          <b>{r.title}</b>
          <p>{r.note}</p>
        </div>
      </div>
      {streak && (
        <div className={`streak streak-${streak.kind}`}>
          <b>{streak.text}</b> <span>{streak.note}</span>
        </div>
      )}
    </>
  );
}
