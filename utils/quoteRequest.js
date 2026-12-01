// 견적 문의 항목: 검증(화이트리스트) · 저장 형식 · 여행사 전달용 견적요청서 변환
const crypto = require('crypto')

const MAX_TEXT = 300
const MAX_MEMO = 1000
const DETAIL_WINDOW_MS = 24 * 60 * 60 * 1000

const BASE_TEXT = ['period', 'childAges', 'flightBy']
const BASE_LIST = ['companions', 'wishes', 'cities', 'items']
const BASE_COUNT = ['adults', 'children', 'infants']
const DETAIL_TEXT = ['airport', 'flightTime', 'flight', 'hotel', 'rooms', 'carType', 'vehicle', 'vehicleUse', 'guide',
  'freeTime', 'golfRounds', 'golfers', 'golfCourse', 'golfClub', 'onsenStay']
const DETAIL_LIST = ['booked', 'business', 'food', 'onsenWish', 'seniors', 'kids']
// 폼의 '전부 알아서' 선택값(public/inquiry.js와 같아야 한다)
const ALL_IN = '전부 알아서 (A to Z)'
const ANY = '알아서 추천'
// 폼의 항공·숙소 선택값(public/inquiry.js와 같아야 한다)
const FLIGHT_SELF = '제가 직접 예약할게요'
const FLIGHT_ASK = '발권까지 맡길게요'
const DONE = '이미 예약했어요'

// 줄바꿈을 없애 한 값이 견적요청서의 다른 줄처럼 보이지 않게 한다
const text = (v, max = MAX_TEXT) =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
const memoText = v => typeof v === 'string' ? v.trim().slice(0, MAX_MEMO) : ''
const list = v => Array.isArray(v) ? v.slice(0, 12).map(x => text(x, 40)).filter(Boolean) : []
const count = v => Math.min(99, Math.max(0, parseInt(v, 10) || 0))

const pick = (src, keys, fn) => Object.fromEntries(keys.map(k => [k, fn(src[k])]))

function cleanBase(src) {
  if (!src || typeof src !== 'object') return null
  return {
    ...pick(src, BASE_LIST, list),
    ...pick(src, BASE_COUNT, count),
    ...pick(src, BASE_TEXT, v => text(v)),
    memo: memoText(src.memo),
  }
}

function cleanDetail(src) {
  if (!src || typeof src !== 'object') return null
  return {
    ...pick(src, DETAIL_TEXT, v => text(v)),
    ...pick(src, DETAIL_LIST, list),
    memo: memoText(src.memo),
  }
}

function totalPassengers(base) {
  return base.adults + base.children + base.infants
}

function serialize(quote) {
  return JSON.stringify({ kind: 'quote_request', ...quote })
}

// admin_notes에 다른 메모가 들어 있을 수 있으므로 우리 형식일 때만 해석
function parse(notes) {
  try {
    const q = JSON.parse(notes)
    return q && q.kind === 'quote_request' ? q : null
  } catch {
    return null
  }
}

function detailToken(app, secret) {
  return crypto.createHmac('sha256', secret).update(`${app.id}:${app.reservation_no}`).digest('hex')
}

function validToken(app, token, secret) {
  const expected = Buffer.from(detailToken(app, secret))
  const given = Buffer.from(typeof token === 'string' ? token : '')
  return given.length === expected.length && crypto.timingSafeEqual(given, expected)
}

function withinWindow(app, now = Date.now()) {
  return now - new Date(app.created_at).getTime() < DETAIL_WINDOW_MS
}

function dateLine(app, base) {
  const isDate = v => /^\d{4}-\d{2}-\d{2}/.test(v || '')
  if (isDate(app.departure_date) && isDate(app.return_date)) {
    const n = app.nights || 0
    return `${app.departure_date} ~ ${app.return_date}` + (n ? ` (${n}박 ${n + 1}일)` : '')
  }
  if (isDate(app.departure_date)) return `${app.departure_date} 출발`
  return (base && base.period) || '미정'
}

function peopleLine(app, base) {
  if (!base) return app.passengers > 1 ? `총 ${app.passengers}명` : ''
  const ages = base.childAges ? ` / 아이 나이: ${base.childAges}` : ''
  return `성인(${base.adults}) 아동(${base.children}) 유아(${base.infants})${ages}`
}

