// 명소 아래 "구글 방문자 사진과 후기"를 펼칠 때만 불러온다.
(function () {
  function el(tag, cls, text) {
    var n = document.createElement(tag)
    if (cls) n.className = cls
    if (text) n.textContent = text
    return n
  }
  function link(text, url, cls) {
    if (!url) return el('span', cls, text)
    var a = el('a', cls, text)
    a.href = url
    a.target = '_blank'
    a.rel = 'noopener nofollow'
    return a
  }
  function photos(list) {
    var box = el('div', 'gr-photos')
    list.forEach(function (p) {
      var f = el('figure')
      var img = el('img')
      img.src = p.src
      img.alt = '방문자가 올린 사진'
      img.referrerPolicy = 'no-referrer'
      var c = el('figcaption', '', '사진 ')
      c.appendChild(link(p.by.name, p.by.url))
      f.appendChild(img)
      f.appendChild(c)
      box.appendChild(f)
    })
    return box
  }
  function review(v) {
    var box = el('div', 'gr-one')
    var head = el('div', 'gr-by')
    if (v.by.photo) {
      var img = el('img')
      img.src = v.by.photo
      img.alt = ''
      img.width = 28
      img.height = 28
      img.referrerPolicy = 'no-referrer'
      head.appendChild(img)
    }
    head.appendChild(link(v.by.name, v.by.url, 'gr-name'))
    head.appendChild(el('span', '', '별점 ' + v.rating + ' · ' + v.when + (v.translated ? ' · 구글 번역' : '')))
    box.appendChild(head)
    var p = el('p', 'gr-text', v.text)
    box.appendChild(p)
    if (v.text.length > 160) {
      p.className = 'gr-text gr-cut'
      var b = el('button', 'gr-more', '더 보기')
      b.type = 'button'
      b.onclick = function () { p.className = 'gr-text'; b.remove() }
      box.appendChild(b)
    }
    return box
  }
  function fill(box, d) {
    box.textContent = ''
    var top = el('p', 'gr-top')
    if (d.rating) top.appendChild(el('b', '', '별점 ' + d.rating.toFixed(1)))
    top.appendChild(el('span', '', ' 후기 ' + d.count.toLocaleString() + '개 · '))
    var g = el('span', 'gr-g', 'Google Maps')
    g.setAttribute('translate', 'no')
    top.appendChild(g)
    box.appendChild(top)
    if (d.photos.length) box.appendChild(photos(d.photos))
    d.reviews.forEach(function (v) { box.appendChild(review(v)) })
    if (!d.reviews.length) box.appendChild(el('p', '', '보여드릴 후기가 없습니다.'))
    var end = el('p', 'gr-end', '구글이 고른 관련성 순서입니다. ')
    end.appendChild(link('구글 지도에서 모두 보기', d.url))
    box.appendChild(end)
  }
  document.querySelectorAll('details[data-place]').forEach(function (d) {
    var state = ''
    d.addEventListener('toggle', function () {
      if (!d.open || state) return
      state = 'loading'
      var box = d.querySelector('.gr-body')
      box.textContent = '불러오는 중입니다.'
      fetch('/api/place-reviews/' + encodeURIComponent(d.dataset.place))
        .then(function (r) {
          if (!r.ok) throw new Error(r.status)
          return r.json()
        })
        .then(function (j) { state = 'done'; fill(box, j) })
        .catch(function () {
          state = ''
          box.textContent = '지금은 후기를 불러올 수 없습니다. 구글 지도에서 확인해주세요.'
        })
    })
  })
})()
