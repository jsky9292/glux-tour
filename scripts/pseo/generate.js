/**
 * GLUX pSEO 랜딩페이지 생성기 (v2 - 풍성한 버전)
 * 데이터(PAGES) → public/tour/{slug}/index.html 생성
 * 구성: 히어로(실사진) + 소개 + 하이라이트 + 사진갤러리 + 포함사항 + 추천일정 + 고객후기 + FAQ + 신청폼
 * 실행: node scripts/pseo/generate.js
 */
const fs = require('fs')
const path = require('path')

const OUT_ROOT = path.join(__dirname, '..', '..', 'public', 'tour')

const INCLUDED = ['전용차량 공항 픽업 · 송영', '한국어 가능 현지 코디 · 가이드', '100% 맞춤 일정 설계', '숙소 · 맛집 예약 대행', '여행 중 실시간 카톡 지원']

const STYLE = `*{margin:0;padding:0;box-sizing:border-box;font-variant-numeric:lining-nums}
:root{--ink:#0c0d12;--char:#141720;--sub:#3a3d4a;--mist:#6b7079;--line:#eceae4;--paper:#f7f5f1;--white:#fff;--gold:#b98a3e;--goldd:#8a6427;--gold-b:#e0bd6e;--sans:'Pretendard','Pretendard Variable',-apple-system,sans-serif}
body{font-family:var(--sans);color:var(--char);background:var(--white);font-size:17px;line-height:1.7;-webkit-font-smoothing:antialiased;word-break:keep-all}
a{color:inherit;text-decoration:none}
.wrap{max-width:920px;margin:0 auto;padding:0 20px}
.logo{font-weight:800;font-size:19px;letter-spacing:3px;color:var(--white)}.logo span{color:var(--gold-b)}
.top{position:sticky;top:0;z-index:50;background:rgba(12,13,18,.94);backdrop-filter:blur(8px)}
.top .wrap{display:flex;align-items:center;justify-content:space-between;height:56px}
.top a.home{color:rgba(255,255,255,.72);font-size:12.5px}
.hero{color:var(--white);padding:78px 0 66px;position:relative;overflow:hidden}
.hero .wrap{position:relative}
.crumb{font-size:12px;color:rgba(255,255,255,.75);letter-spacing:.5px;margin-bottom:18px}
.crumb a{color:var(--gold-b)}
.tag{display:inline-block;font-size:12px;letter-spacing:.4px;color:var(--gold-b);border:1px solid rgba(224,189,110,.5);border-radius:20px;padding:6px 14px;margin-bottom:20px}
h1{font-weight:800;font-size:clamp(28px,6vw,46px);line-height:1.24;margin-bottom:18px;letter-spacing:-.5px;text-shadow:0 2px 16px rgba(0,0,0,.4)}
h1 b{font-weight:800;color:var(--gold-b)}
.lead{font-size:clamp(15px,2.2vw,18px);color:rgba(255,255,255,.9);max-width:640px;font-weight:400;line-height:1.75}
.hero-cta{display:flex;gap:12px;flex-wrap:wrap;margin-top:32px}
.btn{display:inline-flex;align-items:center;gap:8px;padding:15px 26px;border-radius:12px;font-size:14.5px;font-weight:700;cursor:pointer;transition:transform .15s}
.btn:active{transform:scale(.98)}
.btn-gold{background:linear-gradient(135deg,#e0bd6e,#b98a3e);color:#231a08;box-shadow:0 5px 14px rgba(0,0,0,.25)}
.btn-line{border:1px solid rgba(255,255,255,.45);color:var(--white)}
.trust{display:flex;gap:20px;flex-wrap:wrap;margin-top:30px;font-size:13.5px;color:rgba(255,255,255,.8)}
.trust span::before{content:'✓ ';color:var(--gold-b)}
section.blk{padding:52px 0;border-bottom:1px solid var(--line)}
.sov{display:none}
h2{font-weight:800;font-size:clamp(23px,4vw,32px);color:var(--char);margin-bottom:20px;line-height:1.34;letter-spacing:-.4px}
p.body{font-size:16.5px;color:var(--sub);margin-bottom:14px;line-height:1.85;max-width:600px}
p.body b{color:var(--char);font-weight:700}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin-top:24px}
.card{background:var(--white);border:1px solid var(--line);border-radius:16px;padding:22px}
.card h3{font-size:18px;font-weight:800;color:var(--char);margin-bottom:8px}
.card p{font-size:15px;color:var(--sub);line-height:1.7}
.card .pin{font-size:12px;color:var(--goldd);font-weight:800;letter-spacing:1px;margin-bottom:10px}
ul.pl{list-style:none;margin-top:16px;max-width:600px}
ul.pl li{padding:12px 0 12px 24px;position:relative;font-size:16px;color:var(--sub);border-bottom:1px solid var(--line)}
ul.pl li::before{content:'';position:absolute;left:3px;top:20px;width:6px;height:6px;border-radius:50%;background:var(--gold)}
.gal{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:22px}
.gi{padding-top:70%;background-size:cover;background-position:center;border-radius:12px;background-color:#e9e7e2}
.gal-note{font-size:12px;color:var(--mist);margin-top:12px}
.inc{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-top:20px}
.inc div{background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:14px 16px;font-size:15px;color:var(--sub)}
.inc div::before{content:'✓ ';color:var(--goldd);font-weight:800}
.itin-wrap{overflow-x:auto;margin-top:10px;-webkit-overflow-scrolling:touch}
.itin{width:100%;border-collapse:collapse;font-size:14.5px;min-width:560px}
.itin th{background:#141720;color:#fff;font-weight:700;padding:11px 12px;font-size:13px;text-align:left;letter-spacing:.3px}
.itin td{border:1px solid var(--line);padding:13px 12px;color:var(--sub);vertical-align:top;line-height:1.55}
.itin .dc{background:var(--paper);font-weight:800;color:var(--char);white-space:nowrap;font-size:14px;width:66px}
.rev{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;margin-top:22px}
.rc{background:var(--white);border:1px solid var(--line);border-radius:16px;padding:22px}
.rc .stars{color:#e0a93c;font-size:14px;letter-spacing:2px;margin-bottom:10px}
.rc .rtxt{font-size:15.5px;color:var(--sub);line-height:1.75;margin-bottom:14px}
.rc .rau{display:flex;align-items:center;gap:10px}
.rc .rav{width:34px;height:34px;border-radius:50%;background:var(--goldd);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px}
.rc .rname{font-size:13px;font-weight:700;color:var(--char)}
.rc .rtrip{font-size:12px;color:var(--mist)}
.faq{margin-top:10px}
.faq details{border-bottom:1px solid var(--line)}.faq details:first-child{border-top:1px solid var(--line)}
.faq summary{padding:17px 4px;font-size:16.5px;font-weight:700;cursor:pointer;list-style:none;background:var(--white)}
.faq summary::-webkit-details-marker{display:none}
.faq p{padding:0 4px 18px;font-size:15.5px;color:var(--sub);line-height:1.7;max-width:620px}
.cta{background:linear-gradient(180deg,#141720,#0c0d12);color:var(--white);text-align:center;padding:60px 20px}
.cta h2{color:var(--white)}
.cta>.wrap>p{color:rgba(255,255,255,.8);font-size:15px;margin-bottom:26px}
footer{background:var(--ink);color:rgba(255,255,255,.6);font-size:12px;padding:28px 20px;text-align:center}
footer a{color:var(--gold-b)}
#apply{scroll-margin-top:70px}
.lform{background:var(--white);max-width:440px;margin:28px auto 0;padding:26px 24px;border-radius:16px;text-align:left;box-shadow:0 20px 50px rgba(0,0,0,.4)}
.lform label{display:block;font-size:12px;font-weight:600;color:var(--char);margin:14px 0 6px}
.lform label:first-child{margin-top:0}
.lform input,.lform textarea{width:100%;padding:13px 14px;border:1px solid #e2ddd2;background:var(--paper);font-family:var(--sans);font-size:15px;color:var(--char);border-radius:9px;outline:none}
.lform input:focus,.lform textarea:focus{border-color:var(--gold)}
.lform textarea{min-height:70px;resize:vertical}
.lform .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.lform button{width:100%;margin-top:18px;padding:15px;background:linear-gradient(135deg,#e0bd6e,#b98a3e);color:#231a08;font-size:15px;font-weight:800;border:none;border-radius:12px;cursor:pointer;font-family:var(--sans)}
.lform button:disabled{opacity:.6;cursor:not-allowed}
.lform .note{font-size:12px;color:var(--mist);text-align:center;margin-top:10px}
.lform .ok{display:none;text-align:center;padding:24px 8px}
.lform .ok h3{font-size:22px;font-weight:800;color:var(--char);margin-bottom:8px}
.lform .ok p{color:var(--mist);font-size:13px}
.gmap{width:100%;height:360px;border:0;border-radius:14px;display:block;margin-top:8px}
@media(max-width:600px){.gal{grid-template-columns:1fr 1fr}}`

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const jstr = s => JSON.stringify(s)

