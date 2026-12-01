// 현장 노트(/story/) 글 HTML 렌더러 — article.json → index.html
// 본문은 구조화된 JSON만 받아 전부 이스케이프해서 찍는다(모델이 HTML을 직접 쓰지 않음)

const SITE = 'https://gluxtour.com'

const CTA = {
  parents: { href: '/private/parents/', label: '부모님 여행 견적 보기', h: '부모님 여행 일정, 같이 짜 드립니다' },
  family: { href: '/private/family/', label: '가족여행 견적 보기', h: '가족여행 일정, 같이 짜 드립니다' },
  golf: { href: '/private/golf/', label: '골프 여행 견적 보기', h: '골프 일정, 같이 짜 드립니다' },
  private: { href: '/private/', label: '맞춤 여행 견적 보기', h: '이런 일정, 같이 짜 드립니다' },
}

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// **굵게** 만 허용
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')

const CSS = `*{margin:0;padding:0;box-sizing:border-box}
:root{--ink:#141720;--sub:#4a4f5c;--line:#e6e2d8;--bg:#f6f4ef;--dark:#12131d;--gold:#b98a3e;--gold-d:#8a6427}
body{font-family:'Pretendard',-apple-system,sans-serif;color:var(--ink);background:var(--bg);font-size:16.5px;line-height:1.85;word-break:keep-all;-webkit-font-smoothing:antialiased;font-variant-numeric:lining-nums}
a{color:var(--gold-d)}
.top{background:var(--dark)}
.top .in{max-width:760px;margin:0 auto;padding:0 22px;height:56px;display:flex;align-items:center;justify-content:space-between}
.logo{color:#fff;font-weight:700;font-size:19px;letter-spacing:4px;text-decoration:none}.logo span{color:var(--gold)}
.top nav a{color:rgba(255,255,255,.75);font-size:13px;text-decoration:none;margin-left:16px}
main{max-width:720px;margin:0 auto;padding:44px 22px 64px}
.kicker{font-size:13.5px;font-weight:700;color:var(--gold-d)}
h1{font-size:clamp(25px,5.6vw,33px);font-weight:800;line-height:1.35;margin:8px 0 14px;text-wrap:balance}
.meta{font-size:14px;color:var(--sub);padding-bottom:22px;border-bottom:1px solid var(--line);margin-bottom:28px}
.hero{margin:0 0 26px}.hero img{width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;border-radius:12px;display:block;background:#e9e5db}
.hero figcaption{font-size:12px;color:var(--sub);margin-top:6px}.hero figcaption a{color:var(--sub)}
.lead{font-size:17px;max-width:620px}
h2{font-size:21px;font-weight:800;line-height:1.4;margin:46px 0 12px;text-wrap:balance}
h3{font-size:17.5px;font-weight:700;margin:26px 0 8px}
p{margin-bottom:12px}
ul{padding-left:20px;margin-bottom:12px}li{margin-bottom:6px}
.facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:12px;overflow:hidden;margin:22px 0 8px}
.facts div{background:#fff;padding:14px 16px}
.facts b{display:block;font-size:13px;color:var(--sub);font-weight:600}
.facts span{font-size:16px;font-weight:700}
.wide{overflow-x:auto;margin:10px 0 6px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);font-size:15px}
th,td{padding:10px 12px;border-top:1px solid var(--line);text-align:left;vertical-align:top}
th{background:#faf8f3;font-weight:700;font-size:13.5px;color:var(--sub);white-space:nowrap}
.note{border-left:3px solid var(--gold);padding:4px 0 4px 14px;margin:14px 0;color:var(--sub);font-size:15.5px}
.cta{margin-top:48px;padding:28px 24px;background:var(--dark);border-radius:14px;color:#fff}
.cta h2{margin:0 0 8px;color:#fff;font-size:20px}
.cta p{color:rgba(255,255,255,.8);font-size:15px}
.btns{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.btn{display:inline-block;padding:12px 20px;border-radius:10px;font-weight:700;font-size:15px;text-decoration:none}
.btn-p{background:var(--gold);color:#fff}.btn-s{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.35)}
.list{list-style:none;padding:0}.list li{border-top:1px solid var(--line);padding:18px 0;margin:0}
.list a{font-size:18px;font-weight:700;color:var(--ink);text-decoration:none}.list small{display:block;color:var(--sub);font-size:13.5px;margin-top:2px}
footer{border-top:1px solid var(--line);padding:26px 22px;text-align:center;font-size:13px;color:var(--sub)}
footer a{color:var(--sub);margin:0 6px}
@media (max-width:480px){.facts{grid-template-columns:1fr}.top nav a{margin-left:10px}}`

const HEAD_TAGS = `<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6969943039321705" crossorigin="anonymous"></script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-480GXTHM5Q"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-480GXTHM5Q')</script>`

