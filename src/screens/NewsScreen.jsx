export default function NewsScreen({ round, onGoTrade }) {
  return (
    <section className="screen">
      <h2>
        {round.id}라운드 뉴스 <span className="muted">({round.period} 직전)</span>
      </h2>
      <p className="muted small">지금까지 알려진 소식입니다. 이 기간에 실제로 무슨 일이 일어날지는 아직 아무도 모릅니다.</p>
      {round.news.map((n) => (
        <article key={n} className="news-card">
          <span className="news-tag">속보</span>
          <p>{n}</p>
        </article>
      ))}
      <button className="btn primary big" onClick={onGoTrade}>
        투자하러 가기
      </button>
    </section>
  );
}
