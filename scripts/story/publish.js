// 큐에서 가장 오래된 초안 N편을 발행 → /story/<slug>/ + 허브 + 사이트맵 → vercel 배포
// 사용: node scripts/story/publish.js [--count=1] [--dry] [--no-deploy] [--hub-only]
// 하루 2편: 작업 스케줄러가 09:00, 19:00에 --count=1 로 실행. 큐가 비면 아무것도 안 한다.

require('dotenv').config()
const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')
const { renderArticle, renderHub } = require('./template')
const { sendTelegram } = require('../../utils/notify')

const ROOT = path.join(__dirname, '..', '..')
const QUEUE = path.join(ROOT, 'content', 'story-queue')
const PUBLISHED_Q = path.join(QUEUE, '_published')
const MANIFEST = path.join(ROOT, 'content', 'story-published.json')
const STORY = path.join(ROOT, 'public', 'story')
const SITEMAP = path.join(ROOT, 'public', 'sitemap.xml')
const SITE = 'https://gluxtour.com'

const arg = k => process.argv.includes(k)
const COUNT = Number((process.argv.find(a => /^--count=/.test(a)) || '--count=1').split('=')[1]) || 1
const DRY = arg('--dry'), NO_DEPLOY = arg('--no-deploy'), HUB_ONLY = arg('--hub-only')

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })
const readManifest = () => (fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : [])

function queued() {
  if (!fs.existsSync(QUEUE)) return []
  return fs.readdirSync(QUEUE).filter(d => !d.startsWith('_'))
    .map(d => { try { return JSON.parse(fs.readFileSync(path.join(QUEUE, d, 'article.json'), 'utf8')) } catch { return null } })
    .filter(Boolean)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
}

function addToSitemap(urls) {
  let xml = fs.readFileSync(SITEMAP, 'utf8')
  const d = today()
  const add = urls.filter(u => !xml.includes(`<loc>${u}</loc>`))
    .map(u => `  <url>\n    <loc>${u}</loc>\n    <lastmod>${d}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`)
  if (!add.length) return 0
  xml = xml.replace('</urlset>', `${add.join('')}</urlset>`)
  fs.writeFileSync(SITEMAP, xml)
  return add.length
}

function writeHub(manifest) {
  fs.writeFileSync(path.join(STORY, 'index.html'), renderHub(manifest))
}

async function deployAndVerify(urls) {
  try {
    execSync('vercel --prod --yes', { cwd: ROOT, stdio: 'inherit' })
  } catch (e) { // 일시 오류로 한 번 실패한 적 있음(2026-10-18) → 1회 재시도
    console.error('vercel 배포 실패, 재시도')
    execSync('vercel --prod --yes', { cwd: ROOT, stdio: 'inherit' })
  }
  const bad = []
  for (const u of urls) {
    const r = await fetch(u, { redirect: 'follow' })
    if (r.status !== 200) bad.push(`${u} → ${r.status}`)
  }
  return bad
}

async function main() {
  let manifest = readManifest()

  if (HUB_ONLY) {
    if (DRY) return console.log(`[dry] 허브 ${manifest.length}편, 사이트맵 갱신`)
    writeHub(manifest)
    const n = addToSitemap([`${SITE}/story/`, ...manifest.map(m => `${SITE}/story/${m.slug}/`)])
    console.log(`허브 갱신, 사이트맵 +${n}`)
    if (!NO_DEPLOY) {
      const bad = await deployAndVerify([`${SITE}/story/`])
      console.log(bad.length ? `확인 실패: ${bad.join(', ')}` : '배포 확인 200')
    }
    return
  }

  const picks = queued().slice(0, COUNT)
  if (!picks.length) return console.log('큐 비어 있음 — 발행 없음')
  if (DRY) return picks.forEach(a => console.log(`[dry] 발행 예정: ${a.slug} — ${a.title}`))

  const date = today()
  const urls = []
  for (const a of picks) {
    const art = { ...a, date }
    const dir = path.join(STORY, a.slug)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'index.html'), renderArticle(art))
    const hero = path.join(QUEUE, a.slug, 'hero.jpg')
    if (a.photo && fs.existsSync(hero)) fs.copyFileSync(hero, path.join(dir, 'hero.jpg'))
    manifest = [{ slug: a.slug, title: a.title, kicker: a.kicker, date }, ...manifest.filter(m => m.slug !== a.slug)]
    fs.mkdirSync(PUBLISHED_Q, { recursive: true })
    fs.renameSync(path.join(QUEUE, a.slug), path.join(PUBLISHED_Q, a.slug))
    urls.push(`${SITE}/story/${a.slug}/`)
    console.log(`발행: ${a.slug} — ${a.title}`)
  }
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2))
  writeHub(manifest)
  addToSitemap([`${SITE}/story/`, ...urls])

  if (NO_DEPLOY) return console.log('배포 생략(--no-deploy)')
  const bad = await deployAndVerify(urls)
  const left = queued().length
  const msg = bad.length
    ? `<b>[GLUX 현장 노트] 배포 확인 실패</b>\n${bad.join('\n')}`
    : `<b>[GLUX 현장 노트] 발행</b>\n${picks.map((a, i) => `${a.title}\n${urls[i]}`).join('\n')}\n남은 초안 ${left}편`
  console.log(msg.replace(/<[^>]+>/g, ''))
  await sendTelegram(msg)
}

main().catch(e => { console.error(e); sendTelegram(`<b>[GLUX 현장 노트] 발행 오류</b>\n${e.message}`).finally(() => process.exit(1)) })
