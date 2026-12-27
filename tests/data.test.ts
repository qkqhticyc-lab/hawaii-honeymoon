import { dayWeatherRegions, forecastForDay, parseWeather, weatherUrl } from '../src/weather.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { days, flights, places, stays, tasks, transport } from '../src/data/trip.ts';
import { dateLabel, defaultDate, directionUrl, flightLocal, loadChecklist, mapUrl, milestones, nightStay, readLocation, STORAGE_KEY } from '../src/lib.ts';
import { mapLocations } from '../src/data/mapLocations.ts';
import { coordinate, mapSegments, mapStops } from '../src/mapModel.ts';
import { expenseTotals, postedTotals, paidByPayer, paymentPlan, type Expense } from '../src/privateTravel.ts';
import { krwEquivalent, parseUsdKrwRate } from '../src/exchangeRate.ts';
import { expensePatch, parseExpenseAmount } from '../src/useExpenseAutosave.ts';

test('inline expense changes normalize amounts and patch only edited fields', () => {
  const row = { amount: 100, currency: 'USD', subcategory: '교통', payer: 'A', memo: '' } as Expense;
  assert.deepEqual(expensePatch(row, { amount: '100.00', payer: 'A' }).patch, {});
  assert.deepEqual(expensePatch(row, { amount: '1,234.50', payer: 'B' }).patch, { amount: 1234.5, payer: 'B' });
  assert.deepEqual(expensePatch(row, { memo: '메모' }).patch, { memo: '메모' });
  assert.equal(parseExpenseAmount(''), null);
  assert.equal(parseExpenseAmount('0'), 0);
  assert.equal(parseExpenseAmount('.25'), 0.25);
  assert.equal(parseExpenseAmount('12.'), 12);
  for (const value of ['-1', '1.234', 'Infinity', 'NaN', '10000000000000']) assert.equal(parseExpenseAmount(value), undefined);
  assert.ok(expensePatch(row, { amount: '-1' }).error);
  assert.ok(expensePatch(row, { subcategory: ' ' }).error);
  assert.ok(expensePatch(row, { currency: 'EUR' }).error);
});

test('USD conversion validates the latest quote and preserves incomplete totals when the quote is unavailable', () => {
  const payload = { result: 'success', base_code: 'USD', rates: { KRW: 1500.25 }, time_last_update_unix: 1795305752, time_next_update_unix: 1795393182 };
  const rate = parseUsdKrwRate(payload, 1795310000000);
  assert.equal(rate.value, 1500.25);
  assert.equal(rate.updatedAt, 1795305752000);
  assert.equal(krwEquivalent(100, 2.5, rate), 3851);
  assert.equal(krwEquivalent(100, 0, null), 100);
  assert.equal(krwEquivalent(100, 2.5, null), null);
  for (const invalid of [null, {}, { ...payload, result: 'error' }, { ...payload, base_code: 'KRW' }, { ...payload, rates: { KRW: 0 } }, { ...payload, rates: { KRW: '1500' } }, { ...payload, time_last_update_unix: 'bad' }]) {
    assert.throws(() => parseUsdKrwRate(invalid));
  }
});

test('paid expenses group by payer, combine currencies and keep unresolved payers separate', () => {
  const row = { payer: 'A', currency: 'USD', amount: 10.25, posted_krw: 14800, status: '결제 완료',
    direction: '지출', payment_plan: '현지 카드', deleted_at: null } as Expense;
  const rows = [row, { ...row, payer: ' A ', currency: 'KRW', amount: 4000 },
    { ...row, payer: 'B', payment_plan: '현지 현금', amount: 0.1 }, { ...row, payer: 'B', posted_krw: null, amount: 0.2 },
    { ...row, payer: '예정된 지출' }, { ...row, payer: '  ' }, { ...row, payer: '12.34' },
    { ...row, status: '취소' }, { ...row, status: '예정' }, { ...row, direction: '수입' },
    { ...row, amount: null }, { ...row, deleted_at: '2026-12-20' }] as Expense[];
  const groups = paidByPayer(rows);
  assert.deepEqual(groups.map(({ items, ...rest }) => ({ ...rest, count: items.length })), [
    { name: 'A', count: 2, krw: 4000, usd: 10.25, posted: { usd: 10.25, krw: 14800 } },
    { name: 'B', count: 2, krw: 0, usd: 0.3, posted: { usd: 0, krw: 0 } },
    { name: '', count: 3, krw: 0, usd: 30.75, posted: { usd: 30.75, krw: 44400 } }
  ]);
  assert.deepEqual(paidByPayer([]), []);
});

test('payment plan options remain editable on individual expenses', () => {
  const row = { payment_plan: '현지 현금' } as Expense;
  assert.equal(paymentPlan({ ...row, payment_plan: undefined } as unknown as Expense), '확인 필요');
  assert.deepEqual(expensePatch(row, { payment_plan: '현지 카드' }).patch, { payment_plan: '현지 카드' });
  assert.ok(expensePatch(row, { payment_plan: '오타' }).error);
});

