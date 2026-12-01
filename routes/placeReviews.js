const express = require('express')
const router = express.Router()
const ids = require('../data/place-ids.json')
const { fetchReviews, makeLimiter } = require('../utils/placeReviews')

const allowed = new Set(ids)
const allow = makeLimiter(Number(process.env.PLACE_REVIEWS_DAILY) || 100)

// 글에 실린 장소만 조회할 수 있다(임의 장소 조회로 요금이 나가는 것을 막는다)
router.get('/:id', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  if (!allowed.has(req.params.id)) return res.status(404).json({ error: '없는 장소입니다.' })
  const key = process.env.GOOGLE_PLACES_KEY
  if (!key) return res.status(503).json({ error: '후기를 불러올 수 없습니다.' })
  const ip = String(req.headers['x-forwarded-for'] || req.ip).split(',')[0].trim()
  if (!allow(ip)) return res.status(429).json({ error: '잠시 후 다시 시도해주세요.' })
  try {
    res.json(await fetchReviews(req.params.id, key))
  } catch (err) {
    console.error('[구글 후기]', err.message)
    res.status(502).json({ error: '후기를 불러올 수 없습니다.' })
  }
})

module.exports = router
