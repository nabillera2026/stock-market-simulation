// 배경음악: 표지 화면에서 시작해 활동 내내 반복 재생한다.
// 음량과 끄기 설정은 이 기기에 저장한다.
import bgmUrl from '../assets/bgm.mp3';

const KEY = 'sms-music';
const DEFAULT = { volume: 0.35, muted: false };

function load() {
  try {
    return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...DEFAULT };
  }
}

let settings = load();
let audio = null;
let duck = 1; // 나레이션이 나오는 동안 잠깐 줄이는 비율
const listeners = new Set();
let snapshot = { ...settings, playing: false };

function emit() {
  snapshot = { ...settings, playing: !!audio && !audio.paused };
  listeners.forEach((l) => l());
}

function el() {
  if (!audio) {
    audio = new Audio(bgmUrl);
    audio.loop = true;
    audio.addEventListener('play', emit);
    audio.addEventListener('pause', emit);
  }
  return audio;
}

function apply() {
  const a = el();
  a.volume = Math.max(0, Math.min(1, settings.volume * duck));
  a.muted = settings.muted;
}

function save() {
  localStorage.setItem(KEY, JSON.stringify({ volume: settings.volume, muted: settings.muted }));
}

export const musicStore = {
  subscribe(l) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => snapshot,
};

/** 재생 시작. 브라우저가 막으면 false (사용자가 화면을 누를 때 다시 시도) */
export async function startMusic() {
  apply();
  try {
    await el().play();
    return true;
  } catch {
    return false;
  }
}

/** 자동 재생이 막혔을 때: 화면을 처음 누르는 순간 시작한다 */
export function startMusicOnFirstTouch() {
  const go = () => {
    startMusic();
    window.removeEventListener('pointerdown', go);
    window.removeEventListener('keydown', go);
  };
  window.addEventListener('pointerdown', go);
  window.addEventListener('keydown', go);
}

export function setVolume(v) {
  settings = { ...settings, volume: v, muted: v === 0 ? settings.muted : false };
  apply();
  save();
  if (audio?.paused && !settings.muted && v > 0) startMusic();
  emit();
}

export function toggleMute() {
  settings = { ...settings, muted: !settings.muted };
  apply();
  save();
  if (!settings.muted && audio?.paused) startMusic();
  emit();
}

/** 나레이션처럼 다른 소리가 나올 때 배경음악을 잠깐 작게 */
export function duckMusic(on) {
  duck = on ? 0.3 : 1;
  if (audio) apply();
}
