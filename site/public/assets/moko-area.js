/* Area riservata Moko: decifra il contenuto della pagina con la password (PBKDF2-SHA256 + AES-GCM).
   La chiave derivata resta in sessionStorage fino alla chiusura della scheda o a «Esci». */
(function () {
  var KEY = "mk-moko-key";
  var meta = JSON.parse(document.getElementById("mk-payload").textContent);
  var main = document.getElementById("mk-main");
  var form = main.querySelector(".mk-lock");
  var err = main.querySelector(".mk-err");
  var out = document.querySelector(".mk-out");

  function b64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function toB64(u8) { var s = ""; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }
  function storeGet() { try { var s = sessionStorage.getItem(KEY); return s ? b64(s) : null; } catch (e) { return null; } }
  function storeSet(raw) { try { sessionStorage.setItem(KEY, toB64(raw)); } catch (e) {} }
  function storeDel() { try { sessionStorage.removeItem(KEY); } catch (e) {} }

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
    function voci() {
      return items.map(function (li) {
        return { id: li.dataset.rg, mese: +li.dataset.mese, tipo: li.dataset.tipo, testo: li.querySelector(".rg-t").textContent, chi: li.dataset.chi, entro: li.dataset.entro };
      });
    }
    function quando(iso) { try { return new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long" }); } catch (e) { return ""; } }
    function draw() {
      var per = { da: [], fatto: [], no: [] }, late = 0;
      items.forEach(function (li) {
        var st = stati[li.dataset.rg] || {}, s = st.s || "", m = +li.dataset.mese, isLate = !s && m < adesso;
        li.dataset.state = s;
        li.classList.toggle("rg-late", isLate);
        li.querySelectorAll("[data-s]").forEach(function (b) { b.disabled = !online; });
        li.querySelector(".rg-who").textContent = s ? NOMI[s] + (st.chi ? " · " + st.chi : "") + (st.quando ? " · " + quando(st.quando) : "")
          : (isLate ? "Rimasta indietro" + (m !== vi ? ", da " + nomeMese(m) : "") : "");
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
  async function ddConta(raw) {
    var el = main.querySelector("[data-dd-aperte]");
    if (!el) return;
    var ids = el.getAttribute("data-dd-aperte").split(" ").filter(Boolean);
    var pre = new TextEncoder().encode("moko-registro:"), buf = new Uint8Array(pre.length + raw.length);
    buf.set(pre); buf.set(raw, pre.length);
    var tok = Array.prototype.map.call(new Uint8Array(await crypto.subtle.digest("SHA-256", buf)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    var r = await fetch("/api/moko-decisioni", { headers: { "x-registro": tok }, cache: "no-store" });
    if (!r.ok) return; // senza collegamento resta il numero della generazione
    var stati = (await r.json()).stati || {};
    mostraConta(ids.filter(function (id) { return !(stati[id] && stati[id].s); }).length);
  }

  /* «Da decidere»: Sì, No, Cambia o una risposta scritta, salvati su Netlify (funzione /api/moko-decisioni)
     con lo stesso token del registro. «Cambia» e le risposte vogliono due righe di testo. */
  async function decisioni(raw) {
    var bar = main.querySelector("[data-decisioni]");
    var status = bar.querySelector(".dd-status"), sel = bar.querySelector(".dd-chi");
    var items = Array.prototype.slice.call(main.querySelectorAll("[data-dd]"));
    var API = "/api/moko-decisioni";
    var pre = new TextEncoder().encode("moko-registro:"), buf = new Uint8Array(pre.length + raw.length);
    buf.set(pre); buf.set(raw, pre.length);
    var tok = Array.prototype.map.call(new Uint8Array(await crypto.subtle.digest("SHA-256", buf)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    var H = { "x-registro": tok };
    var NOMI = { si: "Sì", no: "No", cambia: "Da cambiare", risposta: "Risposto" };
    var stati = {}, online = false;
    try { var c = localStorage.getItem("mk-rg-chi"); if (c && Array.prototype.some.call(sel.options, function (o) { return o.value === c; })) sel.value = c; } catch (e) {}
    sel.addEventListener("change", function () { try { localStorage.setItem("mk-rg-chi", sel.value); } catch (e) {} });
    function quando(iso) { try { return new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long" }); } catch (e) { return ""; } }
    function draw() {
      var fatte = 0;
      items.forEach(function (li) {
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
      });
      bar.querySelector(".dd-n").textContent = fatte + " su " + items.length;
      if (online) mostraConta(items.length - fatte);
    }
    async function load() {
      try {
        var r = await fetch(API, { headers: H, cache: "no-store" });
        if (!r.ok) throw new Error(r.status);
        var j = await r.json(); stati = j.stati || {}; online = true;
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
      draw();
    }
    async function salva(li, s, nota) {
      var id = li.dataset.dd, prima = stati[id];
      if (s) stati[id] = { s: s, nota: nota, chi: sel.value, quando: new Date().toISOString() }; else delete stati[id];
      draw();
      try {
        var r = await fetch(API, { method: "POST", headers: Object.assign({ "content-type": "application/json" }, H), body: JSON.stringify({ id: id, s: s, nota: nota, chi: sel.value }) });
        if (!r.ok) throw new Error(r.status);
        status.textContent = "Salvato.";
        return true;
      } catch (e) {
        if (prima) stati[id] = prima; else delete stati[id];
        draw();
        status.textContent = "Non salvato: riprova tra poco.";
        return false;
      }
    }
    items.forEach(function (li) {
      var form = li.querySelector(".dd-form"), ta = form.querySelector("textarea"), lab = form.querySelector(".dd-lab"), scelta = "";
      var DOM = { no: "Perché no? Si può lasciare vuoto.", cambia: "Cosa cambiare? Due righe bastano.", risposta: "La risposta" };
      function apri(s) {
        scelta = s; lab.textContent = DOM[s]; form.hidden = false;
        var st = stati[li.dataset.dd]; ta.value = st && st.s === s ? st.nota || "" : "";
        ta.focus();
      }
      li.querySelectorAll("[data-s]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!online) return;
          var s = b.dataset.s;
          if (s === "si" || s === "") { form.hidden = true; salva(li, s, ""); }
          else apri(s);
        });
      });
      form.querySelector(".dd-ok").addEventListener("click", async function () {
        var v = ta.value.trim();
        if (scelta !== "no" && !v) { status.textContent = "Scrivi due righe prima di salvare."; ta.focus(); return; }
        if (await salva(li, scelta, v)) form.hidden = true;
      });
      form.querySelector(".dd-x").addEventListener("click", function () { form.hidden = true; });
    });
    draw();
    load();
  }

  function wire(raw) {
    // arrivati dall'app per telefono (Moko 2027): un bottone per tornarci, anche quando l'app è aperta dalla schermata Home e non c'è «indietro»
    try {
      if (sessionStorage.getItem("mk-da-app") === "1" && !document.querySelector(".mk-app")) {
        var ap = document.createElement("a"); ap.className = "mk-app"; ap.href = "/clienti/moko/idee/"; ap.textContent = "‹ Torna all'app";
        document.body.appendChild(ap);
      }
    } catch (e) {}
    if (main.querySelector("[data-registro]")) registro(raw).catch(function () {});
    if (main.querySelector("[data-decisioni]")) decisioni(raw).catch(function () {});
    else ddConta(raw).catch(function () {});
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
      var u = im.dataset.srcEnc;
      if (!imgCache[u]) imgCache[u] = fetch(u).then(function (r) { return r.text(); }).then(function (t) { return decrypt(raw, t.trim()); })
        .then(function (buf) { return URL.createObjectURL(new Blob([buf], { type: "image/jpeg" })); });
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
        if (!blk || !sec) return;
        var t = blk.innerText.replace(/\s+/g, " ").trim();
        if (t.length > 220) t = t.slice(0, 217) + "…";
        var li = document.createElement("li");
        li.innerHTML = '<a href="#' + sec.id + '"></a>';
        li.firstChild.textContent = sec.dataset.title + " — " + t;
        list.appendChild(li); n++;
      });
      box.querySelector(".conf-n").textContent = "(" + n + ")";
    });
    // Analisi: indice laterale, capitolo attivo, avanzamento
    var side = main.querySelector(".an-side"), grid = main.querySelector(".an-grid"), prog = main.querySelector(".an-prog span");
    if (side && grid) {
      var links = side.querySelectorAll("[data-sec]");
      if ("IntersectionObserver" in window) {
        var so = new IntersectionObserver(function (es) {
          es.forEach(function (e) {
            if (e.isIntersecting) links.forEach(function (l) { l.classList.toggle("on", l.dataset.sec === e.target.id); });
          });
        }, { rootMargin: "-40% 0px -55% 0px" });
        main.querySelectorAll("section.acx").forEach(function (sx) { so.observe(sx); });
      }
      function onScroll() {
        var r = grid.getBoundingClientRect(), h = window.innerHeight;
        var p = Math.min(1, Math.max(0, (h * 0.4 - r.top) / (r.height)));
        if (prog) { prog.style.width = (p * 100).toFixed(1) + "%"; prog.parentNode.classList.toggle("show", r.top < h * 0.5 && r.bottom > 0); }
        // il bottone «Sezioni» compare quando le sezioni arrivano sullo schermo, non sopra la lista del mese
        var fb = main.querySelector(".an-fab"); if (fb) fb.classList.toggle("an-fab-off", r.top > h * 0.85);
      }
      window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
      var fab = main.querySelector(".an-fab");
      if (fab) {
        function closeSide(back) { document.body.classList.remove("side-open"); fab.setAttribute("aria-expanded", "false"); if (back) fab.focus(); }
        fab.addEventListener("click", function () {
          var o = document.body.classList.toggle("side-open"); fab.setAttribute("aria-expanded", o ? "true" : "false");
          if (o) { var on = side.querySelector("a.on") || side.querySelector("a"); if (on) on.focus(); }
        });
        side.addEventListener("click", function (e) { if (e.target.closest("a")) closeSide(false); });
        document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.body.classList.contains("side-open")) closeSide(true); });
        document.addEventListener("click", function (e) { if (document.body.classList.contains("side-open") && !side.contains(e.target) && e.target !== fab) closeSide(false); });
      }
    }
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
    lb.innerHTML = '<button type="button" class="lb-x" aria-label="Chiudi">×</button><button type="button" class="lb-nav lb-prev" aria-label="Foto precedente">‹</button>'
      + '<figure class="lb-f"><img alt=""><figcaption></figcaption></figure><button type="button" class="lb-nav lb-next" aria-label="Foto successiva">›</button><span class="lb-pos"></span>';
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

  function reveal(el) {
    var pn = el.closest("[data-panel]");
    if (pn && pn.hidden) { var bar = main.querySelector("[data-tabs]"); if (bar && bar._show) bar._show(pn.dataset.panel, false); }
    if (el.closest("[hidden]")) {
      var q = main.querySelector(".mt-q"); if (q && q.value) { q.value = ""; q.dispatchEvent(new Event("input")); }
      var all = main.querySelector('[data-filter="*"]'); if (all) all.click();
    }
    for (var d = el.closest("details"); d; d = d.parentElement && d.parentElement.closest("details")) d.open = true;
    setTimeout(function () {
      var off = 14;
      document.querySelectorAll(".mk-top, .mt-bar").forEach(function (x) { if (getComputedStyle(x).position === "sticky" && !x.classList.contains("mk-hide")) off += x.getBoundingClientRect().height; });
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

  async function open(raw, typed) {
    var html = new TextDecoder().decode(await decrypt(raw, meta.data));
    main.innerHTML = html;
    document.body.classList.add("mk-open");
    if (out) out.hidden = false;
    setHdr();
    wire(raw);
    if (!goHash() && typed) { var h = main.querySelector("h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } }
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
    if (!small.matches || document.body.classList.contains("nav-open") || document.body.classList.contains("side-open")) { top.classList.remove("mk-hide"); lastY = y; setHdr(); return; }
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
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", centra); else centra();
  var mo = new MutationObserver(function () { if (document.querySelector(".hd .hd-sub a[aria-current]")) { mo.disconnect(); centra(); } });
  mo.observe(document.body, { childList: true, subtree: true });
  setTimeout(function () { mo.disconnect(); }, 5000);
})();
