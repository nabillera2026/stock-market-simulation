import { won } from '../format.js';
import { START_MONEY } from '../data/stocks.js';
import { Term } from '../components/Term.jsx';

export default function StartScreen({ onStart }) {
  return (
    <section className="screen start">
      <div className="hero">
        <div className="hero-icon">📈</div>
        <h1>주식투자 시뮬레이션</h1>
        <p className="lead">혼자 해보기 · 2020년 전후 6개 기간</p>
      </div>
      <div className="card">
        <ul className="rule-list">
          <li>💰 가상의 {won(START_MONEY)}으로 시작합니다.</li>
          <li>📰 라운드마다 뉴스 확인 → 매매 → 마감 → 결과 순서로 진행합니다.</li>
          <li>🧮 주식은 1주 단위로 사고팔며, 남는 돈은 <Term name="보통예금" />에 둡니다.</li>
          <li>🧺 <Term name="수익성" />만이 아니라 <Term name="분산투자" />와 <Term name="안전성" />도 점수에 들어갑니다.</li>
          <li>🃏 기업 이름은 게임이 끝난 뒤 공개됩니다.</li>
        </ul>
        <p className="muted small">밑줄 친 용어를 누르면 뜻이 나와요.</p>
      </div>
      <p className="disclaimer">과거의 결과는 미래 수익을 보장하지 않습니다. 이 게임은 특정 종목을 추천하지 않습니다.</p>
      <button className="btn primary big" onClick={onStart}>
        시작하기
      </button>
    </section>
  );
}