function render(p) {
  const url = `https://gluxtour.com/tour/${p.slug}/`
  const areas = p.areas.map(a => `    <div class="card"><div class="pin">${a.pin}</div><h3>${a.h3}</h3><p>${a.p}</p></div>`).join('\n')
  const why = p.whyGlux.map(li => `    <li>${li}</li>`).join('\n')
  const _cols = ['오전', '오후', '저녁']
  const _rows = p.itinerary.map((d, i) => {
    const seg = {}
    const re = /\((오전|오후|저녁|종일)\)\s*([\s\S]*?)(?=\((?:오전|오후|저녁|종일)\)|$)/g
    let m
    while ((m = re.exec(d))) seg[m[1]] = m[2].trim().replace(/\s+/g, ' ')
    const day = 'DAY ' + (i + 1)
    if (seg['종일']) return `        <tr><td class="dc">${day}</td><td colspan="3">${seg['종일']}</td></tr>`
    if (!seg['오전'] && !seg['오후'] && !seg['저녁']) return `        <tr><td class="dc">${day}</td><td colspan="3">${d}</td></tr>`
    return `        <tr><td class="dc">${day}</td>` + _cols.map(c => `<td>${seg[c] || '—'}</td>`).join('') + `</tr>`
  }).join('\n')
  const days = `<div class="itin-wrap">\n    <table class="itin">\n      <thead><tr><th></th><th>오전</th><th>오후</th><th>저녁</th></tr></thead>\n      <tbody>\n${_rows}\n      </tbody>\n    </table>\n  </div>`
  const inc = (p.included || INCLUDED).map(x => `    <div>${x}</div>`).join('\n')
  const forWhomHtml = p.forWhom ? ('<section class="blk"><div class="wrap">\n  <div class="sov">For You</div>\n  <h2>이런 여행자께 추천합니다</h2>\n  <ul class="pl">\n' + p.forWhom.map(x => '    <li>' + x + '</li>').join('\n') + '\n  </ul>\n</div></section>\n\n') : ''
  const mapHtml = p.mapPlace ? ('<section class="blk"><div class="wrap">\n  <div class="sov">Location</div>\n  <h2>위치</h2>\n  <iframe class="gmap" src="https://maps.google.com/maps?q=' + encodeURIComponent(p.mapPlace) + '&z=12&hl=ko&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>\n</div></section>\n\n') : ''
  // 사진 갤러리: public/tour/img/gallery/{slug}-1.jpg ~ -6.jpg 파일이 있을 때만 섹션 생성
  const galFiles = Array.from({ length: p.galCount || 6 }, (_, k) => k + 1)
    .filter(i => fs.existsSync(path.join(OUT_ROOT, 'img', 'gallery', `${p.slug}-${i}.jpg`)))
  const gal = galFiles.map(i => `    <div class="gi" style="background-image:url(../img/gallery/${p.slug}-${i}.jpg)"></div>`).join('\n')
  const galNote = p.galleryReal ? '* GLUX 고객의 실제 여행 사진입니다.' : '* 이미지는 이해를 돕기 위한 예시입니다.'
  const galHtml = galFiles.length ? `<section class="blk"><div class="wrap">
  <div class="sov">Gallery</div>
  <h2>사진으로 미리 보기</h2>
  <div class="gal">
${gal}
  </div>
  <p class="gal-note">${galNote}</p>
</div></section>

` : ''
  const revs = p.reviews.map(r => `    <div class="rc"><div class="stars">${'★'.repeat(r.s)}</div><p class="rtxt">"${r.txt}"</p><div class="rau"><div class="rav">${r.name.slice(0, 1)}</div><div><div class="rname">${r.name}</div><div class="rtrip">${r.trip}</div></div></div></div>`).join('\n')
  const faqHtml = p.faq.map(f => `    <details><summary>${f.q}</summary><p>${f.a}</p></details>`).join('\n')
  const faqLd = p.faq.map(f => `    {"@type":"Question","name":${jstr(f.q)},"acceptedAnswer":{"@type":"Answer","text":${jstr(f.a)}}}`).join(',\n')
  const revLd = p.reviews.map(r => `    {"@type":"Review","reviewRating":{"@type":"Rating","ratingValue":${r.s},"bestRating":5},"author":{"@type":"Person","name":${jstr(r.name)}},"reviewBody":${jstr(r.txt)}}`).join(',\n')

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(p.ogTitle || p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:image" content="https://gluxtour.com/tour/img/${p.slug}.jpg">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="GLUX Tour">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@latest/dist/web/static/pretendard.min.css">
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"TouristTrip","name":${jstr(p.kw)},"description":${jstr(p.description)},"provider":{"@type":"TravelAgency","name":"GLUX Tour","url":"https://gluxtour.com/"}}
</script>
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[
${faqLd}
]}
</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-480GXTHM5Q"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-480GXTHM5Q')</script>
<style>
${STYLE}
</style>
</head>
<body>

