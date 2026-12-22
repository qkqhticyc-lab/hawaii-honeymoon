import { flights, type Day, type PlaceId } from './data/trip';
import { mapLocations } from './data/mapLocations';

export type WeatherRegion = {
  id: PlaceId; name: string; lat: number; lng: number;
  timezone: 'Pacific/Honolulu' | 'Asia/Seoul'; elevation?: number;
  sea?: boolean; official?: string;
};

// Nearby hotel/beach/restaurant stops share a regional forecast. Mountain and
// offshore sites have their own weather points, independent of navigation pins.
const aliases: Partial<Record<PlaceId, PlaceId>> = {
  wailea: 'grand', humu: 'grand', waikiki: 'kalai', oahuHertz: 'kalai',
  ruth: 'kalai', royalGrove: 'kalai', giovanni: 'aliiBeach', matsumoto: 'aliiBeach',
  orchids: 'kalai', sandy: 'halona', diamond: 'diamondPark',
};
const labels: Partial<Record<PlaceId, string>> = {
  icn: '인천공항', hnl: '호놀룰루 공항', ogg: '카훌루이 공항', koa: '코나 공항',
  grand: '와일레아 · 리조트', kalai: '와이키키 · 카라이', kona: '코나 · 숙소', town: '카일루아코나 시내',
  haleakala: '할레아칼라 정상', calypsoSlip: '마알라에아 항구', molokini: '몰로키니 해상',
  visitor: '마우나케아 방문자센터', summit: '마우나케아 정상', rainbow: '레인보우 폭포', hilo: '힐로',
  volcano: '화산국립공원', dole: '돌 플랜테이션', aliiBeach: '노스쇼어 · 할레이바', outlet: '와이켈레 아울렛',
  hanauma: '하나우마베이', photo: '카카아코 · 스냅 촬영지', halona: '할로나 · 샌디비치',
  diamondPark: '다이아몬드헤드 정상 구역', chinaman: '모자섬', sunset: '선셋비치',
};
const elevations: Partial<Record<PlaceId, number>> = { haleakala: 3055, visitor: 2804, summit: 4205 };
const official: Partial<Record<PlaceId, string>> = {
  haleakala: 'https://www.nps.gov/hale/planyourvisit/weather.htm',
  summit: 'https://hilo.hawaii.edu/maunakea/visitor-information/station',
  visitor: 'https://hilo.hawaii.edu/maunakea/visitor-information/station',
};
export function weatherRegion(id: PlaceId): WeatherRegion | undefined {
  const key = aliases[id] ?? id;
  // USGS GNIS 358757: Diamond Head high point, for weather only, not an entrance pin.
  const coord = key === 'diamondPark' ? { lat: 21.2600178, lng: -157.8117442 } : mapLocations[key];
  const name = labels[key];
  if (!coord || !name) return;
  return { id: key, name, lat: coord.lat, lng: coord.lng,
    timezone: key === 'icn' ? 'Asia/Seoul' : 'Pacific/Honolulu',
    elevation: elevations[key], official: official[key], sea: key === 'molokini' };
}
export function localDate(now: Date, timezone: WeatherRegion['timezone']) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function dayWeatherRegions(day: Day): WeatherRegion[] {
  const ids: PlaceId[] = [];
  for (const event of day.events) {
    if (!event.flightId) { ids.push(event.place); continue; }
    const flight = flights.find(f => f.id === event.flightId);
    if (!flight) continue;
    if (localDate(new Date(flight.departure), flight.departureZone) === day.date) ids.push(flight.from);
    if (localDate(new Date(flight.arrival), flight.arrivalZone) === day.date) ids.push(flight.to);
  }
  // Non-flight route stops include activity destinations (e.g. Molokini, photo shoot).
  ids.push(...day.routes.filter(r => r.mode !== '비행기').flatMap(r => r.stops));
  if (day.events.some(e => e.place === 'visitor' && e.kind === '예비')) ids.push('summit');
  const regions = new Map<PlaceId, WeatherRegion>();
  for (const id of ids) { const region = weatherRegion(id); if (region) regions.set(region.id, region); }
  return [...regions.values()];
}
export function defaultWeatherRegion(regions: WeatherRegion[]) {
  const priority: PlaceId[] = ['haleakala', 'summit', 'molokini', 'volcano', 'hanauma', 'diamondPark', 'dole', 'kalai', 'grand', 'kona'];
  return priority.find(id => regions.some(r => r.id === id)) ?? regions[0]?.id;
}

