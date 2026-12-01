// 현장 메모·바우처 → 글 초안(큐)
//   content/story-inbox/*.txt|.md|.html  →  content/story-queue/<slug>/article.json + hero.jpg
// 원칙: 메모에 있는 사실만 쓴다. 자료가 부족하면 만들지 않는다(skip).
// 사용: node scripts/story/draft.js [--dry]   (--dry: Gemini 호출 없이 대상만 출력)

require('dotenv').config()
const fs = require('fs')
const path = require('path')
const { fetchLandmarkPhoto } = require('./photo')
const { sendTelegram } = require('../../utils/notify')

const ROOT = path.join(__dirname, '..', '..')
const INBOX = path.join(ROOT, 'content', 'story-inbox')
const DONE = path.join(INBOX, 'done')
const QUEUE = path.join(ROOT, 'content', 'story-queue')
const MANIFEST = path.join(ROOT, 'content', 'story-published.json')
const MODEL = 'gemini-4-hydrogen'
const MIN_CHARS = 120

const DRY = process.argv.includes('--dry')

const toText = (file, raw) => (/\.html?$/i.test(file)
  ? raw.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, '\n').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  : raw).replace(/\n\s*\n+/g, '\n').trim()

// 손님 개인정보는 모델에 보내기 전에 지운다
const scrub = t => t
  .replace(/\+?\d{2,3}[- ]?\d{3,4}[- ]?\d{4}/g, '[연락처]')
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[이메일]')
  .replace(/(카톡\s*ID|카카오톡\s*ID)\s*[:：]?\s*\S+/gi, '$1 [생략]')

function existingTitles() {
  const pub = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : []
  const queued = fs.existsSync(QUEUE) ? fs.readdirSync(QUEUE).filter(d => !d.startsWith('_'))
    .map(d => { try { return JSON.parse(fs.readFileSync(path.join(QUEUE, d, 'article.json'), 'utf8')) } catch { return null } })
    .filter(Boolean) : []
  return [...pub, ...queued].map(a => `${a.slug} | ${a.title}`)
}

function prompt(memo, today, taken) {
  return `너는 일본 간사이 현지 프라이빗 투어 회사 GLUX의 현지 가이드다. 아래 [자료]는 가이드가 직접 남긴 현장 메모 또는 실제 손님에게 보낸 바우처다. 이것을 회사 사이트 "현장 노트"에 올릴 한국어 글로 정리하라.

[절대 규칙]
1. [자료]에 있는 사실만 쓴다. 자료에 없는 가격·시간·가게 이름·개화/단풍 상태·인원·후기를 지어내지 않는다. 일반 상식으로 문단을 늘리지 않는다.
2. 손님 이름, 연락처, 예약번호, 결제 금액(잔금 등)은 쓰지 않는다. 가이드 실명도 쓰지 않는다.
3. 자료가 글 한 편이 되기에 부족하면(사실이 3개 미만, 또는 일반 정보뿐) {"skip":true,"reason":"..."} 만 반환한다.
4. 입장료·요금이 나오면 "(○년 ○월 기준)"을 붙이고, 요금은 현지 사정에 따라 바뀔 수 있다는 문장을 한 번 넣는다.
5. 말투: 담백한 존댓말 보고체. 과장·감탄사·이모지 금지. 문장은 짧게.
6. 실제 진행한 일정이면 kicker를 "실제 진행 일정 · YYYY년 M월", 현장 메모면 "현장 메모 · YYYY년 M월"로 한다(자료의 날짜 기준).
7. 이미 있는 글과 주제·제목이 겹치지 않게 한다: ${taken.length ? taken.join(' / ') : '(없음)'}
9. 바우처·계획만 있고 다녀온 뒤 자료가 없으면 "~했습니다/즐겼습니다" 같은 경험 서술을 쓰지 않는다. "~로 잡았습니다/~예정이었습니다"처럼 계획으로 쓴다.
10. 날씨·계절 분위기 같은 일반 상식 문단을 덧붙이지 않는다. 팁도 자료에서 나온 것만.
11. photoQueries에는 일정 속 실제 명소 하나의 정확한 일본어·영어 이름만 넣는다("간사이 여행" 같은 지역·주제어 금지).
8. 오늘은 ${today}다. 지난 계절의 기록이면 제목에 그 시기가 드러나게 쓰고, 다음 시즌을 준비하는 사람에게 쓸모 있는 팁으로 마무리한다.

[출력 JSON]
{"skip":false,
 "slug":"영문 소문자-하이픈, 5단어 이내",
 "title":"검색될 만한 구체적 제목, 40자 이내",
 "description":"검색 결과 설명, 80~120자",
 "kicker":"규칙 6",
 "lead":"첫 문단 2~4문장",
 "facts":[["항목","값"]]  (자료에 있는 것만, 2~4개, 없으면 []),
 "sections":[{"h2":"","h3":"","paragraphs":[""],"bullets":[""],"table":{"head":[""],"rows":[[""]]},"note":""}]  (쓰지 않는 필드는 생략),
 "cta":"parents|family|golf|private 중 하나",
 "place":"대표 명소 한국어 이름 1곳",
 "photoQueries":["대표 명소 일본어 이름","영어 이름"]}
굵게는 **텍스트** 로만 표시한다. HTML 태그는 쓰지 않는다.

[자료]
${memo}`
}