const HEADER = `<header class="top"><div class="in"><a class="logo" href="/"><span>G</span>LUX</a><nav><a href="/story/">현장 노트</a><a href="/contact/">문의</a></nav></div></header>`
const FOOTER = `<footer>© GLUX Tour<br><a href="/about/">회사소개</a>·<a href="/privacy/">개인정보처리방침</a>·<a href="/contact/">문의</a></footer>`

function koDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return `${y}년 ${m}월 ${d}일`
}

function renderSection(s) {
  const out = []
  if (s.h2) out.push(`<h2>${inline(s.h2)}</h2>`)
  if (s.h3) out.push(`<h3>${inline(s.h3)}</h3>`)
  for (const p of s.paragraphs || []) out.push(`<p>${inline(p)}</p>`)
  if ((s.bullets || []).length) out.push(`<ul>${s.bullets.map(b => `<li>${inline(b)}</li>`).join('')}</ul>`)
  if (s.table && (s.table.rows || []).length) {
    const head = (s.table.head || []).map(h => `<th>${inline(h)}</th>`).join('')
    const rows = s.table.rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('\n')
    out.push(`<div class="wide"><table>\n${head ? `<tr>${head}</tr>\n` : ''}${rows}\n</table></div>`)
  }
  if (s.note) out.push(`<p class="note">${inline(s.note)}</p>`)
  return out.join('\n')
}

function renderArticle(a) {
  const url = `${SITE}/story/${a.slug}/`
  const cta = CTA[a.cta] || CTA.private
  const img = a.photo ? `${url}${a.photo.file}` : `${SITE}/glux_thumbnail.png`
  const ld = {
    '@context': 'https://schema.org', '@type': 'Article',
    headline: a.title, datePublished: a.date, dateModified: a.date,
    author: { '@type': 'Organization', name: 'GLUX 현지 가이드팀' },
    publisher: { '@type': 'Organization', name: 'GLUX Tour', url: `${SITE}/` },
    image: img, mainEntityOfPage: url,
  }
  const hero = a.photo ? `<figure class="hero"><img src="${esc(a.photo.file)}" alt="${esc(a.photo.alt)}" width="1200" height="800">
<figcaption>사진: ${esc(a.photo.place)} · <a href="${esc(a.photo.sourceUrl)}" target="_blank" rel="noopener">${esc(a.photo.author)}</a>, ${esc(a.photo.license)} (Wikimedia Commons)</figcaption></figure>` : ''
  const facts = (a.facts || []).length
    ? `<div class="facts">\n${a.facts.map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('\n')}\n</div>` : ''

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(a.title)} | GLUX</title>
<meta name="description" content="${esc(a.description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(a.title)}">
<meta property="og:description" content="${esc(a.description)}">
<meta property="og:image" content="${img}">
<meta property="og:url" content="${url}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
${HEAD_TAGS}
<style>
${CSS}
</style>
</head>
<body>
${HEADER}
<main>
<article>
<div class="kicker">${esc(a.kicker)}</div>
<h1>${esc(a.title)}</h1>
<div class="meta">글 GLUX 현지 가이드 · ${koDate(a.date)}</div>
${hero}
<p class="lead">${inline(a.lead)}</p>
${facts}
${(a.sections || []).map(renderSection).join('\n\n')}
</article>

<section class="cta">
<h2>${esc(cta.h)}</h2>
<p>인원, 날짜, 가고 싶은 곳만 알려주시면 날짜별 일정으로 만들어 드립니다. 상담과 견적은 무료입니다.</p>
<div class="btns">
<a class="btn btn-p" href="${cta.href}" onclick="if(window.gtag)gtag('event','cta_click',{from:'story'})">${cta.label}</a>

</div>
</section>
</main>
${FOOTER}
<script src="/site-config.js" defer></script>
</body>
</html>
`
}

function renderHub(items) {
  const list = items.map(i => `<li><a href="/story/${esc(i.slug)}/">${esc(i.title)}</a><small>${esc(i.kicker)} · ${koDate(i.date)}</small></li>`).join('\n')
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>GLUX 현장 노트 | 간사이 현지 가이드가 직접 쓴 여행 기록</title>
<meta name="description" content="GLUX 현지 가이드가 실제로 진행한 일정, 현장에서 본 계절 상황, 다녀온 식당과 바뀐 요금을 기록합니다.">
<link rel="canonical" href="${SITE}/story/">
${HEAD_TAGS}
<style>
${CSS}
</style>
</head>
<body>
${HEADER}
<main>
<div class="kicker">현장 노트</div>
<h1>간사이 현지 가이드가 직접 쓴 여행 기록</h1>
<p class="lead">실제로 진행한 일정, 현장에서 본 계절 상황, 다녀온 식당과 바뀐 요금을 기록합니다.</p>
<ul class="list">
${list}
</ul>
</main>
${FOOTER}
<script src="/site-config.js" defer></script>
</body>
</html>
`
}

module.exports = { renderArticle, renderHub, SITE, CSS, HEAD_TAGS, HEADER, FOOTER, esc, inline, koDate, renderSection }
