(function () {
  'use strict';
  const { LEGENDS, TITLES } = window;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fa = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const norm = (s) => String(s).toLowerCase()
    .replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک').replace(/[\u200c\u064b-\u065f]/g, ' ')
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/\s+/g, ' ').trim();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TYPE = { film: 'فیلم', series: 'سریال', anime: 'انیمه', manga: 'مانگا' };
  const REL = { samurai: 'سامورایی', viking: 'وایکینگ', spartan: 'اسپارتی' };
  const PAL = { samurai: ['#a3220f', '#2a1a14'], viking: ['#a8431a', '#1f0a07'], spartan: ['#8a6a2f', '#241a0c'], other: ['#2f3a52', '#10131c'] };

  /* ───────── legends ───────── */
  const legendsEl = $('#legends');
  const ring = '<svg viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width=".6"><circle cx="100" cy="100" r="96"/><circle cx="100" cy="100" r="84" stroke-dasharray="2 5"/><circle cx="100" cy="100" r="70"/><path d="M100 4v16M100 180v16M4 100h16M180 100h16" stroke-width="1.2"/></svg>';
  legendsEl.innerHTML = LEGENDS.map((L, i) => `
    <section class="legend ${i % 2 ? 'flip' : ''}" id="${L.id}" data-theme="${L.id}" aria-labelledby="${L.id}-h">
      <div class="lg-copy">
        <p class="lg-kind">${L.cls}</p>
        <h2 class="lg-name" id="${L.id}-h"><span class="mask"><span>${L.name}</span></span></h2>
        <p class="lg-meta"><span class="en">${L.en}</span><span>${L.span}</span><span>${L.place}</span></p>
        <p class="lg-title">${L.title}</p>
        <p class="lg-lead">${L.lead}</p>
        <ul class="lg-facts">${L.facts.map((f) => `<li><strong data-count="${esc(f[0])}">${f[0]}</strong><span>${f[1]}</span></li>`).join('')}</ul>
        <div class="tabs" role="tablist" aria-label="جزئیات ${L.name}">
          <button class="tab" role="tab" aria-selected="true" data-pane="life">سبک زندگی</button>
          <button class="tab" role="tab" aria-selected="false" data-pane="arms">سلاح‌ها</button>
          <button class="tab" role="tab" aria-selected="false" data-pane="deeds">کارنامه</button>
        </div>
        <div class="pane on" data-pane="life" role="tabpanel">${L.life.map((c) => `<div class="cell"><h4>${c[0]}</h4><p>${c[1]}</p></div>`).join('')}</div>
        <div class="pane" data-pane="arms" role="tabpanel">${L.arms.map((c) => `<div class="cell"><h4>${c[0]} <small>${c[1]}</small></h4><p>${c[2]}</p></div>`).join('')}${L.myth ? `<p class="note"><b>افسانه یا واقعیت؟</b> ${L.myth}</p>` : ''}</div>
        <div class="pane" data-pane="deeds" role="tabpanel">${L.deeds.map((c) => `<div class="cell yr"><h4>${c[0]}</h4><p>${c[1]}</p></div>`).join('')}</div>
        <div class="lg-foot">
          <p class="q">شعار راه او: «${L.quote}»</p>
          ${L.related.map((n) => `<button class="chip" data-open="${esc(n)}">${n}</button>`).join('')}
          <button class="chip all" data-rel="${L.tag}">همه‌ی عنوان‌های ${L.cls}</button>
        </div>
      </div>
      <div class="lg-stage" data-tilt>
        <div class="tilt">
          <div class="layer glow"><i></i></div>
          <div class="layer ring" style="color:var(--accent)">${ring}</div>
          <div class="layer fig"><img src="${L.img}" alt="${L.name}، ${L.cls}" loading="lazy" decoding="async"></div>
          <div class="layer dust" aria-hidden="true">${Array.from({ length: 12 }, (_, k) => `<b style="left:${8 + k * 7.5}%;bottom:${6 + (k * 13) % 40}%;animation-delay:${(k * 0.7).toFixed(1)}s;animation-duration:${6 + (k % 4)}s"></b>`).join('')}</div>
        </div>
      </div>
      <span class="lg-no" aria-hidden="true">0${i + 1} / 03</span>
    </section>`).join('');

  /* tabs */
  $$('.legend').forEach((sec) => {
    const tabs = $$('.tab', sec), panes = $$('.pane', sec);
    tabs.forEach((t) => t.addEventListener('click', () => {
      tabs.forEach((x) => x.setAttribute('aria-selected', x === t));
      panes.forEach((p) => {
        const on = p.dataset.pane === t.dataset.pane;
        p.classList.toggle('on', on);
        if (on && !reduce) gsap.fromTo(p.children, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.06, ease: 'power3.out' });
      });
    }));
  });

  /* 3D tilt: pointer, touch drag and device tilt */
  $$('[data-tilt]').forEach((stage) => {
    const tilt = $('.tilt', stage);
    let rx = 0, ry = 0, sy = 0, idle = true;
    const apply = () => { tilt.style.setProperty('--rx', rx.toFixed(2) + 'deg'); tilt.style.setProperty('--ry', (ry + sy).toFixed(2) + 'deg'); };
    const state = { x: 0, y: 0 };
    const toTilt = (nx, ny) => { gsap.to(state, { x: ny * -14, y: nx * 20, duration: 0.7, ease: 'power3.out', onUpdate: () => { rx = state.x; ry = state.y; apply(); } }); };
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      toTilt(((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2);
      idle = false;
    });
    stage.addEventListener('pointerleave', () => { toTilt(0, 0); idle = true; });
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma == null || !stage.isConnected) return;
      const r = stage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      toTilt(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 50) / 30)));
    }, { passive: true });
    // scroll-linked entrance rotation
    if (!reduce) {
      ScrollTrigger.create({
        trigger: stage, start: 'top bottom', end: 'center center', scrub: 0.6,
        onUpdate: (s) => { sy = (1 - s.progress) * (stage.closest('.flip') ? -26 : 26); apply(); }
      });
      gsap.to(stage.querySelector('.fig img'), { y: -10, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    }
  });

  /* text reveals and count-ups */
  const toNum = (s) => parseInt(String(s).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/\D/g, ''), 10);
  $$('.legend').forEach((sec) => {
    const mask = $('.mask>span', sec);
    const fades = $$('.lg-kind,.lg-meta,.lg-title,.lg-lead,.lg-facts li,.tabs,.pane.on .cell,.lg-foot', sec);
    if (reduce) return;
    gsap.set(mask, { yPercent: 115 });
    gsap.set(fades, { y: 16, opacity: 0 });
    const tl = gsap.timeline({ paused: true });
    tl.to(mask, { yPercent: 0, duration: 1, ease: 'power4.out' })
      .to(fades, { y: 0, opacity: 1, duration: 0.7, stagger: 0.07, ease: 'power3.out' }, 0.15);
    $$('[data-count]', sec).forEach((el) => {
      const raw = el.dataset.count, n = toNum(raw), suffix = raw.replace(/[۰-۹0-9]/g, '');
      const o = { v: 0 };
      tl.to(o, { v: n, duration: 1.4, ease: 'power2.out', onUpdate: () => { el.textContent = fa(Math.round(o.v)) + suffix; } }, 0.3);
    });
    ScrollTrigger.create({
      trigger: sec, start: 'top 62%', end: 'bottom 30%',
      onEnter: () => tl.play(), onEnterBack: () => tl.play(),
      onLeave: () => tl.pause(0), onLeaveBack: () => tl.pause(0)
    });
  });

  /* interlude parallax + reveal */
  const art = $('.int-art img');
  if (art && !reduce) gsap.fromTo(art, { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: '.int-art', start: 'top bottom', end: 'bottom top', scrub: true } });
  const ih = $('.int-copy h2');
  if (ih && !reduce) {
    gsap.from([...ih.children, ...$$('.int-copy p, .int-copy .btn')], { yPercent: 40, opacity: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out',
      scrollTrigger: { trigger: '.interlude', start: 'top 60%', toggleActions: 'play none none reverse' } });
  }

  /* ───────── nav ───────── */
  const nav = $('#siteNav');
  ScrollTrigger.create({
    trigger: '#legends', start: 'top 85%', end: () => ScrollTrigger.maxScroll(window),
    onToggle: (s) => nav.classList.toggle('show', s.isActive)
  });
  const topBtn = $('#topBtn');
  window.addEventListener('scroll', () => topBtn.classList.toggle('show', scrollY > innerHeight * 3 && scrollY + innerHeight < document.documentElement.scrollHeight - 560), { passive: true });
  topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));
  const goto = (sel) => { const el = $(sel); if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.getAttribute('href').length > 1) { e.preventDefault(); goto(a.getAttribute('href')); }
  });
  const spy = $$('.site-nav .links a');
  ['#musashi', '#ragnar', '#leonidas', '#catalog'].forEach((id, i) => ScrollTrigger.create({
    trigger: id, start: 'top 55%', end: 'bottom 55%', onToggle: (s) => spy[i] && spy[i].classList.toggle('on', s.isActive)
  }));

  /* ───────── favorites ───────── */
  let favs = new Set();
  try { favs = new Set(JSON.parse(localStorage.getItem('razmnameh:fav') || '[]')); } catch (e) { /* storage unavailable */ }
  const saveFavs = () => { try { localStorage.setItem('razmnameh:fav', JSON.stringify([...favs])); } catch (e) { /* ignore */ } };

  /* ───────── catalog ───────── */
  const grid = $('#grid'), empty = $('#empty'), countEl = $('#count');
  const F = { q: '', type: 'all', genre: 'all', rel: 'all', sort: 'def', fav: false, min: 5 };
  const allGenres = [...new Set(TITLES.flatMap((t) => t.genres))];
  const mkChips = (el, group, items) => { el.innerHTML = items.map(([v, l]) => `<button class="fchip" data-g="${group}" data-v="${v}" aria-pressed="${F[group] === v}">${l}</button>`).join(''); };
  mkChips($('#fType'), 'type', [['all', 'همه'], ...Object.entries(TYPE)]);
  mkChips($('#fGenre'), 'genre', [['all', 'همه‌ی ژانرها'], ...allGenres.map((g) => [g, g])]);
  mkChips($('#fRel'), 'rel', [['all', 'همه‌ی جنگجویان'], ...Object.entries(REL)]);

  const posterHTML = (t) => {
    const [a, b] = PAL[t.rel] || PAL.other;
    return `<div class="poster" style="--pa:${a};--pb:${b}">
      <div class="ph"><strong>${t.fa}</strong><small>${esc(t.en)}</small></div>
      <img src="${t.poster || `posters/${t.slug}.${window.POSTER_EXT || 'jpg'}`}" alt="پوستر ${esc(t.fa)}" loading="lazy" onerror="this.remove()">
    </div>`;
  };
  const heartHTML = (t) => `<button class="heart" data-fav="${t.slug}" aria-pressed="${favs.has(t.slug)}" aria-label="افزودن ${esc(t.fa)} به دلخواه‌ها"><svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3 5 6.5 5c2 0 3.7 1.1 5.5 3.2C13.8 6.1 15.5 5 17.5 5 21 5 22.8 8.6 21.5 11.8 19.5 16.4 12 21 12 21z"/></svg></button>`;

  const cardHTML = (t) => `
    <article class="card" tabindex="0" data-slug="${t.slug}" aria-label="${esc(t.fa)}">
      <div style="position:relative">
        ${posterHTML(t)}
        <span class="badge">${TYPE[t.type]}</span>
        <span class="rate">★ ${t.rate.toFixed(1)}</span>
        ${heartHTML(t)}
      </div>
      <h3>${t.fa}</h3>
      <p class="sub">${fa(t.year)} · ${t.genres.slice(0, 2).join('، ')}</p>
    </article>`;

  function list() {
    const q = norm(F.q);
    let r = TITLES.filter((t) =>
      (F.type === 'all' || t.type === F.type || (F.type === 'fs' && (t.type === 'film' || t.type === 'series')) || (F.type === 'am' && (t.type === 'anime' || t.type === 'manga'))) && (F.genre === 'all' || t.genres.includes(F.genre)) &&
      (F.rel === 'all' || t.rel === F.rel) && t.rate >= F.min && (!F.fav || favs.has(t.slug)) &&
      (!q || norm([t.fa, t.en, t.by, t.genres.join(' '), TYPE[t.type], REL[t.rel] || ''].join(' ')).includes(q)));
    const s = F.sort;
    if (s === 'rate') r = [...r].sort((a, b) => b.rate - a.rate);
    else if (s === 'new') r = [...r].sort((a, b) => b.year - a.year);
    else if (s === 'old') r = [...r].sort((a, b) => a.year - b.year);
    else if (s === 'alpha') r = [...r].sort((a, b) => a.fa.localeCompare(b.fa, 'fa'));
    return r;
  }
  function render(animate = true) {
    const r = list();
    grid.innerHTML = r.map(cardHTML).join('');
    countEl.textContent = fa(r.length) + ' عنوان';
    empty.classList.toggle('on', !r.length);
    $('#favN').textContent = fa(favs.size);
    $('#navFavN').textContent = fa(favs.size);
    if (animate && !reduce) gsap.from(grid.children, { opacity: 0, y: 14, duration: 0.45, stagger: { each: 0.025, from: 'start' }, ease: 'power2.out', clearProps: 'all' });
  }
  const syncChips = () => $$('.fchip[data-g]').forEach((c) => c.setAttribute('aria-pressed', F[c.dataset.g] === c.dataset.v));

  $('#catalog').addEventListener('click', (e) => {
    const c = e.target.closest('.fchip[data-g]');
    if (c) { F[c.dataset.g] = c.dataset.v; syncChips(); render(); return; }
    if (e.target.closest('#favBtn')) { F.fav = !F.fav; $('#favBtn').setAttribute('aria-pressed', F.fav); render(); }
  });
  let qt;
  $('#q').addEventListener('input', (e) => { clearTimeout(qt); qt = setTimeout(() => { F.q = e.target.value; render(false); }, 120); });
  const minEl = $('#minRate'), minVal = $('#minVal');
  const syncMin = () => { minVal.textContent = F.min <= 5 ? 'همه' : '★ ' + fa(F.min.toFixed(1).replace('.', '٫')) + '+'; minEl.style.setProperty('--p', ((F.min - 5) / 4.5 * 100) + '%'); };
  minEl.addEventListener('input', (e) => { F.min = parseFloat(e.target.value); syncMin(); render(false); });
  syncMin();
  $('#sort').addEventListener('change', (e) => { F.sort = e.target.value; render(); });
  $('#reset').addEventListener('click', () => { Object.assign(F, { q: '', type: 'all', genre: 'all', rel: 'all', fav: false, min: 5 }); minEl.value = 5; syncMin(); $('#q').value = ''; $('#favBtn').setAttribute('aria-pressed', 'false'); syncChips(); render(); });

  function toggleFav(slug) {
    favs.has(slug) ? favs.delete(slug) : favs.add(slug);
    saveFavs();
    $$(`[data-fav="${slug}"]`).forEach((b) => b.setAttribute('aria-pressed', favs.has(slug)));
    $('#favN').textContent = fa(favs.size); $('#navFavN').textContent = fa(favs.size);
    if (F.fav) render(false);
  }

  /* ───────── modal ───────── */
  const modal = $('#modal'), mBody = $('#mBody');
  function openTitle(slug) {
    const t = TITLES.find((x) => x.slug === slug); if (!t) return;
    mBody.innerHTML = `
      <div class="m-grid" data-slug="${t.slug}">
        <div style="position:relative">${posterHTML(t)}</div>
        <div>
          <h3 id="mTitle">${t.fa}</h3>
          <p class="m-en">${esc(t.en)}</p>
          <div class="m-tags"><span>${TYPE[t.type]}</span>${t.genres.map((g) => `<span>${g}</span>`).join('')}${REL[t.rel] ? `<span>جهان ${REL[t.rel]}</span>` : ''}</div>
          <p class="m-sum">${t.sum}</p>
          <dl class="m-info">
            <div><dt>سال</dt><dd>${fa(t.year)}</dd></div>
            <div><dt>${t.type === 'film' ? 'کارگردان' : 'سازنده'}</dt><dd>${t.by}</dd></div>
            <div><dt>امتیاز (تقریبی)</dt><dd style="color:#ffc94d;direction:ltr;text-align:right">★ ${t.rate.toFixed(1)}</dd></div>
            ${t.seasons ? `<div><dt>فصل‌ها</dt><dd>${fa(t.seasons)}</dd></div>` : ''}
          </dl>
          <div class="m-actions">
            <button class="btn" data-fav="${t.slug}" aria-pressed="${favs.has(t.slug)}" id="mFav">${favs.has(t.slug) ? 'در دلخواه‌هاست' : 'افزودن به دلخواه‌ها'}</button>
            <a class="btn ghost" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(t.en + ' official trailer')}">تماشای تریلر</a>
          </div>
          <p class="m-note">امتیازها تقریبی و بر پایه‌ی منابع عمومی‌اند.</p>
        </div>
      </div>`;
    if (!modal.open) modal.showModal();
    $('#mClose').focus();
  }
  document.addEventListener('click', (e) => {
    const ft = e.target.closest('[data-ft]');
    if (ft) {
      const k = ft.dataset.ft;
      if (k === 'top') { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); return; }
      if (k === 'legends') { goto('#musashi'); return; }
      Object.assign(F, { type: 'all', genre: 'all', rel: 'all', q: '', fav: false, min: 5 });
      $('#q').value = ''; minEl.value = 5; syncMin();
      if (k === 'fs' || k === 'am') F.type = k;
      if (k === 'fav') F.fav = true;
      $('#favBtn').setAttribute('aria-pressed', F.fav); syncChips(); render(); goto('#catalog'); return;
    }
    const h = e.target.closest('[data-fav]');
    if (h) {
      e.stopPropagation(); toggleFav(h.dataset.fav);
      if (h.id === 'mFav') h.textContent = favs.has(h.dataset.fav) ? 'در دلخواه‌هاست' : 'افزودن به دلخواه‌ها';
      return;
    }
    const card = e.target.closest('.card');
    if (card) { openTitle(card.dataset.slug); return; }
    const op = e.target.closest('[data-open]');
    if (op) { const t = TITLES.find((x) => x.fa === op.dataset.open); if (t) openTitle(t.slug); return; }
    const rl = e.target.closest('[data-rel]');
    if (rl) { Object.assign(F, { rel: rl.dataset.rel, type: 'all', genre: 'all', q: '', fav: false, min: 5 }); minEl.value = 5; syncMin(); $('#q').value = ''; syncChips(); render(); goto('#catalog'); return; }
    if (e.target === modal) modal.close();
  });
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('card')) { e.preventDefault(); openTitle(e.target.dataset.slug); } });
  $('#mClose').addEventListener('click', () => modal.close());

  $('#randomBtn').addEventListener('click', () => {
    const r = list(); const pool = r.length ? r : TITLES;
    openTitle(pool[Math.floor(Math.random() * pool.length)].slug);
  });
  $('#navFav').addEventListener('click', () => { F.fav = true; $('#favBtn').setAttribute('aria-pressed', 'true'); render(false); goto('#catalog'); });
  $('#navSearch').addEventListener('click', () => { goto('#catalog'); setTimeout(() => $('#q').focus({ preventScroll: true }), 600); });

  render(false);
  ScrollTrigger.refresh();
})();
