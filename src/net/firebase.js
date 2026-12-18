// Firebase 연결.
// - .env.local에 진짜 Firebase 설정값이 없거나 VITE_USE_EMULATOR=true이면
//   컴퓨터 안에서 돌아가는 '연습용 Firebase(에뮬레이터)'에 연결한다.
// - 개발 중 한 브라우저에서 여러 학생을 시험하려면 주소 끝에 ?sep=1 을 붙인다.
//   (탭마다 다른 사람으로 로그인됨)
import { initializeApp } from 'firebase/app';
import {
  initializeAuth,
  browserLocalPersistence,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
} from 'firebase/auth';
import { initializeFirestore, connectFirestoreEmulator, disableNetwork, enableNetwork } from 'firebase/firestore';

const env = import.meta.env;

export const usingEmulator = env.VITE_USE_EMULATOR === 'true' || !env.VITE_FIREBASE_API_KEY;

const config = usingEmulator
  ? { apiKey: 'demo-key', authDomain: 'demo-stock-sim.firebaseapp.com', projectId: 'demo-stock-sim', appId: 'demo-app' }
  : {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    };

const separateTabs = env.DEV && new URLSearchParams(window.location.search).has('sep');

export const app = initializeApp(config);
export const auth = initializeAuth(app, {
  persistence: separateTabs ? browserSessionPersistence : browserLocalPersistence,
  popupRedirectResolver: browserPopupRedirectResolver,
});
export const db = initializeFirestore(app, { ignoreUndefinedProperties: true });

// 휴대폰 화면이 꺼졌다 켜지거나 다른 앱에 갔다 돌아오면 연결을 바로 새로 맺는다.
// (그냥 두면 브라우저가 멈춰 둔 연결이 스스로 살아날 때까지 수십 초 걸릴 수 있음)
// 보내지 못한 주문은 지워지지 않고 다시 연결되면 자동으로 전송된다.
let lastHidden = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    lastHidden = Date.now();
  } else if (lastHidden && Date.now() - lastHidden > 5000) {
    disableNetwork(db)
      .then(() => enableNetwork(db))
      .catch(() => {});
  }
});

if (usingEmulator) {
  // 휴대폰에서 접속해도 이 컴퓨터의 에뮬레이터를 찾도록 현재 주소의 호스트를 쓴다.
  const host = window.location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
}
