// 구글 지도 방문자 후기·사진을 요청받은 순간에만 조회한다.
// 구글 약관상 장소 ID 외에는 저장하지 않으므로 결과를 파일·DB·캐시에 남기지 않는다.
const API = 'https://places.googleapis.com/v1'
const FIELDS = 'id,rating,userRatingCount,googleMapsUri,googleMapsLinks.reviewsUri,reviews,photos'
const PHOTOS = 2
const TIMEOUT_MS = 8000

const httpsOnly = u => (/^https:\/\//.test(u || '') ? u : '')
const author = a => ({ name: (a && a.displayName) || '', url: httpsOnly(a && a.uri), photo: httpsOnly(a && a.photoUri) })

async function get(url, headers, fetchImpl) {
  const r = await fetchImpl(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!r.ok) throw new Error(`Places ${r.status}`)
  return r.json()
}

async function photoOf(p, key, fetchImpl) {
  try {
    const d = await get(`${API}/${p.name}/media?maxWidthPx=900&skipHttpRedirect=true`, { 'X-Goog-Api-Key': key }, fetchImpl)
    return { src: httpsOnly(d.photoUri), by: author((p.authorAttributions || [])[0]), link: httpsOnly(p.googleMapsUri) }
  } catch (err) {
    console.error('[구글 사진]', err.message)
    return null
  }
}

async function fetchReviews(id, key, fetchImpl = fetch) {
  const d = await get(`${API}/places/${encodeURIComponent(id)}?languageCode=ko`, { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS }, fetchImpl)
  const photos = await Promise.all((d.photos || []).slice(0, PHOTOS).map(p => photoOf(p, key, fetchImpl)))
  return {
    rating: d.rating || null,
    count: d.userRatingCount || 0,
    url: httpsOnly((d.googleMapsLinks || {}).reviewsUri) || httpsOnly(d.googleMapsUri),
    photos: photos.filter(p => p && p.src),
    reviews: (d.reviews || []).filter(v => v.text && v.text.text).map(v => ({
      text: v.text.text,
      rating: v.rating,
      when: v.relativePublishTimeDescription || '',
      by: author(v.authorAttribution),
      link: httpsOnly(v.googleMapsUri),
      translated: !!(v.originalText && v.originalText.languageCode !== v.text.languageCode),
    })),
  }
}

// 사용량 제한: 방문자(IP)당 10분 20회, 서버 인스턴스당 하루 limit회
function makeLimiter(limit, { perIp = 20, windowMs = 600000, now = Date.now } = {}) {
  let day = ''
  let total = 0
  let hits = new Map()
  return ip => {
    const t = now()
    const d = new Date(t).toISOString().slice(0, 10)
    if (d !== day) {
      day = d
      total = 0
      hits = new Map()
    }
    const recent = (hits.get(ip) || []).filter(x => t - x < windowMs)
    if (total >= limit || recent.length >= perIp) return false
    total += 1
    hits.set(ip, [...recent, t])
    return true
  }
}

module.exports = { fetchReviews, makeLimiter }
