/* Area riservata Moko: decifra il contenuto della pagina con la password (PBKDF2-SHA256 + AES-GCM).
   La chiave derivata resta in sessionStorage fino alla chiusura della scheda o a «Esci». */
(function () {
  var KEY = "mk-moko-key";
  // Sezioni che si chiudono: analisi, voce, i passi di «Inizia da qui» e i gruppi di «Da confermare».
  var SEZ = "section.acx, section.mt-voce, section.ap-p, section.ap-str, section.ap-come, section.dv-g";
  var meta = JSON.parse(document.getElementById("mk-payload").textContent);
  var main = document.getElementById("mk-main");
  var form = main.querySelector(".mk-lock");
  var err = main.querySelector(".mk-err");
  var out = document.querySelector(".mk-out");

  function b64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function toB64(u8) { var s = ""; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }
  function storeGet() { try { var s = sessionStorage.getItem(KEY); return s ? b64(s) : null; } catch (e) { return null; } }
  function storeSet(raw) { try { sessionStorage.setItem(KEY, toB64(raw)); } catch (e) {} }
  function storeDel() { try { sessionStorage.removeItem(KEY); sessionStorage.removeItem(PCHI); sessionStorage.removeItem(PTOK); } catch (e) {} }

  /* 14-12-2026: password personali. Chi entra con la sua password apre la stessa chiave dell'area: la pagina porta
     in meta.p la chiave cifrata con la chiave della persona, insieme al nome. Il nome firma le risposte e il server lo verifica
     con x-persona, un token che si ricava solo da quella password. Nessun nome sta in questo file. */
  var PCHI = "mk-moko-chi", PTOK = "mk-moko-pt";
  function persona() { try { return sessionStorage.getItem(PCHI) || ""; } catch (e) { return ""; } }
  function personaTok() { try { return sessionStorage.getItem(PTOK) || ""; } catch (e) { return ""; } }
  async function hexSha(pre, raw) {
    var p = new TextEncoder().encode(pre), buf = new Uint8Array(p.length + raw.length);
    buf.set(p); buf.set(raw, p.length);
    return Array.prototype.map.call(new Uint8Array(await crypto.subtle.digest("SHA-256", buf)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  async function sblocca(pw) {
    var bits = await derive(pw), slots = meta.p || [];
    for (var i = 0; i < slots.length; i++) {
      try {
        var j = JSON.parse(new TextDecoder().decode(await decrypt(bits, slots[i])));
        var tk = await hexSha("moko-persona:", bits);
        try { sessionStorage.setItem(PCHI, j.c); sessionStorage.setItem(PTOK, tk); } catch (e) {}
        return b64(j.k);
      } catch (e) {}
    }
    try { sessionStorage.removeItem(PCHI); sessionStorage.removeItem(PTOK); } catch (e) {}
    return bits;
  }
  /* le chiamate alle funzioni dell'area portano il token della persona, se c'è */
  var _fetch = window.fetch.bind(window);
  window.fetch = function (u, o) {
    var tk = personaTok();
    if (tk && typeof u === "string" && u.indexOf("/api/moko-") === 0) {
      o = Object.assign({}, o || {}); var h = new Headers(o.headers || {}); h.set("x-persona", tk); o.headers = h;
    }
    return _fetch(u, o);
  };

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


  /* Registro di marcia: stato condiviso su Netlify (funzione /api/moko-registro), accesso con un token tratto dalla chiave */
  /* «Il mese» nella Panoramica (B2, 4-12-2026): la checklist del mese in tre elenchi, Da fare, Fatto e Non si fa.
     Le voci stanno tutte nella pagina (.ml-pool) e si spostano nell'elenco giusto a ogni cambio; un mese alla volta. */
  async function registro(raw) {
    var box = main.querySelector("[data-registro]");
    var status = box.querySelector(".rg-status"), sel = box.querySelector(".rg-chi");
    var items = Array.prototype.slice.call(box.querySelectorAll(".ml-pool [data-rg]"));
    var mesi = Array.prototype.slice.call(box.querySelectorAll(".ml-mesi [data-m]"));
    var L = {}; ["da", "fatto", "no"].forEach(function (k) { L[k] = box.querySelector('[data-l="' + k + '"]'); });
    var API = "/api/moko-registro";
    var pre = new TextEncoder().encode("moko-registro:"), buf = new Uint8Array(pre.length + raw.length);
    buf.set(pre); buf.set(raw, pre.length);
    var tok = Array.prototype.map.call(new Uint8Array(await crypto.subtle.digest("SHA-256", buf)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    var H = { "x-registro": tok };
    var stati = {}, online = false, vociInviate = false;
    try { var c = localStorage.getItem("mk-rg-chi"); if (c && Array.prototype.some.call(sel.options, function (o) { return o.value === c; })) sel.value = c; } catch (e) {}
    sel.addEventListener("change", function () { try { localStorage.setItem("mk-rg-chi", sel.value); } catch (e) {} });
    var d = new Date(), adesso = Math.max(0, Math.min(mesi.length - 1, (d.getFullYear() - 2026) * 12 + (d.getMonth() + 1 - 12))), vi = adesso;
    var NOMI = { fatto: "Fatto", saltato: "Non si fa" };
    function nomeMese(m) { return mesi[m].dataset.nome.split(" ")[0].toLowerCase(); }
    /* 23-12-2026: la scadenza è il giorno scritto in «Entro il», non solo il mese. Il mese 0 è dicembre 2026. */
    var MESI_IT = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
    var oggi = new Date(); oggi.setHours(0, 0, 0, 0);
    function scadenza(li) {
      var m = +li.dataset.mese, e = (li.dataset.entro || "").trim().toLowerCase().match(/^(\d{1,2}) (\S+)$/);
      if (!e || MESI_IT.indexOf(e[2]) < 0) return null;
      var mm = (11 + m) % 12, y = 2026 + Math.floor((11 + m) / 12), em = MESI_IT.indexOf(e[2]);
      if (em - mm > 6) y--; else if (mm - em > 6) y++;
      return new Date(y, em, +e[1]);
    }
    function giorniFa(d) { var n = Math.round((oggi - d) / 864e5); return n === 1 ? "un giorno" : n + " giorni"; }
    function voci() {
      return items.map(function (li) {
        return { id: li.dataset.rg, mese: +li.dataset.mese, tipo: li.dataset.tipo, testo: li.querySelector(".rg-t").textContent, chi: li.dataset.chi, entro: li.dataset.entro };
      });
    }
    function quando(iso) { try { return new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long" }); } catch (e) { return ""; } }
    function draw() {
      var per = { da: [], fatto: [], no: [] }, late = 0;
      items.forEach(function (li) {
        var st = stati[li.dataset.rg] || {}, s = st.s || "", m = +li.dataset.mese, sc = scadenza(li), isLate = !s && (m < adesso || (!!sc && sc < oggi));
        li.dataset.state = s;
        li.classList.toggle("rg-late", isLate);
        li.querySelectorAll("[data-s]").forEach(function (b) { b.disabled = !online; });
        li.querySelector(".rg-who").textContent = s ? NOMI[s] + (st.chi ? " · " + st.chi : "") + (st.quando ? " · " + quando(st.quando) : "")
          : (isLate ? (sc && sc < oggi ? "In ritardo di " + giorniFa(sc) : "Rimasta indietro" + (m !== vi ? ", da " + nomeMese(m) : "")) : "");
        if (isLate) late++;
        var dove = m === vi ? (s === "fatto" ? "fatto" : s === "saltato" ? "no" : "da") : (!s && m < vi && vi === adesso ? "da" : "");
        if (dove) per[dove].push(li);
      });
      // prima quello rimasto indietro, poi per data: la prima voce è la prossima scadenza («La lineup», 6-12-2026)
      per.da.sort(function (a, b) { return (a.dataset.mese - b.dataset.mese) || ((+a.dataset.g || 99) - (+b.dataset.g || 99)); });
      // «Nel mese» si scrive una volta sola per gruppo, come il «idem» di una locandina
      per.da.forEach(function (li, i) { var p = per.da[i - 1]; li.classList.toggle("rg-same", !!p && p.dataset.g === "99" && li.dataset.g === "99" && p.dataset.mese === li.dataset.mese); });
      Object.keys(L).forEach(function (k) {
        var ul = L[k];
        while (ul.firstChild) ul.removeChild(ul.firstChild);
        per[k].forEach(function (li) { ul.appendChild(li); });
        box.querySelector('[data-c="' + k + '"]').textContent = per[k].length || "";
        box.querySelector('[data-n="' + k + '"]').textContent = per[k].length;
        box.querySelector('[data-v="' + k + '"]').hidden = per[k].length > 0;
      });
      box.querySelector('[data-n="late"]').textContent = late;
      box.querySelectorAll(".ml-sum [data-sg]").forEach(function (w) { w.textContent = +w.previousElementSibling.textContent === 1 ? w.dataset.sg : w.dataset.pl; });
      box.querySelector(".ml-late").hidden = !late;
      var mm = mesi[vi].dataset;
      var nome = box.querySelector(".ml-nome"), parti = mm.nome.split(" ");
      nome.textContent = parti[0] + " ";
      var anno = document.createElement("span"); anno.className = "ml-y"; anno.textContent = parti[1] || ""; nome.appendChild(anno);
      var aperte = {};
      items.forEach(function (li) { var st = stati[li.dataset.rg]; if (!(st && st.s)) aperte[li.dataset.mese] = (aperte[li.dataset.mese] || 0) + 1; });
      box.querySelectorAll("[data-ml-to]").forEach(function (b) {
        var m = +b.dataset.mlTo, n = aperte[m] || 0;
        b.setAttribute("aria-pressed", m === vi ? "true" : "false");
        b.classList.toggle("ml-adesso", m === adesso);
        b.querySelector("i").textContent = n ? n : "";
        b.setAttribute("aria-label", mesi[m].dataset.nome + (n ? ", " + n + " da fare" : "") + (m === adesso ? ", questo mese" : ""));
        if (m === vi) { var ms = b.parentNode; if (ms.scrollWidth > ms.clientWidth) ms.scrollLeft = b.offsetLeft - (ms.clientWidth - b.offsetWidth) / 2; }
      });
      box.querySelector(".ml-fase").textContent = mm.fase;
      box.querySelectorAll("[data-ml-ph]").forEach(function (ph) { ph.hidden = +ph.dataset.mlPh !== vi; }); // 9-12-2026: la foto del mese
      box.querySelector(".qm-eye").textContent = vi === adesso ? "Questo mese" : (vi < adesso ? "Mese passato" : "Prossimamente");
      box.querySelector('[data-ml-go="-1"]').disabled = vi === 0;
      box.querySelector('[data-ml-go="1"]').disabled = vi === mesi.length - 1;
      box.querySelector(".ml-now").hidden = vi === adesso;
      box.querySelectorAll("[data-out]").forEach(function (o) { o.hidden = +o.dataset.out !== vi; });
    }
    box.querySelectorAll("[data-ml-go]").forEach(function (b) {
      b.addEventListener("click", function () { vi = Math.max(0, Math.min(mesi.length - 1, vi + (+b.dataset.mlGo))); draw(); if (b.disabled) box.querySelector('[data-ml-go="' + (-b.dataset.mlGo) + '"]').focus(); });
    });
    box.querySelector(".ml-now").addEventListener("click", function () { vi = adesso; draw(); box.querySelector('[data-ml-to="' + adesso + '"]').focus(); });
    box.querySelectorAll("[data-ml-to]").forEach(function (b) {
      b.addEventListener("click", function () { vi = +b.dataset.mlTo; draw(); });
    });
    async function load() {
      try {
        var r = await fetch(API, { headers: H, cache: "no-store" });
        if (!r.ok) throw new Error(r.status);
        var j = await r.json(); stati = j.stati || {}; online = true;
        vociInviate = j.voci === items.length;
        status.textContent = "Collegato: quello che segni lo vedono tutti." + (j.aggiornato ? " Ultima modifica il " + quando(j.aggiornato) + "." : "");
      } catch (e) {
        online = false;
        status.textContent = "Lista del mese non raggiungibile: per non perdere quello che segni, i bottoni restano fermi finché non torna. ";
        var again = document.createElement("button");
        again.type = "button"; again.className = "rg-again"; again.textContent = "Riprova";
        again.addEventListener("click", function () { status.textContent = "Ricollegamento…"; load(); });
        status.appendChild(again);
      }
      box.classList.toggle("rg-off", !online);
      draw();
    }
    // dopo un tocco la voce cambia elenco: il fuoco passa alla voce che ha preso il suo posto
    function rifuoca(ul, i) {
      var li = ul.children[Math.min(i, ul.children.length - 1)];
      var b = li && Array.prototype.find.call(li.querySelectorAll("[data-s]"), function (x) { return x.offsetParent !== null; });
      if (b) b.focus(); else ul.parentNode.querySelector(".ml-lh").focus();
    }
    items.forEach(function (li) {
      li.querySelectorAll("[data-s]").forEach(function (b) {
        b.addEventListener("click", async function () {
          var id = li.dataset.rg, prima = stati[id], s = b.dataset.s, ul = li.parentNode, i = Array.prototype.indexOf.call(ul.children, li);
          if (li.classList.contains("rg-ok")) return;
          if (s) stati[id] = { s: s, chi: sel.value, quando: new Date().toISOString() }; else delete stati[id];
          // «La lineup»: la riga si accende un istante dove l'hai segnata, poi passa all'elenco giusto
          li.classList.add("rg-ok");
          await new Promise(function (ok) { setTimeout(ok, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 170); });
          li.classList.remove("rg-ok");
          draw(); rifuoca(ul, i);
          if (!online) return;
          try {
            var body = { id: id, s: s, chi: sel.value };
            if (!vociInviate) body.voci = voci();
            var r = await fetch(API, { method: "POST", headers: Object.assign({ "content-type": "application/json" }, H), body: JSON.stringify(body) });
            if (!r.ok) throw new Error(r.status);
            vociInviate = true;
            status.textContent = { "": "Di nuovo da fare.", fatto: "Segnata come fatta.", saltato: "Segnata: non si fa." }[s];
          } catch (e) {
            if (prima) stati[id] = prima; else delete stati[id];
            draw();
            status.textContent = "Non salvato: riprova tra poco.";
          }
        });
      });
    });
    var pb = main.querySelector(".rg-prev"), po = main.querySelector(".rg-prev-out");
    if (pb) pb.addEventListener("click", async function () {
      po.hidden = false; po.textContent = "Preparo l'anteprima…";
      try {
        if (!vociInviate) {
          var first = items[0];
          await fetch(API, { method: "POST", headers: Object.assign({ "content-type": "application/json" }, H), body: JSON.stringify({ id: first.dataset.rg, s: (stati[first.dataset.rg] || {}).s || "", chi: sel.value, voci: voci() }) });
          vociInviate = true;
        }
        var r = await fetch(API + "?anteprima=1", { headers: H, cache: "no-store" });
        var j = await r.json();
        if (!j.email) { po.textContent = "Questo mese non c'è niente da mandare."; return; }
        po.innerHTML = "";
        var h = document.createElement("p"); h.className = "rg-subj"; h.textContent = "Oggetto: " + j.email.subject; po.appendChild(h);
        var f = document.createElement("iframe"); f.className = "rg-frame"; f.title = "Anteprima dell'email"; f.setAttribute("sandbox", ""); f.srcdoc = j.email.html; po.appendChild(f);
      } catch (e) { po.textContent = "Anteprima non disponibile: la checklist non è raggiungibile."; }
    });
    draw();
    load();
  }
  /* Il numero di «Da decidere» nel menu (pillola sul telefono, voce del menu sul computer): parte dal numero
     scritto al momento della generazione e scende con le risposte salvate. Le righe aperte arrivano nel
     contenuto cifrato (data-dd-aperte); sulla pagina «Da decidere» lo aggiorna decisioni() a ogni risposta. */
  function mostraConta(n) {
    document.querySelectorAll(".hd-n").forEach(function (b) { if (b.firstChild) b.firstChild.nodeValue = n; b.hidden = !n; });
    document.querySelectorAll(".hd-dv.hd-ap").forEach(function (a) { var b = a.querySelector("b"); if (b) b.textContent = n; a.hidden = !n; });
  }
  /* il token delle funzioni Netlify, tratto dalla chiave: senza password non si legge né si scrive */
  async function tokenDi(raw) {
    var pre = new TextEncoder().encode("moko-registro:"), buf = new Uint8Array(pre.length + raw.length);
    buf.set(pre); buf.set(raw, pre.length);
    return Array.prototype.map.call(new Uint8Array(await crypto.subtle.digest("SHA-256", buf)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  async function ddConta(raw) {
    var el = main.querySelector("[data-dd-aperte]");
    if (!el) return;
    var ids = el.getAttribute("data-dd-aperte").split(" ").filter(Boolean);
    var tok = await tokenDi(raw);
    var r = await fetch("/api/moko-decisioni", { headers: { "x-registro": tok }, cache: "no-store" });
    if (!r.ok) return; // senza collegamento resta il numero della generazione
    var stati = (await r.json()).stati || {};
    var n = ids.filter(function (id) { return !(stati[id] && stati[id].s); }).length;
    mostraConta(n); pianoConta(n); etichette(stati); daFareSegna(stati);
  }
  /* 9-12-2026: in Materiali (e dove compare un testo) l'etichetta segue le risposte di «Da approvare»:
     «Da cambiare» se quel testo ha un «Cambia», «Approvato» se il suo blocco ha il Sì, altrimenti «Da approvare».
     Vale anche dentro le schede aperte (template), e la nota «Prima va approvata l'idea» sparisce dopo il sì all'idea. */
  function etichette(stati) {
    var radici = [main].concat(Array.prototype.map.call(main.querySelectorAll("template.mt-full"), function (t) { return t.content; }));
    var si = function (id) { return !!(stati[id] && stati[id].s === "si"); };
    radici.forEach(function (rt) {
      rt.querySelectorAll(".mt-ap[data-ap]").forEach(function (el) {
        var c = stati[el.dataset.code], st = c && c.s === "cambia" ? "cambia" : si(el.dataset.ap) ? "si" : "";
        el.dataset.st = st;
        el.textContent = st === "cambia" ? "Da cambiare" : st === "si" ? "Approvato" : "Da approvare";
      });
      rt.querySelectorAll("[data-gate]").forEach(function (el) { el.hidden = el.dataset.gate.split(" ").every(si); });
    });
  }
  /* 9-12-2026: in cima al Piano, quante voci restano in «Da approvare» */
  function pianoConta(n) {
    var el = main.querySelector("[data-pi-ap]");
    if (!el) return;
    el.querySelector(".pi-ap-n").textContent = n;
    el.querySelector(".pi-ap-w").textContent = n === 1 ? "voce da approvare" : "voci da approvare";
    el.querySelector(".pi-ap-on").hidden = !n;
    el.querySelector(".pi-ap-off").hidden = !!n;
    el.querySelector(".pi-ap-go").hidden = !n;
  }

  /* «Da decidere»: Sì, No, Cambia o una risposta scritta, salvati su Netlify (funzione /api/moko-decisioni)
     con lo stesso token del registro. «Cambia» e le risposte vogliono due righe di testo.
     Due viste sulle stesse righe (6-12-2026): «Una alla volta» mostra una decisione con il suo testo aperto
     e, dopo la risposta, passa alla prossima ancora aperta; «Tutte» è la lista. Con tutte le risposte
     compare la conferma. Dalla sera del 9-12-2026 c'è una vista sola: tutte le voci in fila nei tre contenitori. */
  async function decisioni(raw) {
    var bar = main.querySelector("[data-decisioni]");
    /* 31-12-2026: le idee per le immagini stanno in «Le idee delle campagne»; un link vecchio a «Da approvare» (email, notifiche) porta lì */
    var vh = location.hash.match(/^#dd-(iv-[\w-]+)$/);
    if (vh && !main.querySelector('[data-dd="' + vh[1] + '"]') && /\/approva\/$/.test(location.pathname)) { location.replace("../idee-campagne/" + location.hash); return; }
    var status = bar.querySelector(".dd-status"), sel = bar.querySelector(".dd-chi");
    var items = Array.prototype.slice.call(main.querySelectorAll("[data-dd]"));
    var wrap = main.querySelector(".dd-wrap"), fine = main.querySelector(".dd-fine");
    var segni = {};
    main.querySelectorAll(".dd-strip [data-for]").forEach(function (i) { segni[i.dataset.for] = i; }); // 9-12-2026: le tacche stanno nel flusso delle fasi, sopra la barra
    var calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var API = "/api/moko-decisioni";
    var NOMI = { si: "Sì", no: "No", cambia: "Da cambiare", risposta: "Risposto" };
    var stati = {}, online = false, aggiornato = ""; // 9-12-2026 (sera): una vista sola, tutte le voci in fila nei tre contenitori
    // «Da confermare» (9-12-2026): i fatti sono una lista e basta, senza il numero nel menu
    var soloLista = bar.dataset.decisioni === "lista";
    /* 9-12-2026 (frasi approvate da Francesco): dopo ogni risposta resta in vista una riga «Hai detto Sì a …» con «Annulla la risposta»:
       chi sbaglia torna indietro con un tocco, anche se intanto è già arrivata la voce successiva */
    var ult = main.querySelector(".dd-ult"), ultima = null;
    var FRASE = { si: "Hai detto Sì a ", no: "Hai detto No a ", cambia: "Hai chiesto di cambiare ", risposta: "Hai risposto a " };
    function segnaUltima(li, s) {
      if (!ult) return;
      ultima = { li: li, s: s };
      ult.querySelector(".dd-ult-t").textContent = FRASE[s] + "«" + li.querySelector(".dd-t").textContent.trim() + "».";
      ult.hidden = false;
    }
    function inVista(el) { // arrivo su un punto preciso: subito, senza scorrere a vista
      var hd = document.querySelector(".mk-top"), off = (hd ? hd.getBoundingClientRect().height : 64) + 24; // salendo la testata ricompare
      var top = el.getBoundingClientRect().top + window.pageYOffset - off;
      if (top < window.pageYOffset || top > window.pageYOffset + window.innerHeight * 0.6) window.scrollTo(0, Math.max(0, top));
    }
    // «Leggi» (9-12-2026, sera): il corpo della voce si apre qui, sotto le due righe; un link a #dd-… apre la voce e la porta in vista
    function apriRiga(li, fuoco) {
      if (li.classList.contains("dd-has")) { li.classList.add("dd-open"); var lg = li.querySelector(".dd-leggi"); if (lg) { lg.textContent = "Chiudi"; if (lg.hasAttribute("aria-expanded")) lg.setAttribute("aria-expanded", "true"); } }
      if (fuoco) { inVista(li); li.querySelector(".dd-t").focus({ preventScroll: true }); }
    }
    function chiudiRiga(li) {
      li.classList.remove("dd-open"); var lg = li.querySelector(".dd-leggi"); if (lg) { lg.textContent = "Leggi"; if (lg.hasAttribute("aria-expanded")) lg.setAttribute("aria-expanded", "false"); }
    }
    var h = location.hash.match(/^#dd-(.+)$/), dal = -1;
    if (h) items.forEach(function (li, k) { if (li.dataset.dd === decodeURIComponent(h[1])) dal = k; });
    main.classList.add("dd-carica"); // finché non arrivano le risposte, la decisione da mostrare non si sa ancora
    var pre = new TextEncoder().encode("moko-registro:"), buf = new Uint8Array(pre.length + raw.length);
    buf.set(pre); buf.set(raw, pre.length);
    var tok = Array.prototype.map.call(new Uint8Array(await crypto.subtle.digest("SHA-256", buf)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    var H = { "x-registro": tok };
    // «Da approvare» (7-12-2026): senza il menu «Rispondi come» firma il nome scelto in «Chi sei?» (9-12-2026, notte)
    function chi() { return sel ? sel.value : (chiGet() || ""); }
    if (sel) {
      try { var c = localStorage.getItem("mk-rg-chi"); if (c && Array.prototype.some.call(sel.options, function (o) { return o.value === c; })) sel.value = c; } catch (e) {}
      sel.addEventListener("change", function () { try { localStorage.setItem("mk-rg-chi", sel.value); } catch (e) {} });
    }
    function quando(iso) { try { return new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long" }); } catch (e) { return ""; } }
    function draw() {
      var fatte = 0;
      items.forEach(function (li, k) {
        var st = stati[li.dataset.dd], s = st ? st.s : "", riunione = !s && li.dataset.ok === "1";
        li.dataset.state = s || (riunione ? "si" : "");
        li.querySelectorAll(".dd-act [data-s]").forEach(function (b) {
          b.setAttribute("aria-pressed", b.dataset.s === s ? "true" : "false"); b.disabled = !online;
        });
        var ans = li.querySelector(".dd-ans"); if (ans) ans.textContent = s ? "Cambia la risposta" : "Rispondi";
        var undo = li.querySelector(".dd-undo"); undo.hidden = !s || !online;
        li.querySelector(".dd-who").textContent = s ? NOMI[s] + (st.chi ? " · " + st.chi : "") + (st.quando ? " · " + quando(st.quando) : "") : (riunione ? "Approvata in riunione" : "");
        var nt = li.querySelector(".dd-nota"); nt.textContent = st && st.nota ? st.nota : ""; nt.hidden = !(st && st.nota);
        if (s || riunione) fatte++;
        var sg = segni[li.dataset.dd];
        if (sg) sg.className = s || riunione ? "on" : "";
      });
      if (ult && ultima && !(stati[ultima.li.dataset.dd] && stati[ultima.li.dataset.dd].s === ultima.s)) { ultima = null; ult.hidden = true; }
      bar.querySelector(".dd-n").textContent = fatte + " di " + items.length; // 11-12-2026: «di», come nella home
      main.querySelectorAll(".dd-fasi .dd-sg").forEach(function (b) { // il conteggio di ogni fase, e la fase in cui si è
        var fa = main.querySelector('.dd-fase[data-n="' + b.dataset.fase + '"]'); if (!fa) return;
        var lis = fa.querySelectorAll("[data-dd]"), done = 0;
        lis.forEach(function (l) { if (l.dataset.state) done++; });
        var c = b.querySelector(".dd-sg-c"); if (c) c.textContent = done + " di " + lis.length;
        b.classList.toggle("dd-sg-ok", done === lis.length);
      });
      main.querySelectorAll(".dd-fase").forEach(function (fa) { // 9-12-2026: «fatte di n» in testa a ogni contenitore
        var lis = fa.querySelectorAll("[data-dd]"), done = 0;
        lis.forEach(function (l) { if (l.dataset.state) done++; });
        var c = fa.querySelector(".dd-fh-c b"); if (c) c.textContent = done;
        fa.classList.toggle("dd-fase-ok", done === lis.length);
      });
      var finito = online && fatte === items.length;
      fine.hidden = !finito;
      if (finito) fine.querySelector(".dd-fine-d").textContent = aggiornato ? "Ultima risposta il " + quando(aggiornato) + "." : "";
      main.classList.toggle("dd-finito", finito);
      if (online && !soloLista) mostraConta(items.length - fatte);
      drawEx();
    }
    /* Nei blocchi di testi (7-12-2026): «Cambia» sul singolo testo, salvato con il codice del testo; il Sì del blocco vale per gli altri */
    var exs = Array.prototype.slice.call(main.querySelectorAll("[data-ex]"));
    function drawEx() {
      exs.forEach(function (x) {
        var st = stati[x.dataset.ex], on = !!(st && st.s === "cambia"), it = x.closest(".mt-item");
        if (it) it.classList.toggle("ap-ex-on", on);
        var b = x.querySelector(".ap-exb");
        b.textContent = on ? "Annulla" : "Cambia"; b.disabled = !online;
        b.setAttribute("aria-label", (on ? "Annulla la modifica di " : "Cambia ") + x.dataset.ex);
        var t = x.querySelector(".ap-exs"); t.hidden = !on; t.textContent = on ? "Da cambiare" + (st.nota ? ": " + st.nota : "") : "";
      });
      items.forEach(function (li) {
        var el = li.querySelector(".ap-exn"); if (!el) return;
        var n = li.querySelectorAll(".ap-ex-on").length;
        el.textContent = n ? n + " da cambiare" : ""; el.hidden = !n;
      });
    }
    async function salvaEx(li, id, s, nota) {
      var prima = stati[id];
      if (s) stati[id] = { s: s, nota: nota, chi: chi(), quando: new Date().toISOString() }; else delete stati[id];
      draw();
      try {
        var r = await fetch(API, { method: "POST", headers: Object.assign({ "content-type": "application/json" }, H), body: JSON.stringify({ id: id, s: s, nota: nota, chi: chi() }) });
        if (!r.ok) throw new Error(r.status);
        avviso(li, ""); status.textContent = "Salvato.";
        return true;
      } catch (e) {
        if (prima) stati[id] = prima; else delete stati[id];
        draw();
        avviso(li, "Non salvato: riprova tra poco.");
        return false;
      }
    }
    exs.forEach(function (x) {
      var li = x.closest("[data-dd]"), f = li && li.querySelector(".ap-exf");
      x.querySelector(".ap-exb").addEventListener("click", function () {
        if (!online || !f) return;
        var st = stati[x.dataset.ex];
        if (st && st.s) { salvaEx(li, x.dataset.ex, "", ""); return; }
        f.dataset.code = x.dataset.ex; f.querySelector(".ap-exc").textContent = x.dataset.ex; f.hidden = false;
        var ta = f.querySelector("textarea"); ta.value = ""; ta.focus();
      });
    });
    main.querySelectorAll(".ap-exf").forEach(function (f) {
      var li = f.closest("[data-dd]"), ta = f.querySelector("textarea");
      f.querySelector(".ap-exok").addEventListener("click", async function () {
        var v = ta.value.trim();
        if (!v) { avviso(li, "Scrivi due righe prima di salvare."); ta.focus(); return; }
        if (await salvaEx(li, f.dataset.code, "cambia", v)) { f.hidden = true; var b = main.querySelector('[data-ex="' + f.dataset.code + '"] .ap-exb'); if (b) b.focus(); }
      });
      f.querySelector(".ap-exx").addEventListener("click", function () { f.hidden = true; avviso(li, ""); });
    });
    /* 12-2026: titoli e gruppi delle voci vanno nello store delle risposte (su Netlify, non nel repository) quando l'impronta
       della pagina (data-dd-ver) non è quella salvata: così le email delle notifiche scrivono il titolo e non l'id */
    var pg = soloLista ? "verifiche" : "approva", vociMandate = false;
    function inviaVoci(vers) {
      var ver = bar.dataset.ddVer;
      if (!ver || vociMandate || (vers || {})[pg] === ver) return;
      vociMandate = true;
      var voci = items.map(function (li) {
        var fa = li.closest(".dd-fase"), g = li.closest(".dd-g"), h = fa && fa.querySelector(".dd-fh h2");
        return { id: li.dataset.dd, t: li.querySelector(".dd-t").textContent.trim(), g: g ? g.dataset.g : "", c: h ? h.textContent.trim() : "", k: li.dataset.kind || "" };
      });
      fetch(API, { method: "POST", headers: Object.assign({ "content-type": "application/json" }, H), body: JSON.stringify({ azione: "voci", pg: pg, ver: ver, voci: voci }) })
        .then(function (r) { if (!r.ok) vociMandate = false; }, function () { vociMandate = false; });
    }
    async function load() {
      try {
        var r = await fetch(API, { headers: H, cache: "no-store" });
        if (!r.ok) throw new Error(r.status);
        var j = await r.json(); stati = j.stati || {}; online = true; aggiornato = j.aggiornato || "";
        inviaVoci(j.vers);
        status.textContent = "Collegato: quello che segni lo vedono tutti." + (j.aggiornato ? " Ultima risposta il " + quando(j.aggiornato) + "." : "");
      } catch (e) {
        online = false;
        status.textContent = "Lista non raggiungibile: per non perdere le risposte, i bottoni restano fermi finché non torna. ";
        var again = document.createElement("button");
        again.type = "button"; again.className = "rg-again"; again.textContent = "Riprova";
        again.addEventListener("click", function () { status.textContent = "Ricollegamento…"; load(); });
        status.appendChild(again);
      }
      bar.classList.toggle("rg-off", !online);
      main.classList.remove("dd-carica");
      draw();
      if (dal >= 0) { apriRiga(items[dal], true); dal = -1; } // un link a una voce precisa la apre e la porta in vista
    }
    function avviso(li, t) { // vicino ai bottoni, non solo in cima: la barra può essere fuori vista
      if (t) status.textContent = t;
      var m = li.querySelector(".dd-msg"); if (m) { m.textContent = t; m.hidden = !t; }
    }
    async function salva(li, s, nota) {
      var id = li.dataset.dd, prima = stati[id];
      if (s) stati[id] = { s: s, nota: nota, chi: chi(), quando: new Date().toISOString() }; else delete stati[id];
      draw();
      try {
        var r = await fetch(API, { method: "POST", headers: Object.assign({ "content-type": "application/json" }, H), body: JSON.stringify({ id: id, s: s, nota: nota, chi: chi() }) });
        if (!r.ok) throw new Error(r.status);
        if (s) aggiornato = stati[id].quando;
        avviso(li, ""); status.textContent = "Salvato.";
        return true;
      } catch (e) {
        if (prima) stati[id] = prima; else delete stati[id];
        draw();
        avviso(li, "Non salvato: riprova tra poco.");
        return false;
      }
    }
    items.forEach(function (li, k) {
      var form = li.querySelector(".dd-form"), ta = form.querySelector("textarea"), lab = form.querySelector(".dd-lab"), scelta = "";
      var DOM = { no: "Perché no? Si può lasciare vuoto.", cambia: li.dataset.labCambia || "Cosa cambiare? Due righe bastano.", risposta: "La risposta" };
      function apri(s) {
        scelta = s; lab.textContent = DOM[s]; form.hidden = false;
        var st = stati[li.dataset.dd]; ta.value = st && st.s === s ? st.nota || "" : "";
        ta.focus();
      }
      li.querySelectorAll("[data-s]").forEach(function (b) {
        b.addEventListener("click", async function () {
          if (!online) return;
          var s = b.dataset.s;
          if (s === "si") { form.hidden = true; if (await salva(li, s, "")) segnaUltima(li, s); }
          else if (s === "") { form.hidden = true; salva(li, s, ""); }
          else apri(s);
        });
      });
      form.querySelector(".dd-ok").addEventListener("click", async function () {
        var v = ta.value.trim();
        if (scelta !== "no" && !v) { avviso(li, "Scrivi due righe prima di salvare."); ta.focus(); return; }
        if (await salva(li, scelta, v)) { form.hidden = true; segnaUltima(li, scelta); }
      });
      form.querySelector(".dd-x").addEventListener("click", function () { form.hidden = true; avviso(li, ""); });
      // «Leggi» apre il testo della voce qui sotto, e diventa «Chiudi»; i fatti portano alla pagina che serve
      var lg = li.querySelector(".dd-leggi");
      if (lg && li.classList.contains("dd-has")) lg.addEventListener("click", function (ev) {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
        ev.preventDefault();
        if (li.classList.contains("dd-open")) chiudiRiga(li); else apriRiga(li, false);
      });
    });
    if (ult) ult.querySelector(".dd-ult-x").addEventListener("click", async function () {
      if (!ultima || !online) return;
      var li = ultima.li;
      if (!(await salva(li, "", ""))) return;
      ultima = null; ult.hidden = true;
      li.scrollIntoView({ block: "center" }); li.querySelector(".dd-t").focus({ preventScroll: true }); // si torna sulla voce, di nuovo da decidere
      status.textContent = "Risposta annullata.";
    });
    main.querySelectorAll(".dd-fasi [data-fase]").forEach(function (a) { // il tocco su una fase porta alla sua prima voce aperta
      a.addEventListener("click", function (e) {
        var fa = main.querySelector('.dd-fase[data-n="' + a.dataset.fase + '"]'); if (!fa) return;
        var lis = Array.prototype.slice.call(fa.querySelectorAll("[data-dd]"));
        var li = lis.filter(function (l) { return !l.dataset.state; })[0] || lis[0]; if (!li) return;
        e.preventDefault();
        var id = "#dd-" + li.dataset.dd;
        if (location.hash === id) apriRiga(li, true); else location.hash = id;
      });
    });
    window.addEventListener("hashchange", function () { // un link a un punto preciso dentro la stessa pagina
      var m = location.hash.match(/^#dd-(.+)$/); if (!m) return;
      items.forEach(function (li) { if (li.dataset.dd === decodeURIComponent(m[1])) apriRiga(li, true); });
    });
    load();
  }

  /* 9-12-2026, sera: «Chi sei?» una volta sola dopo la password («io entro e vedo le cose da fare»).
     Il nome resta in localStorage (mk-rg-chi, lo stesso che firma le risposte); la home saluta per nome.
     I nomi stanno nel contenuto cifrato (template.mk-chi-t), non qui. */
  var CHI = "mk-rg-chi", dopoChi = null; // dopoChi: cosa fare quando il nome è noto (la riga delle novità in home, 12-2026)
  function chiGet() { try { return localStorage.getItem(CHI) || ""; } catch (e) { return ""; } }
  function saluta() {
    var nome = chiGet(), t = main.querySelector(".mk-chi-t");
    if (!nome || !t) return;
    var b = t.content.querySelector('[data-chi="' + nome.replace(/["\\]/g, "") + '"]');
    main.querySelectorAll(".df-nome").forEach(function (el) { el.textContent = nome; });
    if (b) main.querySelectorAll(".df-saluto").forEach(function (el) { el.textContent = b.dataset.saluto; });
    main.querySelectorAll("select.rg-chi").forEach(function (s) {
      if (Array.prototype.some.call(s.options, function (o) { return o.value === nome; })) s.value = nome;
    });
  }
  /* 14-12-2026: con la password personale il nome è quello, fisso; con la password comune i nomi che hanno una password loro
     (data-protetti, nel contenuto cifrato) non si possono scegliere, perché il server non accetterebbe la firma */
  function personaApplica() {
    var p = persona(), t = main.querySelector(".mk-chi-t");
    var pr = t && t.dataset.protetti ? t.dataset.protetti.split("|") : [];
    if (p) {
      try { localStorage.setItem(CHI, p); } catch (e) {}
      main.querySelectorAll("select.rg-chi").forEach(function (s) {
        if (!Array.prototype.some.call(s.options, function (o) { return o.value === p; })) { var o = document.createElement("option"); o.textContent = p; s.appendChild(o); }
        s.value = p; s.disabled = true;
      });
      main.querySelectorAll(".df-cambia").forEach(function (b) { b.hidden = true; });
      return;
    }
    if (pr.indexOf(chiGet()) >= 0) { try { localStorage.removeItem(CHI); } catch (e) {} }
    main.querySelectorAll("select.rg-chi option").forEach(function (o) { if (pr.indexOf(o.value) >= 0) o.remove(); });
    if (t) t.content.querySelectorAll("[data-chi]").forEach(function (b) { if (pr.indexOf(b.dataset.chi) >= 0) b.remove(); });
  }
  var imgLoader = null;  /* il caricatore delle foto, per il volto del kit in «Chi sei?», che arriva dopo */
  function chiSei(forza) {
    var t = main.querySelector(".mk-chi-t");
    if (!t || (chiGet() && !forza) || main.querySelector(".mk-chi")) { saluta(); return; }
    var sec = t.content.firstElementChild.cloneNode(true);
    main.insertBefore(sec, main.firstChild);
    if (imgLoader) imgLoader(sec, true);
    document.body.classList.add("mk-chi-ask");
    var h = sec.querySelector("h2"); h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true });
    sec.addEventListener("click", function (e) {
      var b = e.target.closest("[data-chi]"); if (!b) return;
      try { localStorage.setItem(CHI, b.dataset.chi); } catch (x) {}
      sec.remove(); document.body.classList.remove("mk-chi-ask");
      saluta();
      if (dopoChi) dopoChi();
      var h1 = main.querySelector("h1"); if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
    });
  }
  /* 12-2026: la home dice cosa è successo dall'ultimo accesso di chi legge (risposte degli altri, voci nuove da approvare) e,
     a chi segue il piano, offre «Avvisa …»: manda a chi approva l'email con le voci nuove. Il nome di chi approva sta nel
     contenuto cifrato (data-mk-approva), non qui. Il server tiene le visite per nome, a blocchi di mezz'ora. */
  async function novita(raw) {
    var box = main.querySelector(".df-novita"), av = main.querySelector(".df-avvisa"), chi = chiGet();
    if (!box || !chi) return;
    var API = "/api/moko-decisioni", H = { "x-registro": await tokenDi(raw), "content-type": "application/json" };
    var r = await fetch(API, { method: "POST", headers: H, body: JSON.stringify({ azione: "accesso", chi: chi }) });
    if (!r.ok) return;
    var j = await r.json();
    function n(x, uno, piu) { return x + " " + (x === 1 ? uno : piu); }
    function nomi(per) { var k = Object.keys(per || {}).filter(function (x) { return x !== "?"; }); return k.length > 1 ? k.slice(0, -1).join(", ") + " e " + k[k.length - 1] : (k[0] || ""); }
    var parti = [];
    if (j.risposte) parti.push(n(j.risposte, "risposta", "risposte") + (nomi(j.perChi) ? " di " + nomi(j.perChi) : ""));
    if (j.vociNuove) parti.push(n(j.vociNuove, "voce nuova", "voci nuove") + " da approvare");
    box.hidden = !(j.da && parti.length);
    if (!box.hidden) {
      var d = new Date(j.da), vecchio = Date.now() - d > 6 * 864e5;
      var q = d.toLocaleDateString("it-IT", vecchio ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "long", day: "numeric" });
      box.querySelector(".df-novita-t").textContent = "Dal tuo ultimo accesso (" + q + "): " + parti.join(" e ") + ".";
    }
    if (!av) return;
    var nome = av.dataset.mkApprova, b = av.querySelector(".df-avvisa-b"), st = av.querySelector(".df-avvisa-s");
    av.hidden = chi === nome || !j.avvisabili;
    if (av.hidden) return;
    b.textContent = "Avvisa " + nome + ": " + n(j.avvisabili, "voce nuova", "voci nuove");
    b.hidden = false; b.disabled = false; st.textContent = "";
    if (b.dataset.on) return;
    b.dataset.on = "1";
    b.addEventListener("click", async function () {
      b.disabled = true; st.textContent = "Mando l'email…";
      try {
        var r2 = await fetch(API, { method: "POST", headers: H, body: JSON.stringify({ azione: "avvisa", chi: chiGet() }) });
        var k = await r2.json();
        if (k.ok) { st.textContent = "Email mandata a " + nome + " alle " + new Date(k.quando).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) + "."; b.hidden = true; return; }
        st.textContent = k.errore === "destinatario" ? "Manca l'indirizzo di " + nome + " su Netlify: l'email non parte."
          : k.errore === "presto" ? "Un'email è partita da poco: riprova tra qualche minuto."
          : k.errore === "niente" ? "Niente di nuovo da mandare." : "L'email non è partita: riprova tra poco.";
      } catch (e) { st.textContent = "L'email non è partita: riprova tra poco."; }
      b.disabled = false;
    });
  }
  /* 12-2026, in Operativo: Brevo e gli indirizzi sono impostati su Netlify? Arrivano solo sì e no, nessun valore */
  async function rgStato(raw) {
    var el = main.querySelector("[data-rg-stato]");
    if (!el) return;
    var H = { "x-registro": await tokenDi(raw) };
    var rr = await Promise.all([fetch("/api/moko-registro?controllo=1", { headers: H, cache: "no-store" }).catch(function () { return { ok: false }; }),
      fetch("/api/moko-decisioni?controllo=1", { headers: H, cache: "no-store" }).catch(function () { return { ok: false }; })]);
    if (!rr[0].ok && !rr[1].ok) return;
    var a = rr[0].ok ? await rr[0].json() : {}, b = rr[1].ok ? await rr[1].json() : {};
    el.textContent = (a.brevo || b.brevo ? "Brevo collegato" : "Brevo non collegato") + " · destinatario dell'email: " + (a.destinatario || b.destinatario ? "impostato" : "non ancora impostato")
      + (a.copia ? " · in copia: " + a.copia : "") + " · notifiche a chi segue il piano: " + (b.notifiche ? "impostate" : "non impostate") + ".";
    el.hidden = false;
  }
  /* La home «Da fare»: per ogni passo quante voci hanno una risposta, e il prossimo passo da fare (il primo non finito) */
  function daFareSegna(stati) {
    var next = true;
    main.querySelectorAll(".df-it").forEach(function (li) {
      var tot = +li.dataset.dfTot || 0, tag = li.querySelector(".df-tag");
      if (!tot) { li.dataset.st = ""; return; }
      var ids = (li.dataset.dfIds || "").split(" ").filter(Boolean);
      var fatte = (+li.dataset.dfGia || 0) + ids.filter(function (id) { return stati && stati[id] && stati[id].s; }).length;
      li.querySelector(".df-c b").textContent = fatte;
      var st = fatte >= tot ? "ok" : next ? "next" : fatte ? "corso" : "";
      if (st === "next") next = false;
      li.dataset.st = st;
      tag.textContent = st === "ok" ? "Fatto" : st === "next" ? (fatte ? "Continua da qui" : "Comincia da qui") : "";
      tag.hidden = !tag.textContent;
    });
  }

  /* 11-12-2026: «Le prossime dieci» in home e il pannello per decidere sul posto. La coda è l'elenco di tutte le voci
     (di «Da approvare» e i fatti) nell'ordine in cui servono, scritto dalla generazione nel contenuto cifrato; qui si tolgono
     quelle che hanno già una risposta e si mostrano le prime dieci. Il pannello prende la voce dalla sua pagina («Da approvare»
     o «Da confermare», decifrata qui), la mostra intera con i suoi bottoni e, dopo la risposta, passa alla successiva. */
  async function coda(raw) {
    var box = main.querySelector("[data-coda]");
    var D = JSON.parse(box.querySelector(".df-coda-d").textContent), V = D.voci, T = D.tappe;
    var API = "/api/moko-decisioni", tok = await tokenDi(raw);
    var stati = {}, online = false, lotto = [], pos = -1, ultima = null, LOTTO = 10;
    var ol = box.querySelector(".df-coda-l"), sub = box.querySelector(".df-coda-s"), go = box.querySelector(".df-coda-go");
    var fine = box.querySelector(".df-coda-fine"), altre = box.querySelector(".df-coda-altre");
    var calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var FRASE = { si: "Hai detto Sì a ", no: "Hai detto No a ", cambia: "Hai chiesto di cambiare ", risposta: "Hai risposto a " };
    var DOM = { no: "Perché no? Si può lasciare vuoto.", cambia: "Cosa cambiare? Due righe bastano.", risposta: "La risposta" };
    function entro(e) { return (/^(8|11) /.test(e) ? "entro l'" : "entro il ") + e; }
    /* 23-12-2026: la scadenza col giorno. ritardo(s) = giorni passati dalla data della tappa (0 il giorno stesso) */
    var oggi = new Date(); oggi.setHours(0, 0, 0, 0);
    function ritardo(s) { var d = T[s].d ? new Date(T[s].d + "T00:00:00") : null; return d ? Math.round((oggi - d) / 864e5) : 0; }
    function giorni(n) { return n === 1 ? "un giorno" : n + " giorni"; }
    function scad(s) { return ritardo(s) > 0 ? "in ritardo, era " + entro(T[s].e) : entro(T[s].e); }
    var lateP = box.querySelector(".df-coda-late");
    function fatta(v) { return !!(v.ok || (stati[v.i] && stati[v.i].s)); }
    function aperte() { return V.filter(function (v) { return !fatta(v); }); }
    function minuti(xs) { var m = xs.reduce(function (a, v) { return a + v.m; }, 0); return m ? Math.max(5, Math.ceil(m / 5) * 5) : 0; }
    function nuovoLotto() { lotto = aperte().slice(0, LOTTO); }
    function dopo() { var ids = {}; lotto.forEach(function (v) { ids[v.i] = 1; }); return aperte().filter(function (v) { return !ids[v.i]; }); }
    function draw() {
      var resta = lotto.filter(function (v) { return !fatta(v); }), prox = dopo();
      ol.textContent = "";
      lotto.forEach(function (v, k) {
        var li = document.createElement("li"), b = document.createElement("button"), st = stati[v.i];
        li.className = "df-coda-it" + (fatta(v) ? " df-coda-ok" : "");
        b.type = "button"; b.dataset.k = k;
        b.innerHTML = '<span class="df-coda-n"></span><span class="df-coda-tx"><b></b><small></small></span>';
        b.querySelector(".df-coda-n").textContent = fatta(v) ? "✓" : k + 1;
        b.querySelector("b").textContent = v.t;
        b.querySelector("small").textContent = fatta(v) ? (st && st.s ? { si: "Sì", no: "No", cambia: "Da cambiare", risposta: "Risposto" }[st.s] || "Fatto" : "Fatto") + (st && st.chi ? " · " + st.chi : "")
          : T[v.s].n + " · " + scad(v.s);
        if (!fatta(v) && ritardo(v.s) > 0) li.classList.add("df-coda-tardi");
        li.appendChild(b); ol.appendChild(li);
      });
      ol.hidden = !lotto.length;
      if (resta.length) {
        sub.textContent = "Dieci cose da guardare, una alla volta, nell'ordine in cui servono. Ci vogliono circa " + minuti(resta) + " minuti; la prima " + (ritardo(resta[0].s) > 0 ? "serviva " : "serve ") + entro(T[resta[0].s].e) + ".";
        go.textContent = resta.length < lotto.length ? "Riprendi" : "Comincia"; go.hidden = false;
      } else {
        go.hidden = true;
        sub.textContent = lotto.length ? "" : "Non resta niente da decidere.";
      }
      var tardi = aperte().filter(function (v) { return ritardo(v.s) > 0; });
      if (lateP) {
        lateP.hidden = !tardi.length;
        var max = tardi.reduce(function (a, v) { return Math.max(a, ritardo(v.s)); }, 0);
        lateP.textContent = tardi.length === 1 ? "Una voce è in ritardo di " + giorni(max) + "." : tardi.length + " voci sono in ritardo: la più vecchia di " + giorni(max) + ".";
      }
      fine.hidden = !lotto.length || !!resta.length;
      fine.querySelector("span").textContent = prox.length ? "Fatto per oggi. Le prossime " + (ritardo(prox[0].s) > 0 ? "servivano " : "servono ") + entro(T[prox[0].s].e) + "." : "Fatto. Non resta niente da decidere.";
      altre.hidden = !prox.length;
    }
    function conti() { // la home e il numero nel menu seguono le risposte date qui
      daFareSegna(stati);
      mostraConta(V.filter(function (v) { return v.p === "a" && !fatta(v); }).length);
    }
    async function load() {
      try {
        var r = await fetch(API, { headers: { "x-registro": tok }, cache: "no-store" });
        if (!r.ok) throw new Error(r.status);
        stati = (await r.json()).stati || {}; online = true;
      } catch (e) { online = false; }
      nuovoLotto(); draw();
    }

    /* Il pannello: un dialog sopra la pagina, la voce intera al centro, i bottoni fissi in basso */
    var pan = document.createElement("dialog"); pan.className = "mk-pan"; pan.setAttribute("aria-labelledby", "mk-pan-t");
    pan.innerHTML = '<div class="mk-pan-h"><span class="mk-pan-pos"></span><span class="mk-pan-g"></span><button type="button" class="mk-pan-x" aria-label="Chiudi">×</button></div>'
      + '<div class="mk-pan-b"></div><div class="mk-pan-f"><p class="mk-pan-ult" hidden><span></span> <button type="button" class="mk-pan-undo">Annulla</button></p>'
      + '<div class="mk-pan-act"></div><div class="mk-pan-form" hidden></div><p class="mk-pan-msg" role="status" hidden></p></div>';
    document.body.appendChild(pan);
    var pb = pan.querySelector(".mk-pan-b"), pact = pan.querySelector(".mk-pan-act"), pform = pan.querySelector(".mk-pan-form");
    var pmsg = pan.querySelector(".mk-pan-msg"), pult = pan.querySelector(".mk-pan-ult");
    function msg(t) { pmsg.textContent = t || ""; pmsg.hidden = !t; }
    var pagine = {};
    function pagina(p) { // la pagina della voce, decifrata una volta; i link e le foto puntano alla pagina giusta anche da qui
      if (!pagine[p]) {
        pagine[p] = (async function () {
          var url = new URL(p, location.href);
          var src = new DOMParser().parseFromString(await (await fetch(url)).text(), "text/html");
          var m = JSON.parse(src.getElementById("mk-payload").textContent);
          var doc = new DOMParser().parseFromString("<div>" + new TextDecoder().decode(await decrypt(raw, m.data)) + "</div>", "text/html");
          doc.querySelectorAll("[href], [data-src-enc]").forEach(function (el) {
            ["href", "data-src-enc"].forEach(function (a) {
              var v = el.getAttribute(a);
              if (v && !/^([a-z]+:|\/)/i.test(v)) { var u = new URL(v, url); el.setAttribute(a, u.pathname + u.search + u.hash); }
            });
          });
          return doc;
        })();
        pagine[p].catch(function () { delete pagine[p]; });
      }
      return pagine[p];
    }
    function ic(d) { return '<svg class="ic-dd" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; }
    async function mostra(k) {
      var v = lotto[k]; if (!v) return;
      pos = k; msg(""); pform.hidden = true;
      pan.querySelector(".mk-pan-pos").textContent = (k + 1) + " di " + lotto.length;
      pan.querySelector(".mk-pan-g").textContent = T[v.s].n + " · " + scad(v.s);
      pb.innerHTML = '<p class="mk-pan-load">Un momento…</p>'; pact.textContent = "";
      if (!pan.open) pan.showModal();
      var li;
      try { li = (await pagina(v.p === "v" ? "verifiche/" : "approva/")).querySelector('[data-dd="' + v.i + '"]'); } catch (e) { li = null; }
      if (pos !== k) return; // nel frattempo si è passati a un'altra voce
      if (!li) { pb.innerHTML = '<p class="mk-pan-load">Questa voce non si è aperta. Riprova, o aprila nella sua pagina.</p>'; }
      else {
        var c = document.createElement("div"), corpo = li.querySelector(".dd-corpo");
        c.innerHTML = '<h2 class="mk-pan-t" id="mk-pan-t"></h2>';
        c.firstChild.textContent = li.querySelector(".dd-t").textContent;
        if (!corpo || li.classList.contains("dd-sint")) c.appendChild(li.querySelector(".dd-s").cloneNode(true));
        if (corpo) {
          var cc = corpo.cloneNode(true);
          cc.querySelectorAll(".ap-exf, .ap-bnote, .ap-ex[data-ex], .mt-ap").forEach(function (x) { x.remove(); });
          c.appendChild(cc);
        }
        var lg = li.querySelector(".dd-leggi"), dove = document.createElement("p");
        dove.className = "mk-pan-dove";
        dove.innerHTML = (v.p === "a" && li.dataset.kind === "blocco" ? "Per cambiare un solo testo, aprilo in «Da approvare». " : "")
          + '<a href="">Apri nella sua pagina</a>';
        dove.querySelector("a").href = lg ? lg.getAttribute("href") : new URL((v.p === "v" ? "verifiche/" : "approva/") + "#dd-" + v.i, location.href).pathname + "#dd-" + v.i;
        c.appendChild(dove);
        pb.textContent = ""; pb.appendChild(c);
        if (imgLoader) imgLoader(pb, true);
        // i bottoni della voce, gli stessi di «Da approvare»: Sì, No, Cambia (o Rispondi per un fatto), più Salta
        var act = li.querySelector(".dd-act > .dd-sw, .dd-act > .dd-ans");
        if (act) pact.appendChild(act.cloneNode(true));
        var salta = document.createElement("button"); salta.type = "button"; salta.className = "mk-pan-salta";
        salta.innerHTML = "<span>Salta</span>" + ic("M9 5l7 7-7 7"); pact.appendChild(salta);
      }
      var st = stati[v.i];
      pact.querySelectorAll("[data-s]").forEach(function (b) { b.setAttribute("aria-pressed", st && st.s === b.dataset.s ? "true" : "false"); b.disabled = !online; });
      var ans = pact.querySelector(".dd-ans"); if (ans) ans.textContent = st && st.s ? "Cambia la risposta" : "Rispondi";
      if (!online) msg("Le risposte non si possono salvare adesso: la lista non è raggiungibile. Riprova tra poco.");
      pb.scrollTop = 0;
      var h = pb.querySelector(".mk-pan-t"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    }
    function avanti() {
      for (var j = 1; j <= lotto.length; j++) { var k = (pos + j) % lotto.length; if (!fatta(lotto[k])) { mostra(k); return; } }
      chiusura();
    }
    function chiusura() { // le dieci sono fatte: la fine del giro, dentro il pannello
      var prox = dopo();
      pos = -1; pform.hidden = true; msg(""); pact.textContent = "";
      pan.querySelector(".mk-pan-pos").textContent = ""; pan.querySelector(".mk-pan-g").textContent = "";
      pb.innerHTML = '<div class="mk-pan-end"><h2 class="mk-pan-t" id="mk-pan-t" tabindex="-1"></h2><p></p></div>';
      pb.querySelector("h2").textContent = "Fatto per oggi.";
      pb.querySelector("p").textContent = prox.length ? "Le prossime " + (ritardo(prox[0].s) > 0 ? "servivano " : "servono ") + entro(T[prox[0].s].e) + "." : "Non resta niente da decidere.";
      var x = document.createElement("button"); x.type = "button"; x.className = "mk-btn"; x.textContent = "Chiudi";
      x.addEventListener("click", function () { pan.close(); }); pact.appendChild(x);
      if (prox.length) {
        var a = document.createElement("button"); a.type = "button"; a.className = "mk-pan-salta"; a.textContent = "Vai avanti";
        a.addEventListener("click", function () { nuovoLotto(); draw(); mostra(0); }); pact.appendChild(a);
      }
      pb.querySelector("h2").focus({ preventScroll: true });
    }
    async function salva(v, s, nota) {
      var prima = stati[v.i];
      if (s) stati[v.i] = { s: s, nota: nota, chi: chiGet(), quando: new Date().toISOString() }; else delete stati[v.i];
      try {
        var r = await fetch(API, { method: "POST", headers: { "x-registro": tok, "content-type": "application/json" }, body: JSON.stringify({ id: v.i, s: s, nota: nota, chi: chiGet() }) });
        if (!r.ok) throw new Error(r.status);
        draw(); conti(); return true;
      } catch (e) {
        if (prima) stati[v.i] = prima; else delete stati[v.i];
        msg("Non salvato: riprova tra poco."); return false;
      }
    }
    async function risposto(v, s, nota) {
      if (!(await salva(v, s, nota))) return;
      ultima = { v: v, k: pos };
      pult.querySelector("span").textContent = FRASE[s] + "«" + v.t + "».";
      pult.hidden = false;
      avanti();
    }
    pact.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || pos < 0) return;
      var v = lotto[pos];
      if (b.classList.contains("mk-pan-salta")) { pult.hidden = true; avanti(); return; }
      if (!b.dataset.s || !online) return;
      if (b.dataset.s === "si") { pform.hidden = true; risposto(v, "si", ""); return; }
      var s = b.dataset.s, st = stati[v.i];
      pform.innerHTML = '<label class="dd-lab" for="mk-pan-ta"></label><textarea id="mk-pan-ta" rows="3" maxlength="1500"></textarea>'
        + '<div class="dd-fb"><button type="button" class="mk-btn mk-pan-ok">Salva</button><button type="button" class="dd-x mk-pan-no">Annulla</button></div>';
      pform.querySelector("label").textContent = DOM[s];
      var ta = pform.querySelector("textarea"); ta.value = st && st.s === s ? st.nota || "" : "";
      pform.dataset.s = s; pform.hidden = false; ta.focus();
    });
    pform.addEventListener("click", function (e) {
      if (e.target.closest(".mk-pan-no")) { pform.hidden = true; msg(""); return; }
      if (!e.target.closest(".mk-pan-ok") || pos < 0) return;
      var ta = pform.querySelector("textarea"), t = ta.value.trim(), s = pform.dataset.s;
      if (s !== "no" && !t) { msg("Scrivi due righe prima di salvare."); ta.focus(); return; }
      risposto(lotto[pos], s, t);
    });
    pult.querySelector(".mk-pan-undo").addEventListener("click", async function () {
      if (!ultima) return;
      var u = ultima;
      if (!(await salva(u.v, "", ""))) return;
      ultima = null; pult.hidden = true;
      var k = lotto.indexOf(u.v); mostra(k > -1 ? k : u.k);
    });
    pan.querySelector(".mk-pan-x").addEventListener("click", function () { pan.close(); });
    pan.addEventListener("click", function (e) { if (e.target === pan) pan.close(); });
    pan.addEventListener("close", function () {
      pos = -1; pult.hidden = true; ultima = null; pb.textContent = ""; pact.textContent = "";
      draw();
      var f = go && !go.hidden ? go : ol.querySelector(".df-coda-it:not(.df-coda-ok) button"); if (f) f.focus({ preventScroll: true }); // 23-12-2026: si torna a «Comincia»
    });
    ol.addEventListener("click", function (e) { var b = e.target.closest("button[data-k]"); if (b) mostra(+b.dataset.k); });
    go.addEventListener("click", function () { var k = lotto.findIndex(function (v) { return !fatta(v); }); mostra(k < 0 ? 0 : k); });
    altre.addEventListener("click", function () { nuovoLotto(); draw(); });
    if (calmo) pan.classList.add("mk-pan-calmo");
    await load();
  }

  function wire(raw) {
    // arrivati dall'app per telefono (Moko 2027): un bottone per tornarci, anche quando l'app è aperta dalla schermata Home e non c'è «indietro»
    try {
      if (sessionStorage.getItem("mk-da-app") === "1" && !document.querySelector(".mk-app")) {
        var ap = document.createElement("a"); ap.className = "mk-app"; ap.href = "/clienti/moko/idee/"; ap.innerHTML = '<svg class="ic-su" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Torna all\'app';
        document.body.appendChild(ap);
      }
    } catch (e) {}
    if (main.querySelector("[data-registro]")) registro(raw).catch(function () {});
    if (main.querySelector("[data-da-fare]")) {
      daFareSegna(null); // intanto con i numeri della generazione
      dopoChi = function () { novita(raw).catch(function () {}); };
      if (chiGet()) dopoChi();
    }
    if (main.querySelector("[data-coda]")) coda(raw).catch(function () {});
    if (main.querySelector("[data-rg-stato]")) rgStato(raw).catch(function () {});
    main.querySelectorAll(".df-cambia").forEach(function (b) { b.addEventListener("click", function () { chiSei(true); window.scrollTo(0, 0); }); });
    var dec = main.querySelector("[data-decisioni]");
    if (dec) decisioni(raw).catch(function () {});
    if (!dec || dec.dataset.decisioni === "lista") ddConta(raw).catch(function () {}); // il numero nel menu viene da «Da approvare», anche sulla pagina dei fatti
    if (main.querySelector("[data-swipe]") && window.mkSwipe) window.mkSwipe(raw, main).catch(function () {});
    var cpN = 0;
    function addCopy(root) {
      root.querySelectorAll(".copy").forEach(function (el) {
        if (el.classList.contains("has-btn")) return;
        if (!el.id) el.id = "cp-" + (cpN++);
        var btn = document.createElement("button");
        btn.type = "button"; btn.className = "mk-btn"; btn.textContent = "Copia"; btn.dataset.copy = el.id;
        el.classList.add("has-btn"); el.appendChild(btn); bindCopy(btn);
      });
    }
    function bindCopy(btn) {
      btn.addEventListener("click", function () {
        var src = document.getElementById(btn.dataset.copy);
        var text = src.innerText.replace(/\s*Copia(to)?(\s·.*)?\s*$/, "").trim();
        var gaps = (text.match(/‹[^›]*›|\[[^\]\n]+\]|SERVE/g) || []).length;
        function done() {
          var msg = gaps ? "Copiato · " + gaps + (gaps === 1 ? " campo" : " campi") + " da completare" : "Copiato";
          btn.textContent = msg; btn.classList.add("ok"); btn.classList.toggle("warn", gaps > 0);
          say(msg);
          setTimeout(function () { btn.textContent = "Copia"; btn.classList.remove("ok", "warn"); }, gaps ? 3200 : 1600);
        }
        function fallback() {
          var r = document.createRange(); r.selectNodeContents(src);
          var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
          try { if (document.execCommand("copy")) done(); } catch (e) {}
        }
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
        else fallback();
      });
    }
    addCopy(main);
    var imgCache = {};
    /* Le foto si decifrano solo quando stanno per entrare nello schermo (o subito, dentro una finestra aperta) */
    function loadOne(im) {
      if (im._mk) return im._mk;
      var u = im.dataset.srcEnc, tipo = im.dataset.tipo || "image/jpeg";
      if (!imgCache[u]) imgCache[u] = fetch(u).then(function (r) { return r.text(); }).then(function (t) { return decrypt(raw, t.trim()); })
        .then(function (buf) { return URL.createObjectURL(new Blob([buf], { type: tipo })); });
      im._mk = imgCache[u].then(function (src) { im.src = src; im.classList.add("ok"); return src; });
      im._mk.catch(function () {});
      return im._mk;
    }
    var imgIO = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { imgIO.unobserve(e.target); loadOne(e.target); } });
    }, { rootMargin: "900px 0px" }) : null;
    function loadImgs(root, now) {
      root.querySelectorAll("img[data-src-enc]").forEach(function (im) {
        im._mkLoad = function () { return loadOne(im); };
        if (lbOk(im)) im.classList.add("lb-z");
        if (now || !imgIO) loadOne(im); else imgIO.observe(im);
      });
    }
    loadImgs(main);
    imgLoader = loadImgs;
    /* Libreria dei materiali: il riquadro apre una finestra con le anteprime e i testi da copiare */
    var dlg = main.querySelector(".mt-dlg"), dlgIn = dlg && dlg.querySelector(".mt-dlg-in"), dlgCur = null;
    function visibleTiles() {
      return Array.prototype.slice.call(main.querySelectorAll(".mt-item.has-tile")).filter(function (it) { return it.offsetParent !== null; });
    }
    function openItem(it) {
      if (!dlg || !it) return;
      var tpl = it.querySelector("template.mt-full");
      dlgIn.innerHTML = ""; dlgIn.appendChild(tpl.content.cloneNode(true));
      addCopy(dlgIn); loadImgs(dlgIn, true);
      dlgIn.querySelectorAll(".dl-seg button").forEach(function (b, _, all) {
        b.addEventListener("click", function () {
          all.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
          dlgIn.querySelectorAll(".dl-v[data-view]").forEach(function (v) { v.hidden = v.dataset.view !== b.dataset.v; });
        });
      });
      dlgCur = it;
      var list = visibleTiles(), i = list.indexOf(it);
      dlg.querySelector(".mt-dlg-pos").textContent = i > -1 ? (i + 1) + " di " + list.length : "";
      dlg.querySelector('[data-dlg="prev"]').disabled = i <= 0;
      dlg.querySelector('[data-dlg="next"]').disabled = i < 0 || i >= list.length - 1;
      var t = dlgIn.querySelector(".dl-t"); dlg.setAttribute("aria-label", t ? t.textContent : "Materiale");
      if (!dlg.open) dlg.showModal();
      dlgIn.scrollTop = 0;
      if (it.id) history.replaceState(null, "", "#" + it.id);
    }
    function closeDlg() {
      if (!dlg || !dlg.open) return;
      dlg.close();
    }
    if (dlg) {
      main.querySelectorAll(".mt-item.has-tile .mt-tile").forEach(function (b) {
        b.addEventListener("click", function () { openItem(b.closest(".mt-item")); });
      });
      dlg.addEventListener("close", function () {
        if (dlg.open) return;  // già riaperta su un altro materiale
        var tab = main.querySelector('[data-tab][aria-selected="true"]');
        history.replaceState(null, "", tab ? "#" + tab.dataset.tab : location.pathname + location.search);
        if (dlgCur) { var b = dlgCur.querySelector(".mt-tile"); if (b) b.focus(); }
        dlgIn.innerHTML = "";
      });
      dlg.addEventListener("click", function (e) {
        if (e.target === dlg) { closeDlg(); return; }
        var a = e.target.closest("a[href*='#m-']");
        if (a) { e.preventDefault(); var id = a.getAttribute("href").split("#")[1]; closeDlg(); location.hash = id; return; }
        var c = e.target.closest("[data-dlg]");
        if (!c) return;
        var list = visibleTiles(), i = list.indexOf(dlgCur);
        if (c.dataset.dlg === "close") closeDlg();
        if (c.dataset.dlg === "prev" && i > 0) openItem(list[i - 1]);
        if (c.dataset.dlg === "next" && i < list.length - 1) openItem(list[i + 1]);
      });
      dlg.addEventListener("keydown", function (e) {
        if (e.target.closest("input,textarea")) return;
        if (e.key === "ArrowRight") dlg.querySelector('[data-dlg="next"]').click();
        if (e.key === "ArrowLeft") dlg.querySelector('[data-dlg="prev"]').click();
      });
    }
    main._openItem = openItem;
    /* «Da confermare»: filtro per chi risponde */
    var dvc = main.querySelector("[data-dv-chips]");
    if (dvc) dvc.addEventListener("click", function (e) {
      var b = e.target.closest("[data-dv]"); if (!b) return;
      dvc.querySelectorAll("[data-dv]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      main.querySelectorAll("[data-dv-g]").forEach(function (g) { g.hidden = b.dataset.dv !== "*" && g.dataset.dvG !== b.dataset.dv; });
    });
    /* Calendario del Piano: accende il mese in corso e lo porta in vista */
    var cal = main.querySelector(".cal-in");
    if (cal) {
      var cd = new Date(), ci = Math.max(0, Math.min(12, (cd.getFullYear() - 2026) * 12 + cd.getMonth() + 1 - 12));
      var cm = cal.querySelector('[data-cal="' + ci + '"]');
      if (cm) { cm.classList.add("cal-now"); var lab = document.createElement("span"); lab.className = "cal-tag"; lab.textContent = "Adesso"; cm.prepend(lab);
        cal.parentNode.scrollLeft = Math.max(0, cm.offsetLeft - 16); }
    }
    /* 9-12-2026: lo stesso mese acceso nei disegni del Piano (struttura a strati, contenuti per mese, strisce delle stagionali) */
    if (main.querySelector("[data-mesi]")) {
      var md = new Date(), mi = Math.max(0, Math.min(12, (md.getFullYear() - 2026) * 12 + md.getMonth() + 1 - 12));
      main.querySelectorAll('[data-mesi] [data-m="' + mi + '"]').forEach(function (el) { el.classList.add("ms-now"); });
    }
    main.querySelectorAll("[data-tabs]").forEach(function (bar) {
      var btns = bar.querySelectorAll("[data-tab]");
      function show(id, push) {
        btns.forEach(function (b) { var on = b.dataset.tab === id; b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; });
        main.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.dataset.panel !== id; });
        if (push) history.replaceState(null, "", "#" + id);
      }
      bar._show = show;
      btns.forEach(function (b, i) {
        b.addEventListener("click", function () { show(b.dataset.tab, true); });
        /* Frecce, Home e Fine spostano tra i canali, come nelle schede del sistema */
        b.addEventListener("keydown", function (e) {
          var n = btns.length, k = { ArrowRight: i + 1, ArrowLeft: i - 1 + n, Home: 0, End: n - 1 }[e.key];
          if (k === undefined) return;
          e.preventDefault(); var t = btns[k % n]; show(t.dataset.tab, true); t.focus();
        });
      });
      var h = location.hash.slice(1);
      if (h && main.querySelector('[data-panel="' + h + '"]')) show(h, false);
    });
    var curF = "*", curQ = "", qBox = main.querySelector(".mt-q"), qRes = main.querySelector(".mt-res");
    function norm(t) { return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
    var mtItems = Array.prototype.slice.call(main.querySelectorAll(".mt-item[data-cat]"));
    mtItems.forEach(function (it) { var t = it.querySelector("template.mt-full"); it._q = norm(it.textContent + " " + (t ? t.content.textContent : "")); });
    function filterAll() {
      mtItems.forEach(function (it) {
        var okF = curF === "*" || it.dataset.cat === curF || it.dataset.camp === curF;
        var okQ = !curQ || it._q.indexOf(curQ) > -1;
        it.hidden = !(okF && okQ);
      });
      main.querySelectorAll(".mt-group").forEach(function (gr) {
        if (!gr.querySelector(".mt-item")) return;
        var vis = gr.querySelectorAll(".mt-item:not([hidden])").length;
        gr.hidden = vis === 0; var n = gr.querySelector(".mt-n"); if (n) n.textContent = vis;
      });
      var parts = [], tot = 0;
      main.querySelectorAll("[data-tab]").forEach(function (b) {
        var pn = main.querySelector('[data-panel="' + b.dataset.tab + '"]');
        if (!pn || !pn.querySelector(".mt-item")) return;
        var n = pn.querySelectorAll(".mt-item:not([hidden])").length;
        b.textContent = b.dataset.label + " · " + n; tot += n;
        if (curQ && n) parts.push(b.dataset.label + " " + n);
      });
      if (qRes) qRes.textContent = !curQ ? "" : tot ? tot + (tot === 1 ? " materiale" : " materiali") + " con «" + qBox.value.trim() + "»: " + parts.join(" · ") + "."
        : "Nessun materiale con «" + qBox.value.trim() + "». Prova un'altra parola" + (curF !== "*" ? " o scegli «Tutte le campagne»." : ".");
    }
    if (qBox) {
      var qt;
      qBox.addEventListener("input", function () { clearTimeout(qt); qt = setTimeout(function () { curQ = norm(qBox.value.trim()); filterAll(); }, 120); });
      qBox.addEventListener("keydown", function (e) { if (e.key === "Escape") { qBox.value = ""; curQ = ""; filterAll(); } });
    }
    main.querySelectorAll("[data-filter-group]").forEach(function (g) {
      g._apply = function (f) { apply(f, g.querySelector('[data-filter="4"]')); };
      function apply(f, b) {
          g.querySelectorAll("[data-filter]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
          curF = f; filterAll();
      }
      g.querySelectorAll("[data-filter]").forEach(function (b) {
        b.addEventListener("click", function () { apply(b.dataset.filter, b);
        });
      });
    });
    (function () {
      var c = new URLSearchParams(location.search).get("c");
      if (!c) return;
      var b = main.querySelector('[data-filter="' + c + '"]');
      if (b) { b.click(); return; }
      var g = main.querySelector("[data-filter-group]");
      if (g) g._apply && g._apply(c);
    })();
    main.querySelectorAll("[data-check]").forEach(function (box) {
      var out = box.querySelector(".ck-out"), all = box.querySelectorAll("input");
      box.addEventListener("change", function () {
        var n = 0; all.forEach(function (i) { if (i.checked) n++; });
        out.textContent = n === all.length ? "10 su 10: si può pubblicare." : n + " su " + all.length;
        box.classList.toggle("done", n === all.length);
      });
    });
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function grow(el) {
      el.querySelectorAll("[data-w]").forEach(function (b) { b.style.width = b.dataset.w + "%"; });
      el.querySelectorAll("[data-dash]").forEach(function (c) { c.style.strokeDasharray = c.dataset.dash; });
      el.querySelectorAll(".cnt").forEach(function (c) {
        var to = parseFloat(c.dataset.to), dec = +c.dataset.dec || 0, pre = c.dataset.pre || "", suf = c.dataset.suf || "";
        function fmt(v) { return pre + v.toFixed(dec).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".") + suf; }
        if (still) { c.textContent = fmt(to); return; }
        var t0 = null;
        function step(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / 900); c.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }
        requestAnimationFrame(step);
      });
    }
    var anim = main.querySelectorAll(".kt-grid, figure.ch, .stk");
    if ("IntersectionObserver" in window && !still) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { grow(e.target); io.unobserve(e.target); } }); }, { threshold: 0.25 });
      anim.forEach(function (el) { io.observe(el); });
    } else { anim.forEach(grow); }
    // Analisi: livelli di lettura
    main.querySelectorAll("[data-lv-set]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        main.dataset.level = btn.dataset.lvSet;
        main.querySelectorAll("[data-lv-set]").forEach(function (x) { x.setAttribute("aria-pressed", x === btn ? "true" : "false"); });
        var first = main.querySelector('[data-lv="' + btn.dataset.lvSet + '"]') || main.querySelector("[data-lv]");
        if (first && btn.dataset.lvSet !== "3") first.scrollIntoView({ block: "start" });
      });
    });
    // Analisi: tutto quello che è «da confermare»
    main.querySelectorAll("[data-confirm]").forEach(function (box) {
      var list = box.querySelector(".conf-list"), n = 0;
      main.querySelectorAll(".acx .p-c").forEach(function (tag) {
        var blk = tag.closest("p, li, tr, .kpi, div"), sec = tag.closest(".acx");
        if (!blk || !sec || tag.closest(".an-legend")) return; // la legenda spiega le etichette: non è un punto da confermare
        var t = blk.innerText.replace(/\s+/g, " ").trim();
        if (t.length > 220) t = t.slice(0, 217) + "…";
        var li = document.createElement("li");
        li.innerHTML = '<a href="#' + sec.id + '"><b></b> <span></span></a>';
        li.firstChild.firstChild.textContent = sec.dataset.title;
        li.firstChild.lastChild.textContent = t;
        list.appendChild(li); n++;
      });
      box.querySelector(".conf-n").textContent = "(" + n + ")";
    });
    // Sezioni (7-12-2026): in vista il titolo e la sintesi, il resto si apre su richiesta.
    // 10-12-2026, pomeriggio: le sezioni stanno aperte; si chiude solo chi ha data-chiuso, cioè gli approfondimenti.
    // hidden="until-found": la ricerca del browser trova anche il testo chiuso e apre la sezione da sola.
    main.querySelectorAll(SEZ).forEach(function (sx, k) {
      if (!sx.hasAttribute("data-chiuso")) return;
      var dopo = null;
      [".acx-sum", ".mt-voce-s", ".ap-why", ".acx-h", "h2"].some(function (q) { var x = sx.querySelector(q); if (x && x.parentNode === sx) { dopo = x; return true; } return false; });
      if (!dopo || !dopo.nextElementSibling) return;
      var more = document.createElement("div");
      more.className = "acx-more"; more.id = (sx.id || "sez-" + k) + "-tutto";
      while (dopo.nextSibling) more.appendChild(dopo.nextSibling);
      var b = document.createElement("button");
      b.type = "button"; b.className = "acx-tg"; b.setAttribute("aria-controls", more.id);
      b.innerHTML = '<svg class="ic-tg" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path class="tg-v" d="M12 5v14"/></svg><span></span><span class="sr-only"></span>';
      b.lastChild.textContent = ": " + ((sx.querySelector("h2") || {}).textContent || "").trim();
      dopo.after(b, more);
      sezione(sx, false);
      b.addEventListener("click", function () { sezione(sx, b.getAttribute("aria-expanded") !== "true"); });
      more.addEventListener("beforematch", function () { sezione(sx, true); });
    });
    // 11-12-2026 (usabilità): «Torna su» sul telefono e, nelle pagine con quattro sezioni o più, l'indice fisso in cima
    (function () {
      if (main.querySelector(".lp-hero") || /\/landing\/[^/]+\/$/.test(location.pathname)) return; // le landing hanno la loro barra
      var up = document.createElement("button");
      up.type = "button"; up.className = "mk-up"; up.hidden = true;
      up.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg><span>Torna su</span>';
      up.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); });
      document.body.appendChild(up);
      var tick = function () { up.hidden = window.scrollY < window.innerHeight * 2; };
      window.addEventListener("scroll", tick, { passive: true }); tick();
      if (/\/moko\/(approva\/|operativo\/|raccolta\/)?$/.test(location.pathname)) return;
      var secs = Array.prototype.filter.call(main.querySelectorAll(SEZ), function (s) {
        return s.id && !(s.parentElement && s.parentElement.closest(SEZ)) && (s.dataset.title || s.querySelector("h2"));
      });
      if (secs.length < 4) return;
      var nav = document.createElement("nav"), inn = document.createElement("div"), links = {};
      nav.className = "mk-idx"; nav.setAttribute("aria-label", "In questa pagina"); inn.className = "mk-idx-in";
      secs.forEach(function (s) {
        var t = (s.dataset.title || s.querySelector("h2").textContent).replace(/\s+/g, " ").trim();
        var a = document.createElement("a");
        a.href = "#" + s.id; a.textContent = t.length > 34 ? t.slice(0, 32).trim() + "…" : t; a.title = t;
        inn.appendChild(a); links[s.id] = a;
      });
      nav.appendChild(inn);
      var primo = secs[0].closest(".mk-analisi") || secs[0];
      primo.parentNode.insertBefore(nav, primo);
      if (!("IntersectionObserver" in window)) return;
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          Object.keys(links).forEach(function (k) { links[k].removeAttribute("aria-current"); });
          var a = links[e.target.id]; if (!a) return;
          a.setAttribute("aria-current", "true");
          inn.scrollLeft = a.offsetLeft - 16;
        });
      }, { rootMargin: "-35% 0px -60% 0px" });
      secs.forEach(function (s) { io.observe(s); });
    })();
    // un link alla stessa àncora già nell'indirizzo non cambia l'hash: si apre lo stesso
    main.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || a.getAttribute("href") !== location.hash || a.getAttribute("href").length < 2) return;
      var el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el && el.dataset.panel === undefined) { e.preventDefault(); reveal(el); }
    });
    main.querySelectorAll("a[data-enc]").forEach(function (a) {
      a.addEventListener("click", async function (e) {
        e.preventDefault();
        a.classList.add("mk-busy");
        try {
          var txt = await (await fetch(a.dataset.enc)).text();
          var blob = new Blob([await decrypt(raw, txt.trim())], { type: a.dataset.type || "application/octet-stream" });
          var url = URL.createObjectURL(blob);
          var l = document.createElement("a"); l.href = url; l.download = a.dataset.name;
          document.body.appendChild(l); l.click(); l.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
          var old = a.parentNode.querySelector(".mk-dl-err"); if (old) old.remove();
        } catch (x) {
          var m = a.parentNode.querySelector(".mk-dl-err") || document.createElement("small");
          m.className = "mk-dl-err"; m.setAttribute("role", "alert");
          m.textContent = " Download non riuscito: controlla la connessione e riprova. Se continua, ricarica la pagina.";
          a.after(m);
        } finally { a.classList.remove("mk-busy"); }
      });
    });
  }

  /* Visore delle foto: tocca un'immagine per vederla grande, scorri con le frecce o con il dito */
  var LB_NO = "a, button, .mt-tile, .cal, .qm, .fb-av, .cr-logo, .lb";
  function lbOk(im) { return !im.closest(LB_NO); }
  var lb = null, lbList = [], lbI = 0;
  function lbBuild() {
    lb = document.createElement("dialog"); lb.className = "lb"; lb.setAttribute("aria-label", "Foto a schermo intero");
    var ic = function (d) { return '<svg class="ic-lb" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
    lb.innerHTML = '<button type="button" class="lb-x" aria-label="Chiudi">' + ic("M6 6l12 12M18 6L6 18") + '</button><button type="button" class="lb-nav lb-prev" aria-label="Foto precedente">' + ic("M15 5l-7 7 7 7") + '</button>'
      + '<figure class="lb-f"><img alt=""><figcaption></figcaption></figure><button type="button" class="lb-nav lb-next" aria-label="Foto successiva">' + ic("M9 5l7 7-7 7") + '</button><span class="lb-pos"></span>';
    document.body.appendChild(lb);
    lb.querySelector(".lb-x").addEventListener("click", function () { lb.close(); });
    lb.querySelector(".lb-prev").addEventListener("click", function () { lbGo(lbI - 1); });
    lb.querySelector(".lb-next").addEventListener("click", function () { lbGo(lbI + 1); });
    lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lb-f")) lb.close(); });
    lb.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") lbGo(lbI + 1); if (e.key === "ArrowLeft") lbGo(lbI - 1); });
    var x0 = null;
    lb.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) lbGo(lbI + (dx < 0 ? 1 : -1)); });
  }
  function lbCap(im) {
    var f = im.closest("figure"), c = f && f.querySelector("figcaption");
    if (c) {
      var g = f.parentNode, h3 = g; while (h3 && h3.previousElementSibling) { h3 = h3.previousElementSibling; if (h3.tagName === "H3") break; }
      return (h3 && h3.tagName === "H3" ? h3.textContent.trim() + " · " : "") + c.textContent.trim();
    }
    var card = im.closest(".mt-dlg-in, .adc, .em-card, .ig, .pk, section");
    var h = card && card.querySelector(".dl-t, h3, h2");
    return h ? h.textContent.trim() : "";
  }
  function lbGo(i) {
    if (i < 0 || i >= lbList.length) return;
    lbI = i; var im = lbList[i];
    var big = lb.querySelector(".lb-f img"); big.alt = im.alt || "";
    if (im.src) big.src = im.src; else { big.removeAttribute("src"); if (im._mkLoad) im._mkLoad().then(function (s) { if (lbList[lbI] === im) big.src = s; }); }
    lb.querySelector("figcaption").textContent = lbCap(im);
    lb.querySelector(".lb-pos").textContent = lbList.length > 1 ? (i + 1) + " di " + lbList.length : "";
    lb.querySelector(".lb-prev").disabled = i === 0; lb.querySelector(".lb-next").disabled = i === lbList.length - 1;
  }
  document.addEventListener("click", function (e) {
    var im = e.target.closest && e.target.closest("img.lb-z");
    if (!im || !lbOk(im) || !im.src) return;
    var box = im.closest(".mt-dlg-in, .acx-body, .mk-block, section, main") || main;
    lbList = Array.prototype.slice.call(box.querySelectorAll("img.lb-z")).filter(function (x) { return x.offsetParent !== null && lbOk(x); });
    if (!lb) lbBuild();
    lbGo(Math.max(0, lbList.indexOf(im)));
    lb.showModal();
  });

  function sezione(sx, on) {
    var b = sx.querySelector(".acx-tg"), more = sx.querySelector(".acx-more");
    if (!b || !more || b.parentNode !== sx) return;
    b.setAttribute("aria-expanded", on ? "true" : "false");
    b.children[1].textContent = on ? "Chiudi" : "Apri";
    if (on) more.removeAttribute("hidden"); else more.setAttribute("hidden", "until-found");
    sx.classList.toggle("is-open", on);
  }
  function reveal(el) {
    var sx = el.matches && el.matches(SEZ) ? el : (el.closest(".acx-more") || {}).parentNode;
    if (sx && sx.nodeType === 1) sezione(sx, true);
    var pn = el.closest("[data-panel]");
    if (pn && pn.hidden) { var bar = main.querySelector("[data-tabs]"); if (bar && bar._show) bar._show(pn.dataset.panel, false); }
    if (el.closest("[hidden]")) {
      var q = main.querySelector(".mt-q"); if (q && q.value) { q.value = ""; q.dispatchEvent(new Event("input")); }
      var all = main.querySelector('[data-filter="*"]'); if (all) all.click();
    }
    for (var d = el.closest("details"); d; d = d.parentElement && d.parentElement.closest("details")) d.open = true;
    setTimeout(function () {
      var off = 14;
      document.querySelectorAll(".mk-top, .mt-bar, .mk-idx").forEach(function (x) { if (getComputedStyle(x).position === "sticky" && !x.classList.contains("mk-hide")) off += x.getBoundingClientRect().height; });
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - off, behavior: "instant" });
      if (el.classList.contains("has-tile") && main._openItem) main._openItem(el);
    }, el.closest("[hidden]") ? 160 : 30);
  }
  function goHash() {
    if (!location.hash) return false;
    var el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!el || el.dataset.panel !== undefined) return false;
    reveal(el); return true;
  }
  window.addEventListener("hashchange", goHash);

  /* Franie, il carattere dei titoli nelle anteprime dei materiali: commerciale, sta cifrato come le foto e si carica dopo la password */
  var FONTS = [["Franie", "franie-black", "900"], ["Franie", "franie-bold", "700"]];
  function loadFonts(raw) {
    if (!("FontFace" in window)) return;
    FONTS.forEach(function (f) {
      fetch("/assets/clienti-moko/font/" + f[1] + ".enc").then(function (r) { return r.text(); })
        .then(function (t) { return decrypt(raw, t.trim()); })
        .then(function (buf) { var ff = new FontFace(f[0], buf, { weight: f[2] }); return ff.load().then(function () { document.fonts.add(ff); }); })
        .catch(function () {});
    });
  }

  async function open(raw, typed) {
    var html = new TextDecoder().decode(await decrypt(raw, meta.data));
    main.innerHTML = html;
    personaApplica();
    document.body.classList.add("mk-open");
    if (out) out.hidden = false;
    setHdr();
    wire(raw);
    loadFonts(raw);
    if (!goHash() && typed) { var h = main.querySelector("h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } }
    chiSei();
  }
  function say(t) { var l = document.getElementById("mk-live"); if (l) { l.textContent = ""; setTimeout(function () { l.textContent = t; }, 30); } }

  /* menu su telefono e testata che si fa da parte mentre leggi */
  var top = document.querySelector(".mk-top"), menu = document.querySelector(".mk-menu");
  if (menu) {
    menu.addEventListener("click", function () { var o = document.body.classList.toggle("nav-open"); menu.setAttribute("aria-expanded", o ? "true" : "false"); if (o) top.classList.remove("mk-hide"); setHdr(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.body.classList.contains("nav-open")) { document.body.classList.remove("nav-open"); menu.setAttribute("aria-expanded", "false"); menu.focus(); } });
  }
  function setHdr() { document.documentElement.style.setProperty("--hdr", (top.classList.contains("mk-hide") ? 0 : Math.round(top.getBoundingClientRect().height)) + "px"); }
  window.addEventListener("resize", setHdr); setHdr();
  var lastY = window.scrollY, small = window.matchMedia("(max-width: 720px)");
  window.addEventListener("scroll", function () {
    var y = window.scrollY;
    if (!small.matches || document.body.classList.contains("nav-open")) { top.classList.remove("mk-hide"); lastY = y; setHdr(); return; }
    if (y > lastY + 8 && y > 160) top.classList.add("mk-hide");
    else if (y < lastY - 8) top.classList.remove("mk-hide");
    lastY = y; setHdr();
  }, { passive: true });
  top.addEventListener("focusin", function () { top.classList.remove("mk-hide"); });

  if (out) out.addEventListener("click", function () { storeDel(); location.reload(); });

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

/* testata: il menu «Brand» si chiude toccando fuori o con Esc (3-12-2026) */
(function () {
  var d = document.querySelector(".hd-more");
  if (!d) return;
  document.addEventListener("click", function (e) { if (d.open && !d.contains(e.target)) d.open = false; });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && d.open) { d.open = false; d.querySelector("summary").focus(); } });
})();

