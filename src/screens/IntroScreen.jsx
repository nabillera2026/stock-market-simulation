import { useEffect, useRef, useState } from 'react';
import introImage from '../assets/intro.webp';
import narration from '../assets/intro-narration.wav';
import { startMusic, duckMusic } from '../fun/music.js';

/**
 * 처음 들어올 때 보여 주는 표지 화면 + 나레이션 + 배경음악.
 * 브라우저는 사용자가 화면을 누르기 전에는 소리 자동 재생을 막는 경우가 많다.
 * 그래서 먼저 자동 재생을 시도하고, 막히면 '시작하기'를 누르는 순간 들려준 뒤 넘어간다.
 */
export default function IntroScreen({ onDone }) {
  const audioRef = useRef(null);
  const playedRef = useRef(false); // 나레이션을 이미 들려줬는지
  const [waiting, setWaiting] = useState(false); // 버튼을 누른 뒤 나레이션이 끝나기를 기다리는 중

  useEffect(() => {
    const a = new Audio(narration);
    audioRef.current = a;
    a.addEventListener('play', () => duckMusic(true));
    a.addEventListener('ended', () => duckMusic(false));
    startMusic();
    a.play()
      .then(() => {
        playedRef.current = true;
      })
      .catch(() => {
        /* 자동 재생이 막힘: 버튼을 누를 때 재생한다 */
      });
    return () => {
      a.pause();
      duckMusic(false);
    };
  }, []);

  const start = () => {
    startMusic(); // 버튼을 누른 순간이라 브라우저가 허락한다
    const a = audioRef.current;
    if (playedRef.current || !a) {
      onDone();
      return;
    }
    // 막혔던 나레이션을 지금 들려주고, 끝나면 넘어간다 (최대 4초)
    playedRef.current = true;
    setWaiting(true);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onDone();
    };
    a.addEventListener('ended', finish, { once: true });
    setTimeout(finish, 4000);
    a.play().catch(finish);
  };

  return (
    <div className="intro">
      <img src={introImage} alt="주식 투자 시뮬레이션 — 같은 자본, 다른 선택, 다른 결과" className="intro-image" />
      <div className="intro-bottom">
        <button className="btn primary big intro-start" onClick={start} disabled={waiting}>
          {waiting ? '🔊 …' : '시작하기 ▶'}
        </button>
        <p className="intro-note">🔊 소리가 나와요 · 음량은 화면 오른쪽 🎵 버튼으로 조절해요</p>
      </div>
    </div>
  );
}
