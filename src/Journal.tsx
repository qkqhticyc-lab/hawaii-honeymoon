import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { GeoJsonObject } from 'geojson';
import 'leaflet/dist/leaflet.css';
import land from './data/hawaii-land.json';
import journal from './data/journal.json';
import { locationHash, weekday } from './lib';
import './journal.css';

type Entry = typeof journal[number];
const chapters = [
  { label: '마우이', start: 0, end: 5 },
  { label: '빅아일랜드', start: 5, end: 9 },
  { label: '오아후', start: 9, end: 14 },
];

export function JournalIndex() {
  return <section className="journal-index" aria-labelledby="record-title">
    <h3 id="record-title">하와이에서 보낸 열나흘</h3>
    <p>날짜를 누르면 그날 다녀온 곳과 이동 지도를 볼 수 있어요.</p>
    {chapters.map(({ label, start, end }, i) => <div key={label} className="journal-chapter">
      <h4><small>0{i + 1}</small> {label}</h4>
      <div>{journal.slice(start, end).map(d => <a key={d.date} href={locationHash(d.date, 'journal')}>
        <time dateTime={d.date}>{d.date.slice(5).replace('-', '.')} <small>{weekday(d.date)}</small></time>
        <span>{d.title}</span><span aria-hidden="true">↗</span>
      </a>)}</div>
    </div>)}
    <p>하와이 현지시간 기준 · 12월 25일 오전 11시 37분 공항행 택시에서 기록 종료</p>
  </section>;
}

const pair = (p: number[]): L.LatLngTuple => [p[0], p[1]];
export default function Journal({ entry }: {entry: Entry}) {
  const host = useRef<HTMLDivElement>(null);
  const show = useRef<(i: number) => void>(() => {});
  const [active, setActive] = useState(-1);
  const [offline, setOffline] = useState(false);
  const index = journal.indexOf(entry);
  const { stops, drives } = entry;
  const selected = stops[active];
  useEffect(() => {
    if (!host.current) return;
    const map = L.map(host.current, { scrollWheelZoom: false, zoomSnap: 0.5, minZoom: 6, maxZoom: 16, fadeAnimation: false, zoomAnimation: false, markerZoomAnimation: false });
    map.attributionControl.setPrefix(false);
    map.createPane('baseLand').style.zIndex = '150';
    L.geoJSON(land as GeoJsonObject, { pane: 'baseLand', interactive: false, style: { color: '#9db6a3', weight: 1, fillColor: '#e3eadb', fillOpacity: 1 } }).addTo(map);
    map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com/">Natural Earth</a>');
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      updateWhenIdle: true,
    }).addTo(map);
    tiles.on('tileerror', () => setOffline(true));
    const positions = stops.filter(s => s.point.length).map(s => pair(s.point));
    const bounds = L.latLngBounds(positions);
    for (const drive of drives) {
      const path = drive.map(pair);
      bounds.extend(L.latLngBounds(path));
      L.polyline(path, { color: '#13615d', weight: 3, opacity: 0.82, interactive: false }).addTo(map);
    }
    // One pin per rounded location. A return visit selects that same pin.
    const pins = new Map<string, L.Marker>();
    stops.forEach(({ point, name }, i) => {
      if (!point.length || pins.has(point.join())) return;
      const marker = L.marker(pair(point), { title: name, icon: L.divIcon({
        className: 'journal-pin', iconSize: [26, 26], html: String(i + 1),
      }) }).addTo(map);
      marker.on('click', () => show.current(i));
      pins.set(point.join(), marker);
    });
    let current = -1;
    function focus(i: number) {
      current = i;
      setActive(i);
      const stop = stops[i];
      for (const [key, marker] of pins) {
        const picked = key === stop?.point.join();
        marker.getElement()?.classList.toggle('picked', picked);
        marker.setZIndexOffset(picked ? 1000 : 0);
      }
      if (stop) map.setView(pair(stop.point), 15, { animate: false });
      else map.fitBounds(bounds, { padding: [26, 26], maxZoom: 15, animate: false });
    }
    show.current = focus;
    focus(-1);
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
      focus(current);
    });
    observer.observe(host.current);
    return () => { observer.disconnect(); tiles.off('tileerror'); map.remove(); };
  }, [stops, drives]);

  return <>
    <div className="journal-layout">
      <section className="journal-map" aria-label="그날의 이동 지도">
        <div className="section-line"><h3>그날의 지도</h3>
          <button className="text-button" onClick={() => show.current(-1)}>전체 보기 ↺</button></div>
        <div ref={host} className="journal-canvas" aria-label="방문 순서가 표시된 지도" />
        <div className="journal-caption" aria-live="polite">
          {selected ? <><strong>{selected.time} · {selected.name}</strong>
            <a href={'https://www.google.com/maps/search/?api=1&query=' + selected.point.join('%2C')} target="_blank" rel="noreferrer">구글 지도에서 주변 보기 ↗</a></>
            : <span>숫자는 첫 방문 순서예요. {drives.length > 0 && '선은 차량 이동 구간을 간략히 이었어요.'}</span>}
          {offline && <p>배경 지도를 일부 불러오지 못했어요.</p>}
        </div>
      </section>
      <section className="journal-stops" aria-label="실제 여행 기록">
        <h3>시간순으로 돌아보기</h3>
        <p>하와이 현지시간 · 위치 기록과 여행 중 남긴 메모를 맞춰 정리했어요. 시각과 위치는 대략적이며, 상호가 불분명한 곳은 지역으로 표시했어요.</p>
        <ol>{stops.map((stop, i) => {
          const content = <><span className="journal-number">{i + 1}</span><span>
            <span className="journal-time">{stop.time}</span>
            <strong>{stop.name}</strong>{stop.note && <span className="journal-note">{stop.note}</span>}</span></>;
          return <li key={i}>{stop.point.length ?
            <button aria-pressed={active === i} onClick={() => {
              show.current(i);
              host.current?.parentElement?.scrollIntoView({ block: 'nearest' });
            }}>{content}<span className="journal-find">지도</span></button>
            : <div>{content}</div>}</li>;
        })}</ol>
        {entry.expenseNote && <aside className="journal-expense" aria-label="경비 메모">
          <span>경비 메모 · 결제일 기준</span>
          <p>{entry.expenseNote}</p>
        </aside>}
      </section>
    </div>
    <div className="journal-pager">
      {index > 0 && <a href={locationHash(journal[index-1].date, 'journal')}>← 전날</a>}
      <a href={locationHash(entry.date, 'overview')}>전체 기록</a>
      {index < journal.length - 1 && <a href={locationHash(journal[index+1].date, 'journal')}>다음 날 →</a>}
    </div>
  </>;
}
