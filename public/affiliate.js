/*
 * GLUX 숙소 예약 박스 (제휴 링크)
 * ------------------------------------------------------------
 * 사용법 — 글 본문 원하는 위치에 한 줄 넣기:
 *   <div class="glux-stay" data-areas="namba,umeda,usj"></div>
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
      key: 'agoda', name: '아고다', id: '', // 예: '1234567' (Agoda Partners의 CID)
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
      key: 'booking', name: '부킹닷컴', id: '', // 예: '1234567' (aid)
      url: function (q, id) {
        return 'https://www.booking.com/searchresults.ko.html?ss=' + q + (id ? '&aid=' + id : '');
      }
    }
  ];

  // 지역별 검색어와 현지 팁. 새 지역은 여기에 추가.
  var AREAS = {
    namba:       { label: '난바·도톤보리', q: 'Namba, Osaka', tip: '먹거리·쇼핑 동선 최강. 간사이공항 난카이선 한 번에 도착.' },
    shinsaibashi:{ label: '신사이바시', q: 'Shinsaibashi, Osaka', tip: '난바보다 조금 조용하면서 도보권. 쇼핑 위주 일정에 추천.' },
    umeda:       { label: '우메다·오사카역', q: 'Umeda, Osaka', tip: '교토·고베 이동이 많은 일정이면 우메다가 가장 편합니다.' },
    usj:         { label: '유니버설시티(USJ)', q: 'Universal City, Osaka', tip: 'USJ 오픈런 하는 날은 파크 앞 호텔 1박이 체력 아끼는 방법.' },
    shinosaka:   { label: '신오사카', q: 'Shin-Osaka', tip: '신칸센 이용·짧은 일정에 실속형.' },
    tennoji:     { label: '덴노지', q: 'Tennoji, Osaka', tip: '간사이공항 하루카 직통, 가성비 숙소가 많습니다.' },
    kyoto:       { label: '교토역', q: 'Kyoto Station', tip: '교토 1박 이상이면 역 주변이 이동이 가장 쉽습니다.' },
    kobe:        { label: '고베 산노미야', q: 'Sannomiya, Kobe', tip: '야경·하버랜드 일정이면 산노미야 숙박 추천.' },
    fukuoka:     { label: '하카타·텐진', q: 'Hakata, Fukuoka', tip: '공항에서 지하철 5분, 하카타역 주변이 가장 편합니다.' },
    sapporo:     { label: '삿포로 스스키노', q: 'Susukino, Sapporo', tip: '겨울엔 지하상가로 이어진 오도리·스스키노가 편합니다.' },
    tokyo:       { label: '신주쿠', q: 'Shinjuku, Tokyo', tip: '처음 도쿄라면 교통 요지인 신주쿠가 무난합니다.' },
    nagoya:      { label: '나고야역', q: 'Nagoya Station', tip: '근교 이동이 많으면 나고야역 앞이 가장 편합니다.' },
    okinawa:     { label: '나하 국제거리', q: 'Kokusai Street, Naha', tip: '렌터카 없이 다니면 국제거리 주변이 편합니다.' }
  };

  var CSS =
    '.glux-stay{margin:34px 0;padding:24px 22px;background:#fff;border:1px solid #ecdcc0;border-radius:16px;font-family:inherit}' +
    '.glux-stay .gs-k{font-size:11px;letter-spacing:2.5px;color:#8a6427;font-weight:700;margin-bottom:4px}' +
    '.glux-stay .gs-h{font-size:19px;font-weight:700;color:#141720;margin-bottom:14px;word-break:keep-all}' +
    '.glux-stay .gs-tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}' +
    '.glux-stay .gs-tab{border:1px solid #e4d6bb;background:#fbf6ec;color:#4a4f5c;border-radius:20px;padding:7px 14px;font-size:14px;cursor:pointer;transition:.15s}' +
    '.glux-stay .gs-tab[aria-selected=true]{background:#141720;border-color:#141720;color:#fff}' +
    '.glux-stay .gs-tip{font-size:15px;color:#4a4f5c;margin:0 0 14px;word-break:keep-all}' +
    '.glux-stay .gs-sub{font-size:13px;color:#4a4f5c;margin:0 0 8px}' +
    '.glux-stay .gs-btns{display:grid;grid-template-columns:repeat(auto-fit,minmax(88px,1fr));gap:8px}' +
    '.glux-stay .gs-btn{display:block;text-align:center;padding:12px 10px;border-radius:10px;background:#b98a3e;color:#141720;font-weight:700;font-size:15px;text-decoration:none;transition:.15s}' +
    '.glux-stay .gs-btn:hover{transform:translateY(-2px);background:#c99a4c}' +
    '.glux-stay .gs-btn:active{transform:scale(.98)}' +
    '.glux-stay .gs-note{font-size:12px;color:#7a7e8c;margin-top:12px;line-height:1.6;word-break:keep-all}' +
    '.glux-stay .gs-note a{color:#8a6427}';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function render(box) {
    var keys = (box.getAttribute('data-areas') || 'namba').split(',')
      .map(function (s) { return s.trim(); })
      .filter(function (k) { return AREAS[k]; });
    if (!keys.length) return;
    var hasAffiliate = PARTNERS.some(function (p) { return p.id; });

    box.textContent = '';
    box.appendChild(el('div', 'gs-k', 'HOTEL'));
    box.appendChild(el('div', 'gs-h', box.getAttribute('data-title') || '이 코스에 맞는 숙소 찾기'));

    var tabs = el('div', 'gs-tabs');
    tabs.setAttribute('role', 'tablist');
    var tip = el('p', 'gs-tip');
    var btns = el('div', 'gs-btns');

    function select(key) {
      var a = AREAS[key];
      Array.prototype.forEach.call(tabs.children, function (t) {
        t.setAttribute('aria-selected', String(t.getAttribute('data-k') === key));
      });
      tip.textContent = a.tip;
      btns.textContent = '';
      PARTNERS.forEach(function (p) {
        var link = el('a', 'gs-btn', p.name + ' →');
        link.href = p.url(encodeURIComponent(a.q), p.id, p);
        link.target = '_blank';
        link.rel = 'sponsored nofollow noopener';
        link.addEventListener('click', function () {
          if (window.gtag) gtag('event', 'affiliate_click', { partner: p.key, area: key, page: location.pathname });
        });
        btns.appendChild(link);
      });
    }

    keys.forEach(function (k) {
      var t = el('button', 'gs-tab', AREAS[k].label);
      t.type = 'button';
      t.setAttribute('role', 'tab');
      t.setAttribute('data-k', k);
      t.addEventListener('click', function () { select(k); });
      tabs.appendChild(t);
    });
    if (keys.length > 1) box.appendChild(tabs);
    box.appendChild(tip);
    box.appendChild(el('div', 'gs-sub', '요금·빈방 비교하기'));
    box.appendChild(btns);

    var note = el('p', 'gs-note');
    note.appendChild(document.createTextNode(
      (hasAffiliate ? '※ 제휴 링크가 포함되어 있어, 예약 시 GLUX가 소정의 수수료를 받을 수 있습니다(추가 비용 없음). ' : '') +
      '숙소·차량·가이드까지 한 번에 맡기고 싶다면 '));
    var inq = el('a', null, '무료 맞춤견적 →');
    inq.href = '/private/';
    note.appendChild(inq);
    box.appendChild(note);

    select(keys[0]);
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
