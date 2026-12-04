/*
 * GLUX 공통 견적 문의 폼
 * ------------------------------------------------------------
 * 사용: <div data-inquiry data-form="family" data-package="가족여행" data-wishes="골프,맛집투어"
 *            data-companions="가족" data-cities="오사카" data-title="제목"></div>
 *       <link rel="stylesheet" href="/inquiry.css"> <script src="/inquiry.js" defer></script>
 * 1단계 제출 즉시 접수되고, 2단계(선택)는 같은 접수에 상세를 덧붙인다.
 * 질문·선택지를 바꿀 때는 이 파일만 고치면 된다(ALL_IN 문구는 utils/quoteRequest.js와 같아야 함).
 */
(function () {
  var API = '/api/applications';
  var ALL_IN = '전부 알아서 (A to Z)';
  var ANY = '알아서 추천';
  var DAY = 864e5;

  var COMPANIONS = ['가족', '부모님 효도', '부부·연인', '친구·모임', '회사·단체', '혼자'];
  var WISHES = ['맛집투어', '온천·료칸', '골프', '관광·명소', '쇼핑·USJ', '자유시간', '비즈니스 가이드'];
  var CITIES = ['오사카·간사이', '후쿠오카', '도쿄', '북해도', '오키나와', '나고야', '그 외', ANY];
  // 도시 페이지(교토·고베 등)는 큰 지역 버튼을 미리 고르고, 도시 이름은 접수 내용에만 덧붙인다
  var REGION_OF = { '오사카': '오사카·간사이', '교토': '오사카·간사이', '고베': '오사카·간사이', '나라': '오사카·간사이', '아리마': '오사카·간사이', '시라하마': '오사카·간사이', '삿포로': '북해도' };
  var FLIGHTS = ['발권까지 맡길게요', '제가 직접 예약할게요', '이미 예약했어요'];

  // 2단계 질문. when(ctx)가 참인 것만 보인다. multi=복수 선택, input=직접 입력
  var DETAILS = [
    { key: 'airport', title: '어디서 출발하세요?', opts: ['인천', '김포', '김해', '대구', '청주', '그 외'] },
    { key: 'flight', title: '항공편', input: '희망 항공사 또는 예약한 편 (예: KE723 09:35)' },
    { key: 'hotel', title: '숙소', opts: [ANY, '특급 호텔(5성)', '준특급 호텔(4성)', '고급 료칸', '호텔 + 료칸', '이미 예약했어요'] },
    { key: 'carType', title: '차량 종류', opts: [ANY, '승용차 (1~3명)', '미니밴 (4~6명)', '승합차 (7~9명)', '중형버스 (10명 이상)', '대형버스 (25명 이상)'] },
    { key: 'business', title: '비즈니스 가이드', when: wish('비즈니스 가이드'), multi: true, opts: ['회의·상담 통역', '전시회·박람회', '시찰·거래처 방문', '식사·접대 예약'] },
    { key: 'vehicle', title: '차량은 몇 대 필요하세요?', when: manyCars, opts: [ANY, '1대', '2~3대', '4~9대', '10대 이상'] },
    { key: 'golfRounds', title: '라운드 횟수', when: wish('골프'), opts: [ANY, '1회', '2회', '3회 이상'] },
    { key: 'golfers', title: '골프는 누가 치세요?', when: wish('골프'), input: '예: 4명 중 2명만, 나머지는 관광' },
    { key: 'seniors', title: '부모님을 위해', when: companion('부모님 효도'), multi: true, opts: ['많이 안 걷는 일정', '휠체어', '한식 준비', '기념일 준비'] },
    { key: 'kids', title: '아이를 위해', when: function (c) { return c.children > 0; }, multi: true, opts: ['카시트', '유모차', '아이 메뉴'] }
  ];

  function wish(k) { return function (c) { return c.wish(k); }; }
  function manyCars(c) { return c.wish('비즈니스 가이드') || c.companion('회사·단체') || c.people > 7; }
  function companion(k) { return function (c) { return c.companion(k); }; }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false && attrs[k] != null) n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function split(v) { return (v || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function nights(a, b) { return a && b ? Math.round((new Date(b) - new Date(a)) / DAY) : 0; }
  function track(name, data) { if (window.gtag) window.gtag('event', name, data); }

  // 한 줄 버튼. 누르면 질문이 펼쳐지고, 접힌 동안에는 고른 값이 오른쪽에 보인다(한 번에 하나만 펼침)
  function fold(title, hint, kids, summary) {
    var value = el('span', { 'class': 'gx-fold-v' });
    var panel = el('div', { 'class': 'gx-fold-p', role: 'group', 'aria-label': title, hidden: '' }, [hint ? el('div', { 'class': 'gx-lb', text: hint }) : null].concat(kids));
    var head = el('button', { type: 'button', 'class': 'gx-fold-h', 'aria-expanded': 'false', onclick: toggle }, [el('span', { 'class': 'gx-fold-t', text: title }), value]);
    var node = el('div', { 'class': 'gx-fold' }, [head, panel]);
    function toggle() {
      var opening = panel.hidden;
      Array.prototype.forEach.call(node.parentNode.querySelectorAll('.gx-fold-h[aria-expanded=true]'), function (h) {
        h.setAttribute('aria-expanded', 'false');
        h.nextSibling.hidden = true;
      });
      panel.hidden = !opening;
      head.setAttribute('aria-expanded', String(opening));
      // 위 질문이 접히며 화면이 밀려 올라간 경우 누른 줄을 다시 보이게 한다
      if (opening && head.getBoundingClientRect().top < 80) node.scrollIntoView({ block: 'start' });
    }
    function sync() {
      var v = summary();
      value.textContent = v || '선택';
      value.classList.toggle('on', !!v);
    }
    ['click', 'input', 'change'].forEach(function (t) { panel.addEventListener(t, sync); });
    sync();
    return node;
  }
  function listed(c) { return function () { return c.get().join(', '); }; }

  // 선택 버튼 묶음. solo에 있는 값은 다른 값과 함께 고를 수 없다.
  function chips(o) {
    var chosen = o.value || [];
    var solo = o.solo || [];
    var buttons = o.opts.map(function (v) {
      return el('button', { type: 'button', 'class': 'gx-chip', text: v, onclick: function () { toggle(v); } });
    });
    function paint() {
      buttons.forEach(function (b, i) { b.setAttribute('aria-pressed', String(chosen.indexOf(o.opts[i]) > -1)); });
    }
    function toggle(v) {
      var on = chosen.indexOf(v) > -1;
      if (on) chosen = chosen.filter(function (x) { return x !== v; });
      else if (!o.multi || solo.indexOf(v) > -1) chosen = [v];
      else chosen = chosen.filter(function (x) { return solo.indexOf(x) < 0; }).concat(v);
      paint();
      if (o.onchange) o.onchange(chosen);
    }
    paint();
    return { node: el('div', { 'class': 'gx-chips ' + (o.look || '') }, buttons), get: function () { return chosen; } };
  }

  function counter(label, hint, start, min) {
    var n = start;
    var out = el('output', { text: String(n) });
    function step(d) {
      return el('button', { type: 'button', 'aria-label': label + (d > 0 ? ' 늘리기' : ' 줄이기'), text: d > 0 ? '+' : '−', onclick: function () {
        n = Math.min(30, Math.max(min, n + d)); out.textContent = n;
      } });
    }
    return {
      node: el('div', { 'class': 'gx-cnt' }, [
        el('div', { text: label }, hint ? [el('span', { text: hint })] : []),
        el('div', { 'class': 'gx-step' }, [step(-1), out, step(1)])
      ]),
      get: function () { return n; }
    };
  }

  function send(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.ok) return j;
          throw new Error(j.error || '접수하지 못했습니다. 잠시 후 다시 눌러주세요.');
        });
      }, function () { throw new Error('인터넷 연결을 확인하고 다시 눌러주세요. 아직 접수되지 않았습니다.'); });
  }

  function field(label, attrs) {
    var input = el('input', attrs);
    return { input: input, node: el('label', {}, [el('span', { 'class': 'gx-lb', text: label }), input]) };
  }

  function dateQuestion() {
    var from = el('input', { type: 'date', min: today(), 'aria-label': '가는 날' });
    var to = el('input', { type: 'date', min: today(), 'aria-label': '오는 날' });
    var info = el('div', { 'class': 'gx-note', 'aria-live': 'polite' });
    var period = el('input', { type: 'text', maxlength: 60, 'aria-label': '대략의 시기', placeholder: '예: 3월 중순, 3박 4일' });
    var undecided = chips({ opts: ['아직 날짜 미정'], look: 'gx-tog', multi: true, onchange: function (v) {
      fixed.hidden = v.length > 0; flexible.hidden = !v.length;
    } });
    function sync() {
      to.min = from.value || today();
      if (to.value && from.value && to.value < from.value) to.value = '';
      var n = nights(from.value, to.value);
      info.textContent = n > 0 ? n + '박 ' + (n + 1) + '일' : '';
    }
    from.addEventListener('change', sync);
    to.addEventListener('change', sync);
    var fixed = el('div', {}, [el('div', { 'class': 'gx-row' }, [
      el('div', {}, [el('span', { 'class': 'gx-lb', text: '가는 날' }), from]),
      el('div', {}, [el('span', { 'class': 'gx-lb', text: '오는 날' }), to])
    ]), info]);
    var flexible = el('div', { hidden: '' }, [period]);
    function read() {
      var open = undecided.get().length > 0;
      return {
        from: open ? '' : from.value, to: open ? '' : to.value,
        nights: open ? 0 : Math.max(0, nights(from.value, to.value)), period: open ? period.value.trim() : ''
      };
    }
    function summary() {
      var d = read();
      var day = function (v) { return v ? Number(v.slice(5, 7)) + '/' + Number(v.slice(8)) : ''; };
      if (undecided.get().length) return d.period || '날짜 미정';
      return d.from || d.to ? day(d.from) + ' ~ ' + day(d.to) : '';
    }
    return { node: fold('언제 가세요?', '', [fixed, flexible, undecided.node], summary), get: read };
  }

  function peopleQuestion() {
    var ages = el('input', { type: 'text', maxlength: 60, 'aria-label': '아이 나이', placeholder: '아이 나이 (예: 7세, 18개월)' });
    ages.style.marginTop = '10px';
    var adult = counter('성인', '', 2, 1);
    var child = counter('아동', '만 2~11세', 0, 0);
    var infant = counter('유아', '만 2세 미만', 0, 0);
    var kids = el('div', { hidden: '' }, [child.node, infant.node, ages]);
    var withKids = chips({ opts: ['아이도 함께 가요'], look: 'gx-tog', multi: true, onchange: function (v) { kids.hidden = !v.length; } });
    function read() {
      var none = kids.hidden;
      return { adults: adult.get(), children: none ? 0 : child.get(), infants: none ? 0 : infant.get(), childAges: none ? '' : ages.value.trim() };
    }
    function summary() {
      var p = read();
      return '성인 ' + p.adults + (p.children ? ', 아동 ' + p.children : '') + (p.infants ? ', 유아 ' + p.infants : '');
    }
    return { node: fold('몇 분이세요?', '', [adult.node, withKids.node, kids], summary), get: read };
  }

  // 문구를 누르면 동의 내용이 펼쳐지고, 체크는 왼쪽 칸이나 펼친 내용의 동의 버튼으로 한다
  var TERMS = [
    ['수집 항목', '이름, 연락처, 동행, 여행 지역·일정, 인원, 아이 나이, 희망사항, 추가로 선택·입력한 출발지·항공·숙소·차량·골프·비즈니스·편의 정보'],
    ['이용 목적', '여행 상담, 일정·견적 안내, 예약 진행 연락'],
    ['보관 기간', '상담·예약 목적이 끝나면 지체 없이 파기 (법령이 정한 기록은 그 기간 동안 보관)'],
    ['거부할 권리', '동의하지 않으셔도 되지만 견적 접수는 어렵습니다']
  ];
  function consentBlock() {
    var box = el('input', { type: 'checkbox', 'aria-label': '개인정보 수집·이용에 동의합니다 (필수)' });
    var rows = TERMS.map(function (t) { return el('p', {}, [el('b', { text: t[0] }), el('span', { text: t[1] })]); });
    var yes = el('button', { type: 'button', 'class': 'gx-yes', text: '동의합니다', onclick: function () { box.checked = true; open(false); box.focus(); } });
    var panel = el('div', { 'class': 'gx-terms', hidden: '' }, rows.concat([
      el('a', { href: '/privacy/', target: '_blank', rel: 'noopener', text: '개인정보처리방침 전체 보기' }), yes
    ]));
    var more = el('span', { 'class': 'gx-more', text: '내용 보기' });
    var text = el('button', { type: 'button', 'class': 'gx-agree-t', 'aria-expanded': 'false', onclick: function () { open(panel.hidden); } }, [
      el('span', { text: '개인정보 동의 (필수)' }), more
    ]);
    function open(v) {
      panel.hidden = !v;
      text.setAttribute('aria-expanded', String(v));
      more.textContent = v ? '접기' : '내용 보기';
    }
    return {
      node: el('div', { 'class': 'gx-consent' }, [el('div', { 'class': 'gx-agree' }, [box, text]), panel]),
      ok: function () { return box.checked; }
    };
  }

  function firstStep(root, opt, done) {
    var who = chips({ opts: COMPANIONS, look: 'gx-grid', multi: true, value: split(opt.companions) });
    var what = chips({ opts: WISHES, look: 'gx-grid', multi: true, value: split(opt.wishes) });
    var preset = split(opt.cities);
    var towns = preset.filter(function (c) { return REGION_OF[c] && CITIES.indexOf(c) < 0; });
    var regions = preset.map(function (c) { return CITIES.indexOf(c) > -1 ? c : REGION_OF[c] || '그 외'; })
      .filter(function (c, i, a) { return a.indexOf(c) === i; });
    var where = chips({ opts: CITIES, look: 'gx-grid', multi: true, solo: [ANY], value: regions });
    function places() {
      return where.get().map(function (r) {
        var inside = towns.filter(function (t) { return REGION_OF[t] === r; });
        return inside.length ? r + ' (' + inside.join(', ') + ')' : r;
      });
    }
    var flight = chips({ opts: FLIGHTS });
    var date = dateQuestion();
    var people = peopleQuestion();
    var name = field('이름 *', { type: 'text', autocomplete: 'name', maxlength: 40 });
    var phone = field('연락처 *', { type: 'tel', autocomplete: 'tel', inputmode: 'tel', maxlength: 20, placeholder: '010-0000-0000' });
    var memo = el('textarea', { maxlength: 1000, 'aria-label': '바라는 점', placeholder: '예: 아빠들은 골프, 엄마와 아이는 USJ. 저녁은 다 같이 와규' });
    var agree = consentBlock();
    var err = el('div', { 'class': 'gx-err', role: 'alert' });
    var go = el('button', { type: 'submit', 'class': 'gx-go', text: '여행 맡기기 (무료 견적)' });

    function problem() {
      if (!name.input.value.trim()) return [name.input, '이름을 적어주세요.'];
      if (phone.input.value.replace(/\D/g, '').length < 9) return [phone.input, '연락처를 확인해주세요.'];
      if (!agree.ok()) return [agree.node.querySelector('input'), '개인정보 수집·이용에 동의해주세요.'];
      return null;
    }
    function submit(e) {
      e.preventDefault();
      var bad = problem();
      err.textContent = bad ? bad[1] : '';
      if (bad) { bad[0].focus(); return; }
      var d = date.get();
      var base = Object.assign({ companions: who.get(), wishes: what.get(), cities: places(), items: [ALL_IN], flightBy: flight.get()[0] || '', period: d.period, memo: memo.value.trim() }, people.get());
      go.disabled = true;
      go.textContent = '접수 중...';
      send('', {
        name: name.input.value.trim(), phone: phone.input.value.trim(), package_type: opt.package || '맞춤여행 견적',
        departure_date: d.from || '미정', return_date: d.to || '미정', nights: d.nights, quote: base, consent: true
      }).then(function (r) {
        track('generate_lead', { form: opt.form || 'inquiry', page: document.title });
        done(r, base);
      }).catch(function (x) {
        err.textContent = x.message;
        go.disabled = false;
        go.textContent = '여행 맡기기 (무료 견적)';
      });
    }

    root.appendChild(el('form', { novalidate: '', onsubmit: submit }, [
      el('div', { 'class': 'gx-title', text: opt.title || '말씀만 하세요, 나머지는 저희가' }),
      el('div', { 'class': 'gx-lead', text: '끌리는 것만 고르세요. 항공·호텔·차량·한국어 가이드까지 저희가 준비합니다.' }),
      el('div', { 'class': 'gx-folds' }, [
        fold('어디로 가세요?', '여러 개 가능', [where.node], function () { return places().join(', '); }),
        fold('누구와 가세요?', '여러 개 가능', [who.node], listed(who)),
        fold('무엇을 하고 싶으세요?', '여러 개 가능', [what.node], listed(what)),
        date.node,
        people.node,
        fold('항공권', '', [flight.node], listed(flight)),
        fold('바라는 점', '', [memo], function () { return memo.value.trim(); })
      ]),
      el('div', { 'class': 'gx-q gx-row gx-who' }, [name.node, phone.node]),
      agree.node, err, go,
      el('div', { 'class': 'gx-note', text: '24시간 안에 연락드리겠습니다.' })
    ]));
  }

  function context(base) {
    var has = function (k) { return function (v) { return base[k].indexOf(v) > -1; }; };
    return {
      wish: has('wishes'), companion: has('companions'),
      children: base.children + base.infants,
      people: base.adults + base.children + base.infants
    };
  }

  function detailField(q) {
    if (q.opts) {
      var c = chips({ opts: q.opts, multi: q.multi, solo: [ANY], value: q.opts[0] === ANY ? [ANY] : [] });
      return { key: q.key, node: fold(q.title, q.hint || (q.multi ? '여러 개 가능' : ''), [c.node], listed(c)), get: function () { return q.multi ? c.get() : c.get()[0] || ''; } };
    }
    var n = el('input', { type: 'text', maxlength: 120, placeholder: q.input, 'aria-label': q.title });
    return { key: q.key, node: fold(q.title, '', [n], function () { return n.value.trim(); }), get: function () { return n.value.trim(); } };
  }

  function secondStep(root, lead, base, done) {
    var c = context(base);
    var fields = DETAILS.filter(function (q) { return !q.when || q.when(c); }).map(detailField);
    var err = el('div', { 'class': 'gx-err', role: 'alert' });
    var go = el('button', { type: 'submit', 'class': 'gx-go', text: '상세 내용 보내기' });
    function submit(e) {
      e.preventDefault();
      var detail = {};
      fields.forEach(function (f) { detail[f.key] = f.get(); });
      go.disabled = true;
      err.textContent = '';
      send('/' + lead.id + '/details', { token: lead.token, detail: detail }).then(function () {
        track('lead_detail', { page: document.title });
        done();
      }).catch(function (x) { err.textContent = x.message; go.disabled = false; });
    }
    root.appendChild(el('form', { novalidate: '', onsubmit: submit }, [
      el('div', { 'class': 'gx-title', text: '조금만 더 알려주시면 견적이 정확해집니다' }),
      el('div', { 'class': 'gx-lead', text: '그대로 두시면 저희가 알아서 준비합니다.' })
    ].concat(el('div', { 'class': 'gx-folds' }, fields.map(function (f) { return f.node; })), [
      err, go,
      el('button', { type: 'button', 'class': 'gx-skip', text: '여기까지 할게요', onclick: done }),
      el('div', { 'class': 'gx-note', text: '식사비와 입장료는 현지에서 바뀌는 일이 많아 견적과 별도입니다.' })
    ])));
  }

  function doneBlock(sub) {
    return el('div', { 'class': 'gx-done', role: 'status', tabindex: '-1' }, [
      el('div', { 'class': 'gx-title', text: '접수되었습니다' }),
      el('div', { 'class': 'gx-note', text: sub })
    ]);
  }

  function show(root, node) {
    root.innerHTML = '';
    root.appendChild(node);
    node.focus({ preventScroll: true });
    root.scrollIntoView({ block: 'start' });
  }

  function mount(root) {
    var opt = root.dataset;
    root.classList.add('gx');
    hideBarWhileVisible(root);
    root.innerHTML = '';
    firstStep(root, opt, function (lead, base) {
      show(root, doneBlock('접수번호 ' + (lead.reservation_no || '') + ' · 24시간 안에 연락드리겠습니다.'));
      if (!lead.token) return;
      secondStep(root, lead, base, function () {
        show(root, doneBlock('24시간 안에 연락드리겠습니다.'));
      });
    });
  }

  // 폼을 보는 동안 하단 고정 '무료 견적 신청' 막대를 숨겨 입력칸을 가리지 않게 한다
  function hideBarWhileVisible(root) {
    if (!window.IntersectionObserver || root.closest('.modal')) return;
    new IntersectionObserver(function (entries) {
      document.body.classList.toggle('gx-in', entries[entries.length - 1].isIntersecting);
    }, { rootMargin: '0px 0px -25% 0px' }).observe(root);
  }

  function run() { Array.prototype.forEach.call(document.querySelectorAll('[data-inquiry]'), mount); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
