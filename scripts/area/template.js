// 지역 페이지(/fukuoka/ 등) HTML 렌더러. 글 형식과 디자인은 현장 노트(scripts/story/template.js)를 이어 쓴다.
const { SITE, CSS, HEAD_TAGS, FOOTER, esc, inline, koDate, renderSection } = require('../story/template')
const AREAS = require('./areas.json')

const WISHES = { food: '맛집투어', onsen: '온천·료칸', golf: '골프', spots: '관광·명소', 'first-course': '관광·명소', shopping: '쇼핑·USJ' }
const COMPANIONS = { family: '가족', parents: '부모님 효도' }

const AREA_CSS = `
.regions{background:#fff;border-bottom:1px solid var(--line);overflow-x:auto}
.regions div{display:flex;gap:22px;max-width:720px;margin:0 auto;padding:0 22px}
.regions a{flex:none;padding:12px 0;font-size:14.5px;color:var(--sub);text-decoration:none;white-space:nowrap}
.regions a[aria-current]{color:var(--ink);font-weight:700;box-shadow:inset 0 -2px var(--gold)}
.crumb{font-size:13.5px;color:var(--sub)}.crumb a{color:var(--sub)}
.stop{padding-top:30px;margin-top:30px;border-top:1px solid var(--line)}
.stop h3{font-size:19px;font-weight:800;margin:0 0 2px;line-height:1.4}
.stop .ja{font-size:13.5px;color:var(--sub);margin-bottom:12px}
.stop figure{margin:0 0 14px}.stop img{width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;border-radius:10px;display:block;background:#e9e5db}
.stop figcaption{font-size:12px;color:var(--sub);margin-top:6px}.stop figcaption a{color:var(--sub)}
.stop dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 16px;margin:12px 0 10px;font-size:15px}
.stop dt{color:var(--sub)}.stop dd{margin:0}
.stop .map{font-size:14.5px;font-weight:700}
.guides{columns:2;list-style:none;padding:0}.guides li{margin:0 0 10px;break-inside:avoid}
.place{border-top:1px solid var(--line);padding:14px 0}.place b{font-size:17px}.place a{font-size:14px;margin-left:6px}.place p{margin:2px 0 0;font-size:15.5px;color:var(--sub)}
.src{margin-top:40px;font-size:13.5px;color:var(--sub)}
.pmap{margin:24px 0 8px}.pm{overflow-x:auto;border:1px solid var(--line)}.pm img{display:block;width:100%;height:auto}.pmap figcaption{font-size:13px;color:var(--sub);margin-top:6px}.route{font-size:15px;font-weight:700}
.when{font-size:15px;color:var(--sub);margin:2px 0 8px}
.gr{margin-top:14px;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.gr summary{padding:13px 0;font-size:15.5px;font-weight:700;cursor:pointer}
.gr-body{padding-bottom:14px;font-size:15px}.gr-top{margin:0 0 12px}.gr-g{white-space:nowrap}
.gr-photos{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:6px}.gr-photos figure{min-width:0}.gr-photos img{aspect-ratio:4/3;border-radius:6px}
.gr-one{border-top:1px solid var(--line);padding:14px 0}.gr-by{display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;font-size:13.5px;color:var(--sub)}
.gr-by img{width:28px;height:28px;border-radius:50%}.gr-name{font-weight:700;color:var(--ink)}
.gr-text{margin:6px 0 0;white-space:pre-line;overflow-wrap:anywhere;line-height:1.75}.gr-cut{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
.gr-more{border:0;background:none;padding:8px 0;font:inherit;font-size:14px;color:var(--gold-d);text-decoration:underline;cursor:pointer}
.gr-end{border-top:1px solid var(--line);padding-top:12px;margin:0;font-size:14px;color:var(--sub)}
@media(max-width:600px){.pm img{width:720px;max-width:none}}
@media(max-width:480px){.guides{columns:1}}`

const HEADER = '<header class="top"><div class="in"><a class="logo" href="/"><span>G</span>LUX</a><nav><a href="/#dest">지역</a><a href="#form">견적 신청</a></nav></div></header>'

const regionNav = current => '<nav class="regions" aria-label="지역"><div>' + AREAS.map(a =>
  `<a href="/${a.slug}/"${a.slug === current ? ' aria-current="page"' : ''}>${esc(a.name)}</a>`).join('') + '</div></nav>'

