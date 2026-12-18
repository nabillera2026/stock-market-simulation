import { useEffect, useMemo, useState } from 'react';
import { MARKET } from './data/market.js';
import { ROUNDS } from './data/rounds.js';
import { PRACTICE_MARKET } from './data/practice.js';
import { STOCKS, STOCK_IDS, START_MONEY } from './data/stocks.js';
import { createGame, submitOrder, closeRound, emptyOrder, currentSnapshot, isEmptyOrder } from './engine/game.js';
import { ensureAnonymousUser, joinClass, getMyPlayer, sendOrder, watchDoc, watchMyOrder, validateJoin } from './net/student.js';
import { won } from './format.js';
import { TermSheet } from './components/Term.jsx';
import NewsScreen from './screens/NewsScreen.jsx';
import TradeScreen from './screens/TradeScreen.jsx';
import AssetsScreen from './screens/AssetsScreen.jsx';
import ResultScreen from './screens/ResultScreen.jsx';
import FinalScreen from './screens/FinalScreen.jsx';

// 이 기기가 입장한 수업 코드. 화면을 닫았다 열어도 이어서 참여할 수 있게 저장한다.
const CODE_KEY = 'sms-class-code';

const TABS = [
  { id: 'news', label: '뉴스', icon: '📰' },
  { id: 'trade', label: '투자', icon: '💹' },
  { id: 'assets', label: '내 자산', icon: '👛' },
];

function Waiting({ title, text }) {
  return (
    <section className="screen notice">
      <p className="big-text">{title}</p>
      {text && <p className="muted">{text}</p>}
    </section>
  );
}

function JoinScreen({ uid, onJoined }) {
  const [code, setCode] = useState('');
  const [number, setNumber] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const num = Number(number);
    const problem = validateJoin(code, num, nickname);
    if (problem) return setError(problem);
    setBusy(true);
    setError('');
    try {
      const player = await joinClass(code, num, nickname, uid);
      onJoined(code, player);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="screen start">
      <h1>📈 주식투자 시뮬레이션</h1>
      <p className="lead">수업 입장</p>
      <form className="card join-form" onSubmit={submit}>
        <label>
          수업 코드 (숫자 6자리)
          <input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="123456" />
        </label>
        <label>
          번호
          <input inputMode="numeric" maxLength={2} value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))} placeholder="7" />
        </label>
        <label>
          별명 (2~8글자, 실명 말고)
          <input maxLength={8} value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="불개미" />
        </label>
        {error && <p className="errors">{error}</p>}
        <button className="btn primary big" disabled={busy || !uid}>
          {busy ? '입장하는 중…' : '입장하기'}
        </button>
      </form>
      <div className="card solo-entry">
        <p>수업 코드가 없나요?</p>
        <a className="btn big" href="#/solo">🙋 코드 없이 혼자 해보기</a>
      </div>
      <p className="disclaimer">과거의 결과는 미래 수익을 보장하지 않습니다. 이 게임은 특정 종목을 추천하지 않습니다.</p>
    </section>
  );
}

function SubmittedView({ order, isHold, pending, onEdit }) {
  const lines = Object.entries(order?.trades ?? {})
    .filter(([, q]) => q)
    .map(([id, q]) => `${STOCKS.find((s) => s.id === id)?.name} ${Math.abs(q)}주 ${q > 0 ? '사기' : '팔기'}`);
  if (order?.newDeposit) lines.push(`정기예금 가입 ${won(order.newDeposit)}`);
  if (order?.cancelDepositIds?.length) lines.push(`정기예금 중도 해지 ${order.cancelDepositIds.length}건`);
  return (
    <section className="screen">
      {pending ? (
        <div className="notice">
          <p className="big-text">📡 보내는 중…</p>
          <p className="muted">인터넷 연결을 확인해 주세요. 연결되면 자동으로 전송됩니다.</p>
        </div>
      ) : (
        <div className="notice">
          <p className="big-text">✅ 제출 완료</p>
          <p className="muted">선생님이 마감하면 결과가 공개됩니다.</p>
        </div>
      )}
      <div className="card">
        <h3>내 주문</h3>
        {isHold ? <p>그대로 두기</p> : <ul>{lines.map((l) => <li key={l}>{l}</li>)}</ul>}
      </div>
      <button className="btn ghost big" onClick={onEdit}>
        마감 전까지 주문 고치기
      </button>
    </section>
  );
}

