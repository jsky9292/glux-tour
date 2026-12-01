// 구글 Places에서 장소의 존재·영업시간·휴무·좌표를 확인해 content/area-facts/<지역>.json에 모은다(글 쓸 때 사실 확인용, 사이트에 그대로 싣지 않는다).
// 사용: node scripts/area/collect.js fukuoka [tokyo ...]   장소 이름은 places.json에서 관리한다.
require('dotenv').config({ quiet: true })
const fs = require('fs')
const path = require('path')
const PLACES = require('./places.json')

const KEY = process.env.GOOGLE_PLACES_KEY
const OUT = path.join(__dirname, '..', '..', 'content', 'area-facts')
const FIELDS = ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount', 'businessStatus',
  'regularOpeningHours.weekdayDescriptions', 'editorialSummary', 'websiteUri', 'reviews'].map(f => `places.${f}`).join(',')

async function search(textQuery, maxResultCount) {
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': FIELDS },
    body: JSON.stringify({ textQuery, languageCode: 'ko', regionCode: 'JP', maxResultCount }),
  })
  const d = await r.json()
  if (d.error) throw new Error(`${textQuery}: ${d.error.message}`)
  return (d.places || []).map(p => ({
    id: p.id, name: p.displayName.text, address: p.formattedAddress, at: p.location, status: p.businessStatus,
    rating: p.rating, count: p.userRatingCount, hours: (p.regularOpeningHours || {}).weekdayDescriptions || [],
    summary: (p.editorialSummary || {}).text || '', site: p.websiteUri || '',
    reviews: (p.reviews || []).map(v => (v.text || {}).text || '').filter(Boolean).map(t => t.replace(/\s+/g, ' ').slice(0, 220)),
  }))
}

async function collect(slug) {
  const { popular, names } = PLACES[slug]
  const top = await search(popular, 20)
  const named = []
  for (const q of names) named.push({ query: q, ...((await search(q, 1))[0] || { status: 'NOT_FOUND' }) })
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, `${slug}.json`), JSON.stringify({ at: new Date().toISOString(), top, named }, null, 1))
  console.log(`${slug}: 인기 ${top.length}, 지정 ${named.length}`)
}

async function main() {
  if (!KEY) throw new Error('GOOGLE_PLACES_KEY 없음')
  for (const slug of process.argv.slice(2)) await collect(slug)
}
main().catch(e => { console.error(e.message); process.exit(1) })