const mapUrl = (name, id) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}` + (id ? `&query_place_id=${encodeURIComponent(id)}` : '')

function inquiry(area, topic) {
  const attrs = [
    ['form', `area-${area.slug}`],
    ['package', `${area.name} ${topic ? topic.label : '여행'} 견적`],
    ['cities', area.formCity],
    ['wishes', topic && WISHES[topic.slug]],
    ['companions', topic && COMPANIONS[topic.slug]],
    ['title', `${area.name} 여행, 저희에게 맡기세요`],
  ]
  return '<div id="form" data-inquiry' + attrs.filter(([, v]) => v).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('') + '></div>'
}

function photo(p, cls, eager) {
  if (!p) return ''
  return `<figure${cls ? ` class="${cls}"` : ''}><img src="${esc(p.src)}" alt="${esc(p.alt)}" width="1200" height="800"${eager ? '' : ' loading="lazy"'}>
<figcaption>${esc(p.alt)} · <a href="${esc(p.source)}" target="_blank" rel="noopener">${esc(p.author)}</a>, ${esc(p.license)} (Wikimedia Commons)</figcaption></figure>`
}

// AI로 만든 그림은 반드시 그렇게 적는다
function scene(p) {
  if (!p) return ''
  return `<figure class="hero"><img src="${esc(p.src)}" alt="${esc(p.alt)}" width="1400" height="939" loading="lazy"><figcaption>${esc(p.alt)} · 분위기를 보여드리려고 AI로 만든 이미지입니다</figcaption></figure>`
}

function picMap(p) {
  if (!p) return ''
  return `<figure class="pmap"><div class="pm"><a href="${esc(p.src)}" target="_blank" rel="noopener"><img src="${esc(p.src)}" alt="${esc(p.alt)}" width="1600" height="1073"></a></div>
<figcaption>AI로 그린 그림지도입니다. 거리와 방향은 실제와 다르니 길은 구글 지도로 확인하세요. 옆으로 밀거나 누르면 전체가 보입니다.</figcaption></figure>`
}

// 구역의 장소를 순서대로 잇는 구글 지도 길찾기 링크
function routeLink(stops) {
  const list = (stops || []).filter(s => s.ja && s.id)
  if (list.length < 2) return ''
  const q = new URLSearchParams({ api: '1', origin: list[0].ja, origin_place_id: list[0].id, destination: list[list.length - 1].ja, destination_place_id: list[list.length - 1].id })
  const mid = list.slice(1, -1)
  if (mid.length) {
    q.set('waypoints', mid.map(s => s.ja).join('|'))
    q.set('waypoint_place_ids', mid.map(s => s.id).join('|'))
  }
  return `<p class="route"><a href="${esc(`https://www.google.com/maps/dir/?${q}`)}" target="_blank" rel="noopener">이 순서대로 구글 지도 열기</a></p>`
}

const ldScript = items => items.map(x =>
  '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', ...x }).replace(/</g, '\\u003c') + '</script>').join('\n')

const breadcrumb = parts => ({
  '@type': 'BreadcrumbList',
  itemListElement: parts.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
})

function page({ url, title, description, image, ld, body, area }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | GLUX</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}${esc(image || '/glux_thumbnail.png')}">
<meta property="og:url" content="${url}">
${ldScript(ld)}
${HEAD_TAGS}
<style>
${CSS}${AREA_CSS}
</style>
<link rel="stylesheet" href="/inquiry.css">
</head>
<body>
${HEADER}
${regionNav(area.slug)}
<main>
${body}
</main>
${FOOTER}
<script src="/inquiry.js" defer></script>
<script src="/place-reviews.js" defer></script>
<script src="/site-config.js" defer></script>
</body>
</html>
`
}

// 후기는 저장하지 않고 펼칠 때 /api/place-reviews 에서 바로 가져온다
const reviewsOf = id => id ? `<details class="gr" data-place="${esc(id)}"><summary>구글 방문자 사진과 후기</summary><div class="gr-body"></div></details>` : ''

