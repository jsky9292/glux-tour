/*
 * GLUX 숙소 예약 박스 (제휴 링크)
 * ------------------------------------------------------------
 * 사용법 — 글 본문 원하는 위치에 한 줄 넣기:
 *   <div class="glux-stay" data-areas="namba,umeda,usj"></div>
 *   (선택) data-title="제목 문구"
 * 페이지 하단(</body> 앞)에 한 번:
 *   <script src="/affiliate.js" defer></script>
 *
 * 제휴 ID는 아래 PARTNERS의 id 칸에만 넣으면 모든 글에 반영됩니다.
 * id가 비어 있으면 일반 검색 링크로 동작합니다(수수료 없음).
 * 각 사의 파트너 관리 화면에서 만든 링크 형식이 다르면 url 함수를 그 형식으로 바꾸세요.
 */
(function () {
  var PARTNERS = [
    {
      key: 'agoda', name: '아고다', id: '', // Agoda Partners CID
      url: function (q, id) {
        return 'https://www.agoda.com/ko-kr/search?textToSearch=' + q + (id ? '&cid=' + id : '');
      }
    },
    {
      key: 'trip', name: '트립닷컴', id: '', sid: '', // Allianceid / SID
      url: function (q, id, p) {
        return 'https://kr.trip.com/hotels/list?keyword=' + q +
          (id ? '&Allianceid=' + id + (p.sid ? '&SID=' + p.sid : '') : '');
      }
    },
    {
      key: 'booking', name: '부킹닷컴', id: '', // aid
      url: function (q, id) {
        return 'https://www.booking.com/searchresults.ko.html?ss=' + q + (id ? '&aid=' + id : '');
      }
    }
  ];

  // 지역별 이름·검색어·추천 대상·현지 팁. 새 지역은 여기에 추가.
  var AREAS = {
    namba:        { ko: '난바·도톤보리', en: 'Namba', q: 'Namba, Osaka', best: '첫 오사카 · 미식 · 쇼핑', tip: '밤늦게까지 먹고 걷기 좋은 중심가. 간사이공항에서 난카이선으로 환승 없이 들어옵니다.' },
    shinsaibashi: { ko: '신사이바시', en: 'Shinsaibashi', q: 'Shinsaibashi, Osaka', best: '쇼핑 · 커플', tip: '난바까지 걸어서 10분, 그러면서도 한결 조용한 밤을 보낼 수 있습니다.' },
    umeda:        { ko: '우메다·오사카역', en: 'Umeda', q: 'Umeda, Osaka', best: '교토·고베 연계 · 부모님 동반', tip: 'JR·한큐·한신이 모두 모이는 교통 요지. 근교 일정이 많을수록 이동이 줄어듭니다.' },
    usj:          { ko: '유니버설 시티', en: 'Universal City', q: 'Universal City, Osaka', best: 'USJ 오픈런 · 아이 동반', tip: '파크 정문까지 도보 3분. 오픈런하는 날 하루만 묵어도 아이 체력이 확 달라집니다.' },
    shinosaka:    { ko: '신오사카', en: 'Shin-Osaka', q: 'Shin-Osaka', best: '신칸센 · 짧은 일정', tip: '신칸센 타는 날 앞뒤로 묵기 좋은 실속형 거점입니다.' },
    tennoji:      { ko: '덴노지', en: 'Tennoji', q: 'Tennoji, Osaka', best: '가성비 · 공항 직통', tip: '하루카로 간사이공항 직통. 같은 등급이라도 중심가보다 합리적입니다.' },
    kyoto:        { ko: '교토역', en: 'Kyoto Station', q: 'Kyoto Station', best: '교토 1박 이상', tip: '버스·전철이 모두 출발하는 곳이라 짐 들고 다니기 가장 편합니다.' },
    kobe:         { ko: '고베 산노미야', en: 'Sannomiya', q: 'Sannomiya, Kobe', best: '야경 · 하버랜드', tip: '야경 보고 늦게 돌아와도 부담 없는 고베의 중심입니다.' },
    fukuoka:      { ko: '하카타·텐진', en: 'Hakata', q: 'Hakata, Fukuoka', best: '첫 후쿠오카 · 짧은 일정', tip: '공항에서 지하철로 5분. 도착 당일부터 일정을 꽉 채울 수 있습니다.' },
    sapporo:      { ko: '삿포로 스스키노', en: 'Susukino', q: 'Susukino, Sapporo', best: '겨울 여행 · 미식', tip: '지하상가로 오도리까지 이어져 눈 오는 날에도 편합니다.' },
    tokyo:        { ko: '신주쿠', en: 'Shinjuku', q: 'Shinjuku, Tokyo', best: '첫 도쿄 · 교통', tip: '어디로 가든 환승 한 번이면 닿는 도쿄의 교통 중심입니다.' },
    nagoya:       { ko: '나고야역', en: 'Nagoya Station', q: 'Nagoya Station', best: '근교 연계', tip: '이누야마·도요타 등 근교로 나가기 가장 좋은 위치입니다.' },
    okinawa:      { ko: '나하 국제거리', en: 'Kokusai-dori', q: 'Kokusai Street, Naha', best: '뚜벅이 여행', tip: '렌터카 없이 다닌다면 모노레일과 가까운 국제거리 주변이 편합니다.' }
  };

  var CSS = [
    '.glux-stay{margin:38px 0;padding:26px 24px 20px;background:#fff;border:1px solid #ece6da;border-radius:18px;box-shadow:0 2px 14px rgba(20,23,32,.04)}',
    '.gs-k{display:flex;align-items:center;gap:12px;font-family:"Cormorant Garamond",serif;font-size:13px;font-weight:600;letter-spacing:4px;color:#8a6427;text-transform:uppercase}',
    '.gs-k::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,#e0cfae,transparent)}',
    '.gs-h{font-size:20px;font-weight:700;color:#141720;margin:8px 0 6px;line-height:1.4;word-break:keep-all}',
    '.gs-lead{font-size:14.5px;color:#6b6f7b;margin:0 0 8px;word-break:keep-all}',
    '.gs-row{display:grid;grid-template-columns:44px 1fr;gap:0 4px;padding:18px 0;border-top:1px solid #f0ebe1}',
    '.gs-no{font-family:"Cormorant Garamond",serif;font-size:30px;line-height:1;color:#c9a46a;font-weight:500;font-variant-numeric:lining-nums}',
    '.gs-name{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px}',
    '.gs-name b{font-size:17px;font-weight:700;color:#141720;letter-spacing:-.2px}',
    '.gs-name i{font-style:normal;font-family:"Cormorant Garamond",serif;font-size:15px;color:#9a9eaa;letter-spacing:.5px}',
    '.gs-best{font-size:12.5px;font-weight:600;color:#8a6427;margin:5px 0 7px;letter-spacing:.2px}',
    '.gs-tip{font-size:15px;line-height:1.7;color:#4a4f5c;margin:0 0 14px;word-break:keep-all}',
    '.gs-act{display:grid;grid-template-columns:repeat(3,1fr);max-width:420px;border:1px solid #e6dcc8;border-radius:10px;overflow:hidden}',
    '.gs-act a{display:flex;align-items:center;justify-content:center;gap:4px;padding:11px 4px;font-size:14px;font-weight:600;color:#141720;text-decoration:none;background:#fff;transition:background .18s,color .18s}',
    '.gs-act a+a{border-left:1px solid #e6dcc8}',
    '.gs-act a span{font-size:12px;color:#b98a3e;transition:transform .18s,color .18s}',
    '.gs-act a:hover{background:#141720;color:#fff}',
    '.gs-act a:hover span{color:#e0bd6e;transform:translate(2px,-2px)}',
    '.gs-act a:active{background:#0c0c14}',
    '.gs-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:6px;padding-top:16px;border-top:1px solid #f0ebe1}',
    '.gs-note{font-size:11.5px;line-height:1.6;color:#9a9eaa;margin:0;flex:1 1 220px;word-break:keep-all}',
    '.gs-q{font-size:13.5px;font-weight:600;color:#8a6427;text-decoration:none;white-space:nowrap;border-bottom:1px solid #e0cfae;padding-bottom:1px}',
    '.gs-q:hover{color:#141720;border-color:#141720}',
    '@media (max-width:420px){.glux-stay{padding:22px 18px 16px}.gs-row{grid-template-columns:36px 1fr}.gs-no{font-size:26px}}'
  ].join('');

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function row(key, idx) {
    var a = AREAS[key];
    var r = el('div', 'gs-row');
    r.appendChild(el('div', 'gs-no', ('0' + (idx + 1)).slice(-2)));
    var body = el('div');
    var name = el('div', 'gs-name');
    name.appendChild(el('b', null, a.ko));
    name.appendChild(el('i', null, a.en));
    body.appendChild(name);
    body.appendChild(el('div', 'gs-best', a.best));
    body.appendChild(el('p', 'gs-tip', a.tip));
    var act = el('div', 'gs-act');
    PARTNERS.forEach(function (p) {
      var link = el('a', null, p.name);
      link.appendChild(el('span', null, '↗'));
      link.href = p.url(encodeURIComponent(a.q), p.id, p);
      link.target = '_blank';
      link.rel = 'sponsored nofollow noopener';
      link.setAttribute('aria-label', a.ko + ' 숙소 ' + p.name + '에서 보기 (새 창)');
      link.addEventListener('click', function () {
        if (window.gtag) gtag('event', 'affiliate_click', { partner: p.key, area: key, page: location.pathname });
      });
      act.appendChild(link);
    });
    body.appendChild(act);
    r.appendChild(body);
    return r;
  }

  function render(box) {
    var keys = (box.getAttribute('data-areas') || 'namba').split(',')
      .map(function (s) { return s.trim(); })
      .filter(function (k) { return AREAS[k]; });
    if (!keys.length) return;
    var hasAffiliate = PARTNERS.some(function (p) { return p.id; });

    box.textContent = '';
    box.appendChild(el('div', 'gs-k', 'Where to stay'));
    box.appendChild(el('div', 'gs-h', box.getAttribute('data-title') || '어디에 묵을까, 동선으로 고르세요'));
    box.appendChild(el('p', 'gs-lead', '현지 가이드가 추천하는 숙소 위치예요. 업체별 요금과 빈방을 바로 비교해 보세요.'));
    keys.forEach(function (k, i) { box.appendChild(row(k, i)); });

    var foot = el('div', 'gs-foot');
    foot.appendChild(el('p', 'gs-note', hasAffiliate
      ? '제휴 링크가 포함되어 있어 예약 시 GLUX가 소정의 수수료를 받을 수 있습니다. 고객님께 추가 비용은 없습니다.'
      : '각 업체 사이트로 이동해 실시간 요금을 확인합니다.'));
    var q = el('a', 'gs-q', '숙소·차량·가이드 한 번에 맡기기 →');
    q.href = '/private/';
    q.addEventListener('click', function () {
      if (window.gtag) gtag('event', 'cta_click', { from: 'stay_box' });
    });
    foot.appendChild(q);
    box.appendChild(foot);
  }

  function init() {
    if (!document.querySelector('.glux-stay')) return;
    var style = el('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    Array.prototype.forEach.call(document.querySelectorAll('.glux-stay'), render);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
