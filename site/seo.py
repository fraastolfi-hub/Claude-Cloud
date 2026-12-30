"""Quello che leggono Google e gli assistenti AI. Lo usa build.py, solo sulle pagine indicizzabili.

- dati strutturati: una sola identità per Francesco e per lo studio (@id), profili collegati (sameAs),
  percorso di navigazione, domande frequenti prese dal testo visibile, date
- date: src/dati/date.json. La data di una pagina cambia da sola quando cambia il testo dentro <main>
- /marketing-ideas/: le schede scritte nella pagina (src/dati/marketing-ideas.json, si aggiorna con tools/aggiorna-idee.py)
- /marketing-ideas/<slug>/: una pagina per ogni idea a 5 stelle (src/dati/idee-pagine.json, stesso script)
- /llms.txt: indice delle pagine principali
"""
import datetime
import hashlib
import html as H
import json
import re
from pathlib import Path

DATI = Path(__file__).resolve().parent / "src" / "dati"
DOMAIN = "https://hotelpositioning.com"
PERSONA = f"{DOMAIN}/francesco/#francesco"
STUDIO = f"{DOMAIN}/#studio"
PROFILI = ["https://www.linkedin.com/in/francescoastolfi", "https://www.instagram.com/webcopywriter/", "https://francescoastolfi.net/"]
AMAZON = "https://www.amazon.it/dp/B0HL3Z4XL7/"
MESI = {"it": "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre".split(),
        "en": "January February March April May June July August September October November December".split()}
LD = re.compile(r'<script type="application/ld\+json">(.*?)</script>', re.S)

# pagine dell'indice /llms.txt, in ordine
INDICE = [
    ("Metodo e analisi", ["/domande/", "/metodo/", "/analisi/", "/smontaggio/", "/casi/", "/francesco/", "/libro/"]),
    ("Problemi degli hotel", [f"/problemi/{p}/" for p in ("booking", "prezzi", "sostituibili", "agenzie", "valore", "apertura")]),
    ("Risorse gratuite", ["/stadi-di-consapevolezza/", "/annunci-meta-hotel/", "/preventivo-senza-risposta/", "/library/", "/marketing-ideas/", "/quiz/", "/tagliando/", "/idee/", "/bonus/", "/risorse/"]),
    ("English", ["/en/", "/en/questions/", "/en/method/", "/en/analysis/", "/en/cases/", "/en/library/", "/en/francesco/"]),
]


def testo(s: str) -> str:
    s = re.sub(r"</(p|li|div)>|<br\s*/?>", " ", s)
    return re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", "", s))).strip()


def titolo(html: str) -> str:
    return re.sub(r" · Hotel Positioning$", "", testo(re.search(r"<title>(.*?)</title>", html, re.S)[1]))


def descrizione(html: str) -> str:
    m = re.search(r'<meta name="description" content="(.*?)"', html)
    return H.unescape(m[1]) if m else ""


# ---------- date ----------
def impronta(sorgente: str) -> str:
    m = re.search(r"<main.*?</main>", sorgente, re.S)
    return hashlib.sha1(re.sub(r"\s+", " ", m[0] if m else sorgente).encode()).hexdigest()[:12]


class Date:
    def __init__(self):
        self.file = DATI / "date.json"
        self.d = json.loads(self.file.read_text()) if self.file.exists() else {}
        self.nuove = {}

    def di(self, url: str, sorgente: str) -> str:
        if "<!-- @idee -->" in sorgente:
            sorgente += "".join(i["id"] for i in idee()["idee"])
            sorgente = "<main>" + sorgente + "</main>"
        h, v = impronta(sorgente), self.d.get(url)
        self.nuove[url] = v if v and v["impronta"] == h else {"impronta": h, "data": datetime.date.today().isoformat()}
        return self.nuove[url]["data"]

    def salva(self):
        if self.nuove != self.d:
            self.file.write_text(json.dumps(self.nuove, indent=1, sort_keys=True) + "\n")


def a_parole(iso: str, en: bool) -> str:
    a, m, g = iso.split("-")
    mese = MESI["en" if en else "it"][int(m) - 1]
    if en:
        return f"{int(g)} {mese} {a}"
    return f"{'1°' if int(g) == 1 else int(g)} {mese} {a}"


# ---------- marketing ideas ----------
def idee() -> dict:
    return json.loads((DATI / "marketing-ideas.json").read_text())


def schede() -> str:
    e = H.escape
    return "\n".join(
        f'<article class="sw-card sw-card--statica" data-statica><div class="sw-body"><h3>{e(i["titolo"])}</h3>'
        f'<div class="sw-meta"><span>{e(i["brand"])}</span></div><p>{e(i["perche"])}</p></div></article>'
        for i in idee()["idee"])


def pagine_idee() -> list:
    return [{**p, "url": f"/marketing-ideas/{p['slug']}/"} for p in json.loads((DATI / "idee-pagine.json").read_text())["pagine"]]


def accorcia(t: str, massimo=158) -> str:
    """frasi intere finché ci stanno; se già la prima è lunga, taglia a fine parola"""
    out = ""
    for f in re.split(r"(?<=[.!?])\s+", re.sub(r"\s+", " ", t)):
        if len(f"{out} {f}".strip()) > massimo:
            break
        out = f"{out} {f}".strip()
    return out or t[:massimo].rsplit(" ", 1)[0].rstrip(",;:") + "…"


def link_idee(pagine: list) -> str:
    e = H.escape
    return "".join(f'<li style="--t:{p["tinta"]}"><a href="{p["url"]}"><small>{e(p["brand"])}</small><b>{e(p["titolo"])}</b></a></li>' for p in pagine)


