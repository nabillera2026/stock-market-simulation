import { useEffect, useMemo, useState } from 'react';

/**
 * 라운드 수익률(%)에 따라 달라지는 리액션.
 * 결과에 들뜨거나 좌절하지 않도록, 한 줄 생각거리를 함께 보여 준다.
 */
export const REACTIONS = [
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

export function pickReaction(pct) {
  return REACTIONS.find((r) => pct >= r.min);
}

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

export default function Reaction({ pct }) {
  const r = pickReaction(pct);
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
  );
}
