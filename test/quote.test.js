// 실행: node --test test/quote.test.js
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const { testApp } = require('./memoryStore')

const { app, store } = testApp()
let srv, url
before(() => new Promise(done => {
  srv = app.listen(0, () => {
    url = `http://localhost:${srv.address().port}/api/applications`
    done()
  })
}))
after(() => srv.close())

const post = (p, body) => fetch(url + p, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})
const base = {
  companions: ['가족', '부모님 효도'], wishes: ['골프', '온천·료칸', '맛집투어'], cities: ['오사카'], items: ['항공', '전용차량·기사'],
  adults: 2, children: 1, infants: 0, childAges: '7세', memo: '조용한 곳',
}
const lead = {
  name: '홍길동', phone: '010-1234-5678', package_type: '테스트',
  departure_date: '2027-03-01', return_date: '2027-03-04', nights: 3, quote: base, consent: true,
}
const create = async body => (await post('/', body)).json()
const row = id => store.findOne('applications', a => a.id === id)

test('인원 합계와 동의 시각이 저장된다', async () => {
  const r = await create(lead)
  const saved = await row(r.id)
  assert.equal(saved.passengers, 3)
  assert.equal(saved.nights, 3)
  assert.ok(JSON.parse(saved.admin_notes).consent_at)
  assert.ok(r.token)
})

test('동의가 없으면 새 폼은 거절한다', async () => {
  assert.equal((await post('/', { ...lead, consent: false })).status, 400)
})

test('기존 폼(가이드·골프장)은 그대로 접수된다', async () => {
  const { quote, consent, ...old } = lead
  const r = await create({ ...old, requests: '예전 폼' })
  assert.equal((await row(r.id)).requests, '예전 폼')
  assert.equal(r.token, null)
})

test('상세는 해당 접수의 토큰이 맞아야 저장된다', async () => {
  const r = await create(lead)
  const other = await create(lead)
  const detail = { airport: '인천', golfRounds: '2라운드', evil: 'x' }
  assert.equal((await post(`/${r.id}/details`, { token: 'bad', detail })).status, 403)
  assert.equal((await post(`/${other.id}/details`, { token: r.token, detail })).status, 403)
  assert.equal((await post(`/${r.id}/details`, { token: r.token, detail })).status, 200)
  const saved = JSON.parse((await row(r.id)).admin_notes)
  assert.equal(saved.detail.airport, '인천')
  assert.equal(saved.detail.evil, undefined)
  assert.equal(saved.base.adults, 2)
})

test('견적요청서에 항목은 있고 이름·연락처는 없다', async () => {
  const r = await create(lead)
  const detail = { airport: '인천', vehicle: '대형 밴', golfRounds: '2라운드', onsenStay: '료칸 숙박' }
  await post(`/${r.id}/details`, { token: r.token, detail })
  const rows = await (await fetch(url, { headers: { cookie: 'glux_admin=test-admin' } })).json()
  const t = rows.find(a => a.id === r.id).quote_text
  const expected = [
    '2027-03-01 ~ 2027-03-04 (3박 4일)', '성인(2) 아동(1) 유아(0)', '항공 : 포함 - 발권 여부 확인 필요 / 인천 출발',
    '호텔 : 불포함', '차량 : 포함 - 대형 밴', '동행 : 가족 / 부모님 효도', '희망여행 : 골프 / 온천·료칸 / 맛집투어', '온천 : 료칸 숙박', '조용한 곳',
  ]
  expected.forEach(s => assert.ok(t.includes(s), `${s} 없음\n${t}`))
  assert.ok(!t.includes('홍길동') && !t.includes('1234'))
})

const quoteOf = async id => {
  const rows = await (await fetch(url, { headers: { cookie: 'glux_admin=test-admin' } })).json()
  return rows.find(a => a.id === id).quote_text
}