const currentFields = ['temperature_2m', 'apparent_temperature', 'weather_code', 'wind_speed_10m', 'wind_gusts_10m', 'cloud_cover', 'is_day'] as const;
const hourlyFields = [...currentFields, 'precipitation_probability'] as const;
type CurrentField = typeof currentFields[number];
type HourlyField = typeof hourlyFields[number];
export type WeatherPoint = { time: string } & Record<CurrentField, number | null> & { precipitation_probability?: number | null };
export type WeatherData = { current: WeatherPoint; hourly: WeatherPoint[]; daily: { date: string; sunrise: string | null; sunset: string | null }[]; receivedAt: number };
export const WEATHER_TTL = 15 * 60_000;
const cache = new Map<PlaceId, WeatherData>();
const pending = new Map<PlaceId, Promise<WeatherData>>();
export const cachedWeather = (id: PlaceId) => cache.get(id);
export function weatherUrl(region: WeatherRegion) {
  const params = new URLSearchParams({ latitude: String(region.lat), longitude: String(region.lng), timezone: region.timezone,
    current: currentFields.join(','), hourly: hourlyFields.join(','), daily: 'sunrise,sunset', forecast_days: '16', temperature_unit: 'celsius', wind_speed_unit: 'ms',
    ...(region.elevation !== undefined ? { elevation: String(region.elevation) } : {}), ...(region.sea ? { cell_selection: 'sea', elevation: '0' } : {}) });
  return `https://api.open-meteo.com/v1/forecast?${params}`;
}
const finite = (n: unknown): number | null => typeof n === 'number' && Number.isFinite(n) ? n : null;
const validTime = (t: unknown): t is string => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t);
export function parseWeather(raw: unknown, receivedAt = Date.now()): WeatherData {
  const value = raw as { current?: {time?: unknown} & Partial<Record<CurrentField, unknown>>; hourly?: {time?: unknown[]} & Partial<Record<HourlyField, unknown[]>>; daily?: { time?: unknown[]; sunrise?: unknown[]; sunset?: unknown[] } } | null;
  if (!validTime(value?.current?.time) || !Array.isArray(value?.hourly?.time) || !value.hourly.time.length) throw new Error('Invalid weather response');
  const current = { time: value.current.time } as WeatherPoint;
  for (const field of currentFields) current[field] = finite(value.current[field]);
  const hourly = value.hourly.time.flatMap((time, i) => {
    if (!validTime(time)) return [];
    const point = { time } as WeatherPoint;
    for (const field of hourlyFields) point[field] = finite(value.hourly?.[field]?.[i]);
    return [point];
  });
  if (!hourly.length) throw new Error('No hourly weather data');
  const daily = Array.isArray(value.daily?.time) ? value.daily.time.flatMap((date, i) => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
    const sunrise = value.daily?.sunrise?.[i], sunset = value.daily?.sunset?.[i];
    return [{ date, sunrise: validTime(sunrise) && sunrise.startsWith(date) ? sunrise : null, sunset: validTime(sunset) && sunset.startsWith(date) ? sunset : null }];
  }) : [];
  return { current, hourly, daily, receivedAt };
}
export function fetchWeather(region: WeatherRegion, force = false): Promise<WeatherData> {
  const inFlight = pending.get(region.id);
  if (inFlight) return inFlight;
  const cached = cache.get(region.id);
  if (!force && cached && Date.now() - cached.receivedAt < WEATHER_TTL) return Promise.resolve(cached);
  const request = (async () => {
    const response = await fetch(weatherUrl(region), { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`Weather request failed (${response.status})`);
    const data = parseWeather(await response.json());
    cache.set(region.id, data);
    return data;
  })().finally(() => pending.delete(region.id));
  pending.set(region.id, request);
  return request;
}
export function forecastForDay(data: WeatherData, date: string) {
  const all = data.hourly.filter(point => point.time.slice(0, 10) === date);
  const slots = all.filter(point => Number(point.time.slice(11, 13)) % 3 === 0 && point.time.slice(14) === '00');
  const temperatures = all.flatMap(point => point.temperature_2m == null ? [] : [point.temperature_2m]);
  return { slots, min: temperatures.length ? Math.min(...temperatures) : null, max: temperatures.length ? Math.max(...temperatures) : null };
}
export function condition(code: number | null, isDay: number | null): { label: string; icon: string } {
  if (code === 0) return { label: '맑음', icon: isDay === 0 ? '☾' : '☀️' };
  if (code === 1 || code === 2) return { label: '구름 조금', icon: isDay === 0 ? '☁️' : '🌤️' };
  if (code === 3) return { label: '흐림', icon: '☁️' };
  if (code === 45 || code === 48) return { label: '안개', icon: '🌫️' };
  if (code != null && [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: '비', icon: '🌧️' };
  if (code != null && [71, 73, 75, 77, 85, 86].includes(code)) return { label: '눈', icon: '❄️' };
  if (code != null && [95, 96, 99].includes(code)) return { label: '뇌우', icon: '⛈️' };
  return { label: '정보 없음', icon: '—' };
}