// 국내 여행사에 보내는 견적요청서. 이름·연락처는 넣지 않는다.
function formatQuote(app) {
  const q = parse(app.admin_notes)
  const b = (q && q.base) || null
  const d = (q && q.detail) || {}
  const items = (b && b.items) || []
  const allIn = items.includes(ALL_IN)
  // '알아서 추천'은 구체적인 답이 없을 때 한 번만 적는다
  const join = (...v) => {
    const all = v.flat().filter(Boolean)
    const specific = all.filter(x => x !== ANY)
    return (specific.length ? specific : all.slice(0, 1)).join(' / ')
  }
  const golfWanted = !!b && b.wishes.includes('골프')
  const businessWanted = !!b && b.wishes.includes('비즈니스 가이드')
  // A to Z라도 고객이 이미 예약한 항공·숙소는 견적에서 뺀다
  const flightBy = (b && b.flightBy) || ''
  const booked = [
    ...(d.booked || []),
    ...(flightBy === DONE ? ['항공권'] : []),
    ...(d.hotel === DONE ? ['숙소'] : []),
  ]
  const alreadyBooked = k => (k === '항공' && booked.includes('항공권')) || (k === '호텔·료칸' && booked.includes('숙소'))
  const selfFlight = k => k === '항공' && flightBy === FLIGHT_SELF
  const wants = k => !alreadyBooked(k) && !selfFlight(k) && (items.includes(k) || (allIn && (k !== '골프 부킹' || golfWanted)))
  const line = (k, v) => `${k} : ${v || '미입력'}`
  // 답한 내용이 있을 때만 줄을 만든다
  const optional = (k, ...v) => join(...v) ? [line(k, join(...v))] : []
  // 항목을 하나도 고르지 않았으면 '불포함'이 아니라 '미입력'
  const incl = (k, ...v) => {
    if (!items.length) return '미입력'
    if (alreadyBooked(k)) return '불포함 (고객 예약)'
    if (selfFlight(k)) return '불포함 (고객이 직접 발권)'
    return wants(k) ? ['포함', join(...v)].filter(Boolean).join(' - ') : '불포함'
  }

  return [
    `[견적 요청] ${app.reservation_no || ''}`.trim(),
    ...(allIn && !booked.length && flightBy !== FLIGHT_SELF ? ['※ A to Z 전체 의뢰 (항공부터 송영까지)'] : []),
    line('동행', b && join(b.companions)),
    line('희망여행', (b && join(b.wishes)) || (b ? '' : app.package_type)),
    line('여행일정', dateLine(app, b)),
    line('여행도시', b && b.cities.join(', ')),
    line('여행인원', peopleLine(app, b)),
    '',
    line('항공', incl('항공', flightBy === FLIGHT_ASK ? '발권 의뢰' : '발권 여부 확인 필요', d.airport && `${d.airport} 출발`, d.flightTime, d.flight)),
    ...(wants('항공') ? [] : optional('항공편(고객 예약)', d.airport && `${d.airport} 출발`, d.flight)),
    line('호텔', incl('호텔·료칸', d.hotel, d.rooms)),
    line('차량', incl('전용차량·기사', d.carType, d.vehicle, d.vehicleUse)),
    line('한국어 가이드', incl('한국어 가이드', d.guide)),
    ...(businessWanted ? [line('비즈니스 가이드', ['필요', join(d.business)].filter(Boolean).join(' - '))] : []),
    line('맛집 예약', incl('맛집 예약', d.food)),
    line('골프 부킹', incl('골프 부킹', d.golfRounds, d.golfers, d.golfCourse, d.golfClub)),
    ...optional('온천', d.onsenStay, d.onsenWish),
    ...optional('부모님 배려', d.seniors),
    ...optional('아이 배려', d.kids),
    ...optional('자유시간', d.freeTime),
    line('식사비·입장료', '불포함'),
    '',
    line('요청사항', join(b ? b.memo : app.requests, d.memo) || '없음'),
  ].join('\n')
}

module.exports = {
  cleanBase, cleanDetail, totalPassengers, serialize, parse,
  detailToken, validToken, withinWindow, formatQuote,
}