test('A to Z는 전 항목 포함, 골프는 원할 때만 포함', async () => {
  const items = ['전부 알아서 (A to Z)']
  const golf = await quoteOf((await create({ ...lead, quote: { ...base, items } })).id)
  const noGolf = await quoteOf((await create({ ...lead, quote: { ...base, items, wishes: ['맛집투어'] } })).id)
  const all = ['항공 : 포함', '호텔 : 포함', '차량 : 포함', '한국어 가이드 : 포함', '맛집 예약 : 포함']
  all.forEach(s => assert.ok(golf.includes(s) && noGolf.includes(s), s))
  assert.ok(golf.includes('골프 부킹 : 포함'))
  assert.ok(noGolf.includes('골프 부킹 : 불포함'))
})

test('예전 폼 접수도 견적요청서로 보인다', async () => {
  const { quote, consent, ...old } = lead
  const t = await quoteOf((await create({ ...old, requests: '4명 라운딩' })).id)
  assert.ok(t.includes('요청사항 : 4명 라운딩') && t.includes('항공 : 미입력'))
})

test('조회·일정 저장은 여전히 관리자 전용이다', async () => {
  assert.equal((await fetch(url)).status, 401)
  assert.equal((await post('/1/itinerary', { days: [] })).status, 401)
})

test('24시간이 지나면 상세를 받지 않는다', async () => {
  const r = await create(lead)
  await store.update('applications', a => a.id === r.id, { created_at: '2020-01-01T00:00:00Z' })
  assert.equal((await post(`/${r.id}/details`, { token: r.token, detail: { airport: '인천' } })).status, 409)
})

test('이미 예약한 항공·숙소는 A to Z여도 불포함으로 적힌다', async () => {
  const r = await create({ ...lead, quote: { ...base, items: ['전부 알아서 (A to Z)'] } })
  await post(`/${r.id}/details`, { token: r.token, detail: { booked: ['항공권', '숙소'], flight: 'KE723', hotel: '알아서 추천' } })
  const t = await quoteOf(r.id)
  assert.ok(t.includes('항공 : 불포함 (고객 예약)') && t.includes('KE723'), t)
  assert.ok(t.includes('호텔 : 불포함 (고객 예약)') && t.includes('차량 : 포함'), t)
  assert.ok(!t.includes('전체 의뢰'), t)
})

test('비즈니스 가이드와 차량 대수가 견적요청서에 적힌다', async () => {
  const { formatQuote } = require('../utils/quoteRequest')
  const r = await create({ ...lead, quote: { ...base, wishes: ['비즈니스 가이드'], items: ['전부 알아서 (A to Z)'] } })
  const detail = { business: ['회의·상담 통역', '전시회·박람회'], vehicle: '10대 이상' }
  assert.equal((await post(`/${r.id}/details`, { token: r.token, detail })).status, 200)
  const out = formatQuote(await row(r.id))
  assert.match(out, /비즈니스 가이드 : 필요 - 회의·상담 통역 \/ 전시회·박람회/)
  assert.match(out, /차량 : 포함 - 10대 이상/)
  const plain = await create(lead)
  assert.doesNotMatch(formatQuote(await row(plain.id)), /비즈니스 가이드/)
})

test('항공은 발권 의뢰·직접 예약·예약 완료가 구분되어 적힌다', async () => {
  const items = ['전부 알아서 (A to Z)']
  const textOf = async (flightBy, detail) => {
    const r = await create({ ...lead, quote: { ...base, items, flightBy } })
    if (detail) await post(`/${r.id}/details`, { token: r.token, detail })
    return quoteOf(r.id)
  }
  assert.match(await textOf('발권까지 맡길게요'), /항공 : 포함 - 발권 의뢰/)
  const self = await textOf('제가 직접 예약할게요')
  assert.match(self, /항공 : 불포함 \(고객이 직접 발권\)/)
  assert.doesNotMatch(self, /전체 의뢰/)
  assert.match(await textOf('이미 예약했어요'), /항공 : 불포함 \(고객 예약\)/)
  const t = await textOf('', { hotel: '이미 예약했어요', carType: '대형버스 (25명 이상)' })
  assert.match(t, /발권 여부 확인 필요/)
  assert.match(t, /호텔 : 불포함 \(고객 예약\)/)
  assert.match(t, /차량 : 포함 - 대형버스 \(25명 이상\)/)
})
