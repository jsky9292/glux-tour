// 대표 명소 사진 1장 — Wikimedia Commons에서 상업 이용 가능한 라이선스만 골라 받는다
// (구글 지도 사진은 쓰지 않는다: 출처 문제로 전부 내렸음)

const fs = require('fs')

const UA = 'GLUXTourStoryBot/1.0 (https://gluxtour.com/contact/)'
const OK_LICENSE = /^(CC0|Public domain|CC BY(-SA)? [\d.]+)/i

const stripTags = s => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()

async function searchCommons(query) {
  const u = new URL('https://commons.wikimedia.org/w/api.php')
  Object.entries({
    action: 'query', format: 'json', generator: 'search', gsrnamespace: '6',
    gsrsearch: `${query} filetype:bitmap`, gsrlimit: '20',
    prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1200',
  }).forEach(([k, v]) => u.searchParams.set(k, v))
  const r = await fetch(u, { headers: { 'User-Agent': UA } })
  if (!r.ok) throw new Error(`commons ${r.status}`)
  const j = await r.json()
  return Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index)
}

// 사람·행사 사진 걸러내기(명소 풍경만 원함)
const NOT_SCENERY = /visit|meeting|summit|president|minister|prime|ceremony|portrait|wedding|festival_crowd|_and_/i

function pick(pages) {
  for (const p of pages) {
    if (NOT_SCENERY.test(p.title)) continue
    const ii = (p.imageinfo || [])[0]
    if (!ii || !ii.thumburl || ii.mime !== 'image/jpeg') continue
    const m = ii.extmetadata || {}
    const license = stripTags(m.LicenseShortName && m.LicenseShortName.value)
    if (!OK_LICENSE.test(license)) continue
    if (ii.width < 1200 || ii.width / ii.height < 1.2) continue // 가로 사진만
    return {
      thumb: ii.thumburl,
      sourceUrl: ii.descriptionurl,
      author: stripTags(m.Artist && m.Artist.value).slice(0, 60) || 'Wikimedia Commons',
      license,
    }
  }
  return null
}

// queries: 일본어·영어 명소명 후보(앞에서부터 시도)
async function fetchLandmarkPhoto(queries, place, destFile) {
  // 품질 인증 사진 → 일반 검색 순서로 시도
  const tries = queries.filter(Boolean).flatMap(q => [`${q} incategory:Quality_images`, q])
  for (const q of tries) {
    const hit = pick(await searchCommons(q))
    if (!hit) continue
    const r = await fetch(hit.thumb, { headers: { 'User-Agent': UA } })
    if (!r.ok) continue
    fs.writeFileSync(destFile, Buffer.from(await r.arrayBuffer()))
    return { file: 'hero.jpg', alt: place, place, author: hit.author, license: hit.license, sourceUrl: hit.sourceUrl }
  }
  return null
}

module.exports = { fetchLandmarkPhoto }