test('expense totals preserve currencies and exclude cancellations, deleted rows and unknown amounts', () => {
  const rows = [
    { currency: 'KRW', amount: 0, status: '결제 완료', direction: '지출' },
    { currency: 'KRW', amount: 100, status: '결제 완료', direction: '지출' },
    { currency: 'KRW', amount: 200, status: '예정', direction: '지출' },
    { currency: 'KRW', amount: 300, status: '취소', direction: '지출' },
    { currency: 'KRW', amount: 400, status: '결제 완료', direction: '지출', deleted_at: '2026-11-22' },
    { currency: 'KRW', amount: null, status: '예정', direction: '지출' },
    { currency: 'USD', amount: 0.1, status: '결제 완료', direction: '지출' },
    { currency: 'USD', amount: 0.2, status: '결제 완료', direction: '지출' },
    { currency: 'KRW', amount: 50, status: '결제 완료', direction: '수입' },
  ] as Expense[];
  assert.deepEqual(expenseTotals(rows), { KRW: { paid: 100, planned: 200, income: 50 }, USD: { paid: 0.3, planned: 0, income: 0 } });
});
import { checklistChanges, createSharedChecklist } from '../src/sharedChecklist.ts';
import { dayPackingKits, loadPacking, packingCategories, packingItems, packingOwners, packingRows, packingStorageKey } from '../src/data/packing.ts';

test('packing checks are separate from reservations and preserve only known boolean choices', () => {
  const ids = packingItems.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(packingRows.length, 54);
  assert.deepEqual(packingRows.flatMap(row => row.checks.map(check => check.id)).sort(), [...ids].sort());
  const coatRow = packingRows.filter(row => row.title === '겨울용 패딩');
  assert.equal(coatRow.length, 1);
  assert.deepEqual(coatRow[0].checks.map(check => check.id), ['pack-groom-down', 'pack-bride-down']);
  assert.ok(ids.length < 100, 'one packing save must fit the existing RPC limit');
  assert.ok(ids.every(id => id.startsWith('pack-') && !tasks.some(task => task.id === id)));
  for (const item of packingItems) {
    assert.ok(item.owner in packingOwners);
    assert.ok(packingCategories.includes(item.category));
    assert.ok(item.quantity && item.note);
  }
  assert.notEqual(packingStorageKey, STORAGE_KEY);
  const id = 'pack-groom-down';
  const loaded = loadPacking(JSON.stringify({ [id]: true, 'pack-bride-down': 'true', photo: true, unknown: true }));
  assert.equal(loaded[id], true);
  assert.equal(loaded['pack-bride-down'], false);
  assert.equal(loaded.photo, undefined);
  for (const raw of ['broken', 'null', '[]']) assert.equal(Object.values(loadPacking(raw)).some(Boolean), false);
  assert.deepEqual(dayPackingKits('2026-12-14').map(kit => kit.id), ['mountain']);
  assert.deepEqual(dayPackingKits('2026-12-23').map(kit => kit.id), ['water', 'photo']);
  assert.deepEqual(dayPackingKits('2026-12-24').map(kit => kit.id), ['walk', 'photo']);
  assert.deepEqual(readLocation('#view=packing&date=2026-12-23'), { view: 'daily', date: '2026-12-23' });
});

test('packing shared writes retain independent travelers and ignore reservation rows', async t => {
  const ids = ['pack-groom-down', 'pack-bride-down'];
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json([
    { task_id: ids[0], checked: true }, { task_id: ids[1], checked: false }, { task_id: 'photo', checked: true },
  ]));
  const packing = createSharedChecklist({ url: 'https://example.test', publishableKey: 'test' }, ids);
  assert.deepEqual(await packing.save({ [ids[0]]: true }), { [ids[0]]: true, [ids[1]]: false });
  const request = fetch.mock.calls[0].arguments[1] as RequestInit;
  assert.deepEqual(JSON.parse(request.body as string).changes, [{ task_id: ids[0], checked: true }]);
});

test('shared checklist saves only changed checks and keeps the server state of other items', async t => {
  const saved = { photo: true, sim: false, taxi: false };
  const changes = checklistChanges(saved, { photo: true, taxi: true });
  assert.deepEqual(changes, { taxi: true });
  const fetch = t.mock.method(globalThis, 'fetch', async (_url: URL, _init: RequestInit) => Response.json([
    { task_id: 'photo', checked: true }, { task_id: 'sim', checked: true }, { task_id: 'taxi', checked: true },
  ]));
  const shared = createSharedChecklist({ url: 'https://example.test', publishableKey: 'test' }, Object.keys(saved));
  assert.deepEqual(await shared.save(changes), { photo: true, sim: true, taxi: true });
  const [url, request] = fetch.mock.calls[0].arguments;
  assert.ok(url instanceof URL);
  assert.ok(request);
  assert.equal(url.pathname, '/rest/v1/rpc/save_trip_checklist');
  assert.deepEqual(JSON.parse(request.body as string), { changes: [{ task_id: 'taxi', checked: true }] });
});