<div class="top"><div class="wrap"><a href="https://gluxtour.com/" class="logo">GL<span>U</span>X</a><a href="https://gluxtour.com/" class="home">← GLUX 홈</a></div></div>

<header class="hero" style="background:linear-gradient(rgba(8,7,14,.72),rgba(8,7,14,.87)),url(../img/${p.slug}.jpg) center/cover">
  <div class="wrap">
    <div class="crumb"><a href="https://gluxtour.com/">홈</a> › 여행 테마 › ${esc(p.kw)}</div>
    <span class="tag">${esc(p.tag)}</span>
    <h1>${p.h1a}<br><b>${p.h1b}</b></h1>
    <p class="lead">${esc(p.lead)}</p>
    <div class="hero-cta">
      <a href="#apply" class="btn btn-gold">무료 상담 신청하기 →</a>
      
    </div>
    <div class="trust"><span>현지 20년+ 직영</span><span>한국어 현지인 케어</span><span>전용차량 픽업</span><span>맞춤 설계</span></div>
  </div>
</header>

<section class="blk"><div class="wrap">
  <div class="sov">${esc(p.whyLabel || 'About')}</div>
  <h2>${esc(p.whyTitle)}</h2>
  ${p.whyBody.map(b => `<p class="body">${b}</p>`).join('\n  ')}
