(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)').matches;
  /* Desktop with a mouse gets the scroll choreography; the class is set at once so layout never jumps */
  const motion = !reduce && wide;
  if (motion) document.documentElement.classList.add('motion');
  let heroEnd = null;

  /* Hero video: sources attach after the page has loaded; poster holds the frame until then */
  const vid = document.querySelector('[data-hero-video]');
  const vbtn = document.querySelector('[data-video-toggle]');
  if (vid) {
    const setPaused = paused => {
      vbtn.classList.toggle('is-paused', paused);
      vbtn.setAttribute('aria-label', paused ? 'Riproduci il video' : 'Metti in pausa il video');
    };
    let userPaused = reduce;
    setPaused(userPaused);
    let attached = false;
    const attach = () => {
      if (attached) return;
      attached = true;
      vid.querySelectorAll('source[data-src]').forEach(s => { s.src = s.dataset.src; s.removeAttribute('data-src'); });
      vid.load();
    };
    /* reduced motion: the film is only fetched if the visitor asks for it */
    const start = () => { if (userPaused) return; attach(); vid.play().catch(() => {}); };
    if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
    vbtn.addEventListener('click', () => {
      if (vid.paused) { userPaused = false; attach(); vid.play().catch(() => {}); } else { userPaused = true; vid.pause(); }
      setPaused(userPaused);
    });
  }

  /* Header: transparent over the hero, linen once the page moves */
  const header = document.querySelector('[data-header]');
  const hero = document.querySelector('.hero');
  const setHeader = () => {
    const limit = heroEnd != null ? heroEnd - 120 : (hero ? hero.offsetHeight - 120 : 80);
    header.classList.toggle('is-solid', window.scrollY > limit);
  };
  setHeader();
  addEventListener('scroll', setHeader, { passive: true });

  /* Mobile menu */
  const toggle = document.querySelector('[data-menu-toggle]');
  const menu = document.querySelector('[data-menu]');
  const closeMenu = () => {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = 'Menu';
    document.body.style.overflow = '';
  };
  toggle.addEventListener('click', () => {
    const open = menu.hidden;
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Chiudi' : 'Menu';
    document.body.style.overflow = open ? 'hidden' : '';
    header.classList.toggle('is-menu', open);
  });
  menu.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { closeMenu(); toggle.focus(); } });

  /* Booking: dates go to the Radisson booking engine used by Veridia */
  const form = document.querySelector('[data-booking]');
  const inEl = form.querySelector('[data-in]');
  const outEl = form.querySelector('[data-out]');
  const err = form.querySelector('[data-error]');
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const today = iso(new Date());
  const fmt = v => v ? new Date(v + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  /* text field shows a written date; focus turns it into the native picker */
  [inEl, outEl].forEach(el => {
    el.dataset.value = '';
    const toDate = () => { if (el.type === 'date') return; el.type = 'date'; el.value = el.dataset.value; try { el.showPicker(); } catch (e) {} };
    el.addEventListener('focus', toDate);
    el.addEventListener('click', toDate);
    el.addEventListener('change', () => { el.dataset.value = el.value; });
    el.addEventListener('blur', () => { el.dataset.value = el.value || el.dataset.value; el.type = 'text'; el.value = fmt(el.dataset.value); });
  });
  const val = el => el.dataset.value || (el.type === 'date' ? el.value : '');
  inEl.min = today;
  outEl.min = addDays(today, 1);
  const clearError = el => {
    el.closest('.booking__field').classList.remove('is-invalid');
    el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby');
    if (!form.querySelector('.is-invalid')) err.hidden = true;
  };
  [inEl, outEl].forEach(el => el.addEventListener('change', () => clearError(el)));
  inEl.addEventListener('change', () => {
    const a = inEl.value; if (!a) return;
    outEl.min = addDays(a, 1);
    const b = outEl.dataset.value;
    if (!b || b <= a) { outEl.dataset.value = addDays(a, 3); outEl.value = fmt(outEl.dataset.value); clearError(outEl); }
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const a = val(inEl), b = val(outEl);
    const fail = (msg, el) => {
      err.textContent = msg; err.hidden = false;
      el.closest('.booking__field').classList.add('is-invalid');
      el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'booking-error');
      el.focus();
    };
    if (!a) return fail('Scegli la data di arrivo.', inEl);
    if (!b) return fail('Scegli la data di partenza.', outEl);
    if (b <= a) return fail('La partenza deve essere dopo l’arrivo.', outEl);
    const adults = form.querySelector('[data-adults]').value;
    const url = 'https://www.radissonhotels.com/it-it/booking/room-display?hotelCode=ITZHSAAA'
      + '&checkInDate=' + a + '&checkOutDate=' + b
      + '&adults%5B%5D=' + adults + '&children%5B%5D=0&searchType=lowest';
    window.open(url, '_blank', 'noopener');
  });

  /* Sticky botanical field: three sentences, three plants */
  const field = document.querySelector('[data-field]');
  const fieldFallback = () => {
  if (field) {
    const lines = field.querySelectorAll('[data-line]');
    const plants = field.querySelectorAll('[data-plant]');
    const caption = field.querySelector('[data-caption]');
    const names = ['Arbutus unedo · corbezzolo', 'Myrtus communis · mirto', 'Pistacia lentiscus · lentisco'];
    let current = 0;
    const show = i => {
      if (i === current) return;
      current = i;
      lines.forEach((l, k) => l.classList.toggle('is-on', k === i));
      plants.forEach((p, k) => p.classList.toggle('is-on', k === i));
      caption.textContent = names[i];
    };
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) show(Number(en.target.dataset.step)); });
    }, { rootMargin: '-50% 0px -50% 0px' });
    field.querySelectorAll('[data-step]').forEach(s => io.observe(s));
  }
  };
  if (!motion) fieldFallback();

  /* Rooms: hovering a name brings its photograph forward */
  const list = document.querySelector('[data-rooms]');
  if (list) {
    const imgs = document.querySelectorAll('[data-room-img]');
    let front = 0;
    const links = list.querySelectorAll('a[data-img]');
    links.forEach(a => { const pre = new Image(); pre.src = a.dataset.img; });
    const pick = a => {
      if (a.classList.contains('is-on')) return;
      links.forEach(l => l.classList.toggle('is-on', l === a));
      const next = 1 - front;
      imgs[next].src = a.dataset.img;
      const swap = () => { imgs[next].classList.add('is-on'); imgs[front].classList.remove('is-on'); front = next; };
      if (reduce || imgs[next].complete) swap(); else imgs[next].onload = swap;
    };
    links.forEach(a => {
      a.addEventListener('mouseenter', () => pick(a));
      a.addEventListener('focus', () => pick(a));
    });
  }

  if (!motion) return;

  /* GSAP is fetched only here, so phones and reduced-motion visitors never download it */
  const load = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
  load('/assets/anteprime/veridia-home-ejfqdm/assets/js/gsap.min.js')
    .then(() => Promise.all([load('/assets/anteprime/veridia-home-ejfqdm/assets/js/ScrollTrigger.min.js'), load('/assets/anteprime/veridia-home-ejfqdm/assets/js/ScrollSmoother.min.js')]))
    .then(choreograph)
    .catch(() => { document.documentElement.classList.remove('motion'); fieldFallback(); });

  function choreograph() {
  /* ---------- Scroll choreography after belvederebellagio.com: smooth scroll, pinned scenes, reveals ---------- */
  gsap.registerPlugin(ScrollTrigger, ScrollSmoother);
  const smoother = ScrollSmoother.create({ wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 1, smoothTouch: 0 });
  const ease = 'power3.out';

  /* In-page links go through the smoother */
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    const target = (id === '#top' || id === '#prenota') ? 0 : document.querySelector(id);
    if (target == null) return;
    e.preventDefault();
    if (!menu.hidden) closeMenu();
    smoother.scrollTo(target, true, 'top 72px');
  }));

  /* 1. Hero: pinned; the headline and booking strip lift away, the second statement rises on the same film */
  const veil = document.createElement('div');
  veil.className = 'hero__veil';
  hero.insertBefore(veil, hero.querySelector('[data-hero-first]'));
  const heroTl = gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: '+=110%', pin: true, scrub: true,
    onRefresh: self => { heroEnd = self.end; setHeader(); } } });
  heroTl
    .to('.hero__title', { yPercent: -70, opacity: 0, ease: 'power2.in', duration: .45 }, 0)
    .to('.booking', { y: 80, opacity: 0, ease: 'power2.in', duration: .35 }, 0)
    .to('.hero__img', { y: -80, scale: 1.08, ease: 'none', duration: 1 }, 0)
    .to(veil, { opacity: .58, ease: 'none', duration: .5 }, .15)
    .fromTo('[data-hero-second]', { autoAlpha: 0, y: 70 }, { autoAlpha: 1, y: 0, ease, duration: .45 }, .45);

  /* 2. Field: pinned; sentences and engravings change while two photo columns drift upward at different speeds */
  const f = document.querySelector('[data-field]');
  const lines = gsap.utils.toArray('[data-line]', f);
  const plants = gsap.utils.toArray('[data-plant]', f);
  const caption = f.querySelector('[data-caption]');
  const names = ['Arbutus unedo · corbezzolo', 'Myrtus communis · mirto', 'Pistacia lentiscus · lentisco'];
  gsap.set(lines, { opacity: 0, y: 50 }); gsap.set(lines[0], { opacity: 1, y: 0 });
  gsap.set(plants, { opacity: 0 }); gsap.set(plants[0], { opacity: .2 });
  const fieldTl = gsap.timeline({ scrollTrigger: { trigger: f, start: 'top top', end: '+=260%', pin: true, scrub: 1,
    onUpdate: self => { caption.textContent = names[Math.min(2, Math.floor(self.progress * 3))]; } } });
  [1, 2].forEach(i => {
    fieldTl
      .to(lines[i - 1], { opacity: 0, y: -50, ease: 'power2.in', duration: .35 }, i - .2)
      .to(plants[i - 1], { opacity: 0, duration: .4 }, i - .2)
      .to(lines[i], { opacity: 1, y: 0, ease, duration: .35 }, i + .15)
      .to(plants[i], { opacity: .2, duration: .4 }, i + .1);
  });
  fieldTl.to({}, { duration: .6 }, 2.4);
  fieldTl.fromTo('[data-progress]', { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: 3 }, 0);
  gsap.utils.toArray('[data-col]', f).forEach((col, k) => {
    fieldTl.fromTo(col, { y: () => innerHeight * (k ? .9 : .6) }, { y: () => -col.offsetHeight * (k ? .85 : 1.05), ease: 'none', duration: 3 }, 0);
  });

  /* 3. Image reveals: frames open from the centre while the picture settles */
  gsap.utils.toArray('[data-reveal]').forEach(el => {
    const r = getComputedStyle(el).borderTopLeftRadius;
    const settle = el.hasAttribute('data-parallax') ? 1.14 : 1;
    gsap.fromTo(el, { clipPath: `inset(14% 12% 14% 12% round ${r})` }, { clipPath: `inset(0% 0% 0% 0% round ${r})`, ease, duration: 1.5,
      scrollTrigger: { trigger: el, start: 'top 85%' } });
    gsap.fromTo(el.querySelectorAll('img'), { scale: 1.25 }, { scale: settle, ease, duration: 1.8, scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
  gsap.utils.toArray('[data-reveal-group]').forEach(g => {
    gsap.fromTo(g.children, { clipPath: 'inset(100% 0% 0% 0% round 12px)' }, { clipPath: 'inset(0% 0% 0% 0% round 12px)', ease, duration: 1.3, stagger: .14,
      scrollTrigger: { trigger: g, start: 'top 85%' } });
  });

  /* 4. Parallax on full-bleed photographs */
  gsap.utils.toArray('[data-parallax]').forEach(el => {
    const img = el.querySelector('img');
    if (!el.hasAttribute('data-reveal')) gsap.set(img, { scale: 1.14 });
    gsap.fromTo(img, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  /* 5. Headlines and their paragraphs rise in */
  gsap.utils.toArray('.section-head, .name__panel, .sea__text, .table__cols, .days__list').forEach(block => {
    const kids = block.matches('.section-head') ? block.children : block.querySelectorAll('h2, h3, p, dl, a, article');
    gsap.from(kids, { y: 60, opacity: 0, ease, duration: 1.2, stagger: .1, scrollTrigger: { trigger: block, start: 'top 86%' } });
  });

  /* 6. Rooms: the photograph holds while the list passes (desktop) */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', () => {
    const fig = document.querySelector('.rooms__figure');
    ScrollTrigger.create({ trigger: fig, start: 'top 112px', endTrigger: '.rooms__list', end: () => `bottom ${112 + fig.offsetHeight}px`, pin: true, pinSpacing: false });
  });

  /* 7. Close: the offers hold still and the last scene slides over them */
  ScrollTrigger.create({ trigger: '.offers', start: 'bottom bottom', end: '+=100%', pin: true, pinSpacing: false });
  const close = document.querySelector('[data-close]');
  gsap.fromTo('.close__img', { scale: 1.2 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: close, start: 'top bottom', end: 'bottom bottom', scrub: true } });
  gsap.from('.close__text > *', { y: 60, opacity: 0, ease, duration: 1.2, stagger: .12, scrollTrigger: { trigger: close, start: 'top 55%' } });

  if (document.readyState === 'complete') ScrollTrigger.refresh(); else addEventListener('load', () => ScrollTrigger.refresh());
  }
})();
