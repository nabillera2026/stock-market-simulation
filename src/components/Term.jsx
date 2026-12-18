import { useEffect, useSyncExternalStore } from 'react';
import { GLOSSARY } from '../data/glossary.js';

// 화면 아래에 한 번에 하나의 용어 설명만 띄우는 아주 작은 저장소
let current = null;
const listeners = new Set();
let timer = null;
function setCurrent(term) {
  current = term;
  listeners.forEach((l) => l());
  clearTimeout(timer);
  if (term) timer = setTimeout(() => setCurrent(null), 6000);
}
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** 누르면 설명이 뜨는 용어. children이 없으면 용어 이름을 그대로 보여 준다. */
export function Term({ name, children }) {
  return (
    <button
      type="button"
      className="term"
      onClick={(e) => {
        e.stopPropagation();
        setCurrent(current === name ? null : name);
      }}
      aria-label={`${name} 뜻 보기`}
    >
      {children ?? name}
      <span className="term-mark" aria-hidden="true">?</span>
    </button>
  );
}

/** 앱마다 한 번 넣어 두면 용어를 눌렀을 때 설명이 나타난다. */
export function TermSheet() {
  const term = useSyncExternalStore(subscribe, () => current);
  useEffect(() => {
    if (!term) return undefined;
    const close = () => setCurrent(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [term]);
  if (!term) return null;
  return (
    <div className="term-sheet" role="status">
      <b>{term}</b>
      <p>{GLOSSARY[term]}</p>
    </div>
  );
}