/* telefono: il foglio «Altro» si chiude toccando fuori */
(function () {
  var b = document.querySelector(".hd-alt"), sh = document.querySelector(".hd-sheet");
  if (!b || !sh) return;
  document.addEventListener("click", function (e) {
    if (document.body.classList.contains("nav-open") && !sh.contains(e.target) && !b.contains(e.target)) {
      document.body.classList.remove("nav-open"); b.setAttribute("aria-expanded", "false");
    }
  });
})();

/* Calendario Instagram: anteprima del profilo «a fine mese» (4-12-2026) */
(function () {
  function wireIgp(root) {
    root.querySelectorAll("[data-igp]").forEach(function (w) {
      var btns = w.querySelectorAll("[data-ig-upto]"), tiles = w.querySelectorAll(".igp-t[data-mi]"), n = w.querySelector("[data-igp-n]");
      function upto(mi) {
        var c = 0;
        tiles.forEach(function (t) { var on = +t.dataset.mi <= mi; t.hidden = !on; if (on) c++; });
        btns.forEach(function (b) { b.setAttribute("aria-pressed", +b.dataset.igUpto === mi ? "true" : "false"); });
        if (n) n.textContent = c;
      }
      btns.forEach(function (b) { b.addEventListener("click", function () { upto(+b.dataset.igUpto); }); });
    });
  }
  var main = document.getElementById("mk-main");
  if (!main) return;
  if (main.querySelector("[data-igp]")) wireIgp(main);
  else new MutationObserver(function (_, o) { if (main.querySelector("[data-igp]")) { o.disconnect(); wireIgp(main); } }).observe(main, { childList: true, subtree: true });
})();
/* Sottomenu della pagina sul telefono: se la riga scorre, la voce attiva si vede subito (centrata, senza muovere la pagina). */
(function () {
  function centra() {
    var sub = document.querySelector(".hd .hd-sub"), cur = sub && sub.querySelector("a[aria-current]");
    if (!cur || sub.scrollWidth <= sub.clientWidth) return;
    sub.scrollLeft = Math.max(0, cur.offsetLeft - sub.offsetLeft - (sub.clientWidth - cur.offsetWidth) / 2);
    bordi(sub);
    if (!sub.dataset.bordi) { sub.dataset.bordi = "1"; sub.addEventListener("scroll", function () { bordi(sub); }, { passive: true }); }
  }
  // la dissolvenza compare solo dal lato in cui la riga continua
  function bordi(sub) {
    sub.classList.toggle("sc-l", sub.scrollLeft > 2);
    sub.classList.toggle("sc-r", sub.scrollLeft + sub.clientWidth < sub.scrollWidth - 2);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", centra); else centra();
  var mo = new MutationObserver(function () { if (document.querySelector(".hd .hd-sub a[aria-current]")) { mo.disconnect(); centra(); } });
  mo.observe(document.body, { childList: true, subtree: true });
  setTimeout(function () { mo.disconnect(); }, 5000);
})();
