// 지역 글 오픈: content/area-queue/<지역>/<주제>.json → /<지역>/<주제>/ + 지역 첫 화면 + 사이트맵
// 사용: node scripts/area/publish.js [--count=1 | --per-area] [--dry] [--status] [--rebuild]
//   --per-area: 지역마다 한 편씩(여섯 지역이면 하루 6편)  --rebuild: 이미 연 글과 지역 첫 화면을 다시 만든다
// 준비된 글이 없으면 아무것도 만들지 않는다. 배포는 하지 않는다(파일만 만든다).
const fs = require('fs')
const path = require('path')
const { renderArticle, renderArea } = require('./template')
const AREAS = require('./areas.json')
const TOPICS = require('./topics.json')

const DEFAULT_ROOT = path.join(__dirname, '..', '..')
const SITE = 'https://gluxtour.com'
const MIN_BODY = 800

const pathsOf = root => ({
  queue: path.join(root, 'content', 'area-queue'),
  manifest: path.join(root, 'content', 'area-published.json'),
  hubs: path.join(root, 'content', 'area-hubs'),
  out: path.join(root, 'public'),
  sitemap: path.join(root, 'public', 'sitemap.xml'),
  placeIds: path.join(root, 'data', 'place-ids.json'),
})
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })
const readJson = (f, fallback) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : fallback

// 사실 확인 자료(source)가 없거나 본문이 짧은 글은 열지 않는다
function problemOf(a) {
  const missing = ['title', 'description', 'lead', 'source', 'sections'].filter(k => !a[k] || !a[k].length)
  if (missing.length) return `빠진 항목: ${missing.join(', ')}`
  const body = a.sections.flatMap(s => [...(s.paragraphs || []), ...(s.bullets || []), s.note || '', ...(s.stops || []).flatMap(x => x.paragraphs || [])]).join('')
  return body.length < MIN_BODY ? `본문 ${body.length}자 (최소 ${MIN_BODY}자)` : ''
}

function plan(root) {
  const p = pathsOf(root)
  const manifest = readJson(p.manifest, [])
  return AREAS.flatMap(area => TOPICS.map(topic => {
    const opened = manifest.some(m => m.area === area.slug && m.topic === topic.slug)
    const file = path.join(p.queue, area.slug, `${topic.slug}.json`)
    if (opened) return { area, topic, state: 'open' }
    if (!fs.existsSync(file)) return { area, topic, state: 'empty' }
    const article = readJson(file)
    const problem = problemOf(article)
    return { area, topic, file, article, problem, state: problem ? 'invalid' : 'ready', at: fs.statSync(file).mtimeMs }
  }))
}

function addToSitemap(file, urls, date) {
  const xml = fs.readFileSync(file, 'utf8')
  const add = urls.filter(u => !xml.includes(`<loc>${u}</loc>`))
    .map(u => `  <url>\n    <loc>${u}</loc>\n    <lastmod>${date}</lastmod>\n  </url>\n`)
  if (add.length) fs.writeFileSync(file, xml.replace('</urlset>', `${add.join('')}</urlset>`))
}

function write(file, html) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, html)
}

// 지역별로 가장 먼저 준비된 글 한 편씩
function onePerArea(ready) {
  return AREAS.map(a => ready.find(x => x.area.slug === a.slug)).filter(Boolean)
}

function build(p, manifest) {
  const ids = []
  const opened = slug => manifest.filter(m => m.area === slug)
  manifest.forEach(m => {
    const area = AREAS.find(a => a.slug === m.area)
    const topic = TOPICS.find(t => t.slug === m.topic)
    const article = readJson(path.join(p.queue, m.area, `${m.topic}.json`))
    ids.push(...article.sections.flatMap(s => s.stops || []).map(s => s.id).filter(Boolean))
    const siblings = opened(m.area).filter(x => x.topic !== m.topic)
    write(path.join(p.out, m.area, m.topic, 'index.html'),
      renderArticle(area, topic, { ...article, date: m.date, modified: m.modified }, siblings, TOPICS))
  })
  AREAS.filter(a => opened(a.slug).length).forEach(a =>
    write(path.join(p.out, a.slug, 'index.html'), renderArea(a, opened(a.slug), readJson(path.join(p.hubs, `${a.slug}.json`)), TOPICS)))
  write(p.placeIds, JSON.stringify([...new Set(ids)].sort(), null, 1)) // 후기 조회를 허용할 장소
}

function publish({ root = DEFAULT_ROOT, count = 1, perArea = false, dry = false } = {}) {
  const p = pathsOf(root)
  const ready = plan(root).filter(x => x.state === 'ready').sort((a, b) => a.at - b.at)
  const picks = perArea ? onePerArea(ready) : ready.slice(0, count)
  if (dry || !picks.length) return picks

  const date = today()
  const manifest = [
    ...picks.map(({ area, topic, article }) => ({ area: area.slug, topic: topic.slug, title: article.title, date })),
    ...readJson(p.manifest, []),
  ]
  build(p, manifest)
  addToSitemap(p.sitemap, [
    ...new Set(picks.map(x => `${SITE}/${x.area.slug}/`)),
    ...picks.map(x => `${SITE}/${x.area.slug}/${x.topic.slug}/`),
  ], date)
  fs.writeFileSync(p.manifest, JSON.stringify(manifest, null, 2))
  return picks
}

function rebuild(root = DEFAULT_ROOT) {
  const p = pathsOf(root)
  const manifest = readJson(p.manifest, []).map(m => ({ ...m, title: readJson(path.join(p.queue, m.area, `${m.topic}.json`)).title }))
  build(p, manifest)
  fs.writeFileSync(p.manifest, JSON.stringify(manifest, null, 2))
  return manifest
}

function main() {
  const has = k => process.argv.includes(k)
  if (has('--status')) {
    const label = { open: '오픈', ready: '오픈 대기', invalid: '보완 필요', empty: '글 없음' }
    return plan(DEFAULT_ROOT).forEach(x => console.log(`${x.area.name} ${x.topic.label}: ${label[x.state]}${x.problem ? ` (${x.problem})` : ''}`))
  }
  const count = Number((process.argv.find(a => a.startsWith('--count=')) || '').split('=')[1]) || 1
  if (has('--rebuild')) return console.log(`다시 만듦: ${rebuild().length}편`)
  const picks = publish({ count, perArea: has('--per-area'), dry: has('--dry') })
  if (!picks.length) return console.log('오픈할 글이 없습니다.')
  picks.forEach(x => console.log(`${has('--dry') ? '[미리보기] ' : '오픈: '}/${x.area.slug}/${x.topic.slug}/ ${x.article.title}`))
}

if (require.main === module) main()
module.exports = { publish, rebuild, plan, problemOf }
