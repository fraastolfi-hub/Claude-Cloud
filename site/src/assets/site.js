/* Hotel Positioning · comportamenti comuni a tutte le pagine */
(function(){
  var EN = document.documentElement.lang === 'en';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.HP = { reduce: reduce };
  var $$ = function(s,c){ return Array.prototype.slice.call((c||document).querySelectorAll(s)); };

  // marquee: duplica il contenuto per un loop continuo
  $$('.ticker-track').forEach(function(t){ t.innerHTML = t.innerHTML + t.innerHTML + t.innerHTML + t.innerHTML; });

  // reveal on scroll
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){ if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: .12, rootMargin: '0px 0px -40px 0px' });
    $$('.rv,.sec-head,.tl,[data-reveal]').forEach(function(el){ io.observe(el); });
  } else {
    $$('.rv').forEach(function(el){ el.classList.add('in'); });
  }

  // clic sui pulsanti Amazon: stesso evento VaiAmazon di /vai/libro (in GTM ha già attivatore e tag),
  // con da = pagina-posizione (es. libro-alto). Se il tracciamento è attivo si aspetta un attimo prima
  // di uscire dal sito, perché l'evento parta davvero.
  // i link /vai/amazon (passaggio che conta i clic senza cookie) si portano dietro gli utm con cui si è arrivati
  var utm = new URLSearchParams();
  new URLSearchParams(location.search).forEach(function(v, k){ if (/^utm_(source|medium|campaign|content)$/.test(k)) utm.set(k, v); });
  if (utm.toString()) $$('a[href^="/vai/amazon"]').forEach(function(a){ a.href += (a.href.indexOf('?') > -1 ? '&' : '?') + utm.toString(); });

  $$('a[href*="amazon."], a[href^="/vai/amazon"]').forEach(function(a, i, all){
    a.addEventListener('click', function(e){
      if (!window.HPtrack) return;
      var pos = all.length > 1 ? (i === 0 ? 'alto' : i === all.length - 1 ? 'fondo' : 'centro') : 'unico';
      var pag = location.pathname.replace(/^\/|\/$/g, '').replace(/\//g, '-') || 'home';
      HPtrack('VaiAmazon', { da: pag + '-' + pos, pagina: location.pathname, posizione: pos, value: 8.80, currency: 'EUR' });
      var c = window.HPconsent ? HPconsent() : {};
      if (!(c.stats || c.mkt) || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0 || a.target === '_blank') return;
      e.preventDefault();
      setTimeout(function(){ location.href = a.href; }, 300);
    });
  });

  // nav: ombra, menu mobile, barra di lettura, cta fissa su mobile
  var nav = document.querySelector('.nav'), bar = document.querySelector('.readbar');
  var burger = document.querySelector('.burger');
  if (burger) burger.addEventListener('click', function(){
    var open = nav.classList.toggle('open'); burger.setAttribute('aria-expanded', open);
  });
  $$('.mobile-menu a').forEach(function(a){ a.addEventListener('click', function(){ nav.classList.remove('open'); }); });
  function onScroll(){
    // cercati qui e non all'avvio: la CTA fissa e il form arrivano dopo questo script
    var sticky = document.querySelector('.sticky-cta'), stopAt = document.querySelector('[data-sticky-stop], #richiedi');
    var y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
    if (nav) nav.classList.toggle('scrolled', y > 10);
    if (bar) bar.style.width = (h > 0 ? y / h * 100 : 0) + '%';
    if (sticky) {
      var r = stopAt ? stopAt.getBoundingClientRect() : null;
      var onForm = r ? (r.top < innerHeight && r.bottom > 0) : false; // nascosta solo mentre il form è a schermo
      sticky.classList.toggle('show', y > innerHeight * .8 && !onForm);
    }
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // contatori: <b data-count="30" data-prefix="€" data-suffix="M">0</b>
  var co = new IntersectionObserver(function(es){
    es.forEach(function(e){
      if (!e.isIntersecting) return; co.unobserve(e.target);
      var el = e.target, to = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length;
      var pre = el.dataset.prefix || '', suf = el.dataset.suffix || '', t0 = null;
      function fmt(v){ return pre + v.toFixed(dec).replace('.', ',') + suf; }
      if (reduce) { el.textContent = fmt(to); return; }
      (function f(t){ if (!t0) t0 = t; var k = Math.min(1, (t - t0) / 1200); el.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(performance.now());
    });
  }, { threshold: .6 });
  $$('[data-count]').forEach(function(el){ co.observe(el); });

  // form: validazione, barra di avanzamento, stato inviato.
  // <form class="form" data-hp-form> ... campi [required] dentro .field, privacy in .check
  // Invio: Netlify Forms (attributo data-netlify) solo sul dominio pubblicato; in anteprima mostra solo la conferma.
  // Dopo l'invio, la funzione netlify/functions/submission-created.js salva il contatto su Brevo e manda la notifica.
  $$('form[data-hp-form]').forEach(function(f){
    function missing(el){
      if (el.type === 'radio') return !f.querySelector('input[name="' + el.name + '"]:checked');
      return el.type === 'checkbox' ? !el.checked : el.value.trim() === '';
    }
    var req = $$('[required]', f), bar = f.querySelector('.prog i'), txt = f.querySelector('[data-prog-txt]');
    // gruppi di caselle che finiscono in un solo campo (es. canali di prenotazione)
    $$('[data-join]', f).forEach(function(g){
      var out = f.querySelector('#' + g.dataset.join);
      g.addEventListener('change', function(){ out.value = $$('input[type=checkbox]:checked', g).map(function(c){ return c.value; }).join(', '); g.classList.remove('err'); progress(); });
    });
    function bad(el){
      if (missing(el)) return true;
      if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value)) return true;
      if (el.type === 'number') { var n = parseFloat(el.value); if (isNaN(n) || (el.min !== '' && n < +el.min) || (el.max !== '' && n > +el.max)) return true; }
      if (el.dataset.formato && !new RegExp('^(?:' + el.dataset.formato + ')$').test(el.value.trim())) return true;
      return false;
    }
    // gruppi «almeno uno»: <div data-any="id-del-campo-nascosto"> con più campi; il campo nascosto (required) si riempie se almeno uno è compilato
    $$('[data-any]', f).forEach(function(g){
      var out = f.querySelector('#' + g.dataset.any);
      function upd(){ out.value = $$('input:not([type=hidden]),textarea', g).some(function(i){ return i.value.trim(); }) ? '1' : ''; if (out.value) g.classList.remove('err'); }
      g.addEventListener('input', upd); upd();
    });
    // salvataggio nel browser: <form data-save="chiave"> ricorda risposte e passo finché non si invia
    var SAVE = f.dataset.save, saveReady = false;
    function save(){ if (!SAVE) return; try { var o = { step: cur, v: {} }; $$('[name]', f).forEach(function(el){ if (el.type === 'hidden' || el.name === 'bot-field') return; o.v[el.name] = (el.type === 'checkbox' || el.type === 'radio') ? (el.checked ? el.value || 'on' : (o.v[el.name] || '')) : el.value; }); localStorage.setItem(SAVE, JSON.stringify(o)); } catch (e) {} }
    function wrap(el){ return el.type === 'radio' ? el.closest('fieldset') : el.closest('.field,.check'); }
    // errori leggibili anche con un lettore di schermo: il messaggio .em è collegato al campo solo mentre è visibile
    function segna(el, w, b){
      if (el.type === 'hidden') return;
      var em = w && w.querySelector('.em');
      var descr = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean); // può esserci già un testo di aiuto
      if (b) {
        el.setAttribute('aria-invalid', 'true');
        if (em) { if (!em.id) em.id = 'em-' + (++segna.n) + '-' + Math.random().toString(36).slice(2, 7); if (descr.indexOf(em.id) < 0) el.setAttribute('aria-describedby', descr.concat(em.id).join(' ')); }
      } else {
        el.removeAttribute('aria-invalid');
        if (em && em.id && descr.indexOf(em.id) > -1) {
          descr = descr.filter(function(id){ return id !== em.id; });
          if (descr.length) el.setAttribute('aria-describedby', descr.join(' ')); else el.removeAttribute('aria-describedby');
        }
      }
    }
    segna.n = 0;
    function check(list){
      var first = null;
      list.forEach(function(el){ var b = bad(el), w = wrap(el); if (w) w.classList.toggle('err', b); segna(el, w, b); if (b && !first) first = el; });
      return first;
    }
    // passi: <div class="fstep"> uno alla volta, «Avanti» controlla solo il passo corrente
    var steps = $$('.fstep', f), cur = 0, stxt = f.querySelector('[data-step-txt]');
    function show(n){
      cur = n;
      steps.forEach(function(s, i){ s.hidden = i !== n; });
      if (stxt) stxt.textContent = (EN ? 'Step ' : 'Passo ') + (n + 1) + (EN ? ' of ' : ' di ') + steps.length;
      if (bar) bar.style.width = Math.round(n / steps.length * 100) + '%';
      var sq = f.parentElement.querySelectorAll('.q-steps i');
      for (var i = 0; i < sq.length; i++) { sq[i].className = i < n ? 'done' : (i === n ? 'cur' : ''); }
      if (SAVE && saveReady) save();
    }
    function shake(){ if (!reduce) { f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); } }
    function next(){
      var first = check($$('[required]', steps[cur]));
      if (first) { if (first.type !== 'hidden') first.focus(); shake(); return; }
      show(cur + 1);
      var foc = steps[cur].querySelector('input:not([type=hidden]),select,textarea'); if (foc) foc.focus({ preventScroll: true });
      f.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
    if (steps.length) {
      show(0);
      if (SAVE) { try { var sv = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (sv && sv.v) {
        $$('[name]', f).forEach(function(el){ var v = sv.v[el.name]; if (v == null || el.type === 'hidden') return; if (el.type === 'checkbox' || el.type === 'radio') el.checked = (el.value || 'on') === v; else el.value = v; });
        $$('[data-any]', f).forEach(function(g){ g.dispatchEvent(new Event('input')); });
        if (typeof sv.step === 'number') show(Math.min(Math.max(sv.step, 0), steps.length - 1));
      } } catch (e) {} }
      saveReady = true; f.addEventListener('input', save); f.addEventListener('change', save);
      f.addEventListener('click', function(e){
        // il form stesso può avere data-next (pagina di ringraziamento): conta solo un pulsante dentro il form
        var nb = e.target.closest('[data-next]');
        if (nb && nb !== f) { e.preventDefault(); next(); }
        else if (e.target.closest('[data-prev]')) { e.preventDefault(); show(Math.max(0, cur - 1)); }
      });
      // Invio da tastiera nei passi intermedi: va avanti invece di inviare
      f.addEventListener('keydown', function(e){ if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && cur < steps.length - 1) { e.preventDefault(); next(); } });
    }
    function progress(){
      if (!bar || steps.length) return;
      var ok = req.filter(function(el){ return !missing(el); }).length;
      var p = Math.round(ok / req.length * 100); bar.style.width = p + '%'; if (txt) txt.textContent = p + '%';
    }
    // inizio compilazione: un evento per form e per visita, per capire chi arriva al form e non lo invia
    var started = false;
    f.addEventListener('focusin', function(e){
      if (started || !e.target.matches('input:not([type=hidden]),select,textarea')) return;
      started = true; if (window.HPtrack) HPtrack('form_start', { form: f.getAttribute('name') || f.id, posizione: f.dataset.pos || (f.closest('#exit') ? 'popup' : 'pagina') });
    });
    f.addEventListener('input', function(e){ progress(); var w = e.target.closest('fieldset,.field,.check'); if (w) { w.classList.remove('err'); $$('[aria-invalid]', w).forEach(function(el){ segna(el, w, false); }); } });
    f.addEventListener('change', progress);
    f.addEventListener('submit', function(e){
      if (steps.length && cur < steps.length - 1) { e.preventDefault(); next(); return; }
      var first = check(req);
      if (first) {
        e.preventDefault();
        if (steps.length) { var i = steps.findIndex(function(st){ return st.contains(first); }); if (i > -1 && i !== cur) show(i); }
        if (first.type !== 'hidden') first.focus(); shake(); return;
      }
      e.preventDefault();
      // campi per il tracciamento (solo se presenti nel form): id dell'evento Lead, consenso marketing, cookie di Meta
      var fv = function(n, v){ var i = f.querySelector('input[name="' + n + '"]'); if (i) i.value = v; };
      var evId = 'lead-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      var mkt = window.HPconsent ? HPconsent().mkt : false;
      var ck = function(n){ var m = document.cookie.match('(?:^|; )' + n + '=([^;]*)'); return m ? decodeURIComponent(m[1]) : ''; };
      var fbclid = (location.search.match(/[?&]fbclid=([^&#]*)/) || [])[1];
      fv('evento', evId); fv('mkt', mkt ? '1' : '');
      if (mkt) { fv('fbp', ck('_fbp')); fv('fbc', ck('_fbc') || (fbclid ? 'fb.1.' + Date.now() + '.' + fbclid : '')); }
      var done = function(){
        // form con pagina di ringraziamento (data-next): l'evento Lead parte da lì, con lo stesso id
        if (f.dataset.next) {
          try { sessionStorage.setItem('hp-lead', evId); var cm = f.querySelector('[name="camere"]'); if (cm) sessionStorage.setItem('hp-camere', cm.value); if (f.getAttribute('name') === 'cassetta') localStorage.setItem('library_unlocked', 'true'); } catch (e) {}
          f.classList.add('sent'); location.href = f.dataset.next; return;
        }
        $$('[data-echo]', f).forEach(function(o){ var src = f.querySelector(o.dataset.echo); if (src && src.value.trim()) o.textContent = src.value.trim(); });
        if (bar) bar.style.width = '100%'; if (f.dataset.save) { try { localStorage.removeItem(f.dataset.save); } catch (e) {} } f.classList.add('sent'); f.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
        // il pulsante appena premuto sparisce: il fuoco passa alla conferma
        var okBox = f.querySelector('.ok'); if (okBox) { okBox.setAttribute('tabindex', '-1'); okBox.style.outline = 'none'; okBox.focus({ preventScroll: true }); }
        // data-nolead: completamento di un contatto già contato (es. secondo passo del corso), niente evento Lead
        if (window.HPtrack && !f.hasAttribute('data-nolead')) HPtrack('lead', { form: f.getAttribute('name') || f.id });
      };
      // invio a Netlify Forms (archivio + notifica di Netlify) e alla funzione invio (Brevo + notifica).
      // La funzione submission-created salta questi invii (campo inviato=funzione) per non duplicare.
      // non si controlla data-netlify: Netlify lo toglie dall'HTML pubblicato. Basta il campo form-name.
      if (f.querySelector('input[name="form-name"]') && /(^|\.)(hotelpositioning\.com|netlify\.app)$/.test(location.hostname)) {
        var pg = f.querySelector('input[name="pagina"]'); if (pg) pg.value = location.pathname + location.search;
        var btn = f.querySelector('[type=submit]'); if (btn) btn.disabled = true;
        var fail = f.querySelector('.send-err');
        var body = new URLSearchParams(new FormData(f)); body.set('inviato', 'funzione'); body = body.toString();
        var post = function(url){ return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body }); };
        // basta che la richiesta arrivi a uno dei due (Netlify Forms o la funzione Brevo) per confermare
        var ok = function(r){ if (!r.ok) throw new Error(r.status); return true; };
        Promise.allSettled([post('/').then(ok), post('/.netlify/functions/invio').then(ok)])
          .then(function(res){
            if (res.some(function(x){ return x.status === 'fulfilled'; })) { done(); return; }
            if (btn) btn.disabled = false;
            if (!fail) { fail = document.createElement('p'); fail.className = 'form-foot send-err'; fail.setAttribute('role', 'alert'); btn.insertAdjacentElement('afterend', fail); }
            fail.textContent = EN ? 'Sending failed. Try again in a moment or write to me at consulting@francescoastolfi.net.' : 'Invio non riuscito. Riprova tra un momento oppure scrivimi a consulting@francescoastolfi.net.';
          });
        return;
      }
      done();
    });
  });
  // exit intent: un messaggio per pagina, al massimo una volta per visita, mai per 3 giorni dopo una chiusura
  var EXIT = {
    '/': ['Prima di andare', 'Ti basta un minuto per richiederla.', 'La lettura gratuita del posizionamento, accanto ai concorrenti. Fatta a mano da me, massimo 6 al mese.', 'Richiedi la lettura', '#richiedi', 'No, grazie'],
    '/metodo/': ['Prima di andare', 'Il primo passo è sulla tua homepage.', 'La lettura gratuita: la tua prima riga accanto ai concorrenti, con il logo coperto. In 3 giorni lavorativi.', 'Richiedi la lettura', '/#richiedi', 'No, grazie'],
    '/analisi/': ['Prima di andare', 'Comincia dalla lettura, gratis.', 'La tua homepage accanto ai concorrenti, un verdetto e dove cercare il motivo. In 3 giorni lavorativi.', 'Richiedi la lettura', '/#richiedi', 'Ci penso'],
    '/problemi/booking/': ['Prima di andare', 'Meno OTA parte dal posizionamento.', 'Lettura gratuita del posizionamento, accanto ai concorrenti. In 3 giorni lavorativi.', 'Richiedi la lettura', '#richiedi', 'Ci penso'],
    '/problemi/prezzi/': ['Prima di andare', 'Sette domande sul tuo posizionamento.', 'Due minuti per capire se il limite al prezzo è il mercato o il tuo hotel.', 'Fai il test', '/quiz/', 'No, grazie'],
    '/problemi/sostituibili/': ['Prima di andare', 'Copri il logo: si capisce chi sei?', 'La lettura gratuita mette la tua prima riga accanto ai concorrenti. In 3 giorni lavorativi.', 'Richiedi la lettura', '/smontaggio/', 'No, grazie'],
    '/problemi/agenzie/': ['Prima di andare', 'Un brief chiaro parte dalla homepage.', 'La lettura gratuita ti dice se la tua prima riga si distingue dai concorrenti: il primo pezzo di un buon brief.', 'Richiedi la lettura', '/smontaggio/', 'No, grazie'],
    '/problemi/valore/': ['Prima di andare', 'Il valore del brand si costruisce.', 'Comincia dalla lettura gratuita del posizionamento. In 3 giorni lavorativi.', 'Richiedi la lettura', '#richiedi', 'Ci penso'],
    '/problemi/apertura/': ['Prima di andare', 'Il posizionamento si decide prima di aprire.', 'Dopo, cambiarlo costa molto di più. Comincia dalla lettura gratuita.', 'Richiedi la lettura', '#richiedi', 'Ci penso'],
    '/casi/': ['Prima di andare', 'Il prossimo caso può essere il tuo hotel.', 'Comincia dalla lettura gratuita del posizionamento. Massimo 6 al mese.', 'Richiedi la lettura', '/#richiedi', 'Ci penso'],
    '/francesco/': ['Prima di andare', 'La lettura gratuita del posizionamento.', 'In tre giorni lavorativi ti dico se l\'ospite riesce a distinguerti dai concorrenti.', 'Richiedi la lettura', '/smontaggio/', 'No, grazie'],
    '/libro/': ['Prima di andare', 'I bonus del libro, gratis.', 'Gli otto fogli di lavoro che uso con gli hotel che seguo, via email.', 'Scarica i bonus', '/bonus/', 'No, grazie'],
    '/library/': ['Prima di andare', 'E il tuo hotel, dove si trova?', 'Sette domande per capire se oggi è invisibile, sostituibile o posizionato. Due minuti.', 'Fai il test', '/quiz/', 'No, grazie'],
    '/risorse/': ['Prima di andare', 'Il punto di partenza più semplice.', 'Sette domande, due minuti, nessuna email obbligatoria.', 'Fai il test', '/quiz/', 'No, grazie'],
    '/quiz/': ['Mancano due minuti', 'Il risultato arriva alla fine del test.', 'Rispondi alle domande per vedere il profilo del tuo hotel.', 'Completa il test', '#close', 'Esci'],
    '/guida/': ['Prima di andare', 'Te ne vai senza la formula?', 'Va bene. Ma domani il vicino abbassa ancora.', '', '', 'No, grazie'],
    '/guida-hotel-romagna/': ['Prima di andare', 'Te ne vai senza la formula?', 'Va bene. Ma domani il vicino di viale abbassa ancora.', '', '', 'No, grazie'],
    '/corso-ai/': ['Prima di andare', 'Portati via almeno la scheda.', 'Dieci domande sul tuo hotel. La compili, la incolli in ChatGPT, e smette di scrivere «oasi di relax».', '', '', 'No, grazie'],
    '/capitolo/': ['Prima di andare', 'Il test dei dieci secondi è nel primo capitolo.', '13 pagine in PDF, gratis nella tua email.', '', '', 'No, grazie'],
    '/smontaggio/': ['Prima di andare', 'Bastano pochi campi.', 'Nessuna chiamata. Ricevi la lettura entro tre giorni lavorativi.', 'Richiedi la lettura', '#form', 'No, grazie'],
    // versione inglese: chiavi con /en/ (più lunghe, quindi vincono sulle italiane con lo stesso finale)
    '/en/': ['Before you go', 'It takes a minute to request it.', 'The free positioning read of your homepage, next to your competitors. Done by hand by me, up to 6 a month.', 'Request the positioning read', '#richiedi', 'No, thanks'],
    '/en/method/': ['Before you go', 'The first step is on your homepage.', 'The free positioning read: your first line next to your competitors, with the logo covered. Within 3 working days.', 'Request the positioning read', '/en/#richiedi', 'No, thanks'],
    '/en/analysis/': ['Before you go', 'Start with the positioning read, free.', 'Your homepage next to your competitors, a verdict and where to look for your reason. Within 3 working days.', 'Request the positioning read', '/en/#richiedi', 'Let me think'],
    '/en/problems/booking/': ['Before you go', 'Fewer OTAs starts with positioning.', 'A free positioning read of your homepage, next to your competitors. Within 3 working days.', 'Request the positioning read', '#richiedi', 'Let me think'],
    '/en/problems/prices/': ['Before you go', 'Seven questions on your positioning.', 'Two minutes to see whether the ceiling on your rate is the market or your hotel.', 'Take the test', '/en/quiz/', 'No, thanks'],
    '/en/problems/replaceable/': ['Before you go', 'Cover the logo: can guests tell who you are?', 'The free positioning read puts your first line next to your competitors. Within 3 working days.', 'Request the positioning read', '/en/teardown/', 'No, thanks'],
    '/en/problems/agencies/': ['Before you go', 'A clear brief starts from the homepage.', 'The free positioning read tells you whether your first line stands out from your competitors: the first piece of a good brief.', 'Request the positioning read', '/en/teardown/', 'No, thanks'],
    '/en/problems/value/': ['Before you go', 'Brand value is built.', 'Start with the free positioning read of your homepage. Within 3 working days.', 'Request the positioning read', '#richiedi', 'Let me think'],
    '/en/problems/opening/': ['Before you go', 'Positioning is decided before you open.', 'Changing it afterwards costs far more. Start with the free positioning read.', 'Request the positioning read', '#richiedi', 'Let me think'],
    '/en/cases/': ['Before you go', 'The next case could be your hotel.', 'Start with the free positioning read. Up to 6 a month.', 'Request the positioning read', '/en/#richiedi', 'Let me think'],
    '/en/francesco/': ['Before you go', 'The free positioning read of your homepage.', 'Within three working days I tell you whether guests can tell you apart from your competitors.', 'Request the positioning read', '/en/teardown/', 'No, thanks'],
    '/en/book/': ['Before you go', 'The book’s tools, free.', 'The eight worksheets I use with the hotels I work with, in English, by email.', 'Get the tools', '/en/tools/', 'No, thanks'],
    '/en/library/': ['Before you go', 'And your hotel, where does it stand?', 'Seven questions to see whether today it is invisible, replaceable or positioned. Two minutes.', 'Take the test', '/en/quiz/', 'No, thanks'],
    '/en/resources/': ['Before you go', 'The simplest place to start.', 'Seven questions, two minutes, no email required.', 'Take the test', '/en/quiz/', 'No, thanks'],
    '/en/quiz/': ['Two minutes left', 'The result comes at the end of the test.', 'Answer the questions to see your hotel’s profile.', 'Finish the test', '#close', 'Leave'],
    '/en/teardown/': ['Before you go', 'Just a few fields.', 'You get the positioning read within three working days.', 'Request the positioning read', '#form', 'No, thanks']
  };
  var exitEl = document.getElementById('exit'), path = location.pathname.replace(/index\.html$/, '');
  // confronto sulla parte finale dell'indirizzo: funziona anche se il sito sta in una sottocartella
  var key = Object.keys(EXIT).filter(function(k){ return k !== '/' && path.slice(-k.length) === k; })
    .sort(function(x, y){ return y.length - x.length; })[0];
  if (!key && document.querySelector('.hero-c') && document.getElementById('richiedi')) key = EN ? '/en/' : '/';
  var cfg = window.HPexit || EXIT[key]; // una pagina può portare i suoi testi (es. /libro/analisi/)
  function store(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function sstore(k, v){ try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  if (exitEl && cfg) {
    var lastFocus = null, armedAt = Date.now() + 6000;
    ['k','t','p'].forEach(function(id, i){ document.getElementById('exit-' + id).textContent = cfg[i]; });
    var cta = document.getElementById('exit-cta');
    // senza testo del pulsante il pop-up ha un suo form (es. /guida/): il link non serve
    if (cfg[3]) { cta.innerHTML = cfg[3] + ' <span class="arr">→</span>'; cta.href = cfg[4] === '#close' ? '#' : cfg[4]; } else cta.hidden = true;
    var card = exitEl.querySelector('.exit-card');
    document.getElementById('exit-no').textContent = cfg[5];
    // prova: ?exit=1 nell'indirizzo apre il pop-up dopo un secondo, ignorando le regole qui sotto
    var force = /[?&]exit=1\b/.test(location.search);
    var blocked = function(){
      if (force) return false;
      if (Date.now() < armedAt || sstore('hp-exit') || $$('form.sent').length) return true;
      var snooze = parseInt(store('hp-exit-snooze') || '0', 10); if (snooze > Date.now()) return true;
      // non disturbare chi sta compilando un form
      // (con testi propri, HPexit, conta solo se ha già scritto: lì il cursore entra da solo nel primo campo)
      var a = document.activeElement, m = a && a.closest && a.closest('form');
      if (m && (!window.HPexit || $$('input:not([type=hidden]),textarea', m).some(function(i){ return i.value.trim(); }))) return true;
      return false;
    };
    // un clic su un link interno (#form) fa scorrere la pagina in fretta: non è qualcuno che se ne va
    var quiet = 0;
    document.addEventListener('click', function(e){ if (e.target.closest && e.target.closest('a[href^="#"]')) quiet = Date.now() + 2500; });
    var open = function(){
      if (blocked() || Date.now() < quiet || !exitEl.hidden) return;
      sstore('hp-exit', '1'); lastFocus = document.activeElement;
      exitEl.hidden = false;
      if (cfg[3]) cta.focus(); else { card.setAttribute('tabindex', '-1'); card.focus(); }
    };
    var close = function(snooze){
      exitEl.hidden = true;
      if (snooze) store('hp-exit-snooze', String(Date.now() + 3 * 864e5));
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };
    $$('[data-exit-close]', exitEl).forEach(function(b){ b.addEventListener('click', function(){ close(true); }); });
    exitEl.addEventListener('click', function(e){ if (e.target === exitEl) close(true); });
    cta.addEventListener('click', function(e){ if (cfg[4] === '#close') { e.preventDefault(); } close(false); });
    document.addEventListener('keydown', function(e){
      if (exitEl.hidden) return;
      if (e.key === 'Escape') close(true);
      if (e.key === 'Tab') { // tieni il focus dentro il pop-up
        var f = $$('a:not([hidden]),button,input:not([type=hidden]),select', exitEl), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    // desktop: il mouse esce verso la barra del browser
    document.addEventListener('mouseout', function(e){ if (!e.relatedTarget && e.clientY <= 0) open(); });
    if (force) setTimeout(open, 1000);
    // telefono (solo pop-up con data-mobile): dopo metà pagina, una risalita veloce vale come «sto andando via»
    if (exitEl.hasAttribute('data-mobile') && matchMedia('(pointer: coarse)').matches) {
      var maxY = 0, lastY = scrollY, lastT = Date.now();
      addEventListener('scroll', function(){
        var y = scrollY, t = Date.now(), H = document.documentElement.scrollHeight - innerHeight;
        if (y > maxY) maxY = y;
        if (maxY > H * .5 && lastY - y > innerHeight * .35 && t - lastT < 400) open();
        if (t - lastT > 120) { lastY = y; lastT = t; }
      }, { passive: true });
    }
    // mobile: dopo metà pagina, una risalita veloce verso l'alto
    var lastY = scrollY, lastT = Date.now(), deep = false;
    addEventListener('scroll', function(){
      var y = scrollY, t = Date.now(), h = document.documentElement.scrollHeight - innerHeight;
      if (h > 0 && y / h > .5) deep = true;
      if (deep && innerWidth < 900 && (lastY - y) / Math.max(t - lastT, 1) > 1.6 && lastY - y > 120) open();
      lastY = y; lastT = t;
    }, { passive: true });
  }
})();

/* Titoli: le parole non si spezzano mai. Se una parola non sta nella riga, il titolo si rimpicciolisce quanto basta. */
(function(){
  var SEL = 'h1,h2,h3,.pull,.big-quote,.exit-t,.foot .big';
  function over(h){
    if (h.scrollWidth > h.clientWidth + 1) return true;
    if (h.getBoundingClientRect().right > document.documentElement.clientWidth + 1) return true;
    var l = h.querySelectorAll('.line');
    for (var i = 0; i < l.length; i++) if (l[i].scrollWidth > l[i].clientWidth + 1) return true;
    return false;
  }
  function fit(){
    document.querySelectorAll(SEL).forEach(function(h){
      h.style.removeProperty('font-size');
      if (!h.clientWidth || !over(h)) return;
      var fs = parseFloat(getComputedStyle(h).fontSize), n = 0;
      while (over(h) && n++ < 40 && fs > 14) { fs *= 0.96; h.style.setProperty('font-size', fs.toFixed(1) + 'px', 'important'); }
    });
  }
  var t; function later(){ clearTimeout(t); t = setTimeout(fit, 120); }
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener('load', fit);
  window.addEventListener('resize', later);
})();

/* [data-condividi="url"]: da telefono e tablet apre il menu di condivisione (WhatsApp, email…), altrimenti copia il link */
(function(){
  document.addEventListener('click', function(e){
    var b = e.target.closest('[data-condividi]'); if (!b) return;
    var url = b.getAttribute('data-condividi'), testo = b.getAttribute('data-testo') || '', s = b.querySelector('span') || b;
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { navigator.share({ title: document.title, text: testo, url: url }).catch(function(){}); return; }
    var prima = b.dataset.prima || (b.dataset.prima = s.textContent);
    function dico(t){ s.textContent = t; clearTimeout(b._t); b._t = setTimeout(function(){ s.textContent = prima; }, 3000); }
    try { navigator.clipboard.writeText(url).then(function(){ dico('Link copiato, incollalo dove vuoi'); }, function(){ prompt('Copia il link:', url); }); }
    catch (x) { prompt('Copia il link:', url); }
  });
})();