async function callGemini(text) {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new Error('GEMINI_API_KEY 없음')
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${key}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
    }),
  })
  if (!r.ok) throw new Error(`gemini ${r.status} ${(await r.text()).slice(0, 200)}`)
  const j = await r.json()
  return JSON.parse(j.candidates[0].content.parts.map(p => p.text).join(''))
}

function validate(a) {
  const miss = ['slug', 'title', 'description', 'kicker', 'lead', 'sections'].filter(k => !a[k] || (Array.isArray(a[k]) && !a[k].length))
  if (miss.length) throw new Error(`필드 누락: ${miss.join(',')}`)
  const slug = String(a.slug).toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
  if (!slug) throw new Error('slug 비정상')
  return { ...a, slug }
}

function uniqueSlug(slug) {
  const used = new Set([
    ...(fs.existsSync(QUEUE) ? fs.readdirSync(QUEUE) : []),
    ...(fs.existsSync(path.join(ROOT, 'public', 'story')) ? fs.readdirSync(path.join(ROOT, 'public', 'story')) : []),
  ])
  let s = slug, n = 2
  while (used.has(s)) s = `${slug}-${n++}`
  return s
}

async function main() {
  fs.mkdirSync(DONE, { recursive: true })
  fs.mkdirSync(QUEUE, { recursive: true })
  const files = fs.readdirSync(INBOX).filter(f => /\.(txt|md|html?)$/i.test(f) && !/^README/i.test(f))
  if (!files.length) return console.log('inbox 비어 있음')
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })

  for (const f of files) {
    const memo = scrub(toText(f, fs.readFileSync(path.join(INBOX, f), 'utf8')))
    if (memo.length < MIN_CHARS) { console.log(`건너뜀(너무 짧음 ${memo.length}자): ${f}`); continue }
    if (DRY) { console.log(`[dry] 대상: ${f} (${memo.length}자)`); continue }

    try {
      const out = await callGemini(prompt(memo.slice(0, 12000), today, existingTitles()))
      if (out.skip) {
        console.log(`skip: ${f} — ${out.reason}`)
        await sendTelegram(`<b>[GLUX 현장 노트]</b> 자료 부족으로 글을 만들지 않음: ${f}\n사유: ${out.reason}`)
        fs.renameSync(path.join(INBOX, f), path.join(DONE, `skip_${f}`))
        continue
      }
      const a = validate(out)
      const slug = uniqueSlug(a.slug)
      const dir = path.join(QUEUE, slug)
      fs.mkdirSync(dir, { recursive: true })
      let photo = null
      try { photo = await fetchLandmarkPhoto(a.photoQueries || [], a.place || '', path.join(dir, 'hero.jpg')) } catch (e) { console.error('사진 실패', e.message) }
      const article = { ...a, slug, photo, source: f, createdAt: new Date().toISOString() }
      fs.writeFileSync(path.join(dir, 'article.json'), JSON.stringify(article, null, 2))
      fs.renameSync(path.join(INBOX, f), path.join(DONE, f))
      console.log(`초안: ${slug} — ${a.title}${photo ? '' : ' (사진 없음)'}`)
    } catch (e) {
      console.error(`실패: ${f} — ${e.message}`)
    }
  }
}

main()
