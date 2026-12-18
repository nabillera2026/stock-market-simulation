import { won, signedPct, changeInfo } from '../format.js';
import { returnRate } from '../engine/game.js';
import { WeightBars } from './AssetsScreen.jsx';

const ACTION_LABEL = { trade: '매매', hold: '그대로 두기', none: '미제출' };

export default function FinalScreen({ state, market, onRestart }) {
  const last = state.history[state.history.length - 1].end;
  const rate = signedPct(returnRate(last.total, state.startMoney));

  return (
    <section className="screen">
      <h2>최종 결과</h2>
      <div className="card total-card">
        <div className="muted small">최종 자산 (시작 {won(state.startMoney)})</div>
        <div className="big-number">{won(last.total)}</div>
        <div className={rate.cls}>수익률 {rate.text}</div>
      </div>

      <div className="card">
        <h3>라운드별 기록</h3>
        <table className="history-table">
          <thead>
            <tr>
              <th>라운드</th>
              <th>선택</th>
              <th>라운드 말 자산</th>
              <th>변화</th>
            </tr>
          </thead>
          <tbody>
            {state.history.map((h) => {
              const c = changeInfo(h.before.total, h.end.total);
              return (
                <tr key={h.roundIndex}>
                  <td>
                    {h.roundIndex + 1}
                    <div className="muted small">{market.rounds[h.roundIndex].period}</div>
                  </td>
                  <td>{ACTION_LABEL[h.action]}</td>
                  <td>{won(h.end.total)}</td>
                  <td className={c.cls}>{c.text}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>마지막 자산 구성</h3>
        <WeightBars snap={last} />
      </div>

      <p className="muted small center">점수, 투자 성향 배지, 기업 공개는 다음 단계에서 추가됩니다.</p>
      <p className="disclaimer">과거의 결과는 미래 수익을 보장하지 않습니다. 이 게임은 특정 종목을 추천하지 않습니다.</p>

      <button className="btn ghost big" onClick={onRestart}>
        처음부터 다시 하기
      </button>
    </section>
  );
}
