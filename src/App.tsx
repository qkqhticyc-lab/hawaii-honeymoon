import Journal, { JournalIndex } from './Journal';
import journal from './data/journal.json';
import { useEffect, useRef, useState } from 'react';
import { days, flights, flightNotice, places, stays, tasks, transport, type Flight, type Place, type PlaceId, type Status } from './data/trip';
import { dateLabel, directionUrl, flightLocal, loadChecklist, locationHash, mapUrl, milestones, nightStay, readLocation, STORAGE_KEY, views, weekday, type View } from './lib';
import DayMap from './DayMap';
import DayWeather from './DayWeather';
import { PrivateGate } from './PrivateAccess';
import Expenses from './Expenses';
import DocumentLibrary from './DocumentLibrary';
import { checklistChanges, createSharedChecklist, type Checks } from './sharedChecklist';
import { sharedChecklistConfig } from './sharedChecklistConfig';
import { PackingDayCard } from './PackingChecklist';
import TodayCard from './TodayCard';
import Discover from './Discover';
import { bookingHref, eventBookingKey } from './today';
import './travel-tools.css';

const statusClass: Record<Status, string> = { '확정': 'confirmed', '계획': 'planned', '선택': 'optional', '확인 필요': 'pending' };
const sharedChecklist = sharedChecklistConfig && createSharedChecklist(sharedChecklistConfig, tasks.map(t => t.id));
function Badge({ status }: { status: Status }) { return <span className={`badge ${statusClass[status]}`}><span aria-hidden="true" />{status}</span>; }
function MapLink({ id, compact = false }: { id: PlaceId; compact?: boolean }) {
  const place: Place = places[id]; const url = mapUrl(id);
  return url ? <a className="map-link" href={url} target="_blank" rel="noreferrer" aria-label={`${place.name} Google Maps 검색 (새 창)`}>{compact ? '지도' : place.name}<span aria-hidden="true"> ↗</span></a> : <span className="unmapped" title={place.note}>{compact ? '위치 미확인' : place.name}</span>;
}
function FlightTimes({ flight }: { flight: Flight }) {
  const dep = flightLocal(flight.departure, flight.departureZone), arr = flightLocal(flight.arrival, flight.arrivalZone);
  return <div className="flight-times"><div><span>{places[flight.from].name}</span><strong>{dep.time}</strong><small>{dep.date} · {dep.zone}</small></div><div className="flight-arrow" aria-hidden="true">→</div><div><span>{places[flight.to].name}</span><strong>{arr.time}</strong><small>{arr.date} · {arr.zone}</small></div><p>항공 예약상 소요시간 {flight.duration}</p></div>;
}

