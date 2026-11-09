/*
 * GLUX 사이트 공통 설정 — 회사정보·연락처·카카오톡
 * ------------------------------------------------------------
 * 아래 값만 채우고 배포하면 모든 페이지에 자동으로 나타납니다.
 *   - 회사정보/연락처 → 각 페이지 푸터 하단에 표시
 *   - kakao          → 오른쪽 아래 카카오톡 상담 버튼 + 문의 페이지 버튼
 *   - phone / email  → 푸터 + 문의 페이지 버튼
 * 비워 두면('') 해당 항목은 화면에 나오지 않습니다.
 */
window.GLUX_SITE = {
  company: {
    name: '',      // 예: 'OO株式会社 (상호: GLUX)'
    ceo: '',       // 예: '代表取締役 홍길동'
    address: '',   // 예: '〒000-0000 大阪市…'
    license: ''    // 예: '大阪府知事登録 旅行サービス手配業 第0000号'
  },
  phone: '',       // 예: '+81-80-0000-0000'
  email: '',       // 예: 'hello@gluxtour.com'
  kakao: ''        // 예: 'https://open.kakao.com/o/xxxxxxx'
};

(function () {
  var C = window.GLUX_SITE || {};
  var co = C.company || {};

  function esc(v) {
    return String(v).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function telHref(v) { return 'tel:' + String(v).replace(/[^\d+]/g, ''); }
  function track(name) { return "if(window.gtag)gtag('event','" + name + "',{from:'site-config'})"; }

  // 요소(또는 조상)의 배경이 어두운지 판단 — 푸터 글자색 자동 선택용
  function isDark(el) {
    while (el && el.nodeType === 1) {
      var m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > 0)) {
        return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) < 128;
      }
      el = el.parentElement;
    }
    return false;
  }

  function footerBlock() {
    var lines = [co.name, co.ceo, co.address, co.license].filter(Boolean).map(esc);
    if (C.phone) lines.push('TEL <a href="' + telHref(C.phone) + '" style="color:inherit">' + esc(C.phone) + '</a>');
    if (C.email) lines.push('E-mail <a href="mailto:' + esc(C.email) + '" style="color:inherit">' + esc(C.email) + '</a>');
    if (C.kakao) lines.push('<a href="' + esc(C.kakao) + '" target="_blank" rel="noopener" style="color:inherit" onclick="' + track('click_kakao') + '">카카오톡 상담</a>');
    if (!lines.length) return;
    var footers = document.querySelectorAll('footer');
    var ft = footers[footers.length - 1];
    if (!ft) return;
    var box = document.createElement('div');
    box.className = 'glux-ci';
    var color = isDark(ft) ? 'rgba(255,255,255,.62)' : 'rgba(0,0,0,.55)';
    box.style.cssText = 'max-width:1100px;margin:18px auto 0;font-size:11px;line-height:1.9;color:' + color + ';word-break:keep-all';
    box.innerHTML = lines.join('<br>');
    ft.appendChild(box);
  }

  function contactSlots() {
    var slots = document.querySelectorAll('[data-site="contact"]');
    if (!slots.length) return;
    var html = '';
    if (C.kakao) html += '<a class="btn btn-p" href="' + esc(C.kakao) + '" target="_blank" rel="noopener" onclick="' + track('click_kakao') + '">카카오톡으로 문의</a>';
    if (C.phone) html += '<a class="btn btn-s" href="' + telHref(C.phone) + '" onclick="' + track('click_call') + '">전화 걸기</a>';
    if (C.email) html += '<a class="btn btn-s" href="mailto:' + esc(C.email) + '">이메일 보내기</a>';
    for (var i = 0; i < slots.length; i++) slots[i].innerHTML = html;
  }

  function kakaoFloat() {
    if (!C.kakao || document.querySelector('.glux-kakao')) return;
    var a = document.createElement('a');
    a.className = 'glux-kakao';
    a.href = C.kakao;
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('aria-label', '카카오톡 상담');
    a.setAttribute('onclick', track('click_kakao'));
    a.innerHTML = '<svg viewBox="0 0 100 100" width="30" height="30" aria-hidden="true"><path d="M50 15C28.46 15 11 28.64 11 45.36c0 10.82 7.2 20.32 18.04 25.68l-3.66 13.42c-.32 1.18 1.04 2.14 2.1 1.48l16.08-10.54c2.12.28 4.3.42 6.44.42 21.54 0 39-13.64 39-30.46S71.54 15 50 15z" fill="#3C1E1E"/></svg>';
    var st = document.createElement('style');
    st.textContent = '.glux-kakao{position:fixed;right:18px;bottom:22px;z-index:300;width:54px;height:54px;border-radius:50%;background:#FEE500;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.18)}@media(max-width:768px){.glux-kakao{bottom:88px;right:14px;width:50px;height:50px}}';
    document.head.appendChild(st);
    document.body.appendChild(a);
  }

  function run() { footerBlock(); contactSlots(); kakaoFloat(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
