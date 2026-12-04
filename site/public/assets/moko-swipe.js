/* Swipe file dell'area: un link, un appunto o uno screenshot diventano una scheda con idee da verificare.
   Schede e decisioni su Netlify (funzione /api/moko-swipe), il lavoro con Claude in /.netlify/functions/moko-swipe-background.
   Accesso con lo stesso token del registro, tratto dalla chiave della password. Lo chiama moko-area.js dopo aver aperto la pagina. */
(function () {
  "use strict";
  var API = "/api/moko-swipe", BG = "/.netlify/functions/moko-swipe-background";
  var MINUTI_FERMO = 6, MAX_LATO = 1600, MAX_BYTES = 1800000;
  var FILTRI = { verificare: "Da verificare", tenute: "Si tengono", scartate: "Scartate", tutte: "Tutte" };
  var STATI = [["", "Da verificare"], ["tieni", "Si tiene"], ["scarta", "Scartata"]];
  var VUOTO = {
    verificare: "Niente da verificare. Salva un link o un appunto qui sopra.",
    tenute: "Nessuna idea tenuta, per ora.",
    scartate: "Nessuna idea scartata.",
    tutte: "Lo swipe file è vuoto. La prima scheda la salvi qui sopra."
  };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function quando(iso) {
    try { return new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long" }); } catch (e) { return ""; }
  }
  function sicuro(u) { return /^https:\/\//i.test(String(u || "")) ? u : ""; }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  window.mkSwipe = async function (raw, main) {
    var root = main.querySelector("[data-swipe]");
    if (!root) return;
    var ctx = {};
    try { ctx = JSON.parse(root.querySelector(".sw-ctx").textContent); } catch (e) {}

    var pre = new TextEncoder().encode("moko-registro:"), buf = new Uint8Array(pre.length + raw.length);
    buf.set(pre); buf.set(raw, pre.length);
    var tok = Array.prototype.map.call(new Uint8Array(await crypto.subtle.digest("SHA-256", buf)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    var H = { "x-registro": tok };
    var JH = Object.assign({ "content-type": "application/json" }, H);

    var form = root.querySelector(".sw-add"), status = root.querySelector(".sw-status");
    var inLink = form.querySelector("#sw-link"), inApp = form.querySelector("#sw-app"), sel = form.querySelector(".sw-chi");
    var inFile = form.querySelector(".sw-in-file"), shotN = form.querySelector(".sw-shot-n"), shotX = form.querySelector(".sw-shot-x"), shotPre = form.querySelector(".sw-shot-pre");
    var send = form.querySelector(".sw-send"), list = root.querySelector(".sw-list"), empty = root.querySelector(".sw-empty");
    var tabs = Array.prototype.slice.call(root.querySelectorAll(".sw-tabs [data-f]")), cerca = root.querySelector(".sw-cerca input");

    var voci = [], online = false, filtro = store("mk-sw-f") || "verificare", testoCerca = "", timer = null, shot = null, imgUrl = {};
    if (!FILTRI[filtro]) filtro = "verificare";
    var chiSalvato = store("mk-sw-chi") || store("mk-rg-chi");
    if (chiSalvato && Array.prototype.some.call(sel.options, function (o) { return o.value === chiSalvato; })) sel.value = chiSalvato;
    sel.addEventListener("change", function () { store("mk-sw-chi", sel.value); });

    function dire(t) { status.textContent = t; }
    async function chiama(metodo, corpo, query) {
      var r = await fetch(API + (query || ""), metodo === "GET" ? { headers: H, cache: "no-store" } : { method: "POST", headers: JH, body: JSON.stringify(corpo) });
      var j = null;
      try { j = await r.json(); } catch (e) {}
      if (!r.ok || !j || !j.ok) { var err = new Error((j && j.errore) || String(r.status)); err.status = r.status; throw err; }
      return j;
    }
    function lancia(v) {
      // Netlify risponde 202 e lavora in background: il risultato arriva con il prossimo giro di lettura
      fetch(BG, { method: "POST", headers: JH, body: JSON.stringify({ id: v.id, tentativo: v.tentativo, link: v.link, appunto: v.appunto, img: !!v.img, contesto: ctx.contesto || "", campagne: ctx.campagne || [] }) }).catch(function () {});
    }

    // ---------- in che cassetto sta una scheda
    function cassetto(v) {
      if (v.stato !== "pronta") return "verificare";
      var idee = v.idee || [], st = v.stati || {};
      if (!idee.length) return "scartate";
      var s = idee.map(function (_, i) { return (st[i] || {}).s || ""; });
      if (s.indexOf("") >= 0) return "verificare";
      return s.indexOf("tieni") >= 0 ? "tenute" : "scartate";
    }
    function ferma(v) { return v.stato === "lavoro" && Date.now() - Date.parse(v.avviata || v.creato) > MINUTI_FERMO * 60000; }
    function corrisponde(v) {
      if (!testoCerca) return true;
      var t = [v.titolo, v.cosa, v.perche, v.appunto, v.link, v.chi, v.nota && v.nota.testo].concat((v.idee || []).map(function (i) { return i.titolo + " " + i.idea + " " + i.dove + " " + i.campagna; })).join(" ").toLowerCase();
      return testoCerca.split(/\s+/).every(function (w) { return t.indexOf(w) >= 0; });
    }

    // ---------- disegno
    function draw() {
      var n = { verificare: 0, tenute: 0, scartate: 0, tutte: voci.length };
      voci.forEach(function (v) { n[cassetto(v)]++; });
      tabs.forEach(function (b) {
        b.setAttribute("aria-pressed", b.dataset.f === filtro ? "true" : "false");
        b.querySelector("b").textContent = online ? n[b.dataset.f] : "–";
      });
      var vis = voci.filter(function (v) { return (filtro === "tutte" || cassetto(v) === filtro) && corrisponde(v); });
      var aperta = document.activeElement && list.contains(document.activeElement) ? document.activeElement.closest(".sw-card") : null;
      var tieni = aperta && aperta.dataset.id;
      list.textContent = "";
      vis.forEach(function (v) { list.appendChild(scheda(v)); });
      if (tieni) { var c = list.querySelector('[data-id="' + tieni + '"]'); if (c) { var f = c.querySelector(".sw-nota textarea") || c.querySelector("[aria-pressed=true]"); if (f) f.focus({ preventScroll: true }); } }
      empty.hidden = vis.length > 0 || !online;
      empty.textContent = testoCerca ? "Nessuna scheda con queste parole." : VUOTO[filtro];
    }

    function testa(v) {
      var h = el("p", "sw-src");
      if (v.link) {
        var tipo = v.fonte && v.fonte.tipo && v.fonte.tipo !== "Pagina web" ? v.fonte.tipo + " · " : "";
        var dom = (v.fonte && v.fonte.dominio) || v.link.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0];
        var u = sicuro(v.link);
        var a = el(u ? "a" : "span", "sw-src-l", tipo + dom);
        if (u) { a.href = u; a.target = "_blank"; a.rel = "noopener noreferrer"; }
        h.appendChild(a);
      } else {
        h.appendChild(el("span", "sw-src-l", v.img ? "Screenshot" : "Appunto"));
      }
      h.appendChild(el("span", "sw-src-m", " · " + (v.chi || "Senza nome") + " · " + quando(v.creato)));
      return h;
    }

    function figura(v) {
      var fig = el("figure", "sw-img");
      var im = el("img");
      im.alt = "Screenshot salvato con la scheda";
      im.decoding = "async";
      fig.appendChild(im);
      if (imgUrl[v.id]) im.src = imgUrl[v.id];
      else {
        imgUrl[v.id] = "";
        fetch(API + "?img=" + encodeURIComponent(v.id), { headers: H }).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
          .then(function (b) { imgUrl[v.id] = URL.createObjectURL(b); list.querySelectorAll('[data-id="' + v.id + '"] .sw-img img').forEach(function (x) { x.src = imgUrl[v.id]; }); })
          .catch(function () { delete imgUrl[v.id]; fig.remove(); });
      }
      return fig;
    }

    function scheda(v) {
      var li = el("li", "sw-card");
      li.dataset.id = v.id;
      li.dataset.stato = v.stato;
      var head = el("div", "sw-head");
      head.appendChild(testa(v));
      li.appendChild(head);

      var body = el("div", "sw-body");
      var testo = el("div", "sw-txt");
      body.appendChild(testo);
      if (v.img) body.appendChild(figura(v));
      li.appendChild(body);

      if (v.stato === "pronta" && v.titolo) testo.appendChild(el("h3", "sw-t", v.titolo));
      if (v.appunto) {
        var q = el("p", "sw-app");
        q.appendChild(el("span", "sw-k", "Appunto "));
        q.appendChild(document.createTextNode("«" + v.appunto + "»"));
        testo.appendChild(q);
      }

      if (v.stato === "lavoro") {
        if (ferma(v)) {
          testo.appendChild(el("p", "sw-err", "Il lavoro si è fermato. Puoi rilanciarlo."));
          testo.appendChild(bottone("Riprova", "sw-again", function () { riprova(v, ""); }));
        } else {
          testo.appendChild(el("p", "sw-wait", "Sto leggendo la fonte e scrivendo le idee. Di solito ci vuole un minuto."));
        }
        return li;
      }
      if (v.stato === "errore") {
        testo.appendChild(el("p", "sw-err", v.errore || "Qualcosa non ha funzionato."));
        var box = el("div", "sw-fix");
        var lab = el("label", null, "Aggiungi un appunto e riprova");
        var ta = el("textarea");
        ta.rows = 2;
        var tid = "sw-fix-" + v.id;
        ta.id = tid; lab.htmlFor = tid;
        box.appendChild(lab); box.appendChild(ta);
        box.appendChild(bottone("Riprova", "sw-again", function () { riprova(v, ta.value.trim()); }));
        testo.appendChild(box);
        li.appendChild(piede(v, true));
        return li;
      }

      if (v.cosa) testo.appendChild(el("p", "sw-cosa", v.cosa));
      if (v.fonte && v.fonte.url && !v.fonte.letta) testo.appendChild(el("p", "sw-note", "Link non letto (" + (v.fonte.motivo || "nessun testo") + "): le idee partono dall'appunto" + (v.img ? " e dallo screenshot." : ".")));
      if (v.perche) {
        var p = el("p", "sw-why");
        p.appendChild(el("b", null, "Perché funziona. "));
        p.appendChild(document.createTextNode(v.perche));
        testo.appendChild(p);
      }
      if (v.fuori) {
        var f = el("p", "sw-fuori");
        f.appendChild(el("b", null, (v.idee && v.idee.length ? "Attenzione. " : "Niente da usare per Moko. ")));
        f.appendChild(document.createTextNode(v.fuori));
        testo.appendChild(f);
      }
      if (v.idee && v.idee.length) {
        var ol = el("ol", "sw-idee");
        v.idee.forEach(function (idea, i) { ol.appendChild(rigaIdea(v, idea, i)); });
        li.appendChild(ol);
      }
      li.appendChild(piede(v, false));
      return li;
    }

    function bottone(t, cls, fn) {
      var b = el("button", cls, t);
      b.type = "button";
      b.addEventListener("click", fn);
      return b;
    }

    function rigaIdea(v, idea, i) {
      var st = (v.stati || {})[i] || {}, s = st.s || "";
      var li = el("li", "sw-idea");
      li.dataset.s = s;
      var tx = el("div", "sw-idea-tx");
      tx.appendChild(el("h4", null, idea.titolo));
      tx.appendChild(el("p", null, idea.idea));
      var meta = [idea.dove, idea.campagna && idea.campagna !== "Nessuna in particolare" ? idea.campagna : ""].filter(Boolean).join(" · ");
      if (meta) tx.appendChild(el("p", "sw-meta", meta));
      if (idea.verificare && idea.verificare.length) {
        var d = el("div", "sw-check");
        d.appendChild(el("b", null, "Da controllare"));
        var ul = el("ul");
        idea.verificare.forEach(function (x) { ul.appendChild(el("li", null, x)); });
        d.appendChild(ul);
        tx.appendChild(d);
      }
      li.appendChild(tx);

      var side = el("div", "sw-idea-side");
      var g = el("div", "rg-sw sw-sw");
      g.setAttribute("role", "group");
      g.setAttribute("aria-label", "Stato dell'idea " + (i + 1));
      STATI.forEach(function (x) {
        var b = bottone(x[1], null, function () { segna(v, i, x[0]); });
        b.dataset.s = x[0];
        b.setAttribute("aria-pressed", x[0] === s ? "true" : "false");
        b.disabled = !online;
        g.appendChild(b);
      });
      side.appendChild(g);
      side.appendChild(el("small", "sw-who", s ? (s === "tieni" ? "Si tiene" : "Scartata") + (st.chi ? " · " + st.chi : "") + (st.quando ? " · " + quando(st.quando) : "") : ""));
      side.appendChild(bottone("Copia l'idea", "sw-copy", function (e) {
        var t = idea.titolo + "\n" + idea.idea + (meta ? "\n" + meta : "") + (v.link ? "\nFonte: " + v.link : "");
        var b = e.currentTarget;
        navigator.clipboard.writeText(t).then(function () { b.textContent = "Copiata"; setTimeout(function () { b.textContent = "Copia l'idea"; }, 1600); })
          .catch(function () { b.textContent = "Non copiata"; });
      }));
      li.appendChild(side);
      return li;
    }

    function piede(v, soloElimina) {
      var ft = el("div", "sw-foot");
      if (!soloElimina) {
        var nota = el("div", "sw-nota");
        if (v.nota && v.nota.testo) {
          var p = el("p", "sw-nota-t");
          p.appendChild(el("b", null, "Nota di " + (v.nota.chi || "qualcuno") + ", " + quando(v.nota.quando) + ". "));
          p.appendChild(document.createTextNode(v.nota.testo));
          nota.appendChild(p);
        }
        var apri = bottone(v.nota && v.nota.testo ? "Cambia la nota" : "Aggiungi una nota di verifica", "sw-link-b", function () {
          apri.hidden = true;
          var ta = el("textarea");
          ta.rows = 3;
          ta.value = (v.nota && v.nota.testo) || "";
          ta.setAttribute("aria-label", "Nota di verifica");
          ta.placeholder = "Cosa hai controllato, con chi, cosa manca";
          var ok = bottone("Salva la nota", "mk-btn", function () { nota_(v, ta.value.trim()); });
          var no = bottone("Annulla", "sw-link-b", function () { draw(); });
          var row = el("div", "sw-row");
          row.appendChild(ok); row.appendChild(no);
          nota.appendChild(ta); nota.appendChild(row);
          ta.focus();
        });
        nota.appendChild(apri);
        ft.appendChild(nota);
      }
      var del = el("div", "sw-del");
      var b = bottone("Elimina la scheda", "sw-link-b sw-del-b", function () {
        b.hidden = true;
        var q = el("span", "sw-del-q", "Eliminarla per tutti? ");
        q.appendChild(bottone("Sì, elimina", "sw-del-ok", function () { elimina(v); }));
        q.appendChild(bottone("Annulla", "sw-link-b", function () { q.remove(); b.hidden = false; b.focus(); }));
        del.appendChild(q);
        q.querySelector(".sw-del-ok").focus();
      });
      del.appendChild(b);
      ft.appendChild(del);
      return ft;
    }

    // ---------- azioni
    function sostituisci(voce) {
      var i = voci.findIndex(function (x) { return x.id === voce.id; });
      if (i >= 0) voci[i] = voce; else voci.unshift(voce);
    }
    async function segna(v, i, s) {
      var prima = (v.stati || {})[i];
      v.stati = v.stati || {};
      if (s) v.stati[i] = { s: s, chi: sel.value, quando: new Date().toISOString() }; else delete v.stati[i];
      draw();
      try { sostituisci((await chiama("POST", { azione: "idea", id: v.id, i: i, s: s, chi: sel.value })).voce); dire("Salvato: lo vedono tutti."); }
      catch (e) { if (prima) v.stati[i] = prima; else delete v.stati[i]; dire("Non salvato: riprova tra poco."); }
      draw();
    }
    async function nota_(v, t) {
      try { sostituisci((await chiama("POST", { azione: "nota", id: v.id, testo: t, chi: sel.value })).voce); dire(t ? "Nota salvata." : "Nota tolta."); }
      catch (e) { dire("Nota non salvata: riprova tra poco."); }
      draw();
    }
    async function elimina(v) {
      try { await chiama("POST", { azione: "elimina", id: v.id }); voci = voci.filter(function (x) { return x.id !== v.id; }); dire("Scheda eliminata."); }
      catch (e) { dire("Non eliminata: riprova tra poco."); }
      draw();
    }
    async function riprova(v, appunto) {
      try {
        var voce = (await chiama("POST", { azione: "riprova", id: v.id, appunto: appunto })).voce;
        sostituisci(voce); lancia(voce); dire("Rilanciata: le idee arrivano tra un minuto circa."); segui();
      } catch (e) { dire(e.status === 429 ? "Raggiunto il limite di schede di oggi: riprova domani." : "Non riesco a rilanciarla: riprova tra poco."); }
      draw();
    }

    // ---------- lettura e aggiornamento
    // mentre qualcuno scrive una nota o conferma un'eliminazione, gli aggiornamenti automatici non ridisegnano le schede
    function occupato() {
      if (list.querySelector(".sw-nota textarea, .sw-del-q")) return true;
      return Array.prototype.some.call(list.querySelectorAll(".sw-fix textarea"), function (t) { return t.value.trim() || t === document.activeElement; });
    }
    async function load(auto) {
      try {
        var j = await chiama("GET");
        voci = j.voci || [];
        if (auto === true && online && occupato()) { segui(); return; }
        if (!online) dire("Collegato: quello che salvi e segni lo vedono tutti.");
        online = true;
      } catch (e) {
        online = false;
        dire("Swipe file non raggiungibile in questo momento. ");
        var again = bottone("Riprova", "rg-again", function () { dire("Ricollegamento…"); load(); });
        status.appendChild(again);
      }
      send.disabled = !online;
      draw();
      segui();
    }
    function segui() {
      clearTimeout(timer);
      if (voci.some(function (v) { return v.stato === "lavoro" && !ferma(v); })) timer = setTimeout(function () { load(true); }, 5000);
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden && online) load(true); });

    // ---------- screenshot: ridotto nel browser prima di partire
    async function prepara(file) {
      if (!file || !/^image\//.test(file.type)) { dire("Serve un'immagine: PNG, JPEG o WebP."); return; }
      try {
        var bmp = await createImageBitmap(file);
        var k = Math.min(1, MAX_LATO / Math.max(bmp.width, bmp.height));
        var c = document.createElement("canvas");
        c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        var q = 0.85, blob;
        do { blob = await new Promise(function (ok) { c.toBlob(ok, "image/jpeg", q); }); q -= 0.15; } while (blob && blob.size > MAX_BYTES && q > 0.3);
        if (!blob || blob.size > MAX_BYTES) { dire("Lo screenshot è troppo pesante: prova a ritagliarlo."); return; }
        var dati = await new Promise(function (ok) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(",")[1]); }; r.readAsDataURL(blob); });
        shot = { tipo: "image/jpeg", dati: dati };
        if (shotPre.src) URL.revokeObjectURL(shotPre.src);
        shotPre.src = URL.createObjectURL(blob); shotPre.hidden = false;
        shotN.textContent = "Screenshot pronto"; shotX.hidden = false;
      } catch (e) { dire("Non riesco ad aprire questa immagine."); }
    }
    function togliShot() {
      shot = null; inFile.value = ""; shotN.textContent = ""; shotX.hidden = true;
      if (shotPre.src) URL.revokeObjectURL(shotPre.src);
      shotPre.removeAttribute("src"); shotPre.hidden = true;
    }
    inFile.addEventListener("change", function () { prepara(inFile.files[0]); });
    shotX.addEventListener("click", togliShot);
    form.addEventListener("paste", function (e) {
      var f = Array.prototype.find.call((e.clipboardData && e.clipboardData.files) || [], function (x) { return /^image\//.test(x.type); });
      if (f) { e.preventDefault(); prepara(f); }
    });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var link = inLink.value.trim(), appunto = inApp.value.trim();
      if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;
      if (!link && !appunto && !shot) { dire("Serve almeno una cosa: un link, un appunto o uno screenshot."); inLink.focus(); return; }
      send.disabled = true; dire("Salvo la scheda…");
      try {
        var voce = (await chiama("POST", { azione: "nuova", link: link, appunto: appunto, chi: sel.value, img: shot || undefined })).voce;
        voci.unshift(voce); lancia(voce);
        inLink.value = ""; inApp.value = ""; togliShot();
        if (filtro !== "verificare" && filtro !== "tutte") { filtro = "verificare"; store("mk-sw-f", filtro); }
        dire("Salvata. Le idee arrivano tra un minuto circa: puoi restare qui o tornare dopo.");
        draw(); segui();
      } catch (err) {
        dire(err.status === 429 ? "Raggiunto il limite di 40 schede di oggi: riprova domani." : err.status === 413 ? "Lo screenshot è troppo pesante: prova a ritagliarlo." : "Non salvata: riprova tra poco.");
      }
      send.disabled = !online;
    });

    tabs.forEach(function (b) { b.addEventListener("click", function () { filtro = b.dataset.f; store("mk-sw-f", filtro); draw(); }); });
    var tc = null;
    cerca.addEventListener("input", function () { clearTimeout(tc); tc = setTimeout(function () { testoCerca = cerca.value.trim().toLowerCase(); draw(); }, 150); });

    send.disabled = true;
    draw();
    await load();
  };
})();
