import { useEffect, useState } from 'react';
import { MARKET } from './data/market.js';
import { STOCK_IDS, START_MONEY } from './data/stocks.js';
import { createGame, submitOrder, holdPosition, closeRound, nextRound, currentSnapshot } from './engine/game.js';
import { won } from './format.js';
import { TermSheet } from './components/Term.jsx';
import SoundToggle from './components/SoundToggle.jsx';
import StartScreen from './screens/StartScreen.jsx';
import NewsScreen from './screens/NewsScreen.jsx';
import TradeScreen from './screens/TradeScreen.jsx';
import AssetsScreen from './screens/AssetsScreen.jsx';
import ResultScreen from './screens/ResultScreen.jsx';
import FinalScreen from './screens/FinalScreen.jsx';

// 진행 상황을 이 기기의 브라우저에 저장해, 새로고침하거나 화면을 닫아도 이어서 할 수 있게 한다.
const SAVE_KEY = 'sms-solo-v1';

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    return saved?.version === 1 ? saved : null;
  } catch {
    return null;
  }
}

const TABS = [
  { id: 'news', label: '뉴스', icon: '📰' },
  { id: 'trade', label: '투자', icon: '💹' },
  { id: 'assets', label: '내 자산', icon: '👛' },
];

export default function SoloApp() {
  const [game, setGame] = useState(loadGame);
  const [tab, setTab] = useState('news');

  useEffect(() => {
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
    else localStorage.removeItem(SAVE_KEY);
  }, [game]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, game?.phase, game?.roundIndex]);

  const market = MARKET;

  const start = () => {
    setGame({ ...createGame(STOCK_IDS, START_MONEY), startedAt: Date.now() });
    setTab('news');
  };
  const restart = () => {
    if (!window.confirm('처음부터 다시 할까요? 지금 기록은 지워집니다.')) return;
    // 지난 게임의 예측 퀴즈 기록도 지운다
    Object.keys(localStorage)
      .filter((k) => k.startsWith('sms-pred:solo-'))
      .forEach((k) => localStorage.removeItem(k));
    setGame(null);
  };
  const submit = (order) => {
    try {
      setGame(submitOrder(game, order, market));
    } catch (e) {
      window.alert(e.message);
    }
  };
  const hold = () => setGame((g) => holdPosition(g, market));
  const close = () => setGame((g) => closeRound(g, market));
  const next = () => {
    setGame((g) => nextRound(g, market));
    setTab('news');
  };

  const fakeBanner = market.isFake && <div className="fake-banner">⚠️ 개발용 가짜 데이터입니다 (실제 주가 아님)</div>;

  if (!game) {
    return (
      <div className="app">
        {fakeBanner}
        <StartScreen onStart={start} />
        <TermSheet />
      </div>
    );
  }

  const round = market.rounds[game.roundIndex];
  const predictScope = `solo-${game.startedAt ?? 'saved'}`;
  const inRound = game.phase === 'trade' || game.phase === 'submitted';
  const total = currentSnapshot(game, market).total;

  return (
    <div className="app">
      {fakeBanner}
      <header className="top-bar">
        <div>
          <b>{game.phase === 'final' ? '게임 종료' : `${round.id} / ${market.rounds.length} 라운드`}</b>
          {game.phase !== 'final' && <span className="muted small"> {round.period}</span>}
        </div>
        <div className="top-right">
          <span className="top-total">{won(total)}</span>
          <SoundToggle />
        </div>
      </header>

      <main>
        {game.phase === 'final' && <FinalScreen state={game} market={market} onRestart={restart} predictScope={predictScope} />}
        {game.phase === 'result' && <ResultScreen state={game} market={market} onNext={next} predictScope={predictScope} />}
        {inRound && tab === 'news' && (
          <NewsScreen key={game.roundIndex} round={round} onGoTrade={() => setTab('trade')} predictScope={game.phase === 'trade' ? predictScope : null} />
        )}
        {inRound && tab === 'trade' && (
          <TradeScreen
            key={game.roundIndex}
            state={game}
            market={market}
            onSubmit={submit}
            onHold={hold}
          />
        )}
        {inRound && tab === 'assets' && <AssetsScreen state={game} market={market} />}
      </main>

      {game.phase === 'submitted' && (
        <div className="close-bar">
          <button className="btn primary big" onClick={close}>
            라운드 마감하고 결과 보기
          </button>
        </div>
      )}

      {inRound && (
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
}