def pagina_idea(modello: str, p: dict, tutte: list) -> str:
    """una pagina per idea: src/modelli/idea.html compilato con i dati di idee-pagine.json"""
    e, (w, h) = H.escape, p["misure"]
    img, descr = f"/.netlify/functions/swipe?img={p['img']}", accorcia(p["perche"])
    i = tutte.index(p)
    giro = tutte[i + 1:] + tutte[:i]
    altre = ([x for x in giro if x["famiglia"] == p["famiglia"]][:2] + [x for x in giro if x["famiglia"] != p["famiglia"]])[:3]
    ld = {"@context": "https://schema.org", "@type": "Article", "headline": p["titolo"], "description": descr, "image": img, "inLanguage": "it",
          "datePublished": p["data"], "mainEntityOfPage": DOMAIN + p["url"], "about": p["brand"],
          "author": {"@type": "Person", "name": "Francesco Astolfi"}, "publisher": {"@type": "Organization", "name": "Hotel Positioning", "url": DOMAIN + "/"}}
    campi = {"seo": e(p["seo"]), "descr": e(descr), "url": p["url"], "titolo": e(p["titolo"]), "img": img, "ld": script(ld), "tinta": p["tinta"],
             "alta": " alta" if h > w else "", "w": str(w), "h": str(h), "alt": e(f"{p['brand']}: lo screenshot originale"), "famiglia": e(p["famiglia"]),
             "brand": e(p["brand"]), "why": "<br>".join(e(r) for r in p["perche"].split("\n") if r.strip()), "id": p["id"],
             "steal": "".join(f"<li>{e(m)}</li>" for m in p["mosse"]), "data": a_parole(p["data"], False), "altre": link_idee(altre),
             "fonte": f' <a href="{e(p["fonte"])}" target="_blank" rel="noopener">Guarda la fonte originale</a>.' if p["fonte"].startswith("http") else ""}
    return re.sub(r"\{\{(\w+)\}\}", lambda m: campi[m[1]], modello)


# ---------- dati strutturati ----------
def identita(o, dettagli=False):
    """Stesso @id ovunque per Francesco e per lo studio; indirizzi delle immagini completi."""
    if isinstance(o, list):
        return [identita(x, dettagli) for x in o]
    if not isinstance(o, dict):
        return o
    o = {k: identita(v, dettagli or k == "founder") for k, v in o.items()}
    if isinstance(o.get("image"), str) and o["image"].startswith("/"):
        o["image"] = DOMAIN + o["image"]
    if o.get("@type") == "Person" and o.get("name") == "Francesco Astolfi":
        o["@id"] = PERSONA
        if dettagli:
            o["sameAs"] = PROFILI
            o.setdefault("url", f"{DOMAIN}/francesco/")
    if o.get("name") == "Hotel Positioning" and o.get("@type") in ("Organization", "ProfessionalService"):
        o["@id"] = STUDIO
    if o.get("@type") == "Book":
        o["sameAs"] = AMAZON
    return o


def script(o: dict) -> str:
    return '<script type="application/ld+json">' + json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + "</script>"


def arricchisci(html: str, url: str, data: str) -> str:
    en = url.startswith("/en/")

    def sistema(m):
        o = json.loads(m[1])
        o = identita(o, dettagli=o.get("@type") == "Person")
        if o.get("@type") in ("Article", "CollectionPage"):
            o["dateModified"] = data
        return script(o)

    html = LD.sub(sistema, html)
    nuovi = []
    dentro = url.startswith("/marketing-ideas/") and url != "/marketing-ideas/"
    if url not in ("/", "/en/"):
        nuovi.append({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": DOMAIN + ("/en/" if en else "/")},
            *([{"@type": "ListItem", "position": 2, "name": "Marketing ideas", "item": DOMAIN + "/marketing-ideas/"}] if dentro else []),
            {"@type": "ListItem", "position": 3 if dentro else 2, "name": titolo(html), "item": DOMAIN + url}]})
    faq = re.search(r'<div class="faq">(.*?)</section>', html, re.S)
    qa = re.findall(r"<details[^>]*>\s*<summary>(.*?)</summary>(.*?)</details>", faq[1], re.S) if faq else []
    qa += re.findall(r'<article class="qa"[^>]*>\s*<h3>(.*?)</h3>(.*?)</article>', html, re.S)
    if qa:
        nuovi.append({"@context": "https://schema.org", "@type": "FAQPage", "inLanguage": "en" if en else "it", "mainEntity": [
            {"@type": "Question", "name": testo(q), "acceptedAnswer": {"@type": "Answer", "text": testo(a)}} for q, a in qa]})
    return html.replace("</head>", "".join(script(o) + "\n" for o in nuovi) + "</head>", 1)


def llms(pagine: dict) -> str:
    """pagine: url -> html finito delle sole pagine indicizzabili"""
    r = ["# Hotel Positioning", "",
         "> Posizionamento per hotel e resort 4 e 5 stelle indipendenti. Il metodo e i testi sono di Francesco Astolfi, consulente di posizionamento per hotel a Rimini e autore del libro Hotel Positioning.", ""]
    for sezione, urls in INDICE:
        r += [f"## {sezione}", ""]
        r += [f"- [{titolo(pagine[u])}]({DOMAIN}{u}): {descrizione(pagine[u])}" for u in urls]  # KeyError = pagina tolta o nascosta: aggiornare INDICE
        r.append("")
    r += ["## Idee di marketing spiegate, una per pagina", ""]
    r += [f"- [{p['titolo']} ({p['brand']})]({DOMAIN}{p['url']}): {accorcia(p['perche'])}" for p in pagine_idee()]
    r.append("")
    return "\n".join(r)
