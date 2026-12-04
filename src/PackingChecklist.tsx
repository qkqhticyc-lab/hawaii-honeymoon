import { useEffect, useRef, useState } from 'react';
import { dayPackingKits, loadPacking, packingCategories, packingItems, packingKits, packingOwners, packingRows, packingSources, packingStorageKey, type PackingCategory } from './data/packing';
import { locationHash } from './lib';
import { checklistChanges, createSharedChecklist, type Checks } from './sharedChecklist';
import { sharedChecklistConfig } from './sharedChecklistConfig';
import './packing.css';

const sharedPacking = sharedChecklistConfig && createSharedChecklist(sharedChecklistConfig, packingItems.map(item => item.id));
const basicItems = packingItems.filter(item => item.priority !== '선택');

export function PackingDayCard({ date }: { date: string }) {
  const kits = dayPackingKits(date);
  if (!kits.length) return null;
  return <section className="day-packing-card" aria-label="오늘 챙길 준비물">
    <p className="eyebrow">IN OUR DAY BAG</p><h3>오늘 챙길 준비물</h3>
    {kits.map(kit => <div key={kit.id}><h4>{kit.title}</h4><ul>{kit.items.slice(0, 2).map(item => <li key={item}>{item}</li>)}</ul></div>)}
    <a className="text-button" href={locationHash(date, 'packing')}>짐싸기 목록 열기</a>
  </section>;
}

