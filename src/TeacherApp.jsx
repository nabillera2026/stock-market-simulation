import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, usingEmulator } from './net/firebase.js';
import {
  signInTeacher,
  signOutTeacher,
  isGoogleUser,
  createClass,
  getClass,
  startPractice,
  closePractice,
  startRound,
  closeRound,
  finishGame,
  ensureLateState,
  watchCollection,
  watchOrders,
} from './net/teacher.js';
import { watchDoc } from './net/student.js';
import { MARKET } from './data/market.js';
import { currentSnapshot } from './engine/game.js';
import { won } from './format.js';

// 교사가 마지막으로 연 수업 코드 (노트북을 껐다 켜도 이어서 진행)
const CLASS_KEY = 'sms-teacher-class';

const PHASE_LABEL = {
  lobby: '입장 대기',
  'practice-trade': '연습 라운드 매매 중',
  'practice-result': '연습 라운드 결과 공개',
  trade: '매매 중',
  closing: '마감 처리 중',
  result: '결과 공개',
  final: '게임 종료',
};

function LoginView({ error, onLogin }) {
  return (
    <section className="screen start">
      <h1>👩‍🏫 교사 화면</h1>
      <p className="lead">주식투자 시뮬레이션 수업 진행</p>
      <button className="btn primary big" onClick={onLogin}>
        {usingEmulator ? '연습용 교사 계정으로 로그인' : '구글 계정으로 로그인'}
      </button>
      {error && <p className="errors">{error}</p>}
      <p className="muted small center">
        <a href="#/solo">혼자 해보기</a>
      </p>
    </section>
  );
}

function StartView({ user, lastCode, onCreate, onOpen, busy }) {
  return (
    <section className="screen">
      <h2>수업 시작</h2>
      <p className="muted small">{user.email} 로 로그인됨</p>
      <button className="btn primary big" onClick={onCreate} disabled={busy}>
        {busy ? '만드는 중…' : '새 수업 만들기'}
      </button>
      {lastCode && (
        <button className="btn ghost big" onClick={() => onOpen(lastCode)} disabled={busy}>
          지난 수업({lastCode}) 이어서 진행
        </button>
      )}
      <div className="card">
        <h3>다른 기능</h3>
        <p>
          <a href="#/solo">혼자 해보기</a> — 수업 전에 게임을 직접 해 볼 수 있습니다.
        </p>
        <button className="btn small ghost" onClick={signOutTeacher}>
          로그아웃
        </button>
      </div>
    </section>
  );
}

