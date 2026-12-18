// 보안 규칙 테스트: npm run test:rules (연습용 Firebase를 켜고 실행됨)
import { readFileSync } from 'node:fs';
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const CODE = '123456';
let env;

const google = { firebase: { sign_in_provider: 'google.com' } };
const anon = { firebase: { sign_in_provider: 'anonymous' } };

const teacher = () => env.authenticatedContext('teacher', google).firestore();
const otherTeacher = () => env.authenticatedContext('teacher2', google).firestore();
const student = (uid) => env.authenticatedContext(uid, anon).firestore();
const nobody = () => env.unauthenticatedContext().firestore();

async function setClass(data) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'classes', CODE), { ownerUid: 'teacher', roundIndex: 0, ...data });
  });
}

function joinBatch(db, uid, number, nickname = '불개미') {
  const b = writeBatch(db);
  b.set(doc(db, 'classes', CODE, 'numbers', String(number)), { uid });
  b.set(doc(db, 'classes', CODE, 'players', uid), {
    number,
    nickname,
    displayName: `${String(number).padStart(2, '0')}_${nickname}`,
    joinedAt: new Date(),
  });
  return b;
}

const order = (uid, round) => ({ uid, round, order: { trades: { A: 1 }, cancelDepositIds: [], newDeposit: 0 }, submittedAt: new Date() });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rules-test',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await setClass({ phase: 'trade', roundIndex: 2 });
});

describe('수업 만들기와 진행', () => {
  it('구글 로그인 교사는 수업을 만들 수 있다', async () => {
    await assertSucceeds(setDoc(doc(teacher(), 'classes', '654321'), { ownerUid: 'teacher', phase: 'lobby' }));
  });
  it('익명 학생은 수업을 만들 수 없다', async () => {
    await assertFails(setDoc(doc(student('s1'), 'classes', '654321'), { ownerUid: 's1', phase: 'lobby' }));
  });
  it('다른 교사는 남의 수업을 진행할 수 없다', async () => {
    await assertFails(updateDoc(doc(otherTeacher(), 'classes', CODE), { phase: 'result' }));
  });
  it('학생은 수업 단계를 바꿀 수 없다', async () => {
    await assertFails(updateDoc(doc(student('s1'), 'classes', CODE), { phase: 'result' }));
  });
  it('로그인하지 않으면 수업을 읽을 수 없다', async () => {
    await assertFails(getDoc(doc(nobody(), 'classes', CODE)));
  });
});

describe('입장', () => {
  it('번호와 별명으로 입장할 수 있다', async () => {
    await assertSucceeds(joinBatch(student('s1'), 's1', 7).commit());
  });
  it('이미 쓰인 번호로는 입장할 수 없다', async () => {
    await joinBatch(student('s1'), 's1', 7).commit();
    await assertFails(joinBatch(student('s2'), 's2', 7).commit());
  });
  it('다른 학생 이름으로 입장할 수 없다', async () => {
    await assertFails(joinBatch(student('s1'), 's2', 8).commit());
  });
  it('41번 이상이나 1글자 별명은 안 된다', async () => {
    await assertFails(joinBatch(student('s1'), 's1', 41).commit());
    await assertFails(joinBatch(student('s2'), 's2', 9, '가').commit());
  });
  it('입장한 뒤 별명을 스스로 바꿀 수 없다 (교사만 가능)', async () => {
    await joinBatch(student('s1'), 's1', 7).commit();
    await assertFails(updateDoc(doc(student('s1'), 'classes', CODE, 'players', 's1'), { nickname: '바꿈' }));
    await assertSucceeds(updateDoc(doc(teacher(), 'classes', CODE, 'players', 's1'), { nickname: '바꿈' }));
  });
});

describe('주문', () => {
  it('지금 라운드에 자기 주문을 낼 수 있고, 다시 내서 고칠 수 있다', async () => {
    const db = student('s1');
    await assertSucceeds(setDoc(doc(db, 'classes', CODE, 'orders', '2_s1'), order('s1', '2')));
    await assertSucceeds(setDoc(doc(db, 'classes', CODE, 'orders', '2_s1'), order('s1', '2')));
  });
  it('다른 학생 이름으로 주문할 수 없다', async () => {
    await assertFails(setDoc(doc(student('s1'), 'classes', CODE, 'orders', '2_s2'), order('s2', '2')));
  });
  it('지난 라운드나 다음 라운드 주문은 낼 수 없다', async () => {
    await assertFails(setDoc(doc(student('s1'), 'classes', CODE, 'orders', '1_s1'), order('s1', '1')));
    await assertFails(setDoc(doc(student('s1'), 'classes', CODE, 'orders', '3_s1'), order('s1', '3')));
  });
  it('마감 중이거나 결과 공개 중에는 주문할 수 없다', async () => {
    await setClass({ phase: 'closing', roundIndex: 2 });
    await assertFails(setDoc(doc(student('s1'), 'classes', CODE, 'orders', '2_s1'), order('s1', '2')));
    await setClass({ phase: 'result', roundIndex: 2 });
    await assertFails(setDoc(doc(student('s1'), 'classes', CODE, 'orders', '2_s1'), order('s1', '2')));
  });
  it('연습 라운드에는 연습 주문(P)만 낼 수 있다', async () => {
    await setClass({ phase: 'practice-trade', roundIndex: -1 });
    await assertSucceeds(setDoc(doc(student('s1'), 'classes', CODE, 'orders', 'P_s1'), order('s1', 'P')));
    await assertFails(setDoc(doc(student('s1'), 'classes', CODE, 'orders', '0_s1'), order('s1', '0')));
  });
  it('다른 학생의 주문은 읽을 수 없고, 교사는 읽을 수 있다', async () => {
    await setDoc(doc(student('s1'), 'classes', CODE, 'orders', '2_s1'), order('s1', '2'));
    await assertSucceeds(getDoc(doc(student('s1'), 'classes', CODE, 'orders', '2_s1')));
    await assertFails(getDoc(doc(student('s2'), 'classes', CODE, 'orders', '2_s1')));
    await assertSucceeds(getDoc(doc(teacher(), 'classes', CODE, 'orders', '2_s1')));
  });
  it('아직 내지 않은 자기 주문 자리는 확인할 수 있다', async () => {
    await assertSucceeds(getDoc(doc(student('s1'), 'classes', CODE, 'orders', '2_s1')));
  });
});

describe('잔액·점수·순위', () => {
  it('학생은 자기 잔액을 고칠 수 없다', async () => {
    await assertFails(setDoc(doc(student('s1'), 'classes', CODE, 'states', 's1'), { cash: 999999999 }));
  });
  it('교사는 잔액을 저장할 수 있고, 학생은 자기 것만 읽는다', async () => {
    await assertSucceeds(setDoc(doc(teacher(), 'classes', CODE, 'states', 's1'), { cash: 1 }));
    await assertSucceeds(getDoc(doc(student('s1'), 'classes', CODE, 'states', 's1')));
    await assertFails(getDoc(doc(student('s2'), 'classes', CODE, 'states', 's1')));
  });
  it('다른 교사는 남의 반 잔액을 읽거나 고칠 수 없다', async () => {
    await assertFails(getDoc(doc(otherTeacher(), 'classes', CODE, 'states', 's1')));
    await assertFails(setDoc(doc(otherTeacher(), 'classes', CODE, 'states', 's1'), { cash: 1 }));
  });
});
