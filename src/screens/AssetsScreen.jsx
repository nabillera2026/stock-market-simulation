import { currentSnapshot, returnRate } from '../engine/game.js';
import { won, signedPct } from '../format.js';
import Donut from '../components/Donut.jsx';
import { Term } from '../components/Term.jsx';

export default function AssetsScreen({ state, market, rankText = null }) {
  const snap = currentSnapshot(state, market);
  const rate = signedPct(returnRate(snap.total, state.startMoney));
  return (
    <section className="screen">
      <h2>내 자산</h2>
      <div className="card total-card">
        <div className="muted small">총자산</div>
        <div className="big-number">{won(snap.total)}</div>
        <div className={`rate-pill ${rate.cls}`}>
          <Term name="수익률" /> {rate.text}
        </div>
        {rankText && <div className="rank-line">🏅 {rankText}</div>}
      </div>
      <div className="card">
        <h3>자산 구성</h3>
        <Donut snap={snap} />
      </div>
      <div className="card">
        <h3>예금</h3>
        <div className="kv">
          <span>
            <Term name="보통예금" />
          </span>
          <b>{won(snap.cash)}</b>
        </div>
        {snap.deposits.length === 0 ? (
          <p className="muted small">가입한 <Term name="정기예금" />이 없습니다.</p>
        ) : (
          snap.deposits.map((d) => (
            <div key={d.id} className="kv">
              <span>
                <Term name="정기예금" /> 연 {(d.termBp / 100).toFixed(1)}% · {d.maturityRound + 1}라운드 끝 만기
              </span>
              <b>{won(d.principal)}</b>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