function ClassView({ code, onLeave }) {
  const [cls, setCls] = useState(null);
  const [players, setPlayers] = useState({});
  const [states, setStates] = useState({});
  const [submitted, setSubmitted] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const market = MARKET;

  useEffect(() => {
    const stops = [
      watchDoc(['classes', code], setCls),
      watchCollection(code, 'players', setPlayers),
      watchCollection(code, 'states', setStates),
    ];
    return () => stops.forEach((s) => s());
  }, [code]);

  const isPractice = cls?.phase?.startsWith('practice');
  const roundKey = cls ? (isPractice ? 'P' : String(cls.roundIndex)) : null;

  useEffect(() => {
    if (roundKey === null) return undefined;
    setSubmitted({});
    return watchOrders(code, roundKey, setSubmitted);
  }, [code, roundKey]);

  // 매매 중에 늦게 들어온 학생은 바로 참여할 수 있게 상태를 만들어 준다
  useEffect(() => {
    if (cls?.phase !== 'trade') return;
    for (const uid of Object.keys(players)) {
      if (!states[uid]) ensureLateState(code, uid, cls.roundIndex).catch(() => {});
    }
  }, [cls?.phase, cls?.roundIndex, players, states, code]);

  const run = async (fn, doneText = '') => {
    setBusy(true);
    setMessage('');
    try {
      const r = await fn();
      if (r?.rejected?.length) setMessage(`잘못된 주문 ${r.rejected.length}건은 처리하지 않고 기존 보유를 유지했습니다.`);
      else if (doneText) setMessage(doneText);
    } catch (e) {
      setMessage(`문제가 생겼어요: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const rows = useMemo(
    () =>
      Object.entries(players)
        .map(([uid, p]) => ({ uid, ...p, state: states[uid] }))
        .sort((a, b) => a.number - b.number),
    [players, states]
  );

  if (!cls) return <section className="screen notice"><p className="big-text">수업을 불러오는 중…</p></section>;

  const r = cls.roundIndex;
  const lastRound = market.rounds.length - 1;
  const inGame = ['trade', 'closing', 'result', 'final'].includes(cls.phase);
  const activeCount = isPractice ? rows.length : rows.filter((row) => row.state && row.state.roundIndex === r).length;
  const submittedCount = Object.keys(submitted).length;

  let controls = null;
  if (cls.phase === 'lobby') {
    controls = (
      <>
        <button className="btn primary big" disabled={busy || rows.length === 0} onClick={() => run(() => startPractice(code))}>
          연습 라운드 시작
        </button>
        <button className="btn ghost big" disabled={busy || rows.length === 0} onClick={() => run(() => startRound(code, 0, market))}>
          연습 없이 1라운드 시작
        </button>
      </>
    );
  } else if (cls.phase === 'practice-trade') {
    controls = (
      <button className="btn primary big" disabled={busy} onClick={() => run(() => closePractice(code))}>
        연습 라운드 마감 ({submittedCount}/{rows.length}명 제출)
      </button>
    );
  } else if (cls.phase === 'practice-result') {
    controls = (
      <button className="btn primary big" disabled={busy} onClick={() => run(() => startRound(code, 0, market))}>
        본 게임 1라운드 시작
      </button>
    );
  } else if (cls.phase === 'trade') {
    controls = (
      <button className="btn primary big" disabled={busy} onClick={() => run(() => closeRound(code, r, market))}>
        {r + 1}라운드 마감 ({submittedCount}/{activeCount}명 제출)
      </button>
    );
  } else if (cls.phase === 'closing') {
    controls = (
      <button className="btn primary big" disabled={busy} onClick={() => run(() => closeRound(code, r, market))}>
        마감 계속하기 (중간에 멈췄을 때)
      </button>
    );
  } else if (cls.phase === 'result') {
    controls =
      r < lastRound ? (
        <button className="btn primary big" disabled={busy} onClick={() => run(() => startRound(code, r + 1, market))}>
          {r + 2}라운드 시작
        </button>
      ) : (
        <button className="btn primary big" disabled={busy} onClick={() => run(() => finishGame(code, market))}>
          최종 결과 공개
        </button>
      );
  }

  const round = r >= 0 ? market.rounds[r] : null;

  return (
    <section className="screen teacher">
      <div className="warn">⚠️ 수업 중에는 이 화면을 닫지 마세요. 결과 계산을 이 노트북에서 합니다.</div>

      <div className="card code-card">
        <div className="muted small">수업 코드</div>
        <div className="class-code">{code}</div>
        <div className="muted small">
          {['localhost', '127.0.0.1'].includes(window.location.hostname)
            ? `학생 휴대폰은 같은 와이파이에서 이 컴퓨터의 주소로 접속합니다 (예: http://192.168.0.6:${window.location.port})`
            : `학생 휴대폰에서 이 주소로 접속: ${window.location.origin}`}
        </div>
      </div>

      <div className="card">
        <div className="weight-head">
          <b>
            {inGame && round ? `${r + 1}라운드 (${round.period}) · ` : ''}
            {PHASE_LABEL[cls.phase]}
          </b>
          <span>입장 {rows.length}명</span>
        </div>
        {controls}
        {message && <p className="small">{message}</p>}
      </div>

      <div className="card">
        <h3>학생 목록</h3>
        {rows.length === 0 ? (
          <p className="muted">아직 입장한 학생이 없습니다.</p>
        ) : (
          <table className="history-table">
            <thead>
              <tr>
                <th>학생</th>
                <th>제출</th>
                <th>총자산</th>
                <th>순위</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const st = row.state;
                const synced = st && st.roundIndex === r;
                return (
                  <tr key={row.uid}>
                    <td>
                      {row.displayName}
                      {st?.late && <span className="badge-mini">지각</span>}
                    </td>
                    <td>{submitted[row.uid] ? '✅' : (cls.phase === 'trade' || cls.phase === 'practice-trade') ? '…' : ''}</td>
                    <td>{synced ? won(currentSnapshot(st, market).total) : '-'}</td>
                    <td>{st?.late ? '제외' : st?.rank ?? '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <button className="btn ghost big" onClick={onLeave}>
        수업 목록으로
      </button>
    </section>
  );
}

export default function TeacherApp() {
  const [user, setUser] = useState(undefined);
  const [code, setCode] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lastCode = localStorage.getItem(CLASS_KEY);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  const login = async () => {
    setError('');
    try {
      await signInTeacher();
    } catch (e) {
      setError(`로그인하지 못했어요: ${e.message}`);
    }
  };

  const open = async (c) => {
    setBusy(true);
    setError('');
    try {
      const cls = await getClass(c);
      if (!cls || cls.ownerUid !== user.uid) throw new Error('이 계정으로 만든 수업이 아니에요.');
      localStorage.setItem(CLASS_KEY, c);
      setCode(c);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const c = await createClass(user.uid);
      localStorage.setItem(CLASS_KEY, c);
      setCode(c);
    } catch (e) {
      setError(`수업을 만들지 못했어요: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  let content;
  if (user === undefined) content = <section className="screen notice"><p className="big-text">불러오는 중…</p></section>;
  else if (!isGoogleUser(user)) content = <LoginView error={error} onLogin={login} />;
  else if (!code) {
    content = (
      <>
        <StartView user={user} lastCode={lastCode} onCreate={create} onOpen={open} busy={busy} />
        {error && <p className="errors center">{error}</p>}
      </>
    );
  } else content = <ClassView code={code} onLeave={() => setCode(null)} />;

  return (
    <div className="app teacher-app">
      {MARKET.isFake && <div className="fake-banner">⚠️ 개발용 가짜 데이터입니다 (실제 주가 아님)</div>}
      {usingEmulator && <div className="emu-banner">🧪 연습용 Firebase(에뮬레이터)에 연결됨</div>}
      <header className="top-bar">
        <b>교사 화면</b>
      </header>
      <main>{content}</main>
    </div>
  );
}
