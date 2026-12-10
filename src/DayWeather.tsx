import { useEffect, useState } from 'react';
import type { Day, PlaceId } from './data/trip';
import { cachedWeather, condition, dayWeatherRegions, defaultWeatherRegion, fetchWeather, forecastForDay, localDate, WEATHER_TTL, type WeatherData, type WeatherRegion } from './weather';
import './weather.css';

type WeatherState = { data?: WeatherData; error?: boolean; loading: boolean };
const temp = (n: number | null | undefined) => n == null ? '—' : `${Math.round(n)}°`;
const celsius = (n: number | null | undefined) => n == null ? '—' : `${Math.round(n)}°C`;
const metric = (n: number | null | undefined, unit: string) => n == null ? '—' : `${Math.round(n)}${unit}`;
const stamp = (s: string) => `${s.slice(5, 10).replace('-', '/')} ${s.slice(11, 16)}`;
const zoneLabel = (region: WeatherRegion) => region.timezone === 'Asia/Seoul' ? '한국시간 KST' : '하와이시간 HST';

export default function DayWeather({ day }: { day: Day }) {
  const [regions] = useState(() => dayWeatherRegions(day));
  const [selected, setSelected] = useState(() => (day.events.some(e => e.kind === '예비' && e.place === 'visitor') && regions.some(r => r.id === 'town')) ? 'town' : defaultWeatherRegion(regions));
  const [states, setStates] = useState<Partial<Record<PlaceId, WeatherState>>>(() => Object.fromEntries(regions.map(region => [region.id, { data: cachedWeather(region.id), loading: true }])));
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => {
    let active = true;
    let busy = false;
    async function refresh(force = false) {
      if (busy || (!force && document.hidden)) return;
      busy = true;
      await Promise.all(regions.map(async region => {
        const cached = cachedWeather(region.id);
        if (active) setStates(previous => ({ ...previous, [region.id]: { data: cached ?? previous[region.id]?.data, loading: true } }));
        try {
          const data = await fetchWeather(region, force);
          if (active) setStates(previous => ({ ...previous, [region.id]: { data, loading: false } }));
        } catch {
          if (active) setStates(previous => ({ ...previous, [region.id]: { data: previous[region.id]?.data, loading: false, error: true } }));
        }
      }));
      busy = false;
    }
    void refresh(refreshKey > 0);
    const autoRefresh = () => { void refresh(); };
    const timer = window.setInterval(autoRefresh, WEATHER_TTL);
    window.addEventListener('focus', autoRefresh);
    document.addEventListener('visibilitychange', autoRefresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', autoRefresh); document.removeEventListener('visibilitychange', autoRefresh); };
  }, [regions, refreshKey]);
  const region = regions.find(r => r.id === selected);
  const state = region ? states[region.id] : undefined;
  const data = state?.data;
  const current = data?.current;
  const sun = data?.daily.find(d => d.date === day.date);
  const forecast = data ? forecastForDay(data, day.date) : undefined;
  const weather = current ? condition(current.weather_code, current.is_day) : undefined;
  const ahead = region ? Math.round((Date.parse(`${day.date}T00:00Z`) - Date.parse(`${localDate(new Date(), region.timezone)}T00:00Z`)) / 86400000) : 0;
  const loading = regions.some(r => states[r.id]?.loading);
  if (!region) return null;
  return <section className="weather-panel" aria-labelledby="weather-title">
    <div className="weather-header">
      <div><p className="eyebrow coral">WEATHER / TRIP FORECAST</p><h3 id="weather-title">오늘의 방문 지역 날씨</h3><p>지역을 선택하면 현재 날씨와 {day.date.slice(5).replace('-', '/')} 예보를 확인할 수 있어요.</p></div>
      <button type="button" className="weather-refresh" onClick={() => setRefreshKey(k => k + 1)} disabled={loading} aria-label="날씨 새로고침">↻ <span>{loading ? '확인 중' : '새로고침'}</span></button>
    </div>
    <div className="weather-regions" aria-label="날씨 지역 선택">
      {regions.map(r => {
        const s = states[r.id], now = s?.data?.current;
        const w = now ? condition(now.weather_code, now.is_day) : undefined;
        const visit = s?.data ? forecastForDay(s.data, day.date) : undefined;
        return <button type="button" key={r.id} aria-pressed={r.id === selected} className="weather-region" onClick={() => setSelected(r.id)}>
          <span className="weather-region-name">{r.name}{r.elevation !== undefined && <small>{r.elevation.toLocaleString('ko-KR')}m</small>}</span>
          <span className="weather-region-temp">{w && <span aria-hidden="true">{w.icon} </span>}{now ? `현재 ${temp(now.temperature_2m)}` : s?.error ? '조회 실패' : '조회 중…'}{s?.error && now ? ' · 이전' : ''}</span>
          {visit && <span className="weather-region-visit">{visit.slots.length ? `방문일 ${temp(visit.min)}~${temp(visit.max)}` : '방문일 예보 없음'}</span>}
        </button>;
      })}
    </div>
    <div className="weather-detail" aria-live="polite">
      <div className="weather-detail-head"><h4>{region.name}{region.elevation !== undefined && <span> · {region.elevation.toLocaleString('ko-KR')}m</span>}</h4><span>{zoneLabel(region)}</span></div>
      <div className="sun-times" aria-label="방문일 일출·일몰"><div className="sun-time"><span aria-hidden="true">↗</span><div><small>일출 · {day.date.slice(5).replace('-', '/')}</small><strong>{sun?.sunrise ? sun.sunrise.slice(11,16) : '—'}</strong></div></div><div className="sun-time"><span aria-hidden="true">↘</span><div><small>일몰 · {day.date.slice(5).replace('-', '/')}</small><strong>{sun?.sunset ? sun.sunset.slice(11,16) : '—'}</strong></div></div></div>
      {!sun?.sunrise && !sun?.sunset && <p className="weather-hint">{state?.loading ? '일출·일몰 시각 확인 중…' : '선택한 날짜의 일출·일몰 정보가 없어요.'}</p>}
      {sun && <p className="weather-hint">선택 지역의 천문 계산 시각 · {zoneLabel(region)}. 산 정상 고도·지형·구름에 따라 실제 해가 보이는 시각은 달라질 수 있어요.</p>}
      {current && weather && <div className="weather-current">
        <div className="weather-current-main"><span className="weather-icon" aria-hidden="true">{weather.icon}</span><div><small>{state?.error ? '마지막 수신 날씨' : '현재 날씨'}</small><strong>{celsius(current.temperature_2m)}</strong><p>{weather.label}</p></div></div>
        <dl className="weather-metrics"><div><dt>체감</dt><dd>{celsius(current.apparent_temperature)}</dd></div><div><dt>풍속</dt><dd>{metric(current.wind_speed_10m, ' m/s')}</dd></div><div><dt>돌풍</dt><dd>{metric(current.wind_gusts_10m, ' m/s')}</dd></div><div><dt>구름</dt><dd>{metric(current.cloud_cover, '%')}</dd></div></dl>
        <small className="weather-current-time">모델 기준 {stamp(current.time)} · {zoneLabel(region)}</small>
      </div>}
      {state?.error && <p className="weather-message" role="status">날씨를 갱신하지 못했어요. {data ? '이전 수신 데이터를 표시합니다.' : '연결을 확인한 뒤 새로고침해주세요.'}</p>}
      {!data && !state?.error && <p className="weather-message" role="status">날씨 데이터를 불러오는 중이에요.</p>}
      {data && forecast && <>
        <div className="weather-forecast-head"><h4>{day.date.slice(5).replace('-', '/')} {ahead < 0 ? '날씨' : '방문일 예보'} <span>3시간 간격</span></h4>{forecast.slots.length > 0 && <span>최저 {temp(forecast.min)} / 최고 {temp(forecast.max)}</span>}</div>
        {forecast.slots.length ? <div className="weather-hours" aria-label="3시간 간격 예보">
          {forecast.slots.map(point => { const w = condition(point.weather_code, point.is_day); return <div key={point.time} className="weather-hour"><time>{point.time.slice(11, 16)}</time><span className="weather-hour-icon" aria-hidden="true">{w.icon}</span><strong>{temp(point.temperature_2m)}</strong><span className="weather-hour-label">{w.label}</span><span>체감 {temp(point.apparent_temperature)}</span><span className="weather-rain">강수 {metric(point.precipitation_probability, '%')}</span><span>바람 {metric(point.wind_speed_10m, 'm/s')}</span><span>구름 {metric(point.cloud_cover, '%')}</span></div>; })}
        </div> : <p className="weather-message">{ahead < 0 ? '지난 날짜의 날씨는 현재 예보에서 제공되지 않아요.' : '아직 해당 날짜의 예보가 제공되지 않아요. 최대 16일 예보 범위에 들어오면 자동으로 표시됩니다.'}</p>}
        {ahead >= 7 && forecast.slots.length > 0 && <p className="weather-hint">장기 예보는 변동 가능성이 커요. 방문일이 가까워지면 다시 확인해주세요.</p>}
      </>}
      {region.official && <p className="weather-hint">산 정상의 모델 예보는 실제 관측과 다를 수 있어요. 출발 전 <a href={region.official} target="_blank" rel="noreferrer">공식 정상 기상·현장 정보 ↗</a>를 확인하세요.</p>}
      {region.sea && <p className="weather-hint">해상 지점의 대기 예보입니다. 파고·해류·출항 여부는 별도로 확인하세요.</p>}
      {region.id === 'hanauma' && <p className="weather-hint">해안 기상 참고용이며 파고·해류·수영 가능 여부는 현장 안내를 확인하세요.</p>}
      <p className="weather-source">기온 °C · 강수확률은 해당 시각의 시간별 예보 · <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, 3시간 간격 추출){data && <> · 수신 {new Intl.DateTimeFormat('ko-KR', { timeZone: region.timezone, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(data.receivedAt)}</>}</p>
    </div>
  </section>;
}
