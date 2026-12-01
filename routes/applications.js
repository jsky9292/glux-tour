const express = require('express')
const router = express.Router()
const db = require('../db/store')
const { sendConfirmationEmail } = require('../utils/mailer')
const { notifyNewApplication } = require('../utils/notify')
const quote = require('../utils/quoteRequest')

const tokenSecret = () => process.env.SUPABASE_SERVICE_KEY || ''

// 전체 목록
router.get('/', async (req, res) => {
  try {
    const { status } = req.query
    let apps = await db.find('applications', status ? r => r.status === status : null)
    apps = apps.sort((a, b) => b.id - a.id)

    const result = await Promise.all(apps.map(async a => {
      const cust = (await db.findOne('customers', c => c.id === a.customer_id)) || {}
      const hasVoucher = !!(await db.findOne('vouchers', v => v.application_id === a.id))
      return { ...a, name: cust.name, phone: cust.phone, email: cust.email, has_voucher: hasVoucher, quote_text: quote.formatQuote(a) }
    }))
    res.json(result)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// 통계
router.get('/stats', async (req, res) => {
  try {
    const apps = await db.find('applications')
    const count = s => apps.filter(a => a.status === s).length
    res.json({
      total: apps.length,
      pending: count('pending'),
      confirmed: count('confirmed'),
      sent: count('voucher_sent'),
      completed: count('completed')
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// 단건 상세
router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    const app = await db.findOne('applications', a => a.id === id)
    if (!app) return res.status(404).json({ error: '신청 정보를 찾을 수 없습니다.' })

    const cust = (await db.findOne('customers', c => c.id === app.customer_id)) || {}
    const itinerary = (await db.find('itineraries', i => i.application_id === id))
      .sort((a, b) => a.day_number - b.day_number)
    const voucher = await db.findOne('vouchers', v => v.application_id === id)
    if (voucher) {
      try { voucher.guide_notes = JSON.parse(voucher.guide_notes || '[]') } catch { voucher.guide_notes = [] }
    }

    res.json({ ...app, name: cust.name, phone: cust.phone, email: cust.email, itinerary, voucher })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// 신규 신청
router.post('/', async (req, res) => {
  const { name, phone, email, package_type, departure_date, return_date, nights, passengers, requests, quote: rawQuote, consent } = req.body
  const base = quote.cleanBase(rawQuote)

  if (base && consent !== true) {
    return res.status(400).json({ error: '개인정보 수집·이용에 동의해주세요.' })
  }
  if (!name || !phone || !package_type || !departure_date || !return_date) {
    return res.status(400).json({ error: '필수 항목(이름, 연락처, 패키지, 날짜)을 입력해주세요.' })
  }

  try {
    let cust = await db.findOne('customers', c => c.phone === phone)
    if (!cust) {
      cust = await db.insert('customers', { name, phone, email: email || null })
    } else if (email) {
      await db.update('customers', c => c.id === cust.id, { email, name })
    }

    const rno = 'GLX' + Date.now().toString().slice(-8)
    const app = await db.insert('applications', {
      customer_id: cust.id,
      reservation_no: rno,
      package_type,
      departure_date,
      return_date,
      nights: parseInt(nights) || 0,
      passengers: (base && quote.totalPassengers(base)) || parseInt(passengers) || 1,
      requests: requests || (base && base.memo) || null,
      channel: '홈페이지',
      status: 'pending',
      admin_notes: base ? quote.serialize({ base, detail: null, consent_at: new Date().toISOString() }) : null
    })

    if (email && process.env.EMAIL_USER && process.env.EMAIL_PASS !== 'your_gmail_app_password_here') {
      sendConfirmationEmail({ name, email, phone, package_type, departure_date, return_date, passengers, reservation_no: rno })
        .catch(err => console.error('[이메일 오류]', err.message))
    }

    // 관리자 텔레그램 알림(새 문의) — 서버리스에서 끊기지 않도록 await
    try {
      await notifyNewApplication({ name, phone, package_type, departure_date, return_date, requests, reservation_no: rno, quote_text: base && quote.formatQuote(app) })
    } catch (err) { console.error('[텔레그램 오류]', err.message) }

    const token = base && tokenSecret() ? quote.detailToken(app, tokenSecret()) : null
    res.json({ id: app.id, reservation_no: rno, token })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: '서버 오류가 발생했습니다.' })
  }
})

// 고객이 이어서 보내는 견적 상세(2단계). 접수 때 발급한 토큰이 있어야 한다.
router.post('/:id/details', async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    const detail = quote.cleanDetail(req.body.detail)
    if (!id || !detail) return res.status(400).json({ error: '상세 항목이 없습니다.' })

    const app = await db.findOne('applications', a => a.id === id)
    if (!app || !tokenSecret() || !quote.validToken(app, req.body.token, tokenSecret())) {
      return res.status(403).json({ error: '접수 정보를 확인할 수 없습니다.' })
    }
    const saved = quote.parse(app.admin_notes)
    if (!saved || !quote.withinWindow(app)) {
      return res.status(409).json({ error: '입력 시간이 지났습니다. 담당자가 연락드릴 때 말씀해주세요.' })
    }

    const admin_notes = quote.serialize({ ...saved, detail })
    await db.update('applications', a => a.id === id, { admin_notes })

    try {
      await notifyNewApplication({ title: '견적 상세 추가', reservation_no: app.reservation_no, quote_text: quote.formatQuote({ ...app, admin_notes }) })
    } catch (err) { console.error('[텔레그램 오류]', err.message) }

    res.json({ success: true })
  } catch (err) {
    console.error('[applications details]', err)
    res.status(500).json({ error: '서버 오류가 발생했습니다.' })
  }
})

// 상태/메모 + 고객·신청 핵심정보 업데이트
router.patch('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    const {
      status, admin_notes,
      name, phone, email,
      passengers, departure_date, return_date, nights, package_type, requests, channel
    } = req.body

    // applications 테이블 필드(제공된 것만 갱신)
    const appPatch = {}
    if (status !== undefined) appPatch.status = status
    if (admin_notes !== undefined) appPatch.admin_notes = admin_notes
    if (passengers !== undefined) appPatch.passengers = parseInt(passengers) || 1
    if (departure_date !== undefined) appPatch.departure_date = departure_date
    if (return_date !== undefined) appPatch.return_date = return_date
    if (nights !== undefined) appPatch.nights = parseInt(nights) || 0
    if (package_type !== undefined) appPatch.package_type = package_type
    if (requests !== undefined) appPatch.requests = requests
    if (channel !== undefined) appPatch.channel = channel
    if (Object.keys(appPatch).length) await db.update('applications', a => a.id === id, appPatch)

    // customers 테이블 필드(이름·연락처·이메일)
    const custPatch = {}
    if (name !== undefined) custPatch.name = name
    if (phone !== undefined) custPatch.phone = phone
    if (email !== undefined) custPatch.email = email
    if (Object.keys(custPatch).length) {
      const app = await db.findOne('applications', a => a.id === id)
      if (app && app.customer_id) await db.update('customers', c => c.id === app.customer_id, custPatch)
    }

    res.json({ success: true })
  } catch (err) {
    console.error('[applications PATCH]', err)
    res.status(500).json({ error: err.message })
  }
})

// 삭제
router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    await db.remove('itineraries', i => i.application_id === id)
    await db.remove('vouchers', v => v.application_id === id)
    await db.remove('applications', a => a.id === id)
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// 일정 저장
router.post('/:id/itinerary', async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    const { days } = req.body
    if (!Array.isArray(days)) return res.status(400).json({ error: 'days 배열이 필요합니다.' })

    await db.remove('itineraries', i => i.application_id === id)
    for (let i = 0; i < days.length; i++) {
      const d = days[i]
      await db.insert('itineraries', {
        application_id: id,
        day_number: i + 1,
        date_label: d.date || '',
        pickup_time: d.pu?.time || '',
        pickup_loc: d.pu?.loc || '',
        dropoff_time: d.dr?.time || '',
        dropoff_loc: d.dr?.loc || '',
        schedule: d.schedule || '',
        note: d.note || ''
      })
    }

    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
