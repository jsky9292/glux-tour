// 지역 글 하나씩 오픈: content/area-queue/<지역>/<주제>.json → /area/<지역>/<주제>/ + 지역 페이지 + 허브 + 사이트맵
// 사용: node scripts/area/publish.js [--count=1] [--dry] [--status]
// 준비된 글이 없으면 아무것도 만들지 않는다. 배포는 하지 않는다(파일만 만든다).
const fs = require('fs')
const path = require('path')
const { renderArticle, renderArea, renderHub } = require('./template')
const AREAS = require('./areas.json')

const DEFAULT_ROOT = path.join(__dirname, '..', '..')
const SITE = 'https://gluxtour.com'
const MIN_BODY = 800

const pathsOf = root => ({
  queue: path.join(root, 'content', 'area-queue'),
  manifest: path.join(root, 'content', 'area-published.json'),
  out: path.join(root, 'public', 'area'),
  sitemap: path.join(root, 'public', 'sitemap.xml'),
})
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })
const readJson = (f, fallback) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : fallback

// 사실 확인 자료(source)가 없거나 본문이 짧은 글은 열지 않는다
function problemOf(a) {
  const missing = ['title', 'description', 'lead', 'source', 'sections'].filter(k => !a[k] || !a[k].length)
  if (missing.length) return `빠진 항목: ${missing.join(', ')}`
  const body = a.sections.flatMap(s => [...(s.paragraphs || []), ...(s.bullets || []), s.note || '']).join('')
  return body.length < MIN_BODY ? `본문 ${body.length}자 (최소 ${MIN_BODY}자)` : ''
}

function plan(root) {
  const p = pathsOf(root)
  const manifest = readJson(p.manifest, [])
  return AREAS.flatMap(area => area.topics.map(topic => {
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

function publish({ root = DEFAULT_ROOT, count = 1, dry = false } = {}) {
  const p = pathsOf(root)
  const picks = plan(root).filter(x => x.state === 'ready').sort((a, b) => a.at - b.at).slice(0, count)
  if (dry || !picks.length) return picks

  const date = today()
  picks.forEach(({ area, topic, article }) =>
    write(path.join(p.out, area.slug, topic.slug, 'index.html'), renderArticle(area, topic, { ...article, date })))
  const manifest = [
    ...picks.map(({ area, topic, article }) => ({ area: area.slug, topic: topic.slug, title: article.title, date })),
    ...readJson(p.manifest, []),
  ]
  const openAreas = AREAS.map(a => ({ ...a, opened: manifest.filter(m => m.area === a.slug) })).filter(a => a.opened.length)
  openAreas.forEach(a => write(path.join(p.out, a.slug, 'index.html'), renderArea(a, a.opened)))
  write(path.join(p.out, 'index.html'), renderHub(openAreas.map(a => ({ ...a, count: a.opened.length }))))
  addToSitemap(p.sitemap, [
    `${SITE}/area/`,
    ...openAreas.map(a => `${SITE}/area/${a.slug}/`),
    ...picks.map(x => `${SITE}/area/${x.area.slug}/${x.topic.slug}/`),
  ], date)
  fs.writeFileSync(p.manifest, JSON.stringify(manifest, null, 2))
  return picks
}

function main() {
  const has = k => process.argv.includes(k)
  if (has('--status')) {
    const label = { open: '오픈', ready: '오픈 대기', invalid: '보완 필요', empty: '글 없음' }
    return plan(DEFAULT_ROOT).forEach(x => console.log(`${x.area.name} ${x.topic.label}: ${label[x.state]}${x.problem ? ` (${x.problem})` : ''}`))
  }
  const count = Number((process.argv.find(a => a.startsWith('--count=')) || '').split('=')[1]) || 1
  const picks = publish({ count, dry: has('--dry') })
  if (!picks.length) return console.log('오픈할 글이 없습니다.')
  picks.forEach(x => console.log(`${has('--dry') ? '[미리보기] ' : '오픈: '}/area/${x.area.slug}/${x.topic.slug}/ ${x.article.title}`))
}

if (require.main === module) main()
module.exports = { publish, plan, problemOf }
