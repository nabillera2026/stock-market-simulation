import { useSyncExternalStore } from 'react';
import { soundStore, toggleSound } from '../fun/sound.js';

export default function SoundToggle() {
  const on = useSyncExternalStore(soundStore.subscribe, soundStore.get);
  return (
    <button type="button" className="sound-toggle" onClick={toggleSound} aria-pressed={on} aria-label={on ? '효과음 끄기' : '효과음 켜기'}>
      {on ? '🔊' : '🔇'}
    </button>
  );
}