export default function PackingChecklist({ active }: { active: boolean }) {
  const [saved, setSaved] = useState<Checks>(() => {
    if (sharedPacking) return loadPacking(null);
    try { return loadPacking(localStorage.getItem(packingStorageKey)); } catch { return loadPacking(null); }
  });
  const [draft, setDraft] = useState<Checks>({});
  const [ready, setReady] = useState(!sharedPacking);
  const [readError, setReadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const savingRef = useRef(false);
  const revision = useRef(0);
  const [category, setCategory] = useState<PackingCategory | 'all'>('all');
  const [status, setStatus] = useState<'all' | 'todo' | 'done'>('all');
  const [search, setSearch] = useState('');
  const checks = { ...saved, ...draft };
  const changes = checklistChanges(saved, draft);
  const changedCount = Object.keys(changes).length;
  const completed = basicItems.filter(item => checks[item.id]).length;
  const visibleItems = packingRows.filter(item =>
    (category === 'all' || item.category === category)
    && (status === 'all' || (status === 'done' ? item.checks.every(check => checks[check.id]) : item.checks.some(check => !checks[check.id])))
    && `${item.title} ${item.note} ${item.quantity}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));

  useEffect(() => {
    if (!active || !sharedPacking) return;
    let alive = true;
    let refreshing = false;
    async function refresh() {
      if (document.hidden || savingRef.current || refreshing) return;
      refreshing = true;
      const version = revision.current;
      try {
        const remote = await sharedPacking!.read();
        if (!alive || version !== revision.current) return;
        setSaved(remote);
        setDraft(pending => checklistChanges(remote, pending));
        setReady(true);
        setReadError(false);
      } catch { if (alive && version === revision.current) setReadError(true); }
      finally { refreshing = false; }
    }
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { alive = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [active]);

  function toggle(id: string, value: boolean) {
    setDraft(pending => checklistChanges(saved, { ...pending, [id]: value }));
    setMessage('');
  }
  async function save() {
    if (!ready || savingRef.current || !changedCount) return;
    savingRef.current = true;
    setSaving(true);
    revision.current++;
    try {
      if (sharedPacking) setSaved(await sharedPacking.save(changes));
      else { localStorage.setItem(packingStorageKey, JSON.stringify(checks)); setSaved(checks); }
      setDraft({});
      setSaveError(false);
      setMessage(sharedPacking ? '짐싸기 내용을 공유 목록에 저장했어요.' : '짐싸기 내용을 이 브라우저에 저장했어요.');
    } catch { setSaveError(true); setMessage(''); }
    finally { savingRef.current = false; setSaving(false); }
  }

  if (!active) return null;
  return <section className="packing-page" aria-labelledby="packing-title">
    <div className="view-title"><p className="eyebrow coral">PACK FOR EVERY MOMENT</p><h2 id="packing-title">바다부터 산 정상까지, 우리 짐싸기</h2><p>13박 · 하와이 현지 12/12~12/25 · 한국 도착 12/26. 같은 준비물은 한 줄에서 신랑·신부 각각 체크하고, 공용 물품은 한 번만 체크해요.</p></div>
    <div className="packing-intro"><strong>겨울옷 한 세트 + 여름옷을 번갈아.</strong><p>중간 세탁 1회를 가정한 권장 수량이에요. 세탁 시설은 숙소에 먼저 확인하고, 쇼핑 공간을 남겨 캐리어당 출국 무게 18~20kg을 목표로 해요.</p><p><b>기내 가방:</b> 여권·면허·실물 카드·약·보조배터리·여벌 1일치. <b>위탁짐:</b> 큰 액체류·나머지 옷. 보조배터리는 위탁하지 않아요.</p><p><b>섬 간 수하물:</b> 표준 1개 50lb ≈22.7kg · 바퀴·손잡이 포함 세 변 합 62인치 ≈158cm. 28·26인치라는 이름만으로 규격을 판단하지 마세요.</p></div>
    <div className="packing-kits" aria-label="일정별 준비 가이드">{packingKits.map((kit, i) => <details key={kit.id} open={i === 0} className="packing-kit"><summary>{kit.title}<span>{kit.dates.map(date => date.slice(5).replace('-', '/')).join(' · ')}</span></summary><p>{kit.summary}</p><ul>{kit.items.map(item => <li key={item}>{item}</li>)}</ul><div className="packing-kit-links">{kit.dates.map(date => <a key={date} href={locationHash(date, 'daily')}>{date.slice(5).replace('-', '/')} 일정</a>)}<button type="button" onClick={() => { setCategory(kit.category); setStatus('all'); setSearch(''); document.getElementById('packing-filters')?.scrollIntoView({ block: 'start' }); }}>관련 준비물 보기</button></div></details>)}</div>
    <div className="progress-card packing-progress"><div><strong>{completed}<span> / {basicItems.length}</span></strong><p>필수·권장 준비 완료</p></div><div className="progress-area"><label htmlFor="packing-progress">선택 용품은 진행률에서 제외해요. 수량과 대여 여부까지 확인한 뒤 체크해주세요.</label><progress id="packing-progress" max={basicItems.length} value={completed} /></div></div>
    <div className={`checklist-savebar packing-savebar ${changedCount ? 'has-changes' : ''}`}>
      <div className="save-status" role="status"><strong>{changedCount ? `저장 전 변경 ${changedCount}개` : message || (!ready ? (readError ? '공유 목록 연결을 확인해주세요.' : '공유 짐싸기 목록을 불러오는 중이에요.') : '변경 사항 없음')}</strong><p>{changedCount ? '짐을 챙긴 뒤 저장해주세요. 저장 전 변경은 새로고침하면 사라져요.' : sharedPacking ? '저장하면 다른 기기에도 반영돼요. 이 주소에 접속한 누구나 수정할 수 있어요.' : '현재는 이 기기·브라우저에 저장돼요.'}</p></div>
      <div className="save-actions">{changedCount > 0 && <button className="secondary-button" disabled={saving} onClick={() => { setDraft({}); setSaveError(false); setMessage('마지막 저장 상태로 되돌렸어요.'); }}>짐싸기 변경 취소</button>}<button className="primary-button" disabled={!changedCount || !ready || saving} onClick={save}>{saving ? '저장 중…' : '짐싸기 저장'}</button></div>
    </div>
    {readError && <p className="notice" role="status">공유 짐싸기 목록을 불러오지 못했어요. 기존 저장 상태를 덮어쓰지 않으며, 연결이 돌아오면 다시 확인해요.</p>}
    {saveError && <p className="notice" role="alert">짐싸기 저장에 실패했어요. 변경 내용은 화면에 남아 있으니 연결을 확인하고 다시 저장해주세요.</p>}
    <div className="packing-filters" id="packing-filters">
      <div className="packing-inputs"><label>분류<select value={category} onChange={event => setCategory(event.target.value as typeof category)}><option value="all">모든 준비물</option>{packingCategories.map(value => <option key={value}>{value}</option>)}</select></label><label>준비 상태<select value={status} onChange={event => setStatus(event.target.value as typeof status)}><option value="all">전체 상태</option><option value="todo">아직 안 챙긴 것</option><option value="done">챙긴 것</option></select></label><label className="packing-search">준비물 검색<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="패딩, 수영복, 충전기…" /></label></div>
      <p className="packing-result-count">{visibleItems.length}종 표시 · 전체 {packingRows.length}종 / {packingItems.length}개 체크 <button onClick={() => { setCategory('all'); setStatus('all'); setSearch(''); }}>필터 초기화</button></p>
      <p className="packing-filter-help">‘아직 안 챙긴 것’은 한 사람이라도 미완료인 준비물을 표시해요.</p>
    </div>
    {packingCategories.map(group => {
      const items = visibleItems.filter(item => item.category === group);
      if (!items.length) return null;
      return <section className="packing-group" key={group} aria-label={group}><div className="section-line"><h3>{group}</h3><span>{items.filter(item => item.checks.every(check => checks[check.id])).length} / {items.length}종 준비</span></div><div className="checklist">{items.map(item => <article key={item.id} className={`task-row packing-row ${item.checks.every(check => checks[check.id]) ? 'is-done' : ''}`}><div className="packing-item-detail"><div className="packing-meta"><span className={`packing-priority priority-${item.priority}`}>{item.priority}</span><span>{item.checks.length > 1 ? '개인' : '공용'}</span><span>{item.bag}</span></div><h4>{item.title}</h4><p className="packing-quantity">{item.checks.length > 1 ? '각자 ' : ''}{item.quantity}</p></div><div className="packing-checks" role="group" aria-label={`${item.title} 준비 체크`}>{item.checks.map(check => <label key={check.id} htmlFor={check.id} className={checks[check.id] ? 'person-packed' : ''}><span>{packingOwners[check.owner]}</span><input id={check.id} type="checkbox" aria-label={`${packingOwners[check.owner]} · ${item.title}`} checked={checks[check.id]} disabled={!ready || saving} onChange={event => toggle(check.id, event.target.checked)} /><small>{checks[check.id] !== saved[check.id] ? '저장 전' : checks[check.id] ? '챙김' : '미완료'}</small></label>)}</div><p className="packing-item-note">{item.note}</p></article>)}</div></section>;
    })}
    {!visibleItems.length && <p className="empty-state">선택한 조건에 맞는 준비물이 없어요. 필터를 바꿔보세요.</p>}
    <details className="packing-reference"><summary>공식 안내·준비 기준 확인</summary><p>2026/12/04 확인. 추위 안내는 준비 기준이며 방문 당일 예보가 아니에요. 전날 산 정상 예보와 도로 개방 상태를 다시 확인해주세요. 체크는 소지·대여 확인 기록이며 예약 상태를 바꾸지 않아요.</p><ul>{packingSources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.label}</a></li>)}</ul></details>
  </section>;
}
