import { useState } from 'react';
import { discoverIslandFor, discoverIslands, discoverKinds, discoverPlaces, type DiscoverIsland, type DiscoverKind } from './data/discover';
export default function Discover({ date }: { date: string }) {
  const [island, setIsland] = useState<DiscoverIsland>(() => discoverIslandFor(date));
  const [kind, setKind] = useState<DiscoverKind | '전체'>('전체');
  const [search, setSearch] = useState('');
  const visible = discoverPlaces.filter(p => p.island === island && (kind === '전체' || kind === p.kind) && `${p.name} ${p.area} ${p.suggestion}`.toLowerCase().includes(search.toLowerCase().trim())).sort((a,b) => Number(!!b.priority)-Number(!!a.priority));
  return <section aria-labelledby="discover-title" className="discover-page">
    <div className="view-title"><p className="eyebrow coral">A LITTLE LOCAL DISCOVERY</p><h2 id="discover-title">맛집·쇼핑 후보</h2><p>숙소와 기존 동선 주변에서 가볍게 선택할 곳들. 모두 선택 방문 후보이며 새 예약은 없어요.</p></div>
    <div className="discover-controls"><div className="filter-row" aria-label="추천 지역">{discoverIslands.map(i => <button key={i} aria-pressed={i === island} className={i === island ? 'active' : ''} onClick={() => setIsland(i)}>{i}</button>)}</div><div className="filter-row" aria-label="추천 유형">{(['전체',...discoverKinds] as const).map(k => <button key={k} aria-pressed={k === kind} className={k === kind ? 'active' : ''} onClick={() => setKind(k)}>{k}</button>)}</div><label className="discover-search">장소·메뉴 검색<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="포케, 커피, 기념품…" /></label></div>
    <div className="section-line"><h3>{island} 추천 후보</h3><span className="subtle">{visible.length}곳</span></div>
    <div className="discover-grid">{visible.map(p => <article key={p.id} className="paper-card discover-place"><div className="discover-meta"><span>{p.kind} · {p.area}</span>{p.priority && <span className="discover-priority">우선 추천</span>}</div><h3>{p.name}</h3><p>{p.suggestion}</p>{p.price && <p className="discover-price">{p.price}</p>}<p className="discover-timing"><span>우리 일정</span> {p.timing}</p><div className="discover-links"><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.query)}`} target="_blank" rel="noreferrer">지도·길찾기 ↗</a><a href={p.website} target="_blank" rel="noreferrer">공식 사이트 ↗</a></div></article>)}</div>
    {!visible.length && <p className="empty-state">조건에 맞는 장소가 없어요. 검색어나 유형을 변경해주세요.</p>}
    <p className="footnote">공식 사이트 및 공개 장소 정보 2026/12/10 확인 · 오아후 추가 코스 12/21 확인. 휴일 영업·가격·품절 여부는 당일 공식 안내를 확인하세요. 가격은 일부 공식 메뉴 기준 또는 공개 가격대이며 최신 결제 금액이 아닙니다.</p>
  </section>;
}
