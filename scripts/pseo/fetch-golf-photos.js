/**
 * 간사이 골프장 전체(CSV)의 Google Places 사진을 받아 public/golf/img/{id}.jpg 저장.
 * 이미 있는 파일은 건너뛰므로 재실행 시 이어서 받는다(중단 안전).
 * 실행: node scripts/pseo/fetch-golf-photos.js
 */
require('dotenv').config()
const fs = require('fs'), path = require('path')
const KEY = process.env.GOOGLE_PLACES_KEY
const CSV = 'D:/landingpage_membership2/golf-course-info/data/kansai_golf_courses_detailed.csv'
const IMG = path.join(__dirname, '..', '..', 'public', 'golf', 'img')
fs.mkdirSync(IMG, { recursive: true })
const sleep = ms => new Promise(r => setTimeout(r, ms))

function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '')
  const rows = []; let field = '', row = [], inq = false, i = 0
  while (i < text.length) {
    const c = text[i]
    if (inq) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i += 2; continue } inq = false; i++; continue }
      field += c; i++; continue
    }
    if (c === '"') { inq = true; i++; continue }
    if (c === ',') { row.push(field); field = ''; i++; continue }
    if (c === '\r') { i++; continue }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue }
    field += c; i++
  }
  if (field.length || row.length) { row.push(field); rows.push(row) }
  return rows
}
async function photoName(query) {
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': 'places.photos' },
    body: JSON.stringify({ textQuery: query, languageCode: 'ja', regionCode: 'JP', maxResultCount: 1 }),
  })
  const d = await res.json()
  if (d.error) throw new Error(d.error.message)
  const p = (d.places || [])[0]
  return p && p.photos && p.photos[0] ? p.photos[0].name : ''
}
async function download(pname, dst) {
  const res = await fetch(`https://places.googleapis.com/v1/${pname}/media?maxWidthPx=900&key=${KEY}`)
  if (!res.ok) throw new Error('photo ' + res.status)
  fs.writeFileSync(dst, Buffer.from(await res.arrayBuffer()))
}
;(async () => {
  if (!KEY) { console.error('GOOGLE_PLACES_KEY 없음'); process.exit(1) }
  const rows = parseCSV(fs.readFileSync(CSV, 'utf8'))
  const head = rows[0]
  const iName = head.indexOf('name_ja'), iPref = head.indexOf('prefecture'), iUrl = head.indexOf('detail_url')
  const list = []
  for (const r of rows.slice(1)) {
    const url = r[iUrl] || ''
    const m = url.match(/\/golf_course\/(\d+)/)
    if (!m) continue
    list.push({ id: m[1], name: r[iName] || '', pref: r[iPref] || '' })
  }
  console.log(`CSV 골프장: ${list.length}곳`)
  let ok = 0, skip = 0, miss = 0
  for (const c of list) {
    const dst = path.join(IMG, c.id + '.jpg')
    if (fs.existsSync(dst)) { skip++; continue }
    if (!c.name) { miss++; continue }
    try {
      const pn = await photoName(`${c.name} ${c.pref} ゴルフ`)
      if (!pn) { miss++; await sleep(120); continue }
      await download(pn, dst)
      ok++; if (ok % 20 === 0) console.log(`  ...${ok}곳 수집`)
    } catch (e) { console.log(`  ✗ ${c.id} ${c.name}: ${e.message}`); miss++ }
    await sleep(180)
  }
  console.log(`\n완료: 신규 ${ok} / 기존건너뜀 ${skip} / 없음·실패 ${miss} → 총 ${fs.readdirSync(IMG).filter(f => f.endsWith('.jpg')).length}장`)
})()
