import { lazy, Suspense, useEffect, useState } from 'react';
import IntroScreen from './screens/IntroScreen.jsx';
import SoundMenu from './components/SoundMenu.jsx';
import { startMusic, startMusicOnFirstTouch } from './fun/music.js';

// 주소 끝(#)으로 화면을 나눈다.
//   /            학생 입장
//   /#/teacher   교사 화면
//   /#/solo      혼자 해보기 (Firebase 없이 이 기기에서만)
const StudentApp = lazy(() => import('./StudentApp.jsx'));
const TeacherApp = lazy(() => import('./TeacherApp.jsx'));
const SoloApp = lazy(() => import('./SoloApp.jsx'));

function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

// 표지 화면은 브라우저 창을 열 때마다 한 번 (교사 화면에는 보여 주지 않음)
const INTRO_KEY = 'sms-intro-seen';

export default function App() {
  const hash = useHash();
  const [introSeen, setIntroSeen] = useState(() => sessionStorage.getItem(INTRO_KEY) === '1');
  const isTeacher = hash.startsWith('#/teacher');
  const Screen = isTeacher ? TeacherApp : hash.startsWith('#/solo') ? SoloApp : StudentApp;

  // 새로고침 등으로 표지를 건너뛴 경우: 음악을 다시 시도하고, 막히면 화면을 처음 누를 때 시작
  useEffect(() => {
    if (isTeacher || !introSeen) return;
    startMusic().then((ok) => {
      if (!ok) startMusicOnFirstTouch();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTeacher]);

  if (!isTeacher && !introSeen) {
    return (
      <IntroScreen
        onDone={() => {
          sessionStorage.setItem(INTRO_KEY, '1');
          setIntroSeen(true);
        }}
      />
    );
  }

  return (
    <Suspense fallback={<div className="app"><p className="center muted">불러오는 중…</p></div>}>
      <Screen />
      {!isTeacher && <SoundMenu />}
    </Suspense>
  );
}
