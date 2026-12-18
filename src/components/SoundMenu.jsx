import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { musicStore, setVolume, toggleMute } from '../fun/music.js';
import { soundStore, toggleSound } from '../fun/sound.js';

/** 화면 오른쪽 가장자리에 붙은 소리 메뉴: 배경음악 음량 + 효과음 켜고 끄기 */
export default function SoundMenu() {
  const music = useSyncExternalStore(musicStore.subscribe, musicStore.get);
  const effects = useSyncExternalStore(soundStore.subscribe, soundStore.get);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // 메뉴 밖을 누르면 닫기
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);

  const silent = music.muted || music.volume === 0;
  const pct = Math.round(music.volume * 100);

  return (
    <div ref={ref} className={`sound-menu ${open ? 'open' : ''}`}>
      <button type="button" className="sound-menu-tab" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="소리 설정 열기">
        {silent ? '🔇' : '🎵'}
      </button>
      {open && (
        <div className="sound-menu-panel" role="dialog" aria-label="소리 설정">
          <div className="sound-row">
            <b>🎵 배경음악</b>
            <button type="button" className="chip" onClick={toggleMute}>
              {music.muted ? '켜기' : '끄기'}
            </button>
          </div>
          <div className="volume-row">
            <span aria-hidden="true">🔈</span>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={music.muted ? 0 : pct}
              onChange={(e) => setVolume(Number(e.target.value) / 100)}
              aria-label="배경음악 음량"
            />
            <span aria-hidden="true">🔊</span>
          </div>
          <div className="muted small center">{music.muted ? '꺼짐' : `음량 ${pct}%`}</div>
          <div className="sound-row sound-row-split">
            <b>✨ 효과음</b>
            <button type="button" className={`chip ${effects ? 'chip-on' : ''}`} onClick={toggleSound} aria-pressed={effects}>
              {effects ? '켜짐' : '꺼짐'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
