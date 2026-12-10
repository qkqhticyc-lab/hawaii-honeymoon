import { useEffect, useState } from 'react';
import { days, places, type Day } from './data/trip';
import { dateLabel, locationHash } from './lib';
import { localDate } from './weather';
import { bookingHref, countdown, dayZone, eventBookingKey, nextEvent } from './today';

function timeInZone(now: Date, timeZone: string) { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone, hourCycle: 'h23' }).format(now); }
export default function TodayCard({ day, jump }: { day: Day; jump: (anchor: string) => void }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  const local = localDate(now, dayZone(day));
  const { kind, item, items } = nextEvent(day, now);
  const future = items.filter(other => other !== item && (kind === 'future' || other.start >= now.getTime()) && !other.window).slice(0, 2);
  const group = item && eventBookingKey(item.event, day);
  const destination = item && (places[item.place] as { query?: string }).query;
  const link = destination ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}` : undefined;
  const hawaii = localDate(now, 'Pacific/Honolulu'), korea = localDate(now, 'Asia/Seoul');
  const currentTripDate = days.some(d => d.date === hawaii) ? hawaii : days.some(d => d.date === korea && d.island === '한국') ? korea : undefined;
  const inWindow = item && item.start < now.getTime() && item.end && item.end > now.getTime();
  return <section className="today-card" aria-label="오늘의 여행 요약">
    <div className="today-top"><div><span className="eyebrow">RIGHT NOW IN HAWAII</span><div className="today-clock"><strong>{timeInZone(now, 'Pacific/Honolulu')}</strong><span>HST · {hawaii.slice(5).replace('-', '/')}</span></div><small>한국 {korea.slice(5).replace('-', '/')} {timeInZone(now, 'Asia/Seoul')} KST</small></div><div className="today-date"><span className="today-chip">{day.date === local ? '오늘' : kind === 'past' ? '지난 날짜' : '예정일'}</span><strong>{dateLabel(day.date)}</strong><small>{day.island}</small>{currentTripDate && currentTripDate !== day.date && <a className="today-return" href={locationHash(currentTripDate, 'daily')}>오늘 일정 ↗</a>}</div></div>
    <div className="today-next"><div className="today-next-label"><span className="eyebrow">{kind === 'future' ? '선택한 날짜 · 첫 시간 일정' : kind === 'past' ? '선택한 날짜의 일정' : inWindow ? '예정 시간대' : '다음 일정'}</span>{kind === 'today' && item && !inWindow && !item.window && <span className="today-chip">{countdown(item.start, now)}</span>}</div>
      {item ? <><p className="today-next-title">{item.event.title}</p><p><span className="today-event-time">{item.label}</span> · {item.event.status}{item.window && ' · 입장 가능 구간'}</p><div className="today-actions">{link && <a className="secondary-button" href={link} target="_blank" rel="noreferrer">길찾기 ↗</a>}{group && <a className="secondary-button" href={bookingHref(day.date, group)}>예약확인서 ↗</a>}<button className="text-button" onClick={() => jump(`event-${item.index}`)}>일정 상세 ↓</button></div></> : <><p className="today-next-title">{kind === 'past' ? '지난 일정 보기' : '예정 시각이 지난 일정만 있어요'}</p><p>{kind === 'past' ? '아래에서 전체 일정과 메모를 다시 확인하세요.' : '시간이 정해지지 않은 일정은 아래 일정표에서 확인하세요.'}</p></>}
      {item && future.length > 0 && <div className="today-later">{future.map(other => <div key={other.index}><time>{other.label.split(' · ')[0]}</time><span>{other.event.title}</span></div>)}</div>}
    </div><div className="today-shortcuts"><button className="text-button" onClick={() => jump('timeline-title')}>전체 일정 ↓</button><button className="text-button" onClick={() => jump('weather-title')}>날씨·일출 일몰 ↓</button><button className="text-button" onClick={() => jump('day-map-title')}>지도 ↓</button><a href={bookingHref(day.date)}>예약서 모음 ↗</a><a href={locationHash(day.date, 'expenses')}>경비 간편 입력 ↗</a><a href={locationHash(day.date, 'discover')}>맛집·쇼핑 ↗</a></div>
    <p className="today-disclaimer">예약·목표 시각 기준으로 안내해요. 실제 진행 여부나 운항·교통 변경은 반영하지 않습니다.</p>
  </section>;
}
