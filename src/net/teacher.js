// 교사 쪽 Firebase 작업: 로그인, 수업 만들기, 라운드 시작·마감
// 잔액·점수·순위 계산은 이 노트북에서 하고 결과만 저장한다. (PRD 7장)
import { GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut } from 'firebase/auth';
import {
  doc,
  collection,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
  runTransaction,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, usingEmulator } from './firebase.js';
import { STOCK_IDS, START_MONEY } from '../data/stocks.js';
import { initPlayerState, closeAll, advanceAll, revealedPrices } from '../engine/classroom.js';

export async function signInTeacher() {
  if (usingEmulator) {
    // 연습용 Firebase 전용: 가짜 구글 계정으로 로그인
    const fake = JSON.stringify({ sub: 'demo-teacher', email: 'teacher@example.com', email_verified: true, name: '연습 교사' });
    return signInWithCredential(auth, GoogleAuthProvider.credential(fake));
  }
  return signInWithPopup(auth, new GoogleAuthProvider());
}

export const signOutTeacher = () => signOut(auth);

export function isGoogleUser(user) {
  return !!user && user.providerData.some((p) => p.providerId === 'google.com');
}

/** 새 수업 만들기: 겹치지 않는 숫자 6자리 코드를 발급한다. */
export async function createClass(uid) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const ref = doc(db, 'classes', code);
    const created = await runTransaction(db, async (tx) => {
      if ((await tx.get(ref)).exists()) return false;
      tx.set(ref, { ownerUid: uid, phase: 'lobby', roundIndex: -1, revealed: null, createdAt: serverTimestamp() });
      return true;
    });
    if (created) return code;
  }
  throw new Error('수업 코드를 만들지 못했어요. 다시 시도해 주세요.');
}

export async function getClass(code) {
  const snap = await getDoc(doc(db, 'classes', code));
  return snap.exists() ? snap.data() : null;
}

const classRef = (code) => doc(db, 'classes', code);
const stateRef = (code, uid) => doc(db, 'classes', code, 'states', uid);

async function readAll(code, name) {
  const snap = await getDocs(collection(db, 'classes', code, name));
  return Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
}

async function readOrders(code, roundKey) {
  const snap = await getDocs(query(collection(db, 'classes', code, 'orders'), where('round', '==', roundKey)));
  return Object.fromEntries(snap.docs.map((d) => [d.data().uid, d.data().order]));
}

/** 현재 단계가 예상과 같을 때만 단계를 바꾼다. (버튼을 두 번 눌러도 한 번만 진행) */
async function changePhase(code, expected, update) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(classRef(code));
    const c = snap.data();
    if (!expected.includes(c.phase)) return false;
    tx.update(classRef(code), update);
    return true;
  });
}

export const startPractice = (code) => changePhase(code, ['lobby'], { phase: 'practice-trade' });
export const closePractice = (code) => changePhase(code, ['practice-trade'], { phase: 'practice-result' });

/**
 * 라운드 시작: 학생 상태를 다음 라운드로 넘기고(처음이면 새로 만들고), 매매 직전까지의 가격을 공개한다.
 * 1라운드가 시작된 뒤 처음 보이는 학생은 지각생(순위 제외)으로 만든다.
 */
export async function startRound(code, roundIndex, market) {
  const cls = await getClass(code);
  const okPhases = roundIndex === 0 ? ['lobby', 'practice-trade', 'practice-result'] : ['result'];
  if (!okPhases.includes(cls.phase) || (roundIndex > 0 && cls.roundIndex !== roundIndex - 1)) return false;

  const players = await readAll(code, 'players');
  const states = advanceAll(await readAll(code, 'states'), market);
  const batch = writeBatch(db);
  for (const uid of Object.keys(players)) {
    const st = states[uid] ?? initPlayerState(STOCK_IDS, START_MONEY, roundIndex, roundIndex > 0);
    batch.set(stateRef(code, uid), st);
  }
  batch.update(classRef(code), {
    phase: 'trade',
    roundIndex,
    revealed: revealedPrices(market, market.rounds[roundIndex].tradeIdx),
    roundStartedAt: serverTimestamp(),
  });
  await batch.commit();
  return true;
}

/** 매매 중에 들어온 지각생의 상태를 바로 만든다. 이미 있으면 그대로 둔다. */
export async function ensureLateState(code, uid, roundIndex) {
  return runTransaction(db, async (tx) => {
    const c = (await tx.get(classRef(code))).data();
    if (c.phase !== 'trade' || c.roundIndex !== roundIndex) return false;
    const ref = stateRef(code, uid);
    if ((await tx.get(ref)).exists()) return false;
    tx.set(ref, initPlayerState(STOCK_IDS, START_MONEY, roundIndex, true));
    return true;
  });
}

/**
 * 라운드 마감.
 * 1) 먼저 '마감 중'으로 바꿔 새 주문을 막는다 (보안 규칙이 'trade'일 때만 주문을 받음)
 * 2) 모든 주문을 읽어 계산하고, 결과와 '결과 공개' 단계를 한 번에 저장한다.
 * 중간에 노트북이 꺼져도 '마감 중' 상태에서 다시 누르면 이어서 처리된다.
 */
export async function closeRound(code, roundIndex, market) {
  const cls = await getClass(code);
  if (cls.roundIndex !== roundIndex) return { ok: false };
  if (cls.phase === 'trade') {
    const changed = await changePhase(code, ['trade'], { phase: 'closing' });
    if (!changed) return { ok: false };
  } else if (cls.phase !== 'closing') {
    return { ok: false };
  }

  const orders = await readOrders(code, String(roundIndex));
  const { states, rejected } = closeAll(await readAll(code, 'states'), orders, market);
  const batch = writeBatch(db);
  for (const [uid, st] of Object.entries(states)) batch.set(stateRef(code, uid), st);
  batch.update(classRef(code), {
    phase: 'result',
    revealed: revealedPrices(market, market.rounds[roundIndex].evalIdx),
  });
  await batch.commit();
  return { ok: true, rejected };
}

/** 마지막 라운드 결과 뒤: 게임 종료 */
export async function finishGame(code, market) {
  const cls = await getClass(code);
  if (cls.phase !== 'result' || cls.roundIndex !== market.rounds.length - 1) return false;
  const states = advanceAll(await readAll(code, 'states'), market);
  const batch = writeBatch(db);
  for (const [uid, st] of Object.entries(states)) batch.set(stateRef(code, uid), st);
  batch.update(classRef(code), { phase: 'final' });
  await batch.commit();
  return true;
}

/** 컬렉션 전체를 실시간으로 구독 ({ id: data }) */
export function watchCollection(code, name, onData) {
  return onSnapshot(collection(db, 'classes', code, name), (snap) =>
    onData(Object.fromEntries(snap.docs.map((d) => [d.id, d.data()])))
  );
}

/** 이번 라운드 주문을 실시간으로 구독 ({ uid: true }) */
export function watchOrders(code, roundKey, onData) {
  return onSnapshot(query(collection(db, 'classes', code, 'orders'), where('round', '==', roundKey)), (snap) =>
    onData(Object.fromEntries(snap.docs.map((d) => [d.data().uid, true])))
  );
}
