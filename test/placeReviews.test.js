// 실행: node --test test/placeReviews.test.js (구글에 실제로 요청하지 않는다)
const { test } = require('node:test')
const assert = require('node:assert')
const { fetchReviews, makeLimiter } = require('../utils/placeReviews')

const json = body => ({ ok: true, json: async () => body })
const place = {
  rating: 4.3,
  userRatingCount: 10,
  googleMapsLinks: { reviewsUri: 'https://g/reviews' },
  photos: [
    { name: 'places/a/photos/1', authorAttributions: [{ displayName: '사진가', uri: 'https://g/p' }] },
    { name: 'places/a/photos/2' },
    { name: 'places/a/photos/3' },
  ],
  reviews: [
    { text: { text: '좋아요', languageCode: 'ko' }, originalText: { languageCode: 'ja' }, rating: 5, authorAttribution: { displayName: '작성자', uri: 'javascript:alert(1)' } },
    { rating: 3 },
  ],
}

test('작성자·출처를 붙여 돌려주고 글 없는 후기와 위험한 링크는 뺀다', async () => {
  const calls = []
  const d = await fetchReviews('a', 'k', async url => {
    calls.push(url)
    return json(url.includes('/media') ? { photoUri: 'https://img/x' } : place)
  })
  assert.equal(d.reviews.length, 1)
  assert.equal(d.reviews[0].by.name, '작성자')
  assert.equal(d.reviews[0].by.url, '')
  assert.equal(d.reviews[0].translated, true)
  assert.equal(d.photos.length, 2)
  assert.equal(d.photos[0].by.name, '사진가')
  assert.equal(calls.length, 3)
})

test('사진 조회가 실패해도 후기는 나온다', async () => {
  const d = await fetchReviews('a', 'k', async url => url.includes('/media') ? { ok: false, status: 500 } : json(place))
  assert.equal(d.photos.length, 0)
  assert.equal(d.reviews.length, 1)
})

test('방문자별 한도와 하루 한도를 넘으면 막고 다음 날 풀린다', () => {
  let t = Date.UTC(2026, 0, 1)
  const allow = makeLimiter(3, { perIp: 2, now: () => t })
  assert.deepEqual([allow('a'), allow('a'), allow('a'), allow('b'), allow('c')], [true, true, false, true, false])
  t += 86400000
  assert.equal(allow('a'), true)
})

test('목록에 없는 장소는 구글에 묻지 않고 404', async () => {
  const app = require('express')().use('/r', require('../routes/placeReviews'))
  const server = app.listen(0)
  const r = await fetch(`http://localhost:${server.address().port}/r/unknown`)
  server.close()
  assert.equal(r.status, 404)
})