test('15 consecutive date-only days and correct weekdays', () => {
  assert.equal(days.length, 15);
  days.forEach((d, i) => assert.equal(d.date, `2026-12-${12 + i}`));
  assert.match(dateLabel('2026-12-12'), /토요일/);
  assert.match(dateLabel('2026-12-26'), /토요일/);
  for (const d of days) for (const event of d.events) assert.ok(places[event.place]);
});
test('checkout is exclusive; 5 + 4 + 4 nights, correct transition days', () => {
  assert.deepEqual(stays.map(s => days.filter(d => nightStay(d.date)?.id === s.id).length), [5, 4, 4]);
  assert.equal(nightStay('2026-12-17')?.id, 'kona');
  assert.equal(nightStay('2026-12-21')?.id, 'kalai');
  assert.equal(nightStay('2026-12-25'), undefined);
  assert.equal(nightStay('2026-12-26'), undefined);
  assert.equal(days[5].departureStay, 'grand');
  assert.equal(days[9].departureStay, 'kona');
  assert.equal(days[13].departureStay, 'kalai');
});
test('flight instants preserve actual chronology and supplied durations', () => {
  const durations = [470, 45, 40, 50, 655];
  flights.forEach((f, i) => {
    assert.equal((Date.parse(f.arrival) - Date.parse(f.departure)) / 60000, durations[i]);
    assert.equal(f.status, '확정');
    if (i) assert.ok(Date.parse(f.departure) > Date.parse(flights[i - 1].arrival));
  });
  const outbound = flights[0], inbound = flights[4];
  assert.equal(flightLocal(outbound.departure, outbound.departureZone).time, '20:50');
  assert.equal(flightLocal(outbound.arrival, outbound.arrivalZone).time, '09:40');
  assert.match(flightLocal(inbound.departure, inbound.departureZone).date, /25/);
  assert.match(flightLocal(inbound.arrival, inbound.arrivalZone).date, /26/);
  assert.deepEqual(days[0].events.filter(e => e.flightId).map(e => e.flightId), ['KE053', 'AS1096']);
  assert.equal((Date.parse(flights[1].departure) - Date.parse(flights[0].arrival)) / 60000, 147);
});
test('planning remains planning; only known reservations are confirmed', () => {
  for (const [date, title] of [['2026-12-18', '조건 확인 후 정상 이동 · 일몰 관람'], ['2026-12-23', '하나우마베이 스노클링']]) {
    assert.equal(days.find(d => d.date === date)!.events.find(e => e.title === title)!.status, '계획');
  }
  assert.equal(days[2].events.find(e => e.place === 'haleakala')!.status, '확정');
  assert.equal(days[12].events.find(e => e.place === 'orchids')!.status, '확정');
  assert.equal(tasks.filter(t => t.done).length, 12);
  assert.equal(tasks.length, 25);
  assert.equal(tasks.find(t => t.id === 'diamond')!.done, true);
});
test('unknown locations cannot accidentally become navigation destinations', () => {
  assert.equal(mapUrl('stars'), undefined);
  assert.equal(directionUrl({ mode: '차량', stops: ['koa', 'stars'] }), undefined);
  const kona = nightStay('2026-12-17')!;
  assert.equal(kona.name, 'Kona Shores Condominium');
  assert.match(kona.location, /75-6008 Aliʻi Drive, Kailua-Kona, HI 96740/);
  assert.match(new URL(mapUrl('kona')!).searchParams.get('query')!, /Kona Shores Condominium.*75-6008/);
  assert.match(new URL(directionUrl({ mode: '차량', stops: ['koa', 'kona'] })!).searchParams.get('destination')!, /Kona Shores Condominium.*75-6008/);
  assert.equal(directionUrl({ mode: '비행기', stops: ['hnl', 'ogg'] }), undefined);
  assert.match(directionUrl({ mode: '도보', stops: ['kalai', 'orchids', 'kalai'] })!, /waypoints=/);
});
test('date URLs survive invalid input, dates outside trip, and timezone boundaries', () => {
  assert.equal(defaultDate(new Date('2026-11-01T00:00:00Z')), '2026-12-12');
  assert.equal(defaultDate(new Date('2027-01-01T00:00:00Z')), '2026-12-12');
  assert.equal(defaultDate(new Date('2026-12-18T08:00:00Z')), '2026-12-17');
  assert.deepEqual(readLocation('#view=daily&date=2026-12-24'), { date: '2026-12-24', view: 'daily' });
  assert.deepEqual(readLocation('#view=bad&date=2026-12-99', new Date('2026-11-01Z')), { date: '2026-12-12', view: 'daily' });
});
test('checklist corrupt storage recovery and safe partial migration', () => {
  assert.equal(loadChecklist('broken').bookings, true);
  assert.equal(loadChecklist('null').bookings, true);
  assert.equal(loadChecklist('[]').bookings, true);
  assert.equal(loadChecklist('{"bookings":false,"esta":true,"molokini":"yes"}').bookings, false);
  assert.equal(loadChecklist('{"esta":true}').esta, true);
  assert.equal(loadChecklist('{"molokini":"yes"}').molokini, true);
});

