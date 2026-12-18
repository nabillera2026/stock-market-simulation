import { won } from '../format.js';
import { START_MONEY } from '../data/stocks.js';

export default function StartScreen({ onStart }) {
  return (
    <section className="screen start">
      <h1>📈 주식투자 시뮬레이션</h1>
      <p className="lead">혼자 해보기</p>
      <div className="card">
        <ul>
          <li>가상의 {won(START_MONEY)}으로 시작합니다.</li>
          <li>2020년 전후의 6개 기간(라운드)을 차례로 투자합니다.</li>
          <li>라운드마다 뉴스 확인 → 매매 → 마감 → 결과 순서로 진행합니다.</li>
          <li>주식은 1주 단위로 사고팔며, 남는 돈은 보통예금에 둡니다.</li>
          <li>기업 이름은 게임이 끝난 뒤 공개됩니다.</li>
        </ul>
      </div>
      <p className="disclaimer">과거의 결과는 미래 수익을 보장하지 않습니다. 이 게임은 특정 종목을 추천하지 않습니다.</p>
      <button className="btn primary big" onClick={onStart}>
        시작하기
      </button>
    </section>
  );
}
