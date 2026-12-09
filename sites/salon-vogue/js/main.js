/* =========================================================
   SALON VOGUE — motor scroll cinematic (JS pur)
   - secvențe de cadre (canvas) legate de scroll
   - încărcare leneșă a cadrelor per secțiune (IntersectionObserver)
   - inel 3D, marquee, reveal, meniu mobil
   ========================================================= */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const vh = () => window.innerHeight;

  /* ---------- Lenis (scroll fin) ---------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1.25, touchMultiplier: 1.6 });
  }

  /* ---------- progres secțiune sticky: 0 → 1 ---------- */
  const progressOf = (sec) => {
    const r = sec.getBoundingClientRect();
    const total = r.height - vh();
    return total > 0 ? clamp(-r.top / total) : 0;
  };

  /* ---------- secvențe de cadre ---------- */
  class Sequence {
    constructor(el) {
      this.el = el;
      this.canvas = el.querySelector('canvas');
      this.ctx = this.canvas.getContext('2d');
      // pe telefon folosim un cadru din 2 => jumătate din date, scroll la fel de fluid
      this.step = matchMedia('(max-width: 767px)').matches ? 2 : 1;
      this.total = +el.dataset.frames;
      this.count = Math.ceil(this.total / this.step);
      this.path = el.dataset.path;               // ex: assets/frames/produse/frame_
      this.ext = el.dataset.ext || 'jpg';
      this.frames = new Array(this.count);
      this.loaded = false;
      this.current = -1;
      this.target = 0;
      this.shown = 0;
      this.section = el.closest('[data-cine]');
      this.resize();
      this.load(0, true);                        // primul cadru imediat (poster)
    }
    src(i) { return `${this.path}${String(Math.min(i * this.step, this.total - 1) + 1).padStart(4, '0')}.${this.ext}`; }
    load(i, draw) {
      if (this.frames[i]) return Promise.resolve(this.frames[i]);
      const img = new Image();
      img.decoding = 'async';
      img.src = this.src(i);
      const p = (img.decode ? img.decode() : new Promise(r => (img.onload = r)))
        .then(() => { this.frames[i] = img; if (draw) this.draw(i, true); return img; })
        .catch(() => null);
      return p;
    }
    loadAll() {
      if (this.loaded) return;
      this.loaded = true;
      // încarcă în ordine, câte 6 în paralel
      let next = 1;
      const worker = () => next < this.count ? this.load(next++).then(worker) : null;
      const par = this.step > 1 ? 4 : 6;
      for (let k = 0; k < par; k++) worker();
    }
    resize() {
      // clientWidth/Height = mărimea reală din layout (getBoundingClientRect e deformat de rotateY)
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
      this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
      this.current = -1;
      this.draw(Math.round(this.shown), true);
    }
    nearest(i) {
      if (this.frames[i]) return i;
      for (let d = 1; d < this.count; d++) {
        if (this.frames[i - d]) return i - d;
        if (this.frames[i + d]) return i + d;
      }
      return -1;
    }
    draw(i, force) {
      const k = this.nearest(clamp(i, 0, this.count - 1));
      if (k < 0 || (!force && k === this.current)) return;
      const img = this.frames[k], c = this.canvas;
      const s = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight); // object-fit: cover
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      this.ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
      this.current = k;
    }
    update() {
      const p = progressOf(this.section);
      this.target = p * (this.count - 1);
      this.shown = reduce ? this.target : lerp(this.shown, this.target, 0.18);
      this.draw(Math.round(this.shown));
      return p;
    }
  }

  const seqs = [...document.querySelectorAll('[data-seq]')].map(el => new Sequence(el));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { const s = seqs.find(q => q.section === e.target); if (s) s.loadAll(); io.unobserve(e.target); }
    }), { rootMargin: '120% 0px' });
    seqs.forEach(s => io.observe(s.section));
  } else seqs.forEach(s => s.loadAll());

  /* ---------- elemente animate ---------- */
  const heroSec = document.querySelector('.cine-hero');
  const heroWin = document.querySelector('.hero-window');
  const heroCopy = document.querySelector('.hero-copy');
  const prodSec = document.querySelector('.cine-produse');
  const prodWin = document.querySelector('.produse-window');
  const prodImg = document.querySelector('.produse-img');
  const steps = [...document.querySelectorAll('.steps li')];
  const ringSec = document.querySelector('.cine-ring');
  const ring = document.querySelector('.ring');
  const header = document.querySelector('.site-header');
  const darkTop = document.body.classList.contains('page-dark-top');

  // inel 3D: așază pozele pe un cilindru
  let ringRadius = 0;
  const layoutRing = () => {
    if (!ring) return;
    const items = [...ring.children];
    const w = ring.offsetWidth;
    ringRadius = Math.round((w / 2) / Math.tan(Math.PI / items.length) * 1.18);
    items.forEach((f, i) => { f.style.transform = `rotateY(${(360 / items.length) * i}deg) translateZ(${ringRadius}px)`; });
  };
  layoutRing();

  // recenzii (Acasă): banda orizontală — înălțimea secțiunii = lungimea benzii
  const revSec = document.querySelector('.cine-rev');
  const revTrack = revSec && revSec.querySelector('.rev-track');
  const revBg = revSec && revSec.querySelector('.rev-bg');
  const revBar = revSec && revSec.querySelector('.rev-progress');
  const revSlides = revTrack ? [...revTrack.querySelectorAll('.rev-slide')] : [];
  let revDist = 0;
  const layoutRev = () => {
    if (!revSec) return;
    if (reduce) { revSec.classList.add('static'); return; }
    revDist = Math.max(0, revTrack.scrollWidth - window.innerWidth);
    revSec.style.height = `${revDist + vh() * 1.35}px`;
  };
  layoutRev();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutRev);
  addEventListener('load', layoutRev);

  // recenzii (pagina Recenzii): cardurile se micșorează când vine următorul peste ele
  const stack = [...document.querySelectorAll('.stack-card')];
  let stackTops = [];
  const layoutStack = () => { stackTops = stack.map(c => parseFloat(getComputedStyle(c).top) || 0); };
  layoutStack();

  // marquee cu viteză din scroll
  const track = document.querySelector('.marquee-track');
  let mx = 0, vel = 0, lastY = window.scrollY;

  // reveal la scroll (sweep — nu ratează salturile prin ancore)
  const rvs = [...document.querySelectorAll('.rv')];
  const sweep = () => {
    const lim = vh() * 0.9;
    for (let i = rvs.length - 1; i >= 0; i--) {
      if (rvs[i].getBoundingClientRect().top < lim) { rvs[i].classList.add('in'); rvs.splice(i, 1); }
    }
  };

  const frame = (t) => {
    if (lenis) lenis.raf(t);
    seqs.forEach(s => s.update());

    if (heroSec && heroWin) {
      const p = progressOf(heroSec);
      const rot = reduce ? 0 : lerp(-16, 0, clamp(p * 1.6));
      const sc = lerp(1, 1.06, p);
      heroWin.style.transform = `rotateY(${rot}deg) rotateX(${lerp(4, 0, clamp(p * 1.6))}deg) scale(${sc})`;
      heroWin.style.setProperty('--sx', reduce ? 0 : clamp(p * 1.3).toFixed(3));
      if (heroCopy && !reduce) {
        const q = clamp((p - .55) / .45);
        heroCopy.style.opacity = String(1 - q);
        heroCopy.style.transform = `translateY(${-q * 60}px)`;
      }
    }
    if (prodSec && prodWin) {
      const p = progressOf(prodSec);
      prodWin.style.transform = reduce ? '' : `rotateY(${lerp(7, -5, p).toFixed(2)}deg) translateY(${lerp(20, -20, p).toFixed(1)}px)`;
      if (prodImg && !reduce) { const e = p * p * (3 - 2 * p); prodImg.style.transform = `scale(${lerp(1.02, 1.22, e).toFixed(4)})`; }
      steps.forEach((li, i) => li.classList.toggle('on', p > 0.12 + i * 0.25));
    }
    if (ringSec && ring) {
      const p = progressOf(ringSec);
      ring.style.transform = `translateZ(${-ringRadius}px) rotateX(-6deg) rotateY(${reduce ? 0 : -p * 300}deg)`;
    }
    if (revSec && !reduce) {
      const p = progressOf(revSec);
      const q = clamp((p - 0.06) / 0.88);            // mică pauză la început și la final
      const x = -q * revDist;
      revTrack.style.transform = `translate3d(${x}px,0,0)`;
      if (revBg) revBg.style.transform = `translate(calc(-50% + ${-q * 18}vw), -50%)`;
      if (revBar) revBar.style.setProperty('--p', q.toFixed(4));
      const W = window.innerWidth, ang = W < 700 ? 8 : 14;
      revSlides.forEach(el => {
        const c = el.offsetLeft + el.offsetWidth / 2 + x;
        const off = clamp((c - W / 2) / W, -1, 1);
        el.style.transform = `perspective(1200px) rotateY(${(-off * ang).toFixed(2)}deg) scale(${(1 - Math.abs(off) * 0.1).toFixed(3)})`;
      });
    }
    if (stack.length && !reduce) {
      const H = vh() * 0.7;
      for (let i = 0; i < stack.length - 1; i++) {
        const nt = stack[i + 1].getBoundingClientRect().top;
        const t = clamp(1 - (nt - stackTops[i]) / H);
        stack[i].style.transform = `scale(${(1 - t * 0.07).toFixed(4)})`;
        stack[i].style.setProperty('--t', t.toFixed(3));
      }
    }
    if (track && !reduce) {
      const y = window.scrollY; vel += (y - lastY) * 0.06; lastY = y;
      vel = clamp(vel, -6, 6); vel *= 0.92;
      mx -= 0.35 + Math.abs(vel);
      const half = track.scrollWidth / 2; if (-mx > half) mx += half;
      track.style.transform = `translateX(${mx}px)`;
    }
    if (header) header.classList.toggle('solid', !darkTop || window.scrollY > (heroSec ? heroSec.offsetHeight - 80 : 40));
    sweep();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(() => requestAnimationFrame(frame));

  addEventListener('resize', () => { seqs.forEach(s => s.resize()); layoutRing(); layoutRev(); layoutStack(); }, { passive: true });

  /* ---------- meniu mobil ---------- */
  const burger = document.querySelector('.burger');
  if (burger) {
    const setMenu = (open) => {
      document.body.classList.toggle('menu-open', open);
      document.documentElement.classList.toggle('no-scroll', open);   // telefonul nu mai derulează pagina din spate
      burger.setAttribute('aria-expanded', open);
      burger.setAttribute('aria-label', open ? 'Închide meniul' : 'Deschide meniul');
      if (lenis) open ? lenis.stop() : lenis.start();
    };
    burger.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
    document.querySelectorAll('.nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
    addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); burger.focus(); } });
    matchMedia('(min-width: 861px)').addEventListener('change', e => { if (e.matches) setMenu(false); });
  }

  /* ---------- program: evidențiază ziua curentă ---------- */
  const d = new Date().getDay(); // 0 = duminică
  document.querySelectorAll(`.hours tr[data-day="${d}"]`).forEach(tr => tr.classList.add('today'));

  /* ---------- hartă Google: se încarcă doar la apăsare (economisește ~1 MB) ---------- */
  document.querySelectorAll('[data-map] .map-load').forEach(btn => btn.addEventListener('click', () => {
    const box = btn.closest('[data-map]');
    const f = document.createElement('iframe');
    f.src = box.dataset.map; f.title = box.dataset.title; f.loading = 'lazy';
    f.referrerPolicy = 'no-referrer-when-downgrade'; f.allowFullscreen = true;
    box.innerHTML = ''; box.appendChild(f);
  }));

  /* ---------- an în footer ---------- */
  document.querySelectorAll('[data-year]').forEach(el => (el.textContent = new Date().getFullYear()));
})();
