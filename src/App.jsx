import { lazy, Suspense, useEffect, useState } from 'react';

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

export default function App() {
  const hash = useHash();
  const Screen = hash.startsWith('#/teacher') ? TeacherApp : hash.startsWith('#/solo') ? SoloApp : StudentApp;
  return (
    <Suspense fallback={<div className="app"><p className="center muted">불러오는 중…</p></div>}>
      <Screen />
    </Suspense>
  );
}