test('confirmed resort activities lead each day once and reuse the resort location', () => {
  for (const [date, title, time] of [
    ['2026-12-13', '그랜드 와일레아 무료 스노클링 데모', '07:30~08:00 · 예약'],
    ['2026-12-16', 'Beach Bliss Yoga', '07:00 · 예약'],
    ['2026-12-17', 'Beginners Hula · 무료 입문 훌라', '07:00 · 선택한 시작 시각'],
  ]) {
    const day = days.find(d => d.date === date)!;
    assert.equal(day.events.filter(e => e.title === title).length, 1);
    assert.equal(day.events[0].title, title);
    assert.equal(day.events[0].time, time);
    assert.equal(day.events[0].status, '확정');
    assert.equal(day.events[0].place, 'grand');
    assert.match(day.events[0].notes.join(' '), /무료 · 성인 2명/);
  }
  const demo = days.find(d => d.date === '2026-12-13')!.events[0];
  assert.ok(demo.notes.includes('07:15까지 Grand Wailea Scuba Pool 도착. 수영장 장비 사용 및 안전 연습.'));
  assert.ok(!days.some(d => d.events.some(e => e.title === '호텔 무료 스노클링 입문 수업')));
  const dec16 = days.find(d => d.date === '2026-12-16')!;
  assert.ok(dec16.events.some(e => e.title === '문화 체험 · 스파 중 선택' && e.status === '선택'));
  assert.equal(dec16.events.filter(e => /Yoga|요가/.test(e.title)).length, 1);
  assert.ok(dec16.events[0].notes.includes('집합 장소와 종료 시각은 미확인.'));
  const dec17 = days.find(d => d.date === '2026-12-17')!;
  assert.ok(dec17.events[0].notes.includes('확인 메일에는 날짜·인원만 표시. 집합 장소와 종료 시각은 체크인 때 확인.'));
  assert.equal(dec17.events.find(e => e.title === '주유 후 OGG Hertz 반납')!.time, '11:30 · 예약');
  assert.ok(dec17.events.some(e => e.flightId === 'WN2618'));
  assert.equal(flights.find(f => f.id === 'WN2618')!.departure, '2026-12-17T13:35:00-10:00');
});

test('updated preparation defaults preserve existing saved values and add the Kalai email separately', () => {
  assert.equal(STORAGE_KEY, 'hawaii-honeymoon.checklist.v1');
  assert.equal(new Set(tasks.map(t => t.id)).size, tasks.length);
  const defaults = loadChecklist(null);
  assert.equal(defaults.diamond, true);
  assert.equal(defaults.email, true);
  assert.equal(defaults['email-kalai'], false);
  assert.equal(tasks.find(t => t.id === 'email')!.place, 'grand');
  assert.equal(tasks.find(t => t.id === 'email-kalai')!.place, 'kalai');
  const existing = loadChecklist('{"diamond":false,"email":false,"molokini":true}');
  assert.equal(existing.diamond, false);
  assert.equal(existing.email, false);
  assert.equal(existing.molokini, true);
  assert.equal(existing['email-kalai'], false);
});

