import { useState } from 'react';
import { STOCKS } from '../data/stocks.js';
import { getPrediction, setPrediction } from '../fun/predict.js';
import { play } from '../fun/sound.js';

/** predictScope가 있으면 예측 퀴즈를 보여 준다 (점수와 무관, 이 기기에만 저장) */
export default function NewsScreen({ round, onGoTrade, predictScope = null }) {
  const [pick, setPick] = useState(() => getPrediction(predictScope, round.id));
  const choose = (id) => {
    const next = pick === id ? null : id;
    setPick(next);
    setPrediction(predictScope, round.id, next);
    if (next) play('flip');
  };

  return (
    <section className="screen">
      <div className="news-head">
        <span className="live-dot" aria-hidden="true" />
        <h2>
          {round.id}라운드 뉴스 <span className="muted">({round.period} 직전)</span>
        </h2>
      </div>
      <p className="muted small">지금까지 알려진 소식입니다. 이 기간에 실제로 무슨 일이 일어날지는 아직 아무도 모릅니다.</p>
      {round.news.map((n, i) => (
        <article key={n} className="news-card" style={{ animationDelay: `${i * 0.25}s` }}>
          <span className="news-tag">속보</span>
          <p>{n}</p>
        </article>
      ))}

      {predictScope && (
        <div className="card predict-card">
          <h3>🎯 예측 퀴즈</h3>
          <p className="small">
            뉴스를 보고 골라 보세요. <b>이번 라운드에 가장 많이 오를 종목은?</b>
          </p>
          <div className="predict-grid">
            {STOCKS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`predict-chip ${pick === s.id ? 'picked' : ''}`}
                aria-pressed={pick === s.id}
                onClick={() => choose(s.id)}
              >
                {s.name}
              </button>
            ))}
          </div>
          <p className="muted small">{pick ? '결과 화면에서 정답을 알려 줄게요. 다시 누르면 취소돼요.' : '점수에는 들어가지 않아요. 재미로 맞혀 보세요!'}</p>
        </div>
      )}

      <button className="btn primary big" onClick={onGoTrade}>
        투자하러 가기 →
      </button>
    </section>
  );
}
