// 지역 페이지(/area/) HTML 렌더러. 글 형식과 디자인은 현장 노트(scripts/story/template.js)를 그대로 쓴다.
const { SITE, CSS, HEAD_TAGS, HEADER, FOOTER, esc, inline, koDate, renderSection } = require('../story/template')

const WISHES = { food: '맛집투어', onsen: '온천·료칸', golf: '골프', 'first-course': '관광·명소' }
const COMPANIONS = { family: '가족', parents: '부모님 효도' }

function inquiry(area, topic, label) {
  const attrs = [
    ['form', `area-${area.slug}`],
    ['package', `${area.name} ${label || '여행'} 견적`],
    ['cities', area.formCity],
    ['wishes', WISHES[topic]],
    ['companions', COMPANIONS[topic]],
    ['title', `${area.name} 여행, 저희에게 맡기세요`],
  ]
  return `<div data-inquiry${attrs.filter(([, v]) => v).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}></div>`
}

function page({ url, title, description, ld, body }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | GLUX</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}/glux_thumbnail.png">
<meta property="og:url" content="${url}">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
${HEAD_TAGS}
<style>
${CSS}
</style>
<link rel="stylesheet" href="/inquiry.css">
</head>
<body>
${HEADER}
<main>
${body}
</main>
${FOOTER}
<script src="/inquiry.js" defer></script>
<script src="/site-config.js" defer></script>
</body>
</html>
`
}

const listOf = items => `<ul class="list">
${items.map(i => `<li><a href="${esc(i.href)}">${esc(i.title)}</a><small>${esc(i.sub)}</small></li>`).join('\n')}
</ul>`

function renderArticle(area, topic, a) {
  const url = `${SITE}/area/${area.slug}/${topic.slug}/`
  const facts = (a.facts || []).length
    ? `<div class="facts">\n${a.facts.map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('\n')}\n</div>` : ''
  const ld = {
    '@context': 'https://schema.org', '@type': 'Article',
    headline: a.title, datePublished: a.date, dateModified: a.date,
    author: { '@type': 'Organization', name: 'GLUX Tour' },
    publisher: { '@type': 'Organization', name: 'GLUX Tour', url: `${SITE}/` },
    image: `${SITE}/glux_thumbnail.png`, mainEntityOfPage: url,
  }
  return page({
    url, title: a.title, description: a.description, ld,
    body: `<article>
<div class="kicker"><a href="/area/${area.slug}/">${esc(area.name)}</a> · ${esc(topic.label)}</div>
<h1>${esc(a.title)}</h1>
<div class="meta">${koDate(a.date)}</div>
<p class="lead">${inline(a.lead)}</p>
${facts}
${a.sections.map(renderSection).join('\n\n')}
</article>
${inquiry(area, topic.slug, topic.label)}`,
  })
}

// 열린 글만 보여준다. 준비 중인 주제는 목록에도 나오지 않는다.
function renderArea(area, opened) {
  const items = opened.map(o => ({
    href: `/area/${area.slug}/${o.topic}/`, title: o.title,
    sub: `${area.topics.find(t => t.slug === o.topic).label} · ${koDate(o.date)}`,
  }))
  return page({
    url: `${SITE}/area/${area.slug}/`, title: `${area.name} 여행`,
    description: `${area.name} 여행 일정과 준비. 항공·호텔·차량·한국어 가이드까지 맡기는 맞춤 견적.`,
    body: `<div class="kicker">지역</div>
<h1>${esc(area.name)} 여행</h1>
${listOf(items)}
${inquiry(area)}`,
  })
}

function renderHub(areas) {
  return page({
    url: `${SITE}/area/`, title: '지역별 일본 여행', description: 'GLUX가 준비하는 지역별 일본 여행 안내.',
    body: `<h1>지역별 일본 여행</h1>
${listOf(areas.map(a => ({ href: `/area/${a.slug}/`, title: `${a.name} 여행`, sub: `글 ${a.count}편` })))}`,
  })
}

module.exports = { renderArticle, renderArea, renderHub }