function renderStop(s) {
  const info = (s.info || []).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${inline(v)}</dd>`).join('')
  return `<div class="stop">
<h3>${esc(s.name)}</h3>
${s.ja ? `<div class="ja" lang="ja">${esc(s.ja)}</div>` : ''}
${photo(s.photo)}
${(s.paragraphs || []).map(p => `<p>${inline(p)}</p>`).join('\n')}
${s.when ? `<p class="when">${inline(s.when)}</p>` : ''}
${info ? `<dl>${info}</dl>` : ''}
${s.ja ? `<a class="map" href="${esc(mapUrl(s.ja, s.id))}" target="_blank" rel="noopener">구글 지도에서 위치 보기</a>` : ''}
${reviewsOf(s.id)}
</div>`
}

const renderBlock = s => renderSection(s) + routeLink(s.stops) + (s.stops || []).map(renderStop).join('\n')

const openedList = (area, opened, topics) => '<ul class="list">\n' + opened.map(o => {
  const topic = topics.find(t => t.slug === o.topic)
  return `<li><a href="/${area.slug}/${o.topic}/">${esc(o.title)}</a><small>${esc(topic ? topic.label : '')} · ${koDate(o.date)}</small></li>`
}).join('\n') + '\n</ul>'

// siblings: 같은 지역에서 이미 열린 다른 글
function renderArticle(area, topic, a, siblings, topics) {
  const url = `${SITE}/${area.slug}/${topic.slug}/`
  const image = a.photo ? a.photo.src : ''
  const facts = (a.facts || []).length
    ? '<div class="facts">\n' + a.facts.map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('\n') + '\n</div>' : ''
  const more = siblings.length ? `<h2>${esc(area.name)} 글 더 보기</h2>\n` + openedList(area, siblings, topics) : ''
  return page({
    url, area, image, title: a.title, description: a.description,
    ld: [{
      '@type': 'Article', headline: a.title, description: a.description, datePublished: a.date, dateModified: a.modified || a.date,
      author: { '@type': 'Organization', name: 'GLUX Tour' },
      publisher: { '@type': 'Organization', name: 'GLUX Tour', url: `${SITE}/` },
      image: SITE + (image || '/glux_thumbnail.png'), mainEntityOfPage: url,
    }, breadcrumb([['홈', `${SITE}/`], [area.name, `${SITE}/${area.slug}/`], [a.title, url]])],
    body: `<article>
<div class="crumb"><a href="/">홈</a> › <a href="/${area.slug}/">${esc(area.name)}</a> › ${esc(topic.label)}</div>
<h1>${esc(a.title)}</h1>
<div class="meta">${koDate(a.date)}</div>
${photo(a.photo, 'hero', true)}
<p class="lead">${inline(a.lead)}</p>
${picMap(a.map)}
${facts}
${a.sections.map(renderBlock).join('\n\n')}
<p class="src">확인한 자료: ${esc(a.source)}</p>
</article>
${more}
${inquiry(area, topic)}`,
  })
}

const placeLine = p => `<div class="place"><b>${esc(p.name)}</b><a href="${esc(mapUrl(p.ja || p.name, p.id))}" target="_blank" rel="noopener">지도</a><p>${inline(p.line)}</p></div>`
const district = d => `<h2>${esc(d.name)}</h2>
${d.lead ? `<p>${inline(d.lead)}</p>` : ''}
${d.places.map(placeLine).join('\n')}`

// 지역 첫 화면. hub(content/area-hubs/<지역>.json)가 이야기와 구역별 명소를, opened가 열린 글 목록을 채운다.
function renderArea(area, opened, hub, topics) {
  const url = `${SITE}/${area.slug}/`
  const h = hub || {}
  const title = h.title || `${area.name} 여행`
  const guides = (area.guides || []).length
    ? '<h2>주제별 안내</h2>\n<ul class="guides">' + area.guides.map(([t, u]) => `<li><a href="${esc(u)}">${esc(t)}</a></li>`).join('') + '</ul>' : ''
  return page({
    url, area, title, image: h.photo && h.photo.src,
    description: h.description || `${area.name} 여행 일정과 준비. 항공·호텔·차량·한국어 가이드까지 맡기는 맞춤 견적.`,
    ld: [breadcrumb([['홈', `${SITE}/`], [area.name, url]])],
    body: `<div class="crumb"><a href="/">홈</a> › ${esc(area.name)}</div>
<h1>${esc(h.h1 || `${area.name} 여행`)}</h1>
${photo(h.photo, 'hero', true)}
${(h.story || []).map(p => `<p class="lead">${inline(p)}</p>`).join('\n')}
${scene(h.scene)}
${opened.length ? `<h2>${esc(area.name)}에서 읽을 글</h2>\n` + openedList(area, opened, topics) : ''}
${(h.districts || []).map(district).join('\n\n')}
${guides}
${inquiry(area)}`,
  })
}

module.exports = { renderArticle, renderArea }
