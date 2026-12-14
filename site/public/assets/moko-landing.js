/* Le landing di esempio dell'area riservata Moko (10-12-2026, sera): stessa password e stessa chiave dell'area,
   tenuta in sessionStorage, ma una pagina sola, senza il menu. Decifra il contenuto e le foto, scrive l'ora,
   ricorda il disegno scelto. */
(function () {
  var KEY = "mk-moko-key";
  var meta = JSON.parse(document.getElementById("mk-payload").textContent);
  var main = document.getElementById("mk-main");
  var form = main.querySelector(".mk-lock");
  var err = main.querySelector(".mk-err");

  function b64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function toB64(u8) { var s = ""; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }
  function storeGet() { try { var s = sessionStorage.getItem(KEY); return s ? b64(s) : null; } catch (e) { return null; } }
  function storeSet(raw) { try { sessionStorage.setItem(KEY, toB64(raw)); } catch (e) {} }
  function storeDel() { try { sessionStorage.removeItem(KEY); sessionStorage.removeItem("mk-moko-chi"); sessionStorage.removeItem("mk-moko-pt"); } catch (e) {} }
  /* 14-12-2026: anche la password personale apre le landing (vedi moko-area.js): nome e token restano nella sessione per l'area */
  async function sblocca(pw) {
    var bits = await derive(pw), slots = meta.p || [];
    for (var i = 0; i < slots.length; i++) {
      try {
        var j = JSON.parse(new TextDecoder().decode(await decrypt(bits, slots[i])));
        var pre = new TextEncoder().encode("moko-persona:"), buf = new Uint8Array(pre.length + bits.length);
        buf.set(pre); buf.set(bits, pre.length);
        var tk = Array.prototype.map.call(new Uint8Array(await crypto.subtle.digest("SHA-256", buf)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
        try { sessionStorage.setItem("mk-moko-chi", j.c); sessionStorage.setItem("mk-moko-pt", tk); } catch (e) {}
        return b64(j.k);
      } catch (e) {}
    }
    try { sessionStorage.removeItem("mk-moko-chi"); sessionStorage.removeItem("mk-moko-pt"); } catch (e) {}
    return bits;
  }
  function say(t) { var l = document.getElementById("mk-live"); if (l) { l.textContent = ""; setTimeout(function () { l.textContent = t; }, 30); } }

  async function derive(pw) {
    var base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    var bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: b64(meta.salt), iterations: meta.iter, hash: "SHA-256" }, base, 256);
    return new Uint8Array(bits);
  }
  async function decrypt(raw, dataB64) {
    var key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
    var buf = b64(dataB64);
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12));
  }

  function wire(raw) {
    /* le foto si decifrano quando stanno per entrare nello schermo */
    var cache = {};
    function load(im) {
      var u = im.dataset.srcEnc, tipo = im.dataset.tipo || "image/jpeg";
      if (!cache[u]) cache[u] = fetch(u).then(function (r) { return r.text(); }).then(function (t) { return decrypt(raw, t.trim()); })
        .then(function (buf) { return URL.createObjectURL(new Blob([buf], { type: tipo })); });
      cache[u].then(function (src) { im.src = src; im.classList.add("ok"); }).catch(function () {});
    }
    var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); load(e.target); } });
    }, { rootMargin: "900px 0px" }) : null;
    main.querySelectorAll("img[data-src-enc]").forEach(function (im) { if (io) io.observe(im); else load(im); });

    /* l'ora di adesso, nella riga di fiducia della landing dell'ultimo minuto */
    function ora() {
      var d = new Date(), s = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
      main.querySelectorAll("[data-ora]").forEach(function (x) { x.textContent = s; });
    }
    if (main.querySelector("[data-ora]")) { ora(); setInterval(ora, 30000); }

    /* il disegno scelto nella griglia si ritrova accanto al bottone */
    var out = main.querySelector("[data-scelta]"), tiles = main.querySelectorAll("[data-scegli]");
    tiles.forEach(function (b) {
      b.addEventListener("click", function () {
        var on = b.getAttribute("aria-pressed") === "true";
        tiles.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        if (!on) b.setAttribute("aria-pressed", "true");
        if (out) { out.hidden = on; out.querySelector("b").textContent = on ? "" : b.dataset.scegli; }
        var inp = main.querySelector("[data-scelta-input]");
        if (inp) inp.value = on ? "" : b.dataset.scegli;
        say(on ? "Nessun disegno scelto" : "Disegno scelto: " + b.dataset.scegli);
      });
    });

    /* il modulo (11-12-2026): in questo esempio non c'è un motore di prenotazione dietro. La richiesta parte su WhatsApp,
       al numero pubblico dell'hotel, già scritta con quello che l'ospite ha compilato. Niente arriva a nessun altro. */
    main.querySelectorAll("form.lp-form").forEach(function (f) {
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var manca = Array.prototype.filter.call(f.querySelectorAll("[required]"), function (el) { return !el.value.trim(); });
        if (manca.length) { manca[0].focus(); say("Manca " + (f.querySelector('label[for="' + manca[0].id + '"]') || {}).textContent); return; }
        var righe = [];
        f.querySelectorAll("[name]").forEach(function (el) {
          var v = (el.value || "").trim(), lab = f.querySelector('label[for="' + el.id + '"]');
          if (v) righe.push((lab ? lab.textContent.trim() : el.name) + ": " + v);
        });
        var h = main.querySelector("h1"), titolo = h ? h.textContent.replace(/\s+/g, " ").trim() : "";
        var msg = "Ciao Moko, vi scrivo dalla pagina «" + titolo + "».\n" + righe.join("\n");
        var ok = f.querySelector(".lp-form-ok");
        if (ok) ok.hidden = false;
        say("Si apre WhatsApp con la richiesta già scritta.");
        window.open(f.dataset.wa + "?text=" + encodeURIComponent(msg), "_blank", "noopener");
      });
    });

    /* la galleria (11-12-2026, sera): le frecce scorrono la striscia; una foto si apre a tutto schermo nel visore,
       con la stessa foto già decifrata (o decifrata al momento) */
    var lb = main.querySelector("#lp-lb");
    main.querySelectorAll(".lp-gal-w").forEach(function (w) {
      var strip = w.querySelector(".lp-gal"), figs = Array.prototype.slice.call(strip.querySelectorAll("figure")), at = 0;
      w.querySelectorAll("[data-gal]").forEach(function (b) {
        b.addEventListener("click", function () { strip.scrollBy({ left: strip.clientWidth * 0.8 * +b.dataset.gal, behavior: "smooth" }); });
      });
      function show(i) {
        if (!lb) return;
        at = (i + figs.length) % figs.length;
        var im = figs[at].querySelector("img"), cap = figs[at].querySelector("figcaption"), big = lb.querySelector("img");
        big.removeAttribute("src");
        if (!im.src) load(im);
        cache[im.dataset.srcEnc].then(function (src) { if (figs[at].querySelector("img") === im) big.src = src; });
        lb.querySelector("figcaption").textContent = cap ? cap.textContent : "";
        lb.querySelector(".lp-lb-n").textContent = (at + 1) + " di " + figs.length;
        if (!lb.open) lb.showModal();
      }
      figs.forEach(function (f, i) { f.querySelector(".lp-gal-b").addEventListener("click", function () { show(i); }); });
      if (lb) {
        lb.querySelector("[data-lb=prev]").addEventListener("click", function () { show(at - 1); });
        lb.querySelector("[data-lb=next]").addEventListener("click", function () { show(at + 1); });
      }
    });
    if (lb) {
      lb.querySelector("[data-lb=close]").addEventListener("click", function () { lb.close(); });
      lb.addEventListener("click", function (e) { if (e.target === lb) lb.close(); });
      lb.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") lb.querySelector("[data-lb=prev]").click();
        if (e.key === "ArrowRight") lb.querySelector("[data-lb=next]").click();
      });
    }

    /* il video di «Chi siamo»: si decifra quando sta per entrare nello schermo, parte senza audio e si ferma con il bottone;
       con «riduci il movimento» attivo non parte da solo */
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    main.querySelectorAll(".lp-video").forEach(function (fig) {
      var vid = fig.querySelector("video"), btn = fig.querySelector("[data-vid]"), chiesto = false;
      function label(on) { btn.textContent = on ? "Pausa" : "Riproduci"; btn.setAttribute("aria-pressed", on ? "true" : "false"); }
      function prep() { if (!chiesto) { chiesto = true; load(vid); } return cache[vid.dataset.srcEnc]; }
      function start() { prep().then(function () { return vid.play(); }).then(function () { label(true); }).catch(function () { label(false); }); }
      var vo = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { vo.unobserve(fig); if (still) prep(); else start(); } });
      }, { rootMargin: "600px 0px" }) : null;
      if (vo) vo.observe(fig); else if (!still) start();
      btn.addEventListener("click", function () { if (vid.paused) start(); else vid.pause(); });
      vid.addEventListener("pause", function () { label(false); });
      vid.addEventListener("play", function () { label(true); });
    });

    /* la barra fissa in basso: visibile tra la prima schermata e il modulo */
    var bar = main.querySelector(".lp-bar"), heroCta = main.querySelector(".lp-hero .lp-cta"), modulo = main.querySelector("#prenota");
    if (bar && heroCta && "IntersectionObserver" in window) {
      document.body.classList.add("lp-has-bar");
      var heroOut = false, formIn = false;
      function barra() { bar.classList.toggle("on", heroOut && !formIn); }
      new IntersectionObserver(function (es) { es.forEach(function (e) { heroOut = !e.isIntersecting && e.boundingClientRect.top < 0; barra(); }); }).observe(heroCta);
      if (modulo) new IntersectionObserver(function (es) { es.forEach(function (e) { formIn = e.isIntersecting; barra(); }); }, { rootMargin: "0px 0px -40% 0px" }).observe(modulo);
    }

    /* il bottone in fondo: in questo esempio non c'è ancora un motore di prenotazione dietro, la riga sotto lo dice */
    main.querySelectorAll("button.lp-cta").forEach(function (b) {
      b.addEventListener("click", function () {
        var box = b.closest(".lp-cta-box"), n = box && box.querySelector(".lp-nota");
        if (!n) return;
        n.classList.add("on"); say(n.textContent);
        setTimeout(function () { n.classList.remove("on"); }, 1600);
      });
    });
  }

  /* I caratteri del kit grafico (Franie per i titoli, Hertine per il payoff) sono commerciali: stanno cifrati come le foto
     e si caricano qui, prima di mostrare la pagina, così i titoli non cambiano faccia a metà. Se mancano, resta Work Sans. */
  var FONTS = [["Franie", "franie-black", "900"], ["Franie", "franie-bold", "700"], ["Hertine", "hertine", "400"]];
  function loadFonts(raw) {
    if (!("FontFace" in window)) return Promise.resolve();
    return Promise.all(FONTS.map(function (f) {
      return fetch("/assets/clienti-moko/font/" + f[1] + ".enc").then(function (r) { return r.text(); })
        .then(function (t) { return decrypt(raw, t.trim()); })
        .then(function (buf) { var ff = new FontFace(f[0], buf, { weight: f[2] }); return ff.load().then(function () { document.fonts.add(ff); }); })
        .catch(function () {});
    }));
  }

  async function open(raw, typed) {
    var html = new TextDecoder().decode(await decrypt(raw, meta.data));
    await loadFonts(raw);
    main.innerHTML = html;
    document.body.classList.add("lp-open");
    var h = main.querySelector("h1");
    if (h) document.title = h.textContent.replace(/\s+/g, " ").trim() + " · Moko";
    wire(raw);
    var el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (el) el.scrollIntoView();
    else if (typed && h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    err.hidden = true; form.classList.add("mk-busy");
    try {
      var raw = await sblocca(form.password.value);
      await open(raw, true);
      storeSet(raw);
    } catch (x) {
      err.hidden = false; form.classList.remove("mk-busy"); form.password.select();
    }
  });

  var saved = storeGet();
  if (saved) open(saved).catch(function () { storeDel(); });
})();
