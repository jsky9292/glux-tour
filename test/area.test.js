// 실행: node --test test/area.test.js (임시 폴더에서만 쓰고 실제 사이트 파일은 건드리지 않는다)
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { publish, plan } = require('../scripts/area/publish')

const article = {
  title: '<테스트> 일정', description: '설명', lead: '첫 문단', source: '현장 메모',
  sections: [{ h2: '소제목', paragraphs: ['가'.repeat(900)] }],
}
function site() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'area-'))
  fs.mkdirSync(path.join(root, 'public'))
  fs.mkdirSync(path.join(root, 'content'))
  fs.writeFileSync(path.join(root, 'public', 'sitemap.xml'), '<urlset></urlset>')
  return root
}
function queue(root, area, topic, data) {
  const dir = path.join(root, 'content', 'area-queue', area)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, `${topic}.json`), JSON.stringify(data))
}
const read = (root, f) => fs.readFileSync(path.join(root, 'public', f), 'utf8')

test('준비된 글이 없으면 지역 페이지를 만들지 않는다', () => {
  const root = site()
  assert.equal(publish({ root }).length, 0)
  assert.ok(!fs.existsSync(path.join(root, 'public', 'fukuoka')))
})

test('한 번에 한 편만 열리고 열린 지역만 사이트맵에 나온다', () => {
  const root = site()
  queue(root, 'fukuoka', 'food', article)
  queue(root, 'tokyo', 'golf', article)
  const [first] = publish({ root })
  const other = first.area.slug === 'fukuoka' ? 'tokyo' : 'fukuoka'
  assert.ok(read(root, `${first.area.slug}/index.html`).includes(`/${first.area.slug}/${first.topic.slug}/`))
  assert.ok(!fs.existsSync(path.join(root, 'public', other)))
  assert.ok(!read(root, 'sitemap.xml').includes(other))
  const html = read(root, `${first.area.slug}/${first.topic.slug}/index.html`)
  assert.ok(html.includes('&lt;테스트&gt;') && html.includes(`data-cities="${first.area.formCity}"`))
  assert.ok(html.includes('BreadcrumbList') && html.includes(`<link rel="canonical" href="https://gluxtour.com/${first.area.slug}/${first.topic.slug}/">`))
  publish({ root })
  assert.ok(read(root, 'sitemap.xml').includes(other))
  assert.equal(publish({ root }).length, 0)
})

test('자료 출처가 없거나 짧은 글은 열리지 않는다', () => {
  const root = site()
  queue(root, 'tokyo', 'food', { ...article, source: '' })
  queue(root, 'tokyo', 'golf', { ...article, sections: [{ paragraphs: ['짧음'] }] })
  assert.equal(publish({ root }).length, 0)
  assert.equal(plan(root).filter(x => x.state === 'invalid').length, 2)
})

test('미리보기는 파일을 만들지 않는다', () => {
  const root = site()
  queue(root, 'hokkaido', 'golf', article)
  assert.equal(publish({ root, dry: true }).length, 1)
  assert.ok(!fs.existsSync(path.join(root, 'public', 'hokkaido')))
})

test('지역마다 한 편씩 열고 같은 지역 글끼리 서로 연결한다', () => {
  const root = site()
  queue(root, 'fukuoka', 'food', article)
  queue(root, 'fukuoka', 'spots', { ...article, title: '둘째 글' })
  queue(root, 'nagoya', 'spots', article)
  const day1 = publish({ root, perArea: true })
  assert.deepEqual(day1.map(x => x.area.slug), ['fukuoka', 'nagoya'])
  const day2 = publish({ root, perArea: true })
  assert.deepEqual(day2.map(x => x.area.slug), ['fukuoka'])
  const [a, b] = [day1[0].topic.slug, day2[0].topic.slug]
  assert.ok(read(root, `fukuoka/${a}/index.html`).includes(`/fukuoka/${b}/`))
  assert.ok(read(root, `fukuoka/${b}/index.html`).includes(`/fukuoka/${a}/`))
})
