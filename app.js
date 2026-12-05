/* Jackson McGowan · career site interactions */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- Split text ---------- */
  function splitChars(el) {
    const text = el.textContent; el.textContent = '';
    const chars = [];
    for (const c of text) {
      const mask = document.createElement('span'); mask.className = 'ch-mask';
      const ch = document.createElement('span'); ch.className = 'ch'; ch.textContent = c === ' ' ? '\u00a0' : c;
      mask.appendChild(ch); el.appendChild(mask); chars.push(ch);
    }
    el.setAttribute('aria-hidden', 'true');
    return chars;
  }
  function splitWords(el) {
    const words = el.textContent.trim().split(/\s+/); el.textContent = '';
    el.setAttribute('aria-label', words.join(' '));
    words.forEach((w, i) => {
      const o = document.createElement('span'); o.className = 'w'; o.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('span'); inner.className = 'wi'; inner.textContent = w;
      o.appendChild(inner); el.appendChild(o);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
    return $$('.wi', el);
  }
  const heroLines = $$('.hero-name [data-split]').map(splitChars);
  const contactLines = $$('.contact-title [data-split]').map(splitChars);
  const wordSets = $$('[data-words]').map((el) => ({ el, words: splitWords(el) }));

  // continuous gradient across split letters
  function paintGradient(chars) {
    if (!chars.length) return;
    const parent = chars[0].closest('[data-split]');
    const w = parent.getBoundingClientRect().width;
    const left = parent.getBoundingClientRect().left;
    chars.forEach((ch) => {
      const r = ch.getBoundingClientRect();
      ch.style.backgroundSize = w + 'px 100%';
      ch.style.backgroundPosition = -(r.left - left) + 'px 0';
    });
  }
  function paintAll() { if (heroLines[1]) paintGradient(heroLines[1]); if (contactLines[1]) paintGradient(contactLines[1]); }
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(paintAll);
  window.addEventListener('resize', paintAll);

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (!reduce && typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
    if (hasGSAP) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf);
    }
  }
  function scrollToEl(el) {
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { duration: 1.5, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }
  $$('[data-scrollto], .mono-mark').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href'); if (!id || id[0] !== '#') return;
    e.preventDefault(); scrollToEl(id === '#top' ? $('#hero') : $(id));
  }));

  /* ---------- Chapter palette + theme ---------- */
  const chapters = $$('.chapter');
  const dockItems = $$('.dock-item');
  const metaTheme = $('meta[name="theme-color"]');
  const themeColors = { hero: '#0E0D12', gumloop: '#F6F4EF', dropbox: '#0061FE', linkedin: '#FDFAF5', path: '#0E0D12', contact: '#0E0D12' };
  let activeId = null;
  const progress = $('.progress span');
  function onScroll() {
    const mid = window.innerHeight * 0.72;
    let current = chapters[0];
    for (const s of chapters) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) { current = s; break; } if (r.top <= mid) current = s; }
    if (current.id !== activeId) {
      activeId = current.id;
      const pal = current.dataset.palette;
      window.BG && window.BG.setPalette(pal);
      document.body.dataset.theme = current.dataset.theme;
      if (metaTheme) metaTheme.setAttribute('content', themeColors[pal] || '#0E0D12');
      dockItems.forEach((d) => d.classList.toggle('active', d.getAttribute('href') === '#' + activeId));
    }
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.transform = 'scaleX(' + (max > 0 ? window.scrollY / max : 0) + ')';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  if (lenis) lenis.on('scroll', onScroll);
  onScroll();

  /* ---------- Marquee (velocity reactive) ---------- */
  const marquees = $$('.marquee').map((m) => {
    const track = $('.track', m);
    track.innerHTML += track.innerHTML; // duplicate for seamless loop
    return { track, dir: parseFloat(m.dataset.dir) || -1, x: 0, w: 0 };
  });
  function measureMarquees() { marquees.forEach((m) => { m.w = m.track.scrollWidth / 2; }); }
  measureMarquees(); window.addEventListener('resize', measureMarquees);
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(measureMarquees);
  let lastY = window.scrollY, vel = 0;
  function marqueeLoop() {
    const y = window.scrollY; const dv = y - lastY; lastY = y;
    vel += (dv - vel) * 0.12;
    marquees.forEach((m) => {
      const speed = (0.6 + Math.min(Math.abs(vel) * 0.25, 9)) * m.dir;
      m.x += speed;
      if (m.w) { if (m.x <= -m.w) m.x += m.w; if (m.x > 0) m.x -= m.w; }
      m.track.style.transform = 'translate3d(' + m.x + 'px,0,0) skewX(' + (Math.max(-8, Math.min(8, -vel * 0.35))) + 'deg)';
    });
    requestAnimationFrame(marqueeLoop);
  }
  if (!reduce) requestAnimationFrame(marqueeLoop);

  /* ---------- Cards index ---------- */
  $$('.stack .card').forEach((c, i) => c.style.setProperty('--i', i));

  /* ---------- GSAP choreography ---------- */
  function setCounters(final) {
    $$('[data-count]').forEach((el) => {
      const target = parseFloat(el.dataset.count), dec = parseInt(el.dataset.decimals || '0', 10);
      if (final || !hasGSAP) { el.textContent = target.toFixed(dec); return; }
      const o = { v: 0 };
      gsap.to(o, { v: target, duration: 2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        onUpdate: () => { el.textContent = o.v.toFixed(dec); } });
    });
  }

  if (hasGSAP && !reduce) {
    gsap.registerPlugin(ScrollTrigger);
    // Hero intro
    const tl = gsap.timeline({ delay: 0.15 });
    tl.from(heroLines.flat(), { yPercent: 118, rotate: 10, duration: 1.3, ease: 'expo.out', stagger: 0.04 })
      .from('.hero-eyebrow', { y: 20, opacity: 0, duration: 0.9, ease: 'expo.out' }, 0.3)
      .from('.hero-lede', { y: 30, opacity: 0, duration: 1, ease: 'expo.out' }, 0.7)
      .from('.hero-ctas .btn', { y: 30, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08 }, 0.8)
      .from('.topbar > *', { y: -20, opacity: 0, duration: 0.8, ease: 'expo.out', stagger: 0.08 }, 0.6)
      .from('.dock', { y: 90, opacity: 0, duration: 1.1, ease: 'expo.out' }, 0.9);
    gsap.to('.hero-inner', { yPercent: -12, opacity: 0.15, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    // Word reveals
    wordSets.forEach(({ el, words }) => gsap.from(words, { yPercent: 115, rotate: 5, duration: 1.1, ease: 'expo.out', stagger: 0.06,
      scrollTrigger: { trigger: el, start: 'top 86%' } }));
    $$('.reveal').forEach((el) => gsap.from(el, { y: 50, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));
    gsap.from('.stat', { y: 40, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.stats', start: 'top 85%' } });
    gsap.from('.agent', { x: 30, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.agents', start: 'top 85%' } });
    gsap.from('.teams span', { y: 40, scale: 0.8, opacity: 0, duration: 0.8, ease: 'back.out(1.8)', stagger: 0.05, scrollTrigger: { trigger: '.teams', start: 'top 90%' } });
    gsap.from('.li-chips span', { y: 16, opacity: 0, duration: 0.6, ease: 'back.out(2)', stagger: 0.06, scrollTrigger: { trigger: '.li-chips', start: 'top 92%' } });

    // Gumloop flavors parallax
    $$('.fl').forEach((f) => { const s = parseFloat(f.dataset.speed) || 1;
      gsap.fromTo(f, { y: 120 * s, rotate: -30 * s }, { y: -160 * s, rotate: 50 * s, ease: 'none', scrollTrigger: { trigger: '.ch-gumloop', start: 'top bottom', end: 'bottom top', scrub: 1 } }); });

    // Dropbox mosaic morph
    const shapes = ['50%', '0 100% 0 0', '100% 0 0 0', '0 0 100% 0', '0', '50% 50% 0 0'];
    gsap.fromTo('.mosaic i', { rotate: 0, borderRadius: 0, scale: 0.4, opacity: 0 }, { rotate: (i) => (i % 2 ? 90 : -90), borderRadius: (i) => shapes[i % shapes.length],
      scale: 1, opacity: 1, ease: 'none', stagger: { each: 0.04, from: 'random' }, scrollTrigger: { trigger: '.mosaic', start: 'top 95%', end: 'top 35%', scrub: 1 } });

    // Dropbox stacked cards
    const cards = $$('.stack .card');
    cards.forEach((card, i) => { if (i === cards.length - 1) return;
      gsap.to(card, { scale: 0.9, rotate: i % 2 ? 1.5 : -1.5, ease: 'none',
        scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top 30%', scrub: true } }); });
    cards.forEach((card) => gsap.from(card.querySelector('.shape'), { scale: 0, rotate: -90, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: card, start: 'top 80%' } }));

    // Timeline
    const bar = document.createElement('span'); bar.className = 'bar'; $('.timeline').appendChild(bar);
    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px)', () => { gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.timeline', start: 'top 80%', end: 'bottom 55%', scrub: 1 } }); });
    mm.add('(max-width: 899px)', () => { gsap.to(bar, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.timeline', start: 'top 70%', end: 'bottom 60%', scrub: 1 } }); });
    gsap.from('.timeline li', { y: 40, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.12, scrollTrigger: { trigger: '.timeline', start: 'top 80%' } });

    // Contact
    gsap.from(contactLines.flat(), { yPercent: 118, rotate: 8, duration: 1.2, ease: 'expo.out', stagger: 0.03, scrollTrigger: { trigger: '.contact-title', start: 'top 85%' } });
    gsap.from('.contact-links .btn', { y: 30, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.contact-links', start: 'top 92%' } });

    setCounters(false);
    window.addEventListener('load', () => ScrollTrigger.refresh());
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => ScrollTrigger.refresh());
  } else {
    setCounters(true);
    const bar = document.createElement('span'); bar.className = 'bar'; bar.style.transform = 'none'; $('.timeline').appendChild(bar);
  }

  /* ---------- Hero letters lean toward cursor ---------- */
  if (fine && !reduce) {
    const all = heroLines.flat(); let mx = -1e4, my = -1e4, ticking = false;
    window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; if (!ticking) { ticking = true; requestAnimationFrame(updLetters); } }, { passive: true });
    function updLetters() {
      ticking = false; if (window.scrollY > window.innerHeight) return;
      all.forEach((ch) => { const r = ch.parentNode.getBoundingClientRect();
        const dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2); const d = Math.hypot(dx, dy);
        const f = Math.max(0, 1 - d / 260);
        ch.parentNode.style.transform = 'translateY(' + (-f * 18).toFixed(2) + 'px) scaleY(' + (1 + f * 0.06).toFixed(3) + ')'; });
    }
    $$('.hero-name .ch-mask').forEach((m) => { m.style.transition = 'transform .5s cubic-bezier(.16,1,.3,1)'; m.style.overflow = 'visible'; });
    setTimeout(() => {}, 0);
  }

  /* ---------- Custom cursor ---------- */
  if (fine && !reduce) {
    document.documentElement.classList.add('has-cursor');
    const cur = $('.cursor'), dot = $('.cursor-dot'), ring = $('.cursor-ring'), label = $('.cursor-label');
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
    window.addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; }, { passive: true });
    (function loop() { rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
      dot.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'; ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
      requestAnimationFrame(loop); })();
    document.addEventListener('pointerover', (e) => { const t = e.target.closest('a, button, [data-cursor]');
      if (t) { cur.classList.add('is-hover'); label.textContent = t.dataset.cursor || t.dataset.label || ''; } });
    document.addEventListener('pointerout', (e) => { const t = e.target.closest('a, button, [data-cursor]'); if (t && !t.contains(e.relatedTarget)) cur.classList.remove('is-hover'); });
  }

  /* ---------- Magnetic buttons ---------- */
  if (fine && !reduce) {
    $$('.magnetic').forEach((el) => {
      el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        el.style.transition = 'transform .25s cubic-bezier(.16,1,.3,1)';
        el.style.transform = 'translate(' + dx * 0.28 + 'px,' + dy * 0.38 + 'px)'; });
      el.addEventListener('pointerleave', () => { el.style.transition = 'transform .7s cubic-bezier(.34,1.56,.64,1)'; el.style.transform = ''; });
    });
    // Agent tilt
    $$('.tilt').forEach((el) => {
      el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = 'perspective(700px) rotateX(' + (-py * 8) + 'deg) rotateY(' + (px * 8) + 'deg) translateZ(0)'; });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------- Dock magnification ---------- */
  const dock = $('.dock');
  if (fine && !reduce && dock) {
    dock.addEventListener('pointermove', (e) => { dockItems.forEach((it) => { const r = it.getBoundingClientRect();
      const d = Math.abs(e.clientX - (r.left + r.width / 2)); const s = 1 + 0.55 * Math.max(0, 1 - d / 130);
      it.style.setProperty('--s', s.toFixed(3)); it.style.transition = 'width .18s ease-out'; it.style.width = (it.offsetHeight * s).toFixed(1) + 'px'; }); });
    dock.addEventListener('pointerleave', () => dockItems.forEach((it) => { it.style.setProperty('--s', 1); it.style.width = ''; }));
  }

  /* ---------- Visibility helper ---------- */
  function whenVisible(el, cb) { const io = new IntersectionObserver((ents) => ents.forEach((en) => cb(en.isIntersecting)), { rootMargin: '100px' }); io.observe(el); }

  /* ---------- LinkedIn network canvas ---------- */
  (function network() {
    const cv = $('.network'); if (!cv) return; const ctx = cv.getContext('2d');
    const cols = ['#0A66C2', '#F5987E', '#E7A33E', '#83941F', '#004182', '#0A66C2'];
    let W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1), nodes = [], run = false, px = -999, py = -999;
    function init() { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(70, Math.max(24, (W * H) / 26000)));
      nodes = Array.from({ length: n }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
        r: 2.5 + Math.random() * 4, c: cols[i % cols.length] })); }
    init(); window.addEventListener('resize', init);
    cv.parentNode.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; }, { passive: true });
    cv.parentNode.addEventListener('pointerleave', () => { px = py = -999; });
    const LINK = 130;
    function draw() {
      ctx.clearRect(0, 0, W, H);
      for (const n of nodes) { if (!reduce) { n.x += n.vx; n.y += n.vy; }
        if (n.x < 0 || n.x > W) n.vx *= -1; if (n.y < 0 || n.y > H) n.vy *= -1;
        const dx = px - n.x, dy = py - n.y, d = Math.hypot(dx, dy); if (d < 160 && d > 1) { n.x += dx / d * 0.6; n.y += dy / d * 0.6; } }
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const a = nodes[i], b = nodes[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < LINK) { ctx.strokeStyle = 'rgba(10,102,194,' + (0.22 * (1 - d / LINK)).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } }
      if (px > -900) for (const n of nodes) { const d = Math.hypot(px - n.x, py - n.y); if (d < 200) { ctx.strokeStyle = 'rgba(10,102,194,' + (0.5 * (1 - d / 200)).toFixed(3) + ')'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(n.x, n.y); ctx.stroke(); } }
      for (const n of nodes) { ctx.fillStyle = n.c; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
      if (run && !reduce) requestAnimationFrame(draw);
    }
    whenVisible(cv, (v) => { const was = run; run = v; if (v && !was) requestAnimationFrame(draw); });
    draw();
  })();

  /* ---------- ASCII wake canvas (contact) ---------- */
  (function ascii() {
    const cv = $('.ascii'); if (!cv) return; const ctx = cv.getContext('2d');
    const RAMP = ' .·:-=+*%#@';
    const COLS = ['#FFFFFF', '#FE9A00', '#F15822', '#FB3C98', '#03A2FE'];
    let W, H, cell, cols, rows, field, dpr = Math.min(2, window.devicePixelRatio || 1), run = false, t = 0;
    let ptr = { x: -1, y: -1, lx: -1, ly: -1, last: 0 };
    function init() { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cell = W < 600 ? 13 : 15;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / cell); rows = Math.ceil(H / cell); field = new Float32Array(cols * rows);
      ctx.font = '500 ' + (cell * 0.95) + 'px "Geist Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; }
    init(); window.addEventListener('resize', init);
    function stamp(x, y, power) { const cx = x / cell, cy = y / cell, R = W < 600 ? 4.5 : 6;
      for (let j = Math.max(0, Math.floor(cy - R)); j < Math.min(rows, Math.ceil(cy + R)); j++)
        for (let i = Math.max(0, Math.floor(cx - R)); i < Math.min(cols, Math.ceil(cx + R)); i++) {
          const d = Math.hypot(i - cx, j - cy); if (d < R) { const k = j * cols + i; field[k] = Math.min(1.4, field[k] + power * (1 - d / R)); } } }
    function move(x, y) { const r = cv.getBoundingClientRect(); const nx = x - r.left, ny = y - r.top;
      if (ptr.lx >= 0) { const steps = Math.ceil(Math.hypot(nx - ptr.lx, ny - ptr.ly) / (cell * 0.8)); for (let s = 1; s <= steps; s++) stamp(ptr.lx + (nx - ptr.lx) * s / steps, ptr.ly + (ny - ptr.ly) * s / steps, 0.22); }
      ptr.lx = nx; ptr.ly = ny; ptr.last = performance.now(); }
    const sec = $('.ch-contact');
    sec.addEventListener('pointermove', (e) => move(e.clientX, e.clientY), { passive: true });
    sec.addEventListener('touchmove', (e) => { const tt = e.touches[0]; if (tt) move(tt.clientX, tt.clientY); }, { passive: true });
    sec.addEventListener('pointerleave', () => { ptr.lx = -1; });
    let gx = -1, gy = -1;
    function draw() {
      t += 0.016;
      // ghost pointer when idle so the wake is alive on phones too
      if (performance.now() - ptr.last > 2200 && !reduce) {
        const nx = W * (0.5 + 0.42 * Math.sin(t * 0.9)), ny = H * (0.5 + 0.4 * Math.sin(t * 1.37 + 1));
        if (gx >= 0) { const steps = Math.ceil(Math.hypot(nx - gx, ny - gy) / (cell * 0.8)); for (let s = 1; s <= steps; s++) stamp(gx + (nx - gx) * s / steps, gy + (ny - gy) * s / steps, 0.2); }
        gx = nx; gy = ny;
      } else { gx = -1; }
      ctx.clearRect(0, 0, W, H);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = j * cols + i; field[k] *= 0.965;
        const base = (Math.sin(i * 0.22 + t * 0.8) + Math.sin(j * 0.17 - t * 0.6) + Math.sin((i + j) * 0.11 + t * 0.4)) / 3;
        const ambient = Math.max(0, base) * 0.3;
        const v = Math.min(1, field[k] + ambient);
        if (v < 0.035) continue;
        const ci = Math.min(RAMP.length - 1, Math.floor(v * RAMP.length));
        const hot = field[k];
        ctx.fillStyle = hot > 0.08 ? COLS[Math.min(COLS.length - 1, 1 + Math.floor(hot * 3.2))] : 'rgba(255,255,255,0.42)';
        ctx.globalAlpha = Math.min(1, 0.25 + v);
        ctx.fillText(RAMP[ci], i * cell + cell / 2, j * cell + cell / 2);
      }
      ctx.globalAlpha = 1;
      if (run && !reduce) requestAnimationFrame(draw);
    }
    whenVisible(cv, (v) => { const was = run; run = v; if (v && !was) requestAnimationFrame(draw); });
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => { init(); draw(); });
  })();
})();
