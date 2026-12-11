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
  /* Calendar: one coordinated range picker for arrival and departure */
  const cal = form.querySelector('[data-cal]');
  const monthsEl = cal.querySelector('[data-cal-months]');
  const statusEl = cal.querySelector('[data-cal-status]');
  const prevBtn = cal.querySelector('[data-cal-prev]');
  const nextBtn = cal.querySelector('[data-cal-next]');
  const MONTHS = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
  const DAYS = ['Lu','Ma','Me','Gi','Ve','Sa','Do'];
  const long = v => new Date(v + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const short = v => new Date(v + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  const nights = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const twoUp = () => matchMedia("(min-width: 701px)").matches;
  const sel = { start: '', end: '', phase: 'start', hover: '', view: today.slice(0, 7), focus: '', opener: null };
  [inEl, outEl].forEach(el => { el.dataset.value = ''; });

  const setField = (el, v) => { el.dataset.value = v; el.value = fmt(v); if (v) clearError(el); };
  const addMonths = (ym, n) => { const d = new Date(ym + '-15T12:00:00'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
  const markPhase = () => {
    inEl.closest('.booking__field').classList.toggle('is-picking', !cal.hidden && sel.phase === 'start');
    outEl.closest('.booking__field').classList.toggle('is-picking', !cal.hidden && sel.phase === 'end');
  };
  const status = () => {
    if (sel.start && sel.end) { const n = nights(sel.start, sel.end); statusEl.innerHTML = `<b>${n} ${n === 1 ? 'notte' : 'notti'}</b> · ${short(sel.start)} – ${short(sel.end)}`; }
    else statusEl.textContent = sel.phase === 'start' ? 'Scegli il giorno di arrivo' : 'Ora scegli il giorno di partenza';
  };

  const month = ym => {
    const [y, m] = ym.split('-').map(Number);
    const first = new Date(y, m - 1, 1), lead = (first.getDay() + 6) % 7, count = new Date(y, m, 0).getDate();
    const end = sel.end || (sel.phase === 'end' && sel.start && sel.hover > sel.start ? sel.hover : '');
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span class="cal__day is-blank" aria-hidden="true"></span>';
    for (let d = 1; d <= count; d++) {
      const v = `${ym}-${String(d).padStart(2, '0')}`;
      const past = v < today;
      const cls = ['cal__day'];
      if (v === today) cls.push('is-today');
      if (v === sel.start) cls.push('is-start');
      if (v === sel.start && end) cls.push('is-range');
      if (v === end) cls.push('is-end');
      if (sel.start && end && v > sel.start && v < end) cls.push('is-in');
      if (sel.start && end && !sel.end) cls.push('is-preview');
      const picked = v === sel.start || v === sel.end;
      cells += `<button type="button" class="${cls.join(' ')}" data-day="${v}" tabindex="-1"${past ? ' disabled' : ''} aria-pressed="${picked}" aria-label="${long(v)}${v === sel.start ? ', arrivo' : v === sel.end ? ', partenza' : ''}"><span>${d}</span></button>`;
    }
    return `<div class="cal__month"><p class="cal__title"><span>${MONTHS[m - 1]}</span> ${y}</p>`
      + `<div class="cal__grid" role="group" aria-label="${MONTHS[m - 1]} ${y}">${DAYS.map(d => `<span class="cal__wd" aria-hidden="true">${d}</span>`).join('')}${cells}</div></div>`;
  };

  const render = () => {
    const n = twoUp() ? 2 : 1;
    monthsEl.innerHTML = Array.from({ length: n }, (_, i) => month(addMonths(sel.view, i))).join('');
    prevBtn.disabled = sel.view <= today.slice(0, 7);
    if (!sel.focus || sel.focus.slice(0, 7) < sel.view || sel.focus.slice(0, 7) > addMonths(sel.view, n - 1))
      sel.focus = [sel.phase === 'end' ? sel.start : '', sel.start, today].find(v => v && v.slice(0, 7) >= sel.view && v.slice(0, 7) <= addMonths(sel.view, n - 1)) || sel.view + '-01';
    if (sel.focus < today) sel.focus = today;
    const f = monthsEl.querySelector(`[data-day="${sel.focus}"]`);
    if (f) f.tabIndex = 0;
    status(); markPhase();
  };

  /* Sheets open above the booking strip; when the big logo leaves no room, they cover the strip instead */
  const place = pop => {
    pop.classList.remove('is-over');
    if (!twoUp()) return;
    const header = document.querySelector('.site-header');
    const light = document.querySelector('.wordmark__light');
    let safe = header.getBoundingClientRect().bottom;
    if (light && getComputedStyle(light).opacity !== '0') safe = Math.max(safe, light.getBoundingClientRect().bottom);
    if (pop.getBoundingClientRect().top < safe + 16) pop.classList.add('is-over');
  };
  const openCal = (phase, opener) => {
    sel.start = inEl.dataset.value; sel.end = outEl.dataset.value;
    sel.phase = phase === 'end' && sel.start ? 'end' : 'start';
    sel.opener = opener; sel.hover = ''; sel.focus = '';
    sel.view = (sel.start || today).slice(0, 7);  /* the whole stay stays in view */
    cal.hidden = false;
    [inEl, outEl].forEach(el => el.setAttribute('aria-expanded', 'true'));
    render(); place(cal);
    const f = monthsEl.querySelector('[tabindex="0"]'); if (f) f.focus({ preventScroll: true });
  };
  const closeCal = (returnFocus = true) => {
    if (cal.hidden) return;
    cal.hidden = true; markPhase();
    [inEl, outEl].forEach(el => el.setAttribute('aria-expanded', 'false'));
    if (returnFocus && sel.opener) sel.opener.focus({ preventScroll: true });
  };

  const pick = v => {
    if (sel.phase === 'start' || !sel.start || v <= sel.start) {
      sel.start = v; sel.end = ''; sel.phase = 'end';
      setField(inEl, v); setField(outEl, '');
    } else {
      sel.end = v; setField(outEl, v);
    }
    sel.focus = v; sel.hover = '';
    render();
    const f = monthsEl.querySelector(`[data-day="${v}"]`); if (f) f.focus({ preventScroll: true });
    if (sel.end) setTimeout(() => closeCal(), 260);
  };

  [[inEl, 'start'], [outEl, 'end']].forEach(([el, phase]) => {
    el.addEventListener('click', () => openCal(phase, el));
    el.addEventListener('keydown', e => { if (['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); openCal(phase, el); } });
  });
  monthsEl.addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b && !b.disabled) pick(b.dataset.day); });
  monthsEl.addEventListener('pointerover', e => {
    const b = e.target.closest('[data-day]');
    if (!b || sel.phase !== 'end' || !sel.start || sel.end || b.dataset.day === sel.hover) return;
    sel.hover = b.dataset.day;
    monthsEl.querySelectorAll('[data-day]').forEach(x => {
      const v = x.dataset.day, on = sel.hover > sel.start;
      x.classList.toggle('is-in', on && v > sel.start && v < sel.hover);
      x.classList.toggle('is-end', on && v === sel.hover);
      x.classList.toggle('is-preview', on);
      x.classList.toggle('is-range', on && v === sel.start);
    });
  });
  monthsEl.addEventListener('keydown', e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    let next = '';
    if (step) next = addDays(b.dataset.day, step);
    else if (e.key === 'PageUp' || e.key === 'PageDown') { const d = new Date(b.dataset.day + 'T12:00:00'); d.setMonth(d.getMonth() + (e.key === 'PageDown' ? 1 : -1)); next = iso(d); }
    else if (e.key === 'Home') next = addDays(b.dataset.day, -((new Date(b.dataset.day + 'T12:00:00').getDay() + 6) % 7));
    else if (e.key === 'End') next = addDays(b.dataset.day, 6 - ((new Date(b.dataset.day + 'T12:00:00').getDay() + 6) % 7));
    else return;
    e.preventDefault();
    if (next < today) next = today;
    sel.focus = next;
    const n = twoUp() ? 2 : 1;
    if (next.slice(0, 7) < sel.view) sel.view = next.slice(0, 7);
    else if (next.slice(0, 7) > addMonths(sel.view, n - 1)) sel.view = addMonths(next.slice(0, 7), 1 - n);
    render();
    monthsEl.querySelector(`[data-day="${next}"]`)?.focus({ preventScroll: true });
  });
  prevBtn.addEventListener('click', () => { sel.view = addMonths(sel.view, -1); sel.focus = ''; render(); });
  nextBtn.addEventListener('click', () => { sel.view = addMonths(sel.view, 1); sel.focus = ''; render(); });
  cal.querySelector('[data-cal-clear]').addEventListener('click', () => {
    sel.start = sel.end = sel.hover = ''; sel.phase = 'start';
    setField(inEl, ''); setField(outEl, ''); render();
  });
  cal.querySelector('[data-cal-done]').addEventListener('click', () => closeCal());
  cal.querySelector('[data-cal-close]').addEventListener('click', () => closeCal());
  cal.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); closeCal(); }
    if (e.key === 'Tab') { /* keep focus inside the dialog */
      const f = [...cal.querySelectorAll('button:not([disabled])')].filter(x => x.tabIndex >= 0 && x.offsetParent);
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  document.addEventListener('pointerdown', e => {
    if (!cal.hidden && !cal.contains(e.target) && e.target !== inEl && e.target !== outEl) closeCal(false);
  });
  addEventListener('scroll', () => { if (!cal.hidden && twoUp() && scrollY > 80) closeCal(false); }, { passive: true });
  matchMedia('(min-width: 701px)').addEventListener('change', () => { if (!cal.hidden) render(); });
  addEventListener('resize', () => { if (!cal.hidden) place(cal); if (!guestsPop.hidden) place(guestsPop); });


  /* Guests: adults, children and each child's age */
  const guestsPop = form.querySelector('[data-guests]');
  const guestsBtn = form.querySelector('[data-guests-open]');
  const guestsVal = form.querySelector('[data-guests-value]');
  const agesWrap = guestsPop.querySelector('[data-ages]');
  const agesList = guestsPop.querySelector('[data-ages-list]');
  const guests = { adults: 2, children: 0, ages: [] };
  const LIMITS = { adults: [1, 4], children: [0, 4] };
  const ageOptions = sel => '<option value="" disabled' + (sel === '' ? ' selected' : '') + '>Età</option>'
    + Array.from({ length: 18 }, (_, a) => `<option value="${a}"${String(sel) === String(a) ? ' selected' : ''}>${a === 0 ? 'meno di 1 anno' : a === 1 ? '1 anno' : a + ' anni'}</option>`).join('');
  const guestsText = () => {
    const a = `${guests.adults} ${guests.adults === 1 ? 'adulto' : 'adulti'}`;
    return guests.children ? `${a} · ${guests.children} ${guests.children === 1 ? 'bambino' : 'bambini'}` : a;
  };
  const renderGuests = () => {
    ['adults', 'children'].forEach(k => {
      guestsPop.querySelector(`[data-count="${k}"]`).textContent = guests[k];
      guestsPop.querySelectorAll(`[data-step="${k}"]`).forEach(b => {
        const dir = +b.dataset.dir;
        b.disabled = dir < 0 ? guests[k] <= LIMITS[k][0] : guests[k] >= LIMITS[k][1];
      });
    });
    guests.ages = guests.ages.slice(0, guests.children);
    while (guests.ages.length < guests.children) guests.ages.push('');
    agesWrap.hidden = !guests.children;
    agesList.innerHTML = guests.ages.map((age, i) =>
      `<label class="guests__age"><span>Bambino ${i + 1}</span><select data-age="${i}">${ageOptions(age)}</select></label>`).join('');
    guestsVal.textContent = guestsText();
  };
  const openGuests = () => {
    closeCal(false);
    guestsPop.hidden = false; guestsBtn.setAttribute('aria-expanded', 'true');
    guestsBtn.closest('.booking__field').classList.add('is-picking');
    renderGuests();
    const field = guestsBtn.closest('.booking__field');
    guestsPop.style.left = twoUp() ? Math.max(0, Math.min(field.offsetLeft, form.clientWidth - guestsPop.offsetWidth)) + 'px' : '';
    place(guestsPop);
    guestsPop.querySelector('button:not([disabled])').focus({ preventScroll: true });
  };
  const closeGuests = (returnFocus = true) => {
    if (guestsPop.hidden) return;
    guestsPop.hidden = true; guestsBtn.setAttribute('aria-expanded', 'false');
    guestsBtn.closest('.booking__field').classList.remove('is-picking');
    if (returnFocus) guestsBtn.focus({ preventScroll: true });
  };
  guestsBtn.addEventListener('click', () => guestsPop.hidden ? openGuests() : closeGuests());
  guestsPop.addEventListener('click', e => {
    const b = e.target.closest('[data-step]');
    if (!b || b.disabled) return;
    guests[b.dataset.step] += +b.dataset.dir;
    renderGuests(); place(guestsPop);
    const same = guestsPop.querySelector(`[data-step="${b.dataset.step}"][data-dir="${b.dataset.dir}"]`);
    (same.disabled ? guestsPop.querySelector(`[data-step="${b.dataset.step}"]:not([disabled])`) : same)?.focus({ preventScroll: true });
    if (b.dataset.step === 'children' && +b.dataset.dir > 0) agesList.querySelector(`[data-age="${guests.children - 1}"]`)?.closest('.guests__age').classList.add('is-new');
  });
  agesList.addEventListener('change', e => {
    const s = e.target.closest('[data-age]'); if (!s) return;
    guests.ages[+s.dataset.age] = s.value;
    s.closest('.guests__age').classList.remove('is-invalid');
    if (!guestsPop.querySelector('.guests__age.is-invalid')) clearError(guestsBtn);
  });
  guestsPop.querySelector('[data-guests-done]').addEventListener('click', () => closeGuests());
  guestsPop.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); closeGuests(); }
    if (e.key === 'Tab') {
      const f = [...guestsPop.querySelectorAll('button:not([disabled]), select')];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  document.addEventListener('pointerdown', e => {
    if (!guestsPop.hidden && !guestsPop.contains(e.target) && !guestsBtn.contains(e.target)) closeGuests(false);
  });
  addEventListener('scroll', () => { if (!guestsPop.hidden && twoUp() && scrollY > 80) closeGuests(false); }, { passive: true });
  [inEl, outEl].forEach(el => el.addEventListener('click', () => closeGuests(false)));

  const val = el => el.dataset.value;
  const clearError = el => {
    el.closest('.booking__field').classList.remove('is-invalid');
    el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby');
    if (!form.querySelector('.is-invalid')) err.hidden = true;
  };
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
    const missing = guests.ages.findIndex(a => a === '');
    if (missing > -1) {
      openGuests();
      const s = agesList.querySelector(`[data-age="${missing}"]`);
      s.closest('.guests__age').classList.add('is-invalid');
      err.textContent = `Indica l'età del bambino ${missing + 1}.`; err.hidden = false;
      guestsBtn.closest('.booking__field').classList.add('is-invalid');
      guestsBtn.setAttribute('aria-describedby', 'booking-error');
      s.focus({ preventScroll: true });
      return;
    }
    const adults = guests.adults;
    const url = 'https://www.radissonhotels.com/it-it/booking/room-display?hotelCode=ITZHSAAA'
      + '&checkInDate=' + a + '&checkOutDate=' + b
      + '&adults%5B%5D=' + adults + '&children%5B%5D=' + guests.children
      + (guests.children ? '&aoc%5B%5D=' + guests.ages.join(',') : '') + '&searchType=lowest';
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
