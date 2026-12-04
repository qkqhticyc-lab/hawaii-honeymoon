// Quantities are packing suggestions, not confirmed hotel/tour inclusions.
export const packingStorageKey = 'hawaii-honeymoon.packing.v1';
export const packingOwners = { common: '공용', groom: '신랑', bride: '신부' } as const;
export type PackingOwner = keyof typeof packingOwners;
export const packingCategories = ['서류·결제', '산 정상 방한', '일상 의류', '물놀이', '촬영·식사', '전자기기', '건강·세면', '짐 정리'] as const;
export type PackingCategory = typeof packingCategories[number];
export type PackingItem = {
  id: string; title: string; owner: PackingOwner; category: PackingCategory;
  quantity: string; bag: '기내' | '위탁'; priority: '필수' | '권장' | '선택'; note: string;
};
type ItemTemplate = Omit<PackingItem, 'id' | 'owner'> & { key: string };
const personal: ItemTemplate[] = [
  { key: 'passport', title: '여권 원본', category: '서류·결제', quantity: '1개', bag: '기내', priority: '필수', note: 'ESTA에 등록한 여권. 산 일출 예약자 신분 확인과 렌터카 인수 때도 사용.' },
  { key: 'down', title: '겨울용 패딩', category: '산 정상 방한', quantity: '1벌', bag: '위탁', priority: '필수', note: '12/14 할레아칼라·12/18 마우나케아 공용. 경량패딩 한 벌만으로 버티는 구성은 피하고, 아래 보온층과 겹쳐 입기.' },
  { key: 'thermal', title: '보온 내의 상·하의', category: '산 정상 방한', quantity: '1세트', bag: '위탁', priority: '필수', note: '패딩 안과 긴 바지 안에 착용. 두 산 일정에 같은 세트를 재사용.' },
  { key: 'fleece', title: '플리스 또는 두꺼운 니트', category: '산 정상 방한', quantity: '1벌', bag: '위탁', priority: '필수', note: '내의 → 플리스 → 패딩 순서로 보온. 이동일 냉방 대응에도 활용.' },
  { key: 'shell', title: '방풍·방수 겉옷', category: '산 정상 방한', quantity: '1벌', bag: '위탁', priority: '권장', note: '후드 있는 방수 재킷 권장. 패딩 자체가 방풍·방수가 된다면 중복 준비를 줄이기. 화산공원 비에도 사용.' },
  { key: 'warm-pants', title: '두꺼운 긴 바지', category: '산 정상 방한', quantity: '1벌', bag: '위탁', priority: '필수', note: '내의를 받쳐 입을 수 있는 바지. 맨다리·얇은 여름 바지로 정상 일출을 기다리지 않기.' },
  { key: 'gloves', title: '방한 장갑', category: '산 정상 방한', quantity: '1켤레', bag: '위탁', priority: '필수', note: '일출·별 관찰 대기 때 사용. 휴대폰 조작 가능한 장갑이면 편리.' },
  { key: 'beanie', title: '비니·넥워머', category: '산 정상 방한', quantity: '각 1개', bag: '위탁', priority: '필수', note: '귀·목을 가릴 수 있는 조합. 바람에 날리기 쉬운 모자는 피하기.' },
  { key: 'warm-socks', title: '두꺼운 양말', category: '산 정상 방한', quantity: '1~2켤레', bag: '위탁', priority: '필수', note: '발을 덮는 운동화와 함께 착용. 젖은 양말을 산에서 신지 않기.' },
  { key: 'tops', title: '반팔·얇은 긴팔', category: '일상 의류', quantity: '상의 5~6벌', bag: '위탁', priority: '필수', note: '중간 세탁 1회 기준 권장량. 하루 한 벌씩 14벌을 넣기보다 재착용·세탁을 활용.' },
  { key: 'bottoms', title: '반바지·가벼운 하의', category: '일상 의류', quantity: '2~3벌', bag: '위탁', priority: '필수', note: '방한용 긴 바지와 별도. 빨리 마르고 걷기 편한 옷 우선.' },
  { key: 'underwear', title: '속옷', category: '일상 의류', quantity: '7~8벌', bag: '위탁', priority: '필수', note: '중간 세탁 기준. 세탁을 하지 않으면 현지 체류 14일에 맞춰 추가.' },
  { key: 'socks', title: '일상 양말', category: '일상 의류', quantity: '5~6켤레', bag: '위탁', priority: '필수', note: '두꺼운 산용 양말 외 권장량. 등산일·장거리 운전일 여분 확보.' },
  { key: 'sleepwear', title: '잠옷·숙소용 옷', category: '일상 의류', quantity: '1~2세트', bag: '위탁', priority: '권장', note: '실내 냉방에 대비한 얇은 긴팔 한 벌을 포함하면 편리.' },
  { key: 'swim', title: '수영복', category: '물놀이', quantity: '2벌', bag: '위탁', priority: '필수', note: '12/13 데모·12/15 몰로키니·12/23 하나우마베이 및 리조트 수영장. 번갈아 말려 사용.' },
  { key: 'rashguard', title: '긴팔 래시가드·수영 하의', category: '물놀이', quantity: '1세트', bag: '위탁', priority: '필수', note: '햇빛과 보온용. 래시가드는 부력 장비가 아니며, 바다 입수 여부는 당일 여건과 실력에 맞춰 결정.' },
  { key: 'sneakers', title: '접지력 있는 운동화', category: '일상 의류', quantity: '1켤레', bag: '기내', priority: '필수', note: '출국 때 신고 가기 권장. 12/24 다이아몬드헤드 등산·화산공원·산 정상에 사용. 새 신발보다 길들인 신발.' },
  { key: 'sandals', title: '샌들·슬리퍼', category: '물놀이', quantity: '1켤레', bag: '위탁', priority: '필수', note: '리조트·해변·샤워용. 등산에는 운동화 사용.' },
  { key: 'dress', title: '스냅·이브 식사 옷과 신발', category: '촬영·식사', quantity: '1~2코디', bag: '위탁', priority: '필수', note: '12/23 선셋 스냅, 12/24 16:45 오키즈. 두 분 색을 맞추고, 구김·속비침·강풍을 고려. 식당 복장 기준은 예약 안내 확인.' },
  { key: 'sunhat', title: '챙 있는 모자', category: '일상 의류', quantity: '1개', bag: '기내', priority: '필수', note: '다이아몬드헤드·돌 플랜테이션·해변용. 컨버터블에서는 날아가지 않게 보관.' },
  { key: 'sunglasses', title: '선글라스', category: '일상 의류', quantity: '1개', bag: '기내', priority: '권장', note: '바다·운전·고지대 햇빛 대비. 케이스와 함께.' },
  { key: 'medication', title: '복용 중인 약·개인 위생용품', category: '건강·세면', quantity: '여행 기간 + 여유분', bag: '기내', priority: '필수', note: '원래 포장·필요한 처방 정보와 함께. 안경·렌즈, 생리용품 등 본인에게 필요한 물품 포함.' },
  { key: 'toothbrush', title: '칫솔·개인 세면도구', category: '건강·세면', quantity: '1세트', bag: '위탁', priority: '필수', note: '에어비앤비 제공품은 확인 전까지 가정하지 않기. 기내에 넣는 액상 제품은 용기 규격 확인.' },
  { key: 'phone', title: '휴대폰·충전 케이블', category: '전자기기', quantity: '1세트', bag: '기내', priority: '필수', note: '여권 사본·예약 QR·호텔 연락처를 오프라인 저장. 로그인·인증도 출국 전 점검.' },
  { key: 'spare-outfit', title: '기내 여벌 옷·속옷', category: '짐 정리', quantity: '1일치', bag: '기내', priority: '권장', note: '긴 이동과 짐 지연 대비. 첫날 필요한 세면 소품도 소량 함께.' },
];
const common: ItemTemplate[] = [
  { key: 'license', title: '국내 운전면허증 + 국제운전면허증', category: '서류·결제', quantity: '운전자 원본 각 1개', bag: '기내', priority: '필수', note: '세 섬 Hertz 인수용. 여권·운전자 본인 명의 실물 신용카드도 같은 파우치에 준비. 국제면허 발급·유효기간 확인.' },
  { key: 'cards', title: '본인 명의 신용카드·예비 카드', category: '서류·결제', quantity: '결제망을 나눠 2장 이상', bag: '기내', priority: '필수', note: 'Hertz 보증금과 해외 결제 가능 여부 확인. 서로 다른 가방에 나눠 보관.' },
  { key: 'cash', title: '달러 현금·소액권', category: '서류·결제', quantity: '현금 결제 목록 기준', bag: '기내', priority: '필수', note: '하나택시 예약 안내·팁용 현금 준비. 스냅 현장 잔금 $320은 결제 수단을 작가에게 확인한 뒤 현금 필요액에 포함. 경비 정산 탭과 대조.' },
  { key: 'reservations', title: '항공·숙소·투어 예약서와 QR', category: '서류·결제', quantity: '두 휴대폰에 오프라인 저장', bag: '기내', priority: '필수', note: '할레아칼라·다이아몬드헤드·칼립소·스냅·렌터카·택시 포함. 하나우마베이는 예약 확보 후 추가. 원본 예약번호는 공개 화면에 적지 않기.' },
  { key: 'insurance', title: '여행자보험 증서·긴급 연락처', category: '서류·결제', quantity: '1세트', bag: '기내', priority: '필수', note: '가입 상태·보장 기간을 먼저 확인하고 PDF 저장. 카드 분실·보험사·숙소 연락처도 저장.' },
  { key: 'snorkel', title: '스노클·마스크 대여 또는 개인 장비', category: '물놀이', quantity: '2인 준비 방식 확인', bag: '위탁', priority: '필수', note: '칼립소 제공 장비와 하나우마베이 대여 조건을 각각 확인. 개인 구매는 필수가 아니며, 개인 마스크는 출발 전 밀착·누수 테스트.' },
  { key: 'flotation', title: '부력 장비 제공·대여 확인', category: '물놀이', quantity: '2인', bag: '위탁', priority: '필수', note: '몰로키니와 하나우마베이는 별도로 확인. 개인 장비를 챙긴다면 부피·허용 여부 확인. 수영 실력을 넘는 입수를 계획하지 않기.' },
  { key: 'towels', title: '투어용 비치타월', category: '물놀이', quantity: '2장 또는 대여 확정', bag: '위탁', priority: '필수', note: '칼립소·하나우마베이용. 호텔 타월의 외부 반출 가능 여부를 확인하거나 가벼운 속건 타월 준비.' },
  { key: 'wetbag', title: '젖은 옷용 방수백·지퍼백', category: '물놀이', quantity: '큰 것 2~3개', bag: '위탁', priority: '필수', note: '수영복·수건 분리. 12/23에는 물놀이 후 샤워·건조를 마치고 촬영 옷으로 갈아입기.' },
  { key: 'phonecase', title: '방수 휴대폰 파우치', category: '물놀이', quantity: '1~2개', bag: '위탁', priority: '권장', note: '휴지로 먼저 누수 테스트. 귀중품은 최소화하고 파우치 성능을 과신하지 않기.' },
  { key: 'sunscreen', title: '미네랄 자외선차단제·립밤', category: '물놀이', quantity: '2인 사용량', bag: '위탁', priority: '필수', note: '마우이는 미네랄 전용 규정. 활성 성분 Zinc Oxide / Titanium Dioxide 확인. reef-safe 문구만 보고 고르지 않기.' },
  { key: 'aftercare', title: '보습제·헤어 컨디셔너', category: '건강·세면', quantity: '소분 1세트', bag: '위탁', priority: '권장', note: '바닷물·햇빛·건조한 산 정상 이후 사용. 새 제품보다 평소 쓰던 제품.' },
  { key: 'motion', title: '멀미약·복용 시점 확인', category: '건강·세면', quantity: '몰로키니용 + 여유분', bag: '기내', priority: '필수', note: '출항 전 복용 시점·졸림·개인 금기는 약사에게 확인. 항구까지 직접 운전하므로 운전자 복용 여부도 별도 확인.' },
  { key: 'firstaid', title: '기본 상비약·밴드·물집 패드', category: '건강·세면', quantity: '작은 파우치 1개', bag: '기내', priority: '권장', note: '평소 사용 가능한 약 위주. 등산용 물집 패드·소독용 소품 포함. 필요한 약은 위탁짐에만 넣지 않기.' },
  { key: 'toiletries', title: '치약·클렌저·샴푸 소분', category: '건강·세면', quantity: '숙소 제공품 확인 후', bag: '위탁', priority: '권장', note: '호텔은 제공 여부 확인, 에어비앤비는 소모품 제공량 확인. 액상 제품은 밀봉해 새지 않게 포장.' },
  { key: 'beauty', title: '스냅용 화장·헤어 소품', category: '촬영·식사', quantity: '작은 수정 파우치', bag: '위탁', priority: '권장', note: '빗·머리끈·수정 화장품. 고데기는 100–240V 등 미국 전압 호환 확인. 220V 전용 제품은 플러그만 바꿔 사용하지 않기.' },
  { key: 'chargers', title: '멀티포트 충전기·여분 케이블', category: '전자기기', quantity: '공용 1세트', bag: '기내', priority: '필수', note: '입력 100–240V 프리볼트 표기 확인. 휴대폰·워치·카메라 등 실제 단자에 맞춰 준비.' },
  { key: 'adapter', title: '미국 A형 플러그 어댑터', category: '전자기기', quantity: '2~3개', bag: '기내', priority: '필수', note: '110–120V 환경. 어댑터는 전압을 변환하지 않음. 부피 큰 멀티탭은 실제 필요량에 맞춰 선택.' },
  { key: 'powerbank', title: '보조배터리·개별 보호 파우치', category: '전자기기', quantity: '100Wh 이하 제품 권장', bag: '기내', priority: '필수', note: '위탁 금지·단자 보호·용량 표기 확인. 대한항공은 1인 2개 제한 및 기내 사용·충전·선반 보관 금지 안내. 각 항공사 최신 규정도 확인.' },
  { key: 'car', title: '차량용 충전기·거치대', category: '전자기기', quantity: '1세트', bag: '기내', priority: '권장', note: '차종별 USB·CarPlay 지원을 가정하지 않기. 지도는 오프라인 저장하고 케이블식 충전도 준비.' },
  { key: 'sim', title: '유심·eSIM·한국 인증 수단', category: '전자기기', quantity: '두 휴대폰 점검', bag: '기내', priority: '필수', note: '개통·만료 시각과 12/25 하와이 출국까지 사용 가능한지 확인. 기존 유심 보관·핀 준비. 한국 문자 인증 수신 방법 점검.' },
  { key: 'laundry', title: '세탁망·세탁세제 소량', category: '짐 정리', quantity: '세탁 1~2회분', bag: '위탁', priority: '권장', note: '코나 숙소 또는 현지 세탁 시설·요금 확인 후 중간 세탁 1회 계획. 객실 세탁기나 무료 세탁은 미확인.' },
  { key: 'scale', title: '휴대용 캐리어 저울', category: '짐 정리', quantity: '1개', bag: '위탁', priority: '권장', note: '출국은 캐리어당 18~20kg 목표로 쇼핑 여유 확보. 섬 간 표준 한도는 50lb ≈22.7kg. 28인치는 바퀴·손잡이 포함 외부 치수도 측정.' },
  { key: 'water', title: '물병·산행 간식', category: '짐 정리', quantity: '물병 2개·당일 간식', bag: '기내', priority: '필수', note: '공항 보안검색 전 물병 비우기. 산·화산공원·등산용 물과 간식은 현지에서 보충. 할레아칼라 공원 안에는 음식 판매가 없음.' },
  { key: 'tissues', title: '휴지·물티슈·손 세정 소품', category: '건강·세면', quantity: '휴대용 1세트', bag: '기내', priority: '권장', note: '장거리 운전·공원 화장실·해변용. 액상 손 소독제는 기내 용기 규격 확인.' },
  { key: 'hotpacks', title: '일회용 핫팩', category: '산 정상 방한', quantity: '4~6개', bag: '위탁', priority: '선택', note: '일출·별 관찰 보조용. 패딩·장갑 대신 쓰는 물품은 아님. 배터리식 손난로는 항공 규정 별도 확인.' },
  { key: 'camera', title: '카메라·삼각대', category: '전자기기', quantity: '필요한 경우만', bag: '기내', priority: '선택', note: '스냅은 작가 촬영이 예약되어 있음. 개인 사진·별 사진을 찍을 때만 추가. 여분 배터리는 기내 휴대.' },
  { key: 'foldingbag', title: '접이식 쇼핑백·더플백', category: '짐 정리', quantity: '1개', bag: '위탁', priority: '선택', note: '12/22 아울렛·쇼핑용. 가방을 늘리면 항공 수하물 개수·요금도 다시 확인.' },
  { key: 'watershoes', title: '아쿠아슈즈', category: '물놀이', quantity: '필요하면 각 1켤레', bag: '위탁', priority: '선택', note: '모래·자갈 이동용. 오리발과 함께 쓸 수 있는지 확인하고, 신어도 산호·바위를 밟지 않기.' },
];
export const packingItems: PackingItem[] = [
  ...common.map(({ key, ...item }) => ({ ...item, owner: 'common' as const, id: `pack-common-${key}` })),
  ...(['groom', 'bride'] as const).flatMap(owner => personal.map(({ key, ...item }) => ({ ...item, owner, id: `pack-${owner}-${key}` }))),
];
// Merge display rows while retaining the original per-person persistence IDs.
export type PackingRow = Omit<PackingItem, 'id' | 'owner'> & { id: string; checks: Pick<PackingItem, 'id' | 'owner'>[] };
export const packingRows: PackingRow[] = (() => {
  const rows = new Map<string, PackingRow>();
  for (const { id, owner, ...item } of packingItems) {
    const key = `${item.category}:${item.title}`;
    const row = rows.get(key);
    if (row) row.checks.push({ id, owner });
    else rows.set(key, { ...item, id, checks: [{ id, owner }] });
  }
  return [...rows.values()];
})();
export function loadPacking(raw: string | null): Record<string, boolean> {
  const result = Object.fromEntries(packingItems.map(item => [item.id, false]));
  if (!raw) return result;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const id of Object.keys(result)) if (typeof (parsed as Record<string, unknown>)[id] === 'boolean') result[id] = (parsed as Record<string, boolean>)[id];
    }
  } catch { /* Retain defaults if local storage is damaged. */ }
  return result;
}
export const packingSources = [
  { label: 'NPS 할레아칼라 일출·추위', url: 'https://www.nps.gov/hale/planyourvisit/sunrise.htm' },
  { label: '마우나케아 공식 방문 안전 안내', url: 'https://hilo.hawaii.edu/maunakea/visitor-information/public-safety' },
  { label: '마우이 미네랄 자외선차단제 규정', url: 'https://www.mauicounty.gov/2483/Mineral-Only-Sunscreen-Maui-County' },
  { label: 'Southwest 수하물 무게·치수', url: 'https://support.southwest.com/helpcenter/article/checked-baggage-policy' },
  { label: '대한항공 보조배터리 안내', url: 'https://www.koreanair.com/contents/footer/customer-support/notice/2026/260410-powerbanks-guide' },
  { label: 'TSA 기내 액체류 체크리스트', url: 'https://www.tsa.gov/sites/default/files/tsa-travel-checklist.pdf' },
  { label: 'CDC 멀미 예방·약 복용 참고', url: 'https://www.cdc.gov/yellow-book/hcp/travel-air-sea/motion-sickness.html' },
];
export type PackingKit = { id: string; title: string; dates: string[]; summary: string; items: string[]; category: PackingCategory };
export const packingKits: PackingKit[] = [
  { id: 'mountain', title: '할레아칼라·마우나케아', dates: ['2026-12-14', '2026-12-18'], category: '산 정상 방한', summary: '겨울옷 한 세트를 두 산에 재사용. 할레아칼라 일출 전후는 영하·강풍·습기, 마우나케아도 겨울 날씨에 대비.', items: ['보온 내의 → 플리스 → 겨울 패딩 + 방풍층', '두꺼운 긴 바지·양말·운동화·장갑·비니·넥워머', '물·간식·충전한 휴대폰 / 할레아칼라 예약 QR·예약자 신분증', '전날 산 정상 예보·도로 개방 확인. 마우나케아는 VIS에서 최소 30분 고도 적응.'] },
  { id: 'water', title: '스노클링·리조트 물놀이', dates: ['2026-12-13', '2026-12-15', '2026-12-23'], category: '물놀이', summary: '12/13 풀 데모 · 12/15 칼립소 · 12/23 하나우마베이 계획. 대여 장비는 장소별로 확인.', items: ['수영복·긴팔 래시가드·타월·갈아입을 옷', '미네랄 자외선차단제·물·방수백·젖은 옷 봉투', '마스크·스노클·부력 장비의 제공 또는 대여 확인', '칼립소용 멀미약은 복용 시점·졸림을 약사와 확인. 운전자 특히 주의.'] },
  { id: 'walk', title: '폭포·화산공원·등산', dates: ['2026-12-20', '2026-12-24'], category: '일상 의류', summary: '12/20 레인보우 폭포·화산공원 · 12/24 다이아몬드헤드 08:00~10:00 예약.', items: ['미끄럼 덜한 운동화·모자·선글라스·작은 배낭', '물·간식·밴드 / 화산공원은 긴팔·방수 겉옷', '다이아몬드헤드 QR·신분증을 오프라인 준비', '작은 손전등은 용암동굴 방문 시 선택. 무거운 등산 장비는 짧은 산책에 필수 아님.'] },
  { id: 'photo', title: '선셋 스냅·크리스마스 이브', dates: ['2026-12-23', '2026-12-24'], category: '촬영·식사', summary: '12/23 16:45 카라이 픽업 · 12/24 16:45 오키즈. 물놀이·등산 옷과 별도로 준비.', items: ['두 분 색을 맞춘 옷·식사에 어울리는 신발', '속옷 비침·구김·바람 확인 / 빗·머리끈·수정 화장품', '스냅 잔금 $320 결제 수단 확인·팁 별도 준비', '12/23 하나우마베이 후 샤워·정비 시간을 확보. 큰 짐은 촬영에 가져가지 않기.'] },
];
export function dayPackingKits(date: string) { return packingKits.filter(kit => kit.dates.includes(date)); }