test('map references have sources and never invent accommodation or meeting points', () => {
  for (const location of Object.values(mapLocations)) {
    assert.ok(Number.isFinite(location.lat) && Math.abs(location.lat) <= 90);
    assert.ok(Number.isFinite(location.lng) && Math.abs(location.lng) <= 180);
    assert.match(location.source, /^https:\/\//);
    assert.ok(location.label.length > 0);
  }
  for (const id of ['stars', 'coffee', 'village', 'macadamia', 'lunch'] as const) assert.equal(mapLocations[id], undefined);
  assert.ok(Math.abs(coordinate('icn')![1] - coordinate('hnl')![1]) < 90);
});

test('map route lines break at unknown stops and numbering is stable on return visits', () => {
  const segments = mapSegments([{ mode: '차량', stops: ['grand', 'stars', 'haleakala', 'grand'] }]);
  assert.deepEqual(segments.map(s => [s.from, s.to]), [['haleakala', 'grand']]);
  const stops = mapStops([{ mode: '도보', stops: ['grand', 'wailea', 'grand'] }]);
  assert.deepEqual(stops.map(s => [s.id, s.number]), [['grand', 1], ['wailea', 2]]);
  const day18 = mapSegments(days.find(d => d.date === '2026-12-18')!.routes);
  assert.deepEqual(day18.map(s => [s.from, s.to]), [['kona', 'visitor'], ['visitor', 'summit']]);
});

test('Oahu main routes match day rental, Hanauma return and separate hiking/dinner transport', () => {
  const dec21 = days.find(d => d.date === '2026-12-21')!;
  const dinner = dec21.events.find(e => e.place === 'ruth')!;
  assert.deepEqual([dinner.status, dinner.time], ['확정', '19:00 · 예약']);
  assert.deepEqual(dec21.routes.filter(r => r.mode === '도보').map(r => r.stops), [['kalai', 'ruth'], ['ruth', 'royalGrove', 'kalai']]);
  const dec22 = days.find(d => d.date === '2026-12-22')!;
  const dec23 = days.find(d => d.date === '2026-12-23')!;
  const dec24 = days.find(d => d.date === '2026-12-24')!;
  assert.deepEqual(dec22.routes.map(r => [r.mode, r.stops]), [['도보', ['kalai', 'oahuHertz']], ['차량', ['oahuHertz', 'dole', 'giovanni']], ['차량', ['giovanni', 'matsumoto', 'aliiBeach']], ['차량', ['aliiBeach', 'outlet', 'kalai']]]);
  assert.ok(dec22.routes.every(r => directionUrl(r)));
  assert.deepEqual(dec22.events.map(e => e.place), ['oahuHertz', 'dole', 'giovanni', 'matsumoto', 'aliiBeach', 'outlet', 'kalai']);
  const pickup = dec22.events.find(e => e.title.includes('렌터카 인수'))!;
  const dropoff = dec23.events.find(e => e.title.includes('렌터카 반납'))!;
  assert.deepEqual([pickup.time, pickup.status, pickup.place], ['09:00 · 예약', '확정', 'oahuHertz']);
  assert.deepEqual([dropoff.time, dropoff.status, dropoff.place], ['13:00 · 예약', '확정', 'oahuHertz']);
  assert.equal(dec22.events.some(e => e.title.includes('반납')), false);
  assert.deepEqual(dec23.routes.map(r => [r.mode, r.stops]), [['차량', ['kalai', 'hanauma', 'oahuHertz']], ['도보', ['oahuHertz', 'kalai']], ['차량', ['kalai', 'photo']]]);
  assert.deepEqual(dec24.routes.map(r => [r.mode, r.stops]), [
    ['차량', ['kalai', 'diamondPark', 'kalai']], ['도보', ['kalai', 'orchids', 'kalai']],
  ]);
  assert.equal(places.diamondPark.query, 'Diamond Head State Monument');
  assert.match(places.diamond.name, /비치 전망대/);
  assert.equal(mapLocations.diamondPark, undefined);
  assert.deepEqual(mapSegments([dec23.routes[2]]).map(s => [s.from, s.to]), [['kalai', 'photo']]);
  assert.deepEqual(mapSegments([dec24.routes[0]]), []);
  assert.equal(mapSegments([dec24.routes[1]]).length, 2);
  for (const id of ['diamond', 'kahala', 'village', 'macadamia', 'chinaman', 'sunset'] as const) {
    assert.ok(!days.some(d => d.events.some(e => e.place === id) || d.routes.some(r => r.stops.includes(id))), id);
  }
  assert.ok(!days.some(d => d.routes.some(r => r.mode === '투어 차량')));
  const detours = dec23.events.filter(e => e.status === '선택');
  assert.equal(detours.length, 1);
  assert.match(detours[0].title, /할로나 블로우홀 또는 샌디비치 한 곳/);
  assert.match(dec23.events.find(e => e.title.includes('커플 선셋 스냅'))!.notes.join(' '), /실제 촬영 시작 시각은 작가 안내 확인/);
  assert.equal(dec24.events.find(e => e.place === 'orchids')!.time, '16:45 · 예약');
  assert.equal(dec24.events.find(e => e.place === 'orchids')!.status, '확정');
});

test('retired tour task is inactive while old browser records and new pending reservations coexist', () => {
  assert.ok(!tasks.some(t => t.id === 'tour'));
  assert.equal(tasks.find(t => t.id === 'hanauma')!.done, false);
  assert.equal(tasks.find(t => t.id === 'diamond-head-entry')!.done, true);
  const migrated = loadChecklist('{"tour":true,"hanauma":true,"photo":true,"bookings":false,"diamond":true}');
  assert.equal(migrated.hanauma, true);
  assert.equal(migrated.photo, true);
  assert.equal(migrated.bookings, false);
  assert.equal(migrated.diamond, true);
  assert.equal(migrated['oahu-day-rental'], true);
  assert.equal(migrated['diamond-head-entry'], true);
  assert.equal(migrated.tour, undefined);
  const oahu = transport[2];
  assert.ok(!/조인|투어 차량/.test(JSON.stringify(oahu)));
  for (const part of ['12/24 등산 택시 왕복 계획']) assert.ok(oahu.detail.includes(part));
  const rental = transport.find(t => t.title.startsWith('오아후 · Hertz'))!;
  assert.equal(rental.status, '확정');
  assert.match(rental.detail, /12\/22 09:00 인수 → 12\/23 13:00 반납/);
  assert.ok(rental.notes.includes('예약 총액 US$101.60'));
});

test('new target times do not become operator reservations or opening hours', () => {
  const dec12 = days.find(d => d.date === '2026-12-12')!;
  assert.match(dec12.alert!, /09:40 도착 → 12:07 출발/);
  assert.match(dec12.alert!, /2시간 27분/);
  assert.equal(dec12.events.find(e => e.title === 'Hertz 차량 인수')!.time, '14:00 · 예약');
  for (const day of days.filter(d => d.date <= '2026-12-24')) {
    for (const event of day.events.filter(e => e.status !== '확정' && /\d{2}:\d{2}/.test(e.time))) {
      assert.match(event.time, /목표|예상|계획|예약상/, `${day.date}: ${event.title}`);
    }
  }
  const dec14 = days.find(d => d.date === '2026-12-14')!;
  assert.equal(dec14.events[0].time, '03:30~04:00 · 목표');
  assert.equal(dec14.events.find(e => e.place === 'haleakala')!.time, '03:00~07:00 · 예약 입장 구간');
  for (const [date, title, time] of [
    ['2026-12-17', '빅아일랜드 렌터카 인수', '15:00 · 예약'],
    ['2026-12-21', '빅아일랜드 렌터카 반납', '13:00 · 예약'],
  ]) {
    const event = days.find(d => d.date === date)!.events.find(e => e.title === title)!;
    assert.deepEqual([event.time, event.status, event.place], [time, '확정', 'koa']);
  }
  assert.equal(loadChecklist(null).jeep, true);
  assert.equal(loadChecklist(null).maunakea, false);
  assert.equal(transport[1].status, '확정');
  assert.match(transport[1].notes.join(' '), /US\$337\.76.*마우나케아 정상 구간 운행 허용과 보험·면책 범위는 별도 확인 필요/);
});

test('Calypso booking has a separate confirmed dock, land return route and independent checklist default', () => {
  const day = days.find(d => d.date === '2026-12-15')!;
  assert.deepEqual(day.events.slice(0, 3).map(e => [e.time, e.status, e.place]), [
    ['06:25~06:30 · 도착 목표', '계획', 'calypsoSlip'],
    ['06:45까지 · 예약 체크인', '확정', 'calypsoSlip'],
    ['07:30 · 예약 출항', '확정', 'calypsoSlip'],
  ]);
  assert.deepEqual(day.routes.map(r => [r.mode, r.stops]), [
    ['차량', ['grand', 'calypsoSlip', 'grand']], ['보트', ['molokini']],
  ]);
  assert.deepEqual(mapSegments(day.routes).map(s => [s.from, s.to]), [['grand', 'calypsoSlip'], ['calypsoSlip', 'grand']]);
  assert.deepEqual([mapLocations.calypsoSlip!.lat, mapLocations.calypsoSlip!.lng], [20.7902267, -156.5116224]);
  assert.match(mapLocations.calypsoSlip!.source, /20\.7902267.*-156\.5116224/);
  assert.match(day.events[2].notes.join(' '), /하와이 12\/14 07:30 전 = 한국 12\/15 02:30 전/);
  assert.equal(loadChecklist(null).molokini, true);
  assert.equal(loadChecklist('{"molokini":false}').molokini, false);
  assert.equal(loadChecklist('{"molokini":true}').molokini, true);
  assert.equal(tasks.find(t => t.id === 'molokini')!.place, 'calypsoSlip');
  assert.match(days.find(d => d.date === '2026-12-16')!.events.find(e => e.kind === '예비')!.notes.join(' '), /대체 예약은 확보되지 않았습니다/);
});

test('confirmed sunset pickup is distinct from shooting time and pending Oahu entries', () => {
  const day = days.find(d => d.date === '2026-12-23')!;
  const snap = day.events.find(e => e.title.includes('커플 선셋 스냅'))!;
  const task = tasks.find(t => t.id === 'photo')!;
  assert.deepEqual([snap.time, snap.status, snap.place], ['16:45 · 픽업 예약', '확정', 'kalai']);
  assert.equal(task.done, true);
  assert.equal(loadChecklist(null).photo, true);
  assert.equal(task.note, snap.notes.join(' '));
  assert.deepEqual(task.links, snap.links);
  assert.ok(!JSON.stringify(day).includes('17:20'));
  for (const phrase of ['알로하 선셋 A', '2인 확정', '5~10분', '카카아코 워터프런트파크', '이동 포함 약 90분', '현장 결제 US$320', '17:55']) {
    assert.ok(task.note!.includes(phrase), phrase);
  }
  assert.match(tasks.find(t => t.id === 'hanauma')!.note!, /하와이 12\/21 07:00 = 한국 12\/22 02:00/);
  assert.match(tasks.find(t => t.id === 'diamond-head-entry')!.note!, /08:00~10:00/);
  for (const [hawaii, korea] of [['2026-12-14T07:30:00-10:00', '2026-12-15T02:30:00+09:00'], ['2026-12-21T07:00:00-10:00', '2026-12-22T02:00:00+09:00']]) {
    assert.equal(Date.parse(hawaii), Date.parse(korea));
  }
  assert.equal((Date.parse('2026-12-24T12:00:00-10:00') - Date.parse('2026-11-24T12:00:00-10:00')) / 86400000, 30);
  assert.deepEqual(milestones.map(m => m.date), ['2026-12-12', '2026-12-14', '2026-12-15', '2026-12-17', '2026-12-21', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26']);
  for (const day of days) for (const event of day.events.filter(e => e.milestone)) {
    assert.ok(milestones.some(m => m.date === day.date && m.text.includes(event.time)));
  }
});

test('Hana Taxi confirmations distinguish flight arrival from pickup and map both transfers', () => {
  const arrivalDay = days.find(d => d.date === '2026-12-21')!;
  const departureDay = days.find(d => d.date === '2026-12-25')!;
  const arrival = arrivalDay.events.find(e => e.title.includes('하나택시'))!;
  const departure = departureDay.events.find(e => e.title.includes('하나택시'))!;
  assert.deepEqual([arrival.time, arrival.status, arrival.place], ['16:30 · 예약상 항공 도착 기준', '확정', 'hnl']);
  assert.match(arrival.notes.join(' '), /수하물 수령 후 연락/);
  assert.deepEqual([departure.time, departure.status, departure.place], ['11:00 · 예약 픽업', '확정', 'kalai']);
  assert.equal(departureDay.events.some(e => e.time.includes('10:00~10:15')), false);
  for (const day of [arrivalDay, departureDay]) {
    const route = day.routes.find(r => r.mode === '한인택시')!;
    assert.match(route.note!, /예약 확정/);
    assert.equal(mapSegments([route]).length, 1);
  }
  assert.equal(tasks.find(t => t.id === 'taxi')!.done, true);
  assert.equal(loadChecklist(null).taxi, true);
});


test('Diamond Head ticket confirms the corrected slot and preserves transport uncertainty', () => {
  const day = days.find(day => day.date === '2026-12-24')!;
  const entry = day.events.find(event => event.place === 'diamondPark')!;
  assert.deepEqual([entry.time, entry.status], ['08:00~10:00 · 예약', '확정']);
  assert.match(entry.notes.join(' '), /주차\+입장/);
  assert.match(entry.notes.join(' '), /US\$20 카드 결제 완료/);
  assert.match(entry.notes.join(' '), /08:00~08:30/);
  assert.match(entry.notes.join(' '), /12\/23 반납/);
  assert.match(day.events[0].time, /07:20~07:30/);
  assert.equal(day.events[0].status, '계획');
  assert.equal(tasks.find(task => task.id === 'diamond-head-entry')!.done, true);
  assert.ok(!JSON.stringify(day).includes('입장권 2인 미예약'));
  assert.match(day.routes[0].note!, /주차 포함/);
});

test('weather regions follow local flight dates, group nearby stops, and keep summit elevations separate', () => {
  const regions = (date: number) => dayWeatherRegions(days.find(d => d.date === `2026-12-${date}`)!);
  assert.deepEqual(regions(12).map(r => r.id), ['icn', 'hnl', 'ogg', 'grand']);
  assert.deepEqual(regions(13).map(r => r.id), ['grand']);
  assert.deepEqual(regions(18).map(r => r.id), ['kona', 'visitor', 'summit']);
  assert.deepEqual(regions(18).map(r => r.elevation), [undefined, 2804, 4205]);
  assert.ok(regions(15).some(r => r.id === 'molokini' && r.sea));
  assert.ok(regions(23).some(r => r.id === 'photo'));
  assert.ok(regions(24).some(r => r.id === 'diamondPark'));
  assert.deepEqual(regions(25).map(r => r.id), ['kalai', 'hnl']);
  assert.deepEqual(regions(26).map(r => r.id), ['icn']);
  assert.equal(regions(26)[0].timezone, 'Asia/Seoul');
  for (const day of days) assert.ok(dayWeatherRegions(day).length > 0, day.date);
  const params = new URL(weatherUrl(regions(18).find(r => r.id === 'summit')!)).searchParams;
  assert.equal(params.get('elevation'), '4205');
  assert.equal(params.get('timezone'), 'Pacific/Honolulu');
  assert.equal(params.get('forecast_days'), '16');
});

test('weather forecast selects the local calendar day at three-hour intervals and never fills missing data', () => {
  const time = Array.from({ length: 24 }, (_, i) => `2026-12-14T${String(i).padStart(2, '0')}:00`);
  const data = parseWeather({ current: { time: '2026-12-08T22:00', temperature_2m: 0 }, hourly: {time, temperature_2m: time.map((_, i) => i - 5), precipitation_probability: [0, null] } });
  const day = forecastForDay(data, '2026-12-14');
  assert.deepEqual(day.slots.map(p => p.time.slice(11)), ['00:00','03:00','06:00','09:00','12:00','15:00','18:00','21:00']);
  assert.equal(data.current.temperature_2m, 0);
  assert.equal(day.slots[0].precipitation_probability, 0);
  assert.equal(day.slots[1].precipitation_probability, null);
  assert.equal(day.min, -5);
  assert.equal(day.max, 18);
  assert.deepEqual(forecastForDay(data, '2026-12-25'), {slots: [], min: null, max: null});
  assert.throws(() => parseWeather({ error: true }));
});


import { nextEvent, eventBookingKey, timedEvents, countdown, bookingHref } from '../src/today.ts';
import { discoverPlaces, discoverIslandFor } from '../src/data/discover.ts';

test('next schedule uses flight instants, local day and appointment windows without inventing times', () => {
  const date = (n: number) => days.find(day => day.date === `2026-12-${n}`)!;
  const first = nextEvent(date(12), new Date('2026-12-12T20:30:00+09:00'));
  assert.equal(first.item?.event.flightId, 'KE053');
  assert.equal(first.item?.place, 'icn');
  assert.equal(countdown(first.item!.start, new Date('2026-12-12T20:30:00+09:00')), '20분 후');
  assert.equal(nextEvent(date(12), new Date('2026-12-12T10:00:00-10:00')).item?.event.flightId, 'AS1096');
  assert.match(nextEvent(date(14), new Date('2026-12-14T02:30:00-10:00')).item!.event.title, /호텔 출발/);
  assert.equal(nextEvent(date(14), new Date('2026-12-14T04:05:00-10:00')).item?.window, true);
  assert.equal(nextEvent(date(23), new Date('2026-12-23T13:10:00-10:00')).item?.event.title, '커플 선셋 스냅 · 카라이 픽업');
  assert.equal(nextEvent(date(23), new Date('2026-12-24T02:00:00-10:00')).kind, 'past');
  assert.equal(nextEvent(date(26), new Date('2026-12-26T20:00:00+09:00')).item?.zone, 'Asia/Seoul');
  const snap = timedEvents(date(23)).find(item => item.event.title.includes('선셋 스냅'))!;
  assert.equal(eventBookingKey(snap.event, date(23)), 'activity:photo');
  assert.equal(bookingHref(date(23).date, 'activity:photo'), '#view=bookings&date=2026-12-23&docs=activity%3Aphoto');
});

test('sun times are parsed by requested local date and missing values stay missing', () => {
  const result = parseWeather({current:{time:'2026-12-14T06:00'},hourly:{time:['2026-12-14T06:00']},daily:{time:['2026-12-14','2026-12-15'],sunrise:['2026-12-14T06:55','2026-12-13T06:53'],sunset:['2026-12-14T17:46',null]}});
  assert.deepEqual(result.daily,[{date:'2026-12-14',sunrise:'2026-12-14T06:55',sunset:'2026-12-14T17:46'},{date:'2026-12-15',sunrise:null,sunset:null}]);
  const region = dayWeatherRegions(days[2])[0];
  assert.equal(new URL(weatherUrl(region)).searchParams.get('daily'),'sunrise,sunset');
});

test('optional food and shopping list covers all three islands with unique map and official links', () => {
  assert.equal(new Set(discoverPlaces.map(p=>p.id)).size,discoverPlaces.length);
  for(const date of ['2026-12-12','2026-12-18','2026-12-23']) {
    const list=discoverPlaces.filter(p=>p.island===discoverIslandFor(date));
    assert.ok(list.some(p=>p.kind==='맛집') && list.some(p=>p.kind==='쇼핑·장보기'));
    assert.ok(list.every(p=>p.query && p.website.startsWith('https://')));
  }
});

test('posted card won is optional, integral and counted only for eligible USD purchases', () => {
  const card = { amount: 10.25, currency: 'USD', direction: '지출', status: '결제 완료', payment_plan: '현지 카드', posted_krw: 15000 } as Expense;
  assert.deepEqual(expensePatch(card, { posted_krw: '15,000' }).patch, {});
  assert.deepEqual(expensePatch(card, { posted_krw: '15,123' }).patch, { posted_krw: 15123 });
  assert.deepEqual(expensePatch(card, { posted_krw: '' }).patch, { posted_krw: null });
  for (const posted_krw of ['0', '-1', '1.5', '12,34', '1e3', '10000000000000']) assert.ok(expensePatch(card, { posted_krw }).error);
  assert.deepEqual(postedTotals([card, { ...card, payment_plan: '사전·온라인 결제' },
    { ...card, direction: '수입' }, { ...card, status: '취소' }, { ...card, status: '예정' },
    { ...card, amount: 0 }, { ...card, amount: null }, { ...card, posted_krw: null },
    { ...card, deleted_at: '2026-12-18' }, { ...card, currency: 'KRW' }, { ...card, payment_plan: '현지 현금' }
  ]), { usd: 30.75, krw: 45000 });
  const mixed: Expense[] = [card, { ...card, status: '예정', amount: 20, posted_krw: 29000 },
    { ...card, status: '예정', payment_plan: '사전·온라인 결제', amount: 5, posted_krw: 7200 }];
  assert.deepEqual(postedTotals(mixed, '예정'), { usd: 25, krw: 36200 });
  assert.deepEqual(postedTotals(mixed, '예정', '현지 카드'), { usd: 20, krw: 29000 });
  assert.deepEqual(postedTotals(mixed, '결제 완료'), { usd: 10.25, krw: 15000 });
});

import journal from '../src/data/journal.json' with { type: 'json' };

test('recap defaults to the index and covers the recorded local dates, keeping the itinerary separate', () => {
  assert.equal(readLocation('').view, 'overview');
  assert.deepEqual(journal.map(entry => entry.date), days.slice(0, -1).map(d => d.date));
  for (const { date, stops, drives } of journal) {
    assert.deepEqual(readLocation('#view=journal&date=' + date), { view: 'journal', date });
    assert.deepEqual(readLocation('#view=daily&date=' + date), { view: 'daily', date });
    assert.ok(stops.some(stop => stop.point.length === 2));
    const times = stops.map(s => s.time.split('–')[0]).filter(t => t.includes(':'));
    assert.deepEqual(times, [...times].sort());
    for (const [lat, lng] of [...stops.map(s => s.point).filter(p => p.length), ...drives.flat()]) {
      assert.ok(lat > 18.8 && lat < 22 && lng < -154 && lng > -159);
      assert.deepEqual([lat, lng], [+lat.toFixed(3), +lng.toFixed(3)]);
    }
  }
  assert.doesNotMatch(JSON.stringify(journal), /placeId|pointsTimeLatLng|ChIJ/);
  assert.equal(journal.at(-1)?.stops.at(-1)?.time, '11:49–14:28');
  assert.match(journal.at(-1)!.stops.at(-1)!.name, /호놀룰루 공항/);
});
