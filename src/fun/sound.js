// 효과음: 소리 파일 없이 브라우저에서 바로 만든다 (Web Audio).
// 수업 중 시끄럽지 않도록 기본은 꺼짐. 켜고 끈 설정은 이 기기에 저장한다.
const KEY = 'sms-sound';
let enabled = typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === 'on';
let ctx = null;
const listeners = new Set();

export const soundStore = {
  subscribe(l) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => enabled,
};

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** 버튼을 누를 때 호출 (브라우저는 사용자가 누른 순간에만 소리를 허락한다) */
export function toggleSound() {
  enabled = !enabled;
  localStorage.setItem(KEY, enabled ? 'on' : 'off');
  listeners.forEach((l) => l());
  if (enabled) {
    audio();
    play('achieve');
  }
}

function tone(ac, freq, at, dur, { type = 'sine', gain = 0.12, slideTo = null } = {}) {
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(ac, at, dur, gain = 0.08) {
  const t = ac.currentTime + at;
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  const g = ac.createGain();
  g.gain.value = gain;
  src.buffer = buf;
  src.connect(g).connect(ac.destination);
  src.start(t);
}

const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5;

const SOUNDS = {
  rocket: (ac) => [C5, E5, G5, C6].forEach((f, i) => tone(ac, f, i * 0.09, 0.25, { type: 'triangle' })),
  happy: (ac) => [E5, G5].forEach((f, i) => tone(ac, f, i * 0.1, 0.25, { type: 'triangle' })),
  calm: (ac) => [G5, E5].forEach((f, i) => tone(ac, f, i * 0.18, 0.35, { gain: 0.07 })),
  sad: (ac) => [E5, 440, 392].forEach((f, i) => tone(ac, f, i * 0.16, 0.3, { gain: 0.09 })),
  shock: (ac) => tone(ac, 330, 0, 0.7, { type: 'sawtooth', gain: 0.06, slideTo: 90 }),
  shield: (ac) => [G5, C6].forEach((f, i) => tone(ac, f, i * 0.12, 0.3, { type: 'square', gain: 0.05 })),
  achieve: (ac) => [C6, 1318.5, 1568].forEach((f, i) => tone(ac, f, i * 0.06, 0.18, { gain: 0.08 })),
  flip: (ac) => tone(ac, 900, 0, 0.06, { type: 'square', gain: 0.04, slideTo: 500 }),
  wrong: (ac) => tone(ac, 220, 0, 0.25, { type: 'triangle', gain: 0.08 }),
  drum: (ac) => {
    for (let i = 0; i < 16; i++) noise(ac, i * 0.1, 0.06, 0.05 + i * 0.006);
  },
  fanfare: (ac) => {
    noise(ac, 0, 0.6, 0.06);
    [C5, E5, G5, C6, G5, C6].forEach((f, i) => tone(ac, f, i * 0.1, i === 5 ? 0.6 : 0.18, { type: 'triangle' }));
  },
};
SOUNDS.defend = SOUNDS.shield;

/** 효과음 재생. 꺼져 있거나 지원하지 않는 브라우저면 아무것도 하지 않는다. */
export function play(kind) {
  if (!enabled || !SOUNDS[kind]) return;
  try {
    const ac = audio();
    if (ac) SOUNDS[kind](ac);
  } catch {
    /* 소리는 없어도 게임은 계속된다 */
  }
}