</div></section>

<section class="blk"><div class="wrap">
  <div class="sov">Highlights</div>
  <h2>${esc(p.areasTitle)}</h2>
  <div class="grid">
${areas}
  </div>
  ${p.areasNote ? `<p class="body" style="margin-top:22px;font-size:13.5px;color:var(--mist)">${p.areasNote}</p>` : ''}
</div></section>

${forWhomHtml}${galHtml}<section class="blk"><div class="wrap">
  <div class="sov">Included</div>
  <h2>이 여행에 포함됩니다</h2>
  <div class="inc">
${inc}
  </div>
</div></section>

<section class="blk"><div class="wrap">
  <div class="sov">Sample Course</div>
  <h2>추천 일정 예시</h2>
${days}
  <p class="body" style="margin-top:18px;font-size:14px;color:var(--mist)">* 위 일정은 추천 예시입니다. 실제 일정과 박 수는 맞춤형으로 진행되어 추천 일정과 달라질 수 있습니다.</p>
</div></section>

${mapHtml}<section class="blk"><div class="wrap">
  <div class="sov">Reviews</div>
  <h2>고객 후기</h2>
  <div class="rev">
${revs}
  </div>
</div></section>

<section class="blk"><div class="wrap">
  <div class="sov">FAQ</div>
  <h2>자주 묻는 질문</h2>
  <div class="faq">
