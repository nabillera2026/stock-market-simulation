// 학생 쪽 Firebase 작업: 익명 로그인, 입장, 주문 제출, 실시간 구독
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc, writeBatch, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { compactOrder } from '../engine/classroom.js';

/** 로그인된 사용자(없으면 익명 로그인)를 돌려준다. 같은 기기에서는 같은 사용자로 유지된다. */
export function ensureAnonymousUser() {
  return new Promise((resolve, reject) => {
    const stop = onAuthStateChanged(auth, (user) => {
      stop();
      if (user) resolve(user);
      else signInAnonymously(auth).then((c) => resolve(c.user), reject);
    });
  });
}

/** 정해진 시간 안에 끝나지 않으면 code 'timeout' 오류를 낸다 (화면이 멈춘 채 기다리지 않도록) */
export function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'timeout' })), ms)
    ),
  ]);
}

export function displayNameOf(number, nickname) {
  return `${String(number).padStart(2, '0')}_${nickname}`;
}

export function validateJoin(code, number, nickname) {
  if (!/^[0-9]{6}$/.test(code)) return '수업 코드는 숫자 6자리예요.';
  if (!Number.isInteger(number) || number < 1 || number > 40) return '번호는 1~40 사이로 입력해 주세요.';
  const n = nickname.trim();
  if (n.length < 2 || n.length > 8) return '별명은 2~8글자로 입력해 주세요.';
  if (/[_/\\.#$[\]]/.test(n)) return '별명에 기호(_ / . # $ [ ])는 쓸 수 없어요.';
  return null;
}

/** 수업 입장. 이미 입장한 기기라면 기존 정보를 그대로 돌려준다. */
export async function joinClass(code, number, nickname, uid) {
  const cls = await getDoc(doc(db, 'classes', code));
  if (!cls.exists()) throw new Error('수업 코드를 찾을 수 없어요. 선생님 화면의 숫자 6자리를 확인해 주세요.');

  const meRef = doc(db, 'classes', code, 'players', uid);
  const me = await getDoc(meRef);
  if (me.exists()) return me.data();

  const taken = `${number}번은 이미 입장했어요. 번호를 확인하고, 맞다면 선생님께 말해 주세요.`;
  // 먼저 번호가 비어 있는지 확인한다. (보안 규칙이 중복을 막지만, 거절된 쓰기는 응답이 늦을 수 있어 미리 알려 준다)
  const numRef = doc(db, 'classes', code, 'numbers', String(number));
  const numSnap = await getDoc(numRef);
  if (numSnap.exists() && numSnap.data().uid !== uid) throw new Error(taken);

  const name = nickname.trim();
  const player = { number, nickname: name, displayName: displayNameOf(number, name), joinedAt: serverTimestamp() };
  const batch = writeBatch(db);
  if (!numSnap.exists()) batch.set(numRef, { uid });
  batch.set(meRef, player);
  try {
    await withTimeout(batch.commit(), 10000);
  } catch (e) {
    if (e.code === 'permission-denied') throw new Error(taken);
    if (e.code === 'timeout') throw new Error('응답이 없어요. 화면을 새로고침한 뒤 다시 입장해 주세요.');
    throw e;
  }
  return player;
}

export async function getMyPlayer(code, uid) {
  const snap = await getDoc(doc(db, 'classes', code, 'players', uid));
  return snap.exists() ? snap.data() : null;
}

/** 주문 제출. 같은 라운드에 다시 내면 덮어쓰므로 여러 번 눌러도 주문은 하나뿐이다. */
export function sendOrder(code, uid, roundKey, order) {
  const write = setDoc(doc(db, 'classes', code, 'orders', `${roundKey}_${uid}`), {
    uid,
    round: roundKey,
    order: compactOrder(order),
    submittedAt: serverTimestamp(),
  });
  return withTimeout(write, 10000);
}

/** 문서 하나를 실시간으로 구독. 없으면 null을 넘긴다. 구독을 멈추는 함수를 돌려준다. */
export function watchDoc(path, onData, onError) {
  return onSnapshot(
    doc(db, ...path),
    (snap) => onData(snap.exists() ? snap.data() : null),
    (e) => onError?.(e)
  );
}

/**
 * 내 주문을 구독한다. 서버가 아직 받지 못한 주문이면 pending: true를 붙인다.
 * (인터넷이 끊겨도 '제출 완료'로 잘못 보이지 않도록)
 */
export function watchMyOrder(path, onData) {
  return onSnapshot(doc(db, ...path), { includeMetadataChanges: true }, (snap) =>
    onData(snap.exists() ? { ...snap.data(), pending: snap.metadata.hasPendingWrites } : null)
  );
}