export default function StudentApp() {
  const [uid, setUid] = useState(null);
  const [fatal, setFatal] = useState('');
  const [code, setCode] = useState(() => localStorage.getItem(CODE_KEY));
  const [player, setPlayer] = useState(undefined); // undefined: 확인 중, null: 입장 전
  const [cls, setCls] = useState(undefined);
  const [serverState, setServerState] = useState(undefined);
  const [myOrder, setMyOrder] = useState(undefined);
  const [tab, setTab] = useState('news');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState('');

  // 1. 익명 로그인 (같은 기기에서는 같은 사용자로 유지)
  useEffect(() => {
    ensureAnonymousUser().then(
      (u) => setUid(u.uid),
      (e) => setFatal(`로그인하지 못했어요: ${e.message}`)
    );
  }, []);

  // 2. 이미 입장한 수업이 있으면 이어서 참여
  useEffect(() => {
    if (!uid) return;
    if (!code) return setPlayer(null);
    getMyPlayer(code, uid)
      .then((p) => {
        if (!p) {
          localStorage.removeItem(CODE_KEY);
          setCode(null);
        }
        setPlayer(p);
      })
      .catch(() => setPlayer(null));
  }, [uid, code]);

  const joined = !!(uid && code && player);

  // 3. 수업 진행 상황과 내 상태를 실시간으로 받기
  useEffect(() => {
    if (!joined) return undefined;
    const stops = [
      watchDoc(['classes', code], setCls, (e) => setFatal(e.message)),
      watchDoc(['classes', code, 'states', uid], setServerState),
    ];
    return () => stops.forEach((s) => s());
  }, [joined, code, uid]);

  const isPractice = cls?.phase?.startsWith('practice');
  const roundKey = cls ? (isPractice ? 'P' : String(cls.roundIndex)) : null;

  // 4. 이번 라운드 내 주문 (제출했는지 확인)
  useEffect(() => {
    if (!joined || roundKey === null) return undefined;
    setMyOrder(undefined);
    setEditing(false);
    setSendError('');
    setTab('news');
    return watchMyOrder(['classes', code, 'orders', `${roundKey}_${uid}`], setMyOrder);
  }, [joined, code, uid, roundKey]);

  // 학생 화면용 시장: 선생님이 공개한 기간의 가격만 있다
  const market = useMemo(() => {
    if (isPractice) return PRACTICE_MARKET;
    if (!cls?.revealed) return null;
    return { isFake: MARKET.isFake, rounds: ROUNDS, months: cls.revealed.months, prices: cls.revealed.prices };
  }, [isPractice, cls?.revealed]);

  // 연습 라운드는 점수와 상관없으므로 이 휴대폰에서 바로 계산한다
  const practiceState = useMemo(() => {
    if (!isPractice) return null;
    const base = createGame(STOCK_IDS, START_MONEY, 0);
    if (cls.phase === 'practice-trade') return base;
    try {
      const submitted = myOrder?.order ? submitOrder(base, { ...emptyOrder(), ...myOrder.order }, PRACTICE_MARKET) : base;
      return closeRound(submitted, PRACTICE_MARKET);
    } catch {
      return closeRound(base, PRACTICE_MARKET);
    }
  }, [isPractice, cls?.phase, myOrder]);

  const send = async (order) => {
    setBusy(true);
    setSendError('');
    try {
      await sendOrder(code, uid, roundKey, order);
      setEditing(false);
    } catch (e) {
      if (e.code === 'timeout') {
        setEditing(false); // 주문은 이 폰에 저장되어 있고, 연결되면 자동으로 전송된다 ('보내는 중' 화면)
      } else {
        setSendError(e.code === 'permission-denied' ? '이미 마감되어 주문을 받을 수 없어요.' : `보내지 못했어요. 다시 눌러 주세요. (${e.message})`);
      }
    } finally {
      setBusy(false);
    }
  };

  const fakeBanner = MARKET.isFake && <div className="fake-banner">⚠️ 개발용 가짜 데이터입니다 (실제 주가 아님)</div>;
  const wrap = (content, header = null, nav = false) => (
    <div className="app">
      {fakeBanner}
      {header}
      <main>{content}</main>
      {nav && (
        <nav className="bottom-nav">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              <span className="nav-icon">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </nav>
      )}
      <TermSheet />
    </div>
  );

  if (fatal) return wrap(<Waiting title="문제가 생겼어요" text={fatal} />);
  if (!uid || player === undefined) return wrap(<Waiting title="불러오는 중…" />);
  if (!joined) {
    return wrap(
      <JoinScreen
        uid={uid}
        onJoined={(c, p) => {
          localStorage.setItem(CODE_KEY, c);
          setCode(c);
          setPlayer(p);
        }}
      />
    );
  }
  if (!cls) return wrap(<Waiting title="수업에 연결하는 중…" />);

  // 지금 화면에 쓸 게임 상태: 연습이면 이 폰에서 계산한 것, 본 게임이면 선생님이 저장한 것
  const game = isPractice ? practiceState : serverState;
  const inSync = isPractice || (game && game.roundIndex === cls.roundIndex);
  const predictScope = `class-${code}`;
  const rankText = !game || isPractice ? null : game.late ? '순위 제외 (늦게 참여)' : game.rank ? `반 ${game.rankCount}명 중 ${game.rank}등` : null;

  const header = (
    <header className="top-bar">
      <div>
        <b>
          {cls.phase === 'lobby' && '대기 중'}
          {isPractice && '연습 라운드'}
          {['trade', 'closing', 'result'].includes(cls.phase) && `${cls.roundIndex + 1} / ${ROUNDS.length} 라운드`}
          {cls.phase === 'final' && '게임 종료'}
        </b>
        <span className="muted small"> {player.displayName}</span>
      </div>
      {game && market && inSync && <div className="top-total">{won(currentSnapshot(game, market).total)}</div>}
    </header>
  );

  if (cls.phase === 'lobby') {
    return wrap(<Waiting title={`✅ 입장 완료! ${player.displayName}`} text="선생님이 시작할 때까지 기다려 주세요." />, header);
  }
  if (cls.phase === 'closing') return wrap(<Waiting title="⏳ 선생님이 마감하고 있어요" text="잠시 후 결과가 공개됩니다." />, header);

  if (cls.phase === 'practice-trade' || cls.phase === 'trade') {
    if (!game || !market || game.phase !== 'trade' || !inSync) {
      return wrap(<Waiting title="참여 준비 중…" text="잠시만 기다려 주세요." />, header);
    }
    const round = market.rounds[game.roundIndex];
    const submitted = myOrder && !editing;
    let content;
    if (tab === 'news') content = <NewsScreen key={roundKey} round={round} onGoTrade={() => setTab('trade')} predictScope={predictScope} />;
    else if (tab === 'assets') content = <AssetsScreen state={game} market={market} rankText={rankText && (game.late ? rankText : `${rankText} (지난 라운드 기준)`)} />;
    else if (myOrder === undefined) content = <Waiting title="불러오는 중…" />;
    else if (submitted) {
      content = (
        <SubmittedView
          order={myOrder.order}
          isHold={isEmptyOrder({ ...emptyOrder(), ...myOrder.order })}
          pending={myOrder.pending}
          onEdit={() => setEditing(true)}
        />
      );
    } else {
      content = (
        <>
          {sendError && <p className="errors send-error">{sendError}</p>}
          <TradeScreen
            key={`${roundKey}-${editing}`}
            state={game}
            market={market}
            initialOrder={editing ? myOrder?.order : null}
            busy={busy}
            onSubmit={send}
            onHold={() => send(emptyOrder())}
          />
        </>
      );
    }
    return wrap(content, header, true);
  }

  if (cls.phase === 'practice-result') {
    return wrap(
      <ResultScreen state={practiceState} market={PRACTICE_MARKET} predictScope={predictScope} waitingText="선생님이 본 게임을 시작하면 1,000만 원으로 새로 시작합니다." />,
      header
    );
  }

  if (cls.phase === 'result') {
    if (!game || game.phase !== 'result' || !inSync || !market) {
      return wrap(<Waiting title="다음 라운드부터 참여합니다" text="선생님이 다음 라운드를 시작하면 1,000만 원으로 함께 시작해요." />, header);
    }
    const last = cls.roundIndex === ROUNDS.length - 1;
    return wrap(
      <ResultScreen
        state={game}
        market={market}
        rankText={rankText}
        predictScope={predictScope}
        waitingText={last ? '곧 최종 결과가 공개됩니다.' : '선생님이 다음 라운드를 시작할 때까지 기다려 주세요.'}
      />,
      header
    );
  }

  if (cls.phase === 'final') {
    if (!game || game.phase !== 'final' || !market) return wrap(<Waiting title="게임이 끝났어요" text="수고했어요!" />, header);
    return wrap(<FinalScreen state={game} market={market} rankText={rankText} predictScope={predictScope} />, header);
  }

  return wrap(<Waiting title="불러오는 중…" />, header);
}