${faqHtml}
  </div>
</div></section>

<section class="cta" id="apply">
  <div class="wrap">
    <h2>지금 무료 상담을 시작하세요</h2>
    <p>${esc(p.ctaSub)}</p>
    <div class="lform">
      <div id="lfArea">
        <label>이름 *</label><input type="text" id="lN" placeholder="홍길동">
        <label>연락처 *</label><input type="tel" id="lP" placeholder="010-0000-0000">
        <label>여행 일정 (선택)</label>
        <div class="row2"><input type="date" id="lCI"><input type="date" id="lCO"></div>
        <label>인원 (선택)</label><input type="text" id="lPpl" placeholder="예: 성인 2명, 아동 1명">
        <label>메모 (선택)</label><textarea id="lM" placeholder="희망 일정 · 예산 · 요청사항을 편하게 적어주세요"></textarea>
        <button id="lBtn" onclick="submitLead()">무료 상담 신청하기</button>
        <div class="note">접수 후 24시간 내 연락드립니다 · 상담 무료</div>
      </div>
      <div class="ok" id="lOk"><h3>상담 신청 완료</h3><p>24시간 내 연락드리겠습니다.</p></div>
    </div>
    <div class="hero-cta" style="justify-content:center;margin-top:20px">
      
    </div>
  </div>
</section>

<script>
async function submitLead(){
  var n=document.getElementById('lN').value.trim();
  var p=document.getElementById('lP').value.trim();
  if(!n||!p){alert('이름과 연락처는 필수입니다.');return;}
  var ci=document.getElementById('lCI').value, co=document.getElementById('lCO').value;
  var ppl=document.getElementById('lPpl').value.trim(), memo=document.getElementById('lM').value.trim();
  var requests=[ppl,memo].filter(Boolean).join(' / ');
  var btn=document.getElementById('lBtn'); btn.disabled=true; btn.textContent='신청 중...';
  try{
    var res=await fetch('https://gluxtour.com/api/applications',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:n,phone:p,departure_date:ci||'미정',return_date:co||'미정',package_type:${jstr(p.kw)},requests:requests||null})});
    if(res.ok){if(window.gtag)gtag('event','generate_lead',{form:'tour',page:document.title});document.getElementById('lfArea').style.display='none';document.getElementById('lOk').style.display='block';}
    else{var j=await res.json().catch(function(){return{};});alert('오류: '+(j.error||'다시 시도해주세요.'));btn.disabled=false;btn.textContent='무료 상담 신청하기';}
  }catch(e){document.getElementById('lfArea').style.display='none';document.getElementById('lOk').style.display='block';}
}
(function(){var t=new Date().toISOString().split('T')[0];var a=document.getElementById('lCI'),b=document.getElementById('lCO');if(a)a.setAttribute('min',t);if(b)b.setAttribute('min',t);})();
</script>

<footer>© 2024 GLUX Tour · 오사카·간사이 현지 직영 여행사 · <a href="https://gluxtour.com/">gluxtour.com</a> · <a href="/about/">회사소개</a> · <a href="/privacy/">개인정보처리방침</a> · <a href="/contact/">문의</a></footer>

<script src="/site-config.js" defer></script>
</body>
</html>
`
}

const PAGES = JSON.parse(fs.readFileSync(path.join(__dirname, 'pages.json'), 'utf8'))

let count = 0
for (const p of PAGES) {
  const dir = path.join(OUT_ROOT, p.slug)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.html'), render(p), 'utf8')
  console.log(`  ✓ /tour/${p.slug}/  (${p.kw})`)
  count++
}
console.log(`\n생성 완료: ${count}개 페이지`)
