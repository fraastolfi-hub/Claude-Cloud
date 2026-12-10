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
  function storeDel() { try { sessionStorage.removeItem(KEY); } catch (e) {} }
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
        say(on ? "Nessun disegno scelto" : "Disegno scelto: " + b.dataset.scegli);
      });
    });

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
      var raw = await derive(form.password.value);
      await open(raw, true);
      storeSet(raw);
    } catch (x) {
      err.hidden = false; form.classList.remove("mk-busy"); form.password.select();
    }
  });

  var saved = storeGet();
  if (saved) open(saved).catch(function () { storeDel(); });
})();