export default function App() {
  const [location, setLocation] = useState(() => readLocation(window.location.hash));
  const [savedChecked, setSavedChecked] = useState(() => {
    if (sharedChecklist) return loadChecklist(null);
    try { return loadChecklist(localStorage.getItem(STORAGE_KEY)); } catch { return loadChecklist(null); }
  });
  const [draft, setDraft] = useState<Checks>({});
  const [sharedReady, setSharedReady] = useState(!sharedChecklist);
  const [sharedReadError, setSharedReadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const revision = useRef(0);
  const [saveMessage, setSaveMessage] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [copyMessage, setCopyMessage] = useState('');
  const selectedDate = useRef<HTMLButtonElement>(null);
  const docFilter = new URLSearchParams(window.location.hash.slice(1)).get('docs');
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'start' });
  const day = days.find(d => d.date === location.date)!;
  const recorded = location.view === 'journal';
  const entry = journal.find(d => d.date === day.date);
  const islandLabel = (d: typeof day) => {
    if (recorded && d.date === '2026-12-12') return '오아후 → 마우이';
    if (recorded && d.date === '2026-12-25') return '오아후';
    return d.island;
  };
  const recordDate = entry?.date ?? journal[journal.length - 1].date;
  const index = days.indexOf(day), stay = nightStay(day.date);
  const checked = { ...savedChecked, ...draft };
  const changes = checklistChanges(savedChecked, draft);
  const completed = tasks.filter(t => checked[t.id]).length;
  const savedCompleted = tasks.filter(t => savedChecked[t.id]).length;
  const changedCount = Object.keys(changes).length;
  const navigate = (view: View, date = day.date) => { window.location.hash = locationHash(date, view); };
  useEffect(() => {
    const change = () => {
      const next = readLocation(window.location.hash);
      const view = new URLSearchParams(window.location.hash.slice(1)).get('view');
      if (view === 'packing') window.history.replaceState(null, '', locationHash(next.date, next.view));
      setLocation(next);
    };
    const refreshToday = () => {
      if (!document.hidden && !window.location.hash) change();
    };
    window.addEventListener('hashchange', change);
    document.addEventListener('visibilitychange', refreshToday);
    change();
    return () => {
      window.removeEventListener('hashchange', change);
      document.removeEventListener('visibilitychange', refreshToday);
    };
  }, []);
  useEffect(() => {
    setCopyMessage('');
    if (recorded || location.view === 'overview') window.scrollTo(0, 0);
    document.title = `${recorded || location.view === 'daily' ? `${dateLabel(day.date)} · ` : ''}Our Hawaii Honeymoon`;
    selectedDate.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (location.view === 'bookings' && docFilter) requestAnimationFrame(() => jump('booking-documents'));
  }, [location.date, location.view, day.date, docFilter]);
  useEffect(() => {
    if (!sharedChecklist) return;
    let active = true;
    let refreshing = false;
    async function refresh() {
      if (document.hidden || savingRef.current || refreshing) return;
      const version = revision.current;
      refreshing = true;
      try {
        const saved = await sharedChecklist!.read();
        if (!active || version !== revision.current) return;
        setSavedChecked(saved);
        setDraft(pending => checklistChanges(saved, pending));
        setSharedReady(true);
        setSharedReadError(false);
      } catch {
        if (active && version === revision.current) setSharedReadError(true);
      } finally {
        refreshing = false;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  function toggleTask(id: string, value: boolean) {
    setDraft(prev => checklistChanges(savedChecked, { ...prev, [id]: value }));
    setSaveMessage('');
  }
  async function saveChecklist() {
    if (savingRef.current || !sharedReady || changedCount === 0) return;
    savingRef.current = true;
    setSaving(true);
    revision.current++;
    try {
      if (sharedChecklist) {
        setSavedChecked(await sharedChecklist.save(changes));
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
        setSavedChecked(checked);
      }
      setDraft({});
      setStorageError(false);
      setSaveMessage(sharedChecklist ? '공유 목록에 저장했어요.' : '체크 내용을 저장했어요.');
    } catch {
      setStorageError(true);
      setSaveMessage('');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  function discardChecklistChanges() {
    setDraft({});
    setStorageError(false);
    setSaveMessage('마지막 저장 상태로 되돌렸어요.');
  }
  async function share() {
    const link = new URL(locationHash(day.date, location.view), window.location.href);
    try { await navigator.clipboard.writeText(link.href); setCopyMessage('일정 링크를 복사했어요.'); } catch { setCopyMessage('날짜를 선택한 뒤 주소창의 URL을 복사해 공유해주세요.'); }
  }
  const dayTasks = tasks.filter(t => t.date === day.date && !savedChecked[t.id]);

  return <>
    <a className="skip-link" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus(); }}>본문으로 건너뛰기</a>
    <header className="site-header"><a className="brand" href={locationHash(day.date, 'overview')} aria-label="Our Hawaii Honeymoon 여행 전체"><span className="brand-mark" aria-hidden="true">h.</span><span>OUR HAWAII<span className="brand-sub">HONEYMOON JOURNAL</span></span></a><span className="header-date">DEC 12 — 25, 2026</span></header>
    <div className="app-shell">
      <aside className="sidebar"><div className="sidebar-top"><span className="eyebrow">OUR LITTLE GETAWAY</span><p>함께라서,<br />더 좋은 날들.</p></div><nav aria-label="주 메뉴">{views.map(v => <a key={v.id} href={v.id === 'daily' ? locationHash(recordDate, 'journal') : locationHash(day.date, v.id)} aria-current={location.view === v.id || (v.id === 'daily' && recorded) ? 'page' : undefined}><span className="nav-number">{v.label}</span>{v.name}{v.id === 'prepare' && <span className="nav-count">{tasks.length - savedCompleted}</span>}</a>)}</nav><div className="sidebar-note"><div className="small-sun" aria-hidden="true" /><p>MAUI · BIG ISLAND · OʻAHU</p></div></aside>
      <main id="main" tabIndex={-1}>
        <div className="page-heading"><div><p className="eyebrow">DECEMBER 2026 / OUR TRAVEL NOTES</p><h1>Our Hawaii <em>Honeymoon</em></h1><p className="heading-description">마우이의 아침부터 와이키키의 저녁까지, 함께 보낸 13박.</p></div><div className="trip-stamp" aria-label="성인 2명, 3개 섬, 13박"><strong>13</strong><span>NIGHTS · 2 OF US</span></div></div>
        {(recorded || location.view === 'daily') && <>
          <div className="journal-switch" role="group" aria-label="기록과 계획 전환">
            <a href={locationHash(recordDate, 'journal')} aria-current={recorded ? 'page' : undefined}>{entry ? '실제 여행 기록' : '12/25 마지막 기록'}</a>
            <a href={locationHash(day.date, 'daily')} aria-current={!recorded ? 'page' : undefined}>여행 전 계획</a>
          </div>
          <section className="date-panel" aria-label="여행 날짜 선택"><div className="section-line"><h2>{recorded ? '하루씩 돌아보기' : '계획 보관함'}</h2><a className="text-button" href={locationHash(day.date, 'overview')}>전체 기록 ↗</a></div><div className="date-strip">{(recorded ? days.slice(0, journal.length) : days).map((d, i) => <button ref={d.date === day.date ? selectedDate : undefined} className={`date-button ${d.date === day.date ? 'selected' : ''} ${i === 5 || i === 9 || i === 13 ? 'travel-date' : ''}`} key={d.date} onClick={() => navigate(location.view, d.date)} aria-pressed={d.date === day.date} aria-label={`${dateLabel(d.date)} ${islandLabel(d)}`}><span>{weekday(d.date)}</span><strong>{d.date.slice(-2)}</strong><span className="date-dot" aria-hidden="true" /></button>)}</div><div className="date-legend"><span>12월 · 각 장소의 현지시간 기준</span><span><i /> {recorded ? '섬 이동·공항 가는 날' : '섬 이동·귀국 출발'}</span></div></section>
          <div className={recorded ? 'day-heading journal-heading' : 'day-heading'}><div><p className="eyebrow coral">DAY {String(index + 1).padStart(2, '0')} <span> / </span> {islandLabel(day)}</p><h2>{recorded ? entry?.title : day.title}</h2><p>{dateLabel(day.date, true)} · {recorded ? entry?.summary : day.intro}</p></div><button className="secondary-button share-button" onClick={share}>링크 복사 ↗</button></div><p className="sr-only" role="status">{copyMessage}</p>{copyMessage && <p className="copy-feedback" aria-hidden="true">{copyMessage}</p>}
          {recorded && entry ? <Journal key={entry.date} entry={entry} /> : <>
          <TodayCard day={day} jump={jump} />
          <DayWeather key={`weather-${day.date}`} day={day} />
          <DayMap key={day.date} day={day} />
          <div className="daily-grid"><div className="schedule-column">
            {day.alert && <div className="notice"><span className="notice-icon" aria-hidden="true">!</span><p>{day.alert}</p></div>}
            <section className="timeline-panel" aria-labelledby="timeline-title"><div className="section-line"><h3 id="timeline-title">오늘의 일정</h3><span className="subtle">{day.events.length}개의 순간</span></div><ol className="timeline">{day.events.map((event, i) => <li className={event.status === '선택' ? 'optional-event' : ''} id={`event-${i}`} key={`${day.date}-${i}`}><span className="timeline-marker" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><div className="event-top"><span className="event-time">{event.time}</span><Badge status={event.status} /></div><h4>{event.title}</h4><div className="event-place"><MapLink id={event.place} />{event.kind && <span className="reserve-tag">예비 일정</span>}{eventBookingKey(event, day) && <a className="event-document-link" href={bookingHref(day.date, eventBookingKey(event, day))}>예약확인서 ↗</a>}</div>{event.flightId && <FlightTimes flight={flights.find(f => f.id === event.flightId)!} />}{(event.notes.length > 0 || event.links?.length) && <details><summary>메모 보기 <span aria-hidden="true">+</span></summary><ul>{event.notes.map(n => <li key={n}>{n}</li>)}{event.links?.map(link => <li key={link.url}><a href={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a></li>)}</ul></details>}</li>)}</ol>{day.events.some(e => e.flightId) && <p className="footnote">{flightNotice}</p>}</section>
            <div className="day-pagination"><button className="secondary-button" disabled={index === 0} onClick={() => navigate('daily', days[index - 1].date)}>← 이전 날</button><span>{index + 1} / 15</span><button className="secondary-button" disabled={index === days.length - 1} onClick={() => navigate('daily', days[index + 1].date)}>다음 날 →</button></div>
          </div><aside className="day-aside">
            <section className="stay-card"><p className="eyebrow">TONIGHT, WE STAY</p><h3>오늘 머무는 곳</h3>{day.departureStay && <div className="depart-stay"><span>출발 숙소 · 체크아웃</span><strong>{places[day.departureStay].name}</strong><span aria-hidden="true">↓</span></div>}<span className="stay-label">{day.departureStay && stay ? '도착 숙소 · 체크인' : '오늘 밤'}</span><h4>{stay ? places[stay.id].name : day.date === '2026-12-25' ? '귀국 항공 이동' : '한국 도착 · 여행 종료'}</h4>{stay ? <><p>{stay.island} · {stay.nights}박<br />{stay.checkIn.slice(5).replace('-', '/')} — {stay.checkOut.slice(5).replace('-', '/')}</p><div className="stay-card-bottom"><Badge status={stay.status} /><MapLink id={stay.id} compact /></div>{stay.id === 'kona' && <small>{stay.location}</small>}</> : <p>호텔 숙박 없음{day.date === '2026-12-25' && <><br />한국 도착 12/26 20:20</>}</p>}<button className="stay-details" onClick={() => navigate('bookings')}>숙소·항공 자세히 보기 →</button></section>
            <section className="route-card"><div className="section-line"><h3>오늘의 이동</h3><span className="subtle">방문 순서</span></div>{day.routes.map((route, ri) => <div className="route-group" key={ri}><span className="mode-label">{route.mode}</span><ol>{route.stops.map((id, i) => <li key={`${id}-${i}`}><MapLink id={id} /></li>)}</ol>{route.note && <p>{route.note}</p>}{directionUrl(route) && <a className="directions-link" href={directionUrl(route)} target="_blank" rel="noreferrer">Google Maps 길찾기 ↗</a>}</div>)}<p className="footnote">방문 순서를 정리한 계획이며 계산된 주행 경로가 아닙니다. 지도는 새 창에서 열립니다.</p></section>
            <PackingDayCard date={day.date} />
            {dayTasks.length > 0 && <section className="day-task-card"><h3>이날을 위해 확인할 일</h3><ul>{dayTasks.map(t => <li key={t.id}>{t.title}</li>)}</ul><button className="text-button" onClick={() => navigate('prepare')}>준비할 일 확인 →</button></section>}
          </aside></div>
          </>}
        </>}
        {location.view === 'overview' && <section aria-labelledby="overview-title"><div className="view-title"><p className="eyebrow coral">THE BIG PICTURE</p><h2 id="overview-title">세 개의 섬, 하나의 여행</h2><p>2026년 12월 12일 — 25일 · 하와이 현지시간</p></div><div className="island-cards journal-islands">{stays.map((s, i) => <button className={`island-card island-${i}`} key={s.id} onClick={() => navigate('journal', s.checkIn)}><span className="eyebrow">0{i + 1} / {['MAUI', 'BIG ISLAND', 'OʻAHU'][i]}</span><div className="island-art" aria-hidden="true"><svg viewBox="0 0 200 100"><path d={['M38 31 Q54 8 79 32 L95 47 Q121 20 145 39 L172 64 Q163 89 137 78 L98 66 Q69 90 48 69Z', 'M85 12 Q111 28 132 35 L163 62 Q147 80 112 89 L58 76 Q37 56 60 36Z', 'M52 23 L78 17 L103 43 L143 52 L153 75 L129 84 L95 65 L75 66 L40 43Z'][i]} /></svg></div><h3>{s.island}<span>{s.nights}박</span></h3><p>{s.checkIn.slice(5).replace('-', '.')} — {s.checkOut.slice(5).replace('-', '.')}</p><span className="island-theme">{['와일레아 · 할레아칼라 · 몰로키니', '마우나케아 · 코나 · 화산국립공원', '노스쇼어 · 하나우마 베이 · 와이키키'][i]}</span><span className="island-link">이 섬의 첫날 보기 ↗</span></button>)}</div><p className="footnote">섬을 누르면 해당 섬에 도착한 날의 기록이 열려요.</p><JournalIndex /><section className="paper-card"><h3>여행 전 계획 · 주요 예약</h3><div className="milestones">{milestones.map(m => <a href={locationHash(m.date, 'daily')} key={m.date}><time>{m.date.slice(5).replace('-', '/')}</time><span>{m.text}</span><span aria-hidden="true">↗</span></a>)}</div></section></section>}
        {location.view === 'bookings' && <section aria-labelledby="booking-title"><div className="view-title"><p className="eyebrow coral">OUR RESERVATIONS</p><h2 id="booking-title">잠시 머물 집, 다음 섬으로 가는 길</h2><p>숙소와 항공은 예약 확정 · 세부 조건과 최신 변경 사항은 재확인이 필요해요.</p></div><h3 className="group-title">숙소 <span>5박 + 4박 + 4박 = 13박</span></h3><div className="booking-stays">{stays.map(s => <article className="paper-card" key={s.id}><div className="section-line"><span className="eyebrow">{s.island} / {s.nights} NIGHTS</span><Badge status={s.status} /></div><h3>{s.name}</h3><p>{s.room}</p><div className="stay-dates"><div><span>체크인</span><strong>{s.checkIn}</strong></div><span aria-hidden="true">→</span><div><span>체크아웃</span><strong>{s.checkOut}</strong></div></div><p>{s.hours}</p><p>{s.location}</p><ul className="note-list">{s.notes.map(n => <li key={n}>{n}</li>)}</ul><MapLink id={s.id} compact /></article>)}</div><h3 className="group-title">항공 <span>5편 · 출도착지의 현지시간</span></h3><div className="notice"><span className="notice-icon" aria-hidden="true">i</span><p>{flightNotice}</p></div><div className="flight-list">{flights.map(f => <article className="paper-card" key={f.id}><div className="section-line"><h3>{f.id} <span>{f.airline}</span></h3><Badge status={f.status} /></div><FlightTimes flight={f} />{f.notes.length > 0 && <ul className="note-list">{f.notes.map(n => <li key={n}>{n}</li>)}</ul>}<div className="flight-map-links"><MapLink id={f.from} /><MapLink id={f.to} /></div></article>)}</div><h3 className="group-title">렌터카·교통</h3><div className="transport-list">{transport.map(t => <article className="paper-card" key={t.title}><div className="section-line"><h3>{t.title}</h3><Badge status={t.status} /></div><p>{t.detail}</p><ul className="note-list">{t.notes.map(n => <li key={n}>{n}</li>)}</ul></article>)}</div><div id="booking-documents"><h3 className="group-title">예약확인서·첨부자료</h3><PrivateGate><DocumentLibrary key={docFilter || 'all'} initialFilter={docFilter || 'all'} /></PrivateGate></div></section>}
        {location.view === 'prepare' && <section aria-labelledby="prepare-title"><div className="view-title"><p className="eyebrow coral">BEFORE WE GO</p><h2 id="prepare-title">하나씩 준비하는, 우리 여행</h2><p>항목을 체크한 뒤 ‘체크 내용 저장’을 눌러주세요. {sharedChecklist ? '저장하면 다른 기기에도 반영돼요. 이 페이지를 열 수 있는 누구나 수정할 수 있어요.' : '이 기기·브라우저에만 저장돼요.'}</p></div><div className="progress-card"><div><strong>{completed}<span> / {tasks.length}</span></strong><p>준비 완료</p></div><div className="progress-area"><label htmlFor="progress">{tasks.length - completed ? `남은 준비 ${tasks.length - completed}개, 하나씩 차근차근.` : '모든 준비 항목을 체크했어요.'}</label><progress id="progress" value={completed} max={tasks.length} /></div></div>
          <div className={`checklist-savebar ${changedCount ? 'has-changes' : ''}`}>
            <div className="save-status" role="status"><strong>{changedCount ? `저장 전 변경 ${changedCount}개` : saveMessage || (!sharedReady ? '공유 목록을 불러오는 중이에요.' : '변경 사항 없음')}</strong><p>{changedCount ? '체크를 마쳤다면 저장해주세요. 저장 전 변경은 새로고침하면 사라져요.' : '저장한 체크 내용은 다음에 열 때도 유지됩니다.'}</p></div>
            <div className="save-actions">{changedCount > 0 && <button className="secondary-button" disabled={saving} onClick={discardChecklistChanges}>변경 취소</button>}<button className="primary-button" disabled={changedCount === 0 || !sharedReady || saving} onClick={saveChecklist}>{saving ? '저장 중…' : '체크 내용 저장'}</button></div>
          </div>
          {sharedReadError && <p role="status" className="notice">공유 목록의 최신 상태를 불러오지 못했어요. 연결이 돌아오면 다시 확인할게요.</p>}{storageError && <p role="alert" className="notice">{sharedChecklist ? '공유 목록에 저장하지 못했어요. 체크한 내용은 화면에 남아 있으니 연결을 확인한 뒤 다시 저장해주세요.' : '저장하지 못했어요. 브라우저 저장소를 사용할 수 없습니다. 변경 내용은 아직 이 화면에 남아 있으니 저장소 설정을 확인한 뒤 다시 저장해주세요.'}</p>}<div className="filter-row" aria-label="준비 항목 필터">{([{ id: 'all', label: '전체', count: tasks.length }, { id: 'todo', label: '남은 준비', count: tasks.length - completed }, { id: 'done', label: '완료', count: completed }] as const).map(f => <button key={f.id} className={filter === f.id ? 'active' : ''} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label} <span>{f.count}</span></button>)}</div><div className="checklist">{tasks.filter(t => filter === 'all' || (filter === 'done' ? checked[t.id] : !checked[t.id])).map(t => <article className={`task-row ${checked[t.id] ? 'is-done' : ''}`} key={t.id}><input id={`task-${t.id}`} type="checkbox" disabled={!sharedReady || saving} checked={checked[t.id]} onChange={event => toggleTask(t.id, event.target.checked)} /><div><label htmlFor={`task-${t.id}`}>{t.title}</label>{t.note && <p>{t.note}</p>}<div className="task-links"><a href={locationHash(t.date, 'daily')}>{t.date.slice(5).replace('-', '/')} 일정 ↗</a><MapLink id={t.place} />{t.links?.map(link => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}</div></div><span className="task-state">{checked[t.id] !== savedChecked[t.id] ? '저장 전' : checked[t.id] ? '완료' : '미완료'}</span></article>)}</div>{!tasks.some(t => filter === 'all' || (filter === 'done' ? checked[t.id] : !checked[t.id])) && <p className="empty-state">이 분류에 해당하는 준비 항목이 없어요.</p>}<p className="footnote">체크리스트 완료 표시는 준비 기록입니다. 일정의 예약 상태는 원본 데이터 기준으로 유지됩니다.</p></section>}
        {location.view === 'discover' && <Discover key={day.date} date={day.date} />}
        {location.view === 'expenses' && <section aria-labelledby="expenses-title"><div className="view-title"><p className="eyebrow coral">TRAVEL EXPENSES</p><h2 id="expenses-title">경비 정산</h2></div><PrivateGate><Expenses date={day.date} /></PrivateGate></section>}
        <footer><span>OUR HAWAII HONEYMOON</span><p>마우이 · 빅아일랜드 · 오아후</p>{!recorded && location.view !== 'overview' && <div className="status-legend">{(['확정', '계획', '선택', '확인 필요'] as Status[]).map(s => <Badge key={s} status={s} />)}</div>}</footer>
      </main>
    </div>
  </>;
}
