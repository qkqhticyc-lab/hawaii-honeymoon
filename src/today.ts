import { flights, type Day, type Event, type PlaceId } from './data/trip';
import { flightLocal, nightStay } from './lib';
import { localDate } from './weather';

type Zone = 'Asia/Seoul' | 'Pacific/Honolulu';
export const dayZone = (day: Day): Zone => day.island === '한국' ? 'Asia/Seoul' : 'Pacific/Honolulu';
const offset = (zone: Zone) => zone === 'Asia/Seoul' ? '+09:00' : '-10:00';
export type TimedEvent = { event: Event; index: number; start: number; end?: number; label: string; zone: Zone; place: PlaceId; window: boolean };
export function timedEvents(day: Day): TimedEvent[] {
  return day.events.flatMap((event, index): TimedEvent[] => {
    if (event.kind === '예비') return [];
    if (event.flightId) {
      const flight = flights.find(f => f.id === event.flightId);
      if (!flight) return [];
      const local = flightLocal(flight.departure, flight.departureZone);
      return [{ event, index, start: Date.parse(flight.departure), label: `${local.time} · ${local.zone} 출발`, zone: flight.departureZone, place: flight.from, window: false }];
    }
    const match = /^(\d{2}:\d{2})(?:\s*[~–-]\s*(\d{2}:\d{2}))?/.exec(event.time);
    if (!match) return [];
    const zone = dayZone(day);
    const start = Date.parse(`${day.date}T${match[1]}:00${offset(zone)}`);
    const end = match[2] ? Date.parse(`${day.date}T${match[2]}:00${offset(zone)}`) : undefined;
    if (!Number.isFinite(start)) return [];
    return [{event, index, start, end, label: event.time, zone, place: event.place, window: event.time.includes('예약 입장 구간')}];
  }).sort((a, b) => a.start - b.start || a.index - b.index);
}
// Entry windows are valid periods rather than fixed appointments. Preserve the
// itinerary order for preparation/transfer events before an entry window opens.
export function nextEvent(day: Day, now: Date) {
  const items = timedEvents(day), date = localDate(now, dayZone(day)), current = now.getTime();
  if (day.date < date) return { kind: 'past' as const, item: undefined, items };
  const future = day.date > date;
  const eligible = items.filter(item => item.start >= current || item.end !== undefined && item.end > current);
  const first = eligible[0];
  const item = first?.window ? eligible.find(other => !other.window && other.index < first.index) ?? first : first;
  return { kind: future ? 'future' as const : 'today' as const, item, items };
}
export function countdown(start: number, now: Date) {
  const minutes = Math.max(0, Math.ceil((start - now.getTime()) / 60000));
  if (minutes >= 60) return `${Math.floor(minutes / 60)}시간${minutes % 60 ? ` ${minutes % 60}분` : ''} 후`;
  return minutes ? `${minutes}분 후` : '예정 시각';
}
export function eventBookingKey(event: Event, day: Day): string | undefined {
  if (event.flightId) return `flight:${event.flightId}`;
  if (event.title.includes('KE052 인천 도착')) return 'flight:KE052';
  if (event.title.includes('Hertz') || event.title.includes('렌터카 인수') || event.title.includes('렌터카 반납')) {
    if (event.place === 'ogg') return 'rental:maui';
    if (event.place === 'koa') return 'rental:jeep';
    if (event.place === 'oahuHertz') return 'rental:oahu';
  }
  if (event.title.includes('하나택시') && event.status === '확정') return 'taxi:oahu';
  if (event.place === 'haleakala') return 'activity:sunrise';
  if (event.place === 'calypsoSlip' || event.place === 'molokini') return 'activity:calypso';
  if (event.title.includes('선셋 스냅')) return 'activity:photo';
  if (event.place === 'hanauma' && event.title.includes('스노클링')) return 'activity:hanauma';
  if (event.place === 'diamondPark') return 'activity:diamond';
  if (event.place === 'orchids') return 'activity:orchids';
  if (['스노클링 데모', 'Beach Bliss Yoga', 'Beginners Hula'].some(title => event.title.includes(title))) return 'activity:resort';
  if (event.title.includes('체크인') || event.title.includes('체크아웃')) {
    const stay = day.departureStay && event.title.includes('체크아웃') ? day.departureStay : nightStay(day.date)?.id;
    if (stay) return `stay:${stay}`;
  }
}
export function bookingHref(date: string, group?: string) {
  return `#view=bookings&date=${date}&docs=${encodeURIComponent(group || 'all')}`;
}
