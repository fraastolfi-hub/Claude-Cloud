#!/usr/bin/env python3
"""Compone il sito statico di Hotel Positioning.

src/pages/**/*.html  ->  public/**/*.html
  <!-- @include nome -->   inserisce src/partials/nome.html
Poi copia src/assets, segna la voce di menu attiva, scrive sitemap.xml e _redirects.

Uso:  python3 build.py            (build)
      python3 build.py --serve    (build + anteprima su http://localhost:8000)
"""
import json
import os
import re
import shutil
import sys
from pathlib import Path

import seo

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
OUT = Path(os.environ.get("HP_OUT", ROOT / "public"))  # HP_OUT: cartella di uscita alternativa (anteprime parallele)
DOMAIN = "https://hotelpositioning.com"
INCLUDE = re.compile(r"<!--\s*@include\s+([\w-]+)\s*-->")

# vecchi URL -> nuovi (le querystring UTM passano da sole con lo status 301 di Netlify/Cloudflare)
REDIRECTS = {
    "/libro/check/": "/libro/analisi/",
    "/bonus-worksheet": "/bonus/worksheet/",
    "/bonus-matrice": "/bonus/matrice/",
    "/bonus-attributi": "/bonus/attributi/",
    "/bonus-coerenza": "/bonus/coerenza/",
    "/bonus-scala": "/bonus/scala/",
    "/bonus-livelli": "/bonus/livelli/",
    "/bonus-canvas": "/bonus/canvas/",
    "/analisi-gratuita.html": "/#richiedi",
    "/analisi-gratuita": "/#richiedi",
    "/landing-booking": "/problemi/booking/",
    "/landing-prezzi": "/problemi/prezzi/",
    "/landing-sostituibili": "/problemi/sostituibili/",
    "/landing-agenzie": "/problemi/agenzie/",
    "/landing-valore": "/problemi/valore/",
    "/landing-apertura": "/problemi/apertura/",
    "/libro": "/libro/",
    "/bonus": "/bonus/",
    "/quiz": "/quiz/",
    "/smontaggio": "/smontaggio/",
    "/lettura": "/smontaggio/",
    "/lettura/": "/smontaggio/",
    "/library": "/library/",
    "/francesco": "/francesco/",
    "/privacy-policy": "/privacy-policy/",
    "/cassetta": "/cassetta/",
    "/guida": "/guida/",
    "/capitolo": "/capitolo/",
    "/corso-ai": "/corso-ai/",
    "/indagine-riccione": "/indagine-riccione/",
    "/riccione": "/indagine-riccione/",
    "/riccione-2027": "/indagine-riccione/",
    "/riccione-2027/": "/indagine-riccione/",
    "/riccione-2027/grazie": "/indagine-riccione/grazie/",
    "/riccione-2027/grazie/": "/indagine-riccione/grazie/",
    "/guida-hotel-romagna": "/guida-hotel-romagna/",
    "/guida/formula": "/guida/",
    "/guida/formula/": "/guida/",
    "/vai/libro": "/vai/libro/",
    "/swipe-file": "/marketing-ideas/",
    "/swipe-file/": "/marketing-ideas/",
}


# versione inglese: pagina italiana -> pagina inglese (selettore IT/EN e tag hreflang)
IT2EN = {
    "/": "/en/", "/metodo/": "/en/method/", "/analisi/": "/en/analysis/", "/casi/": "/en/cases/", "/domande/": "/en/questions/",
    "/libro/": "/en/book/", "/risorse/": "/en/resources/", "/quiz/": "/en/quiz/", "/smontaggio/": "/en/teardown/",
    "/tagliando/": "/en/tagliando/", "/library/": "/en/library/", "/francesco/": "/en/francesco/",
    "/privacy-policy/": "/en/privacy-policy/", "/bonus/": "/en/tools/",
    **{f"/bonus/{t}/": f"/en/tools/{t}/" for t in ("worksheet", "matrice", "attributi", "coerenza", "scala", "livelli", "canvas")},
    "/problemi/booking/": "/en/problems/booking/", "/problemi/prezzi/": "/en/problems/prices/",
    "/problemi/sostituibili/": "/en/problems/replaceable/", "/problemi/agenzie/": "/en/problems/agencies/",
    "/problemi/valore/": "/en/problems/value/", "/problemi/apertura/": "/en/problems/opening/",
}
EN2IT = {v: k for k, v in IT2EN.items()}


def lingue(html: str, url: str, esistenti: set) -> str:
    """Selettore IT/EN (@@ALT@@ nei menu) e tag hreflang per le coppie di pagine che esistono davvero."""
    en = url.startswith("/en/")
    alt = EN2IT.get(url) if en else IT2EN.get(url)
    if alt and alt not in esistenti:
        alt = None
    html = html.replace("@@ALT@@", alt or ("/" if en else "/en/"))
    if alt:
        it_u, en_u = (alt, url) if en else (url, alt)
        tags = (f'<link rel="alternate" hreflang="it" href="{DOMAIN}{it_u}">\n'
                f'<link rel="alternate" hreflang="en" href="{DOMAIN}{en_u}">\n'
                f'<link rel="alternate" hreflang="x-default" href="{DOMAIN}{it_u}">\n')
        html = html.replace("</head>", tags + "</head>", 1)
    return html


def url_for(rel: Path) -> str:
    """src/pages/libro/index.html -> /libro/ ; pages/foo.html -> /foo.html"""
    p = "/" + rel.as_posix()
    return p[: -len("index.html")] if p.endswith("index.html") else p


def render(text: str, partials: dict, url: str) -> str:
    for _ in range(3):  # include annidati
        text = INCLUDE.sub(lambda m: partials[m.group(1)], text)
    # voce di menu attiva: la sezione più lunga che contiene l'URL della pagina
    def mark(m):
        href = m.group(1)
        active = href != "/" and url.startswith(href)
        return m.group(0) if not active else m.group(0).replace("<a ", '<a aria-current="page" ', 1)
    return re.sub(r'<a href="(/[^"#]*)"', mark, text)


def asset_versions() -> dict:
    """Impronta corta di ogni CSS e JS: /assets/site.js -> /assets/site.js?v=1a2b3c4d.
    Così dopo ogni pubblicazione il browser scarica i file nuovi invece di usare quelli in cache."""
    import hashlib
    out = {}
    for f in (SRC / "assets").rglob("*"):
        if f.suffix in (".css", ".js"):
            out["/assets/" + f.relative_to(SRC / "assets").as_posix()] = hashlib.sha1(f.read_bytes()).hexdigest()[:8]
    return out


def bust(html: str, versions: dict) -> str:
    for path, v in versions.items():
        html = html.replace(f'"{path}"', f'"{path}?v={v}"')
    return html


def social_image(html: str) -> str:
    """Ogni pagina ha un'immagine per le condivisioni: la sua, se c'è, altrimenti quella del sito."""
    m = re.search(r'<meta property="og:image" content="([^"]+)"', html)
    img = m.group(1) if m else "/assets/img/og-hotel-positioning.jpg"
    if img.startswith("/"):
        img = DOMAIN + img
    tags = f'<meta name="twitter:image" content="{img}">\n'
    if not m:
        tags = f'<meta property="og:image" content="{img}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n' + tags
    else:
        html = html.replace(m.group(0), f'<meta property="og:image" content="{img}"', 1)
    return html.replace('<meta name="twitter:card"', tags + '<meta name="twitter:card"', 1)


def build():
    partials = {p.stem: p.read_text() for p in (SRC / "partials").glob("*.html")}
    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(SRC / "assets", OUT / "assets")
    urls, pagine, date = [], {}, seo.Date()
    versions = asset_versions()
    esistenti = {url_for(p.relative_to(SRC / "pages")) for p in (SRC / "pages").rglob("*.html")}
    da_fare = [(p.relative_to(SRC / "pages"), p.read_text()) for p in (SRC / "pages").rglob("*.html")]
    idee, modello = seo.pagine_idee(), (SRC / "modelli" / "idea.html").read_text()  # una pagina per ogni idea a 5 stelle
    da_fare += [(Path(p["url"].strip("/")) / "index.html", seo.pagina_idea(modello, p, idee)) for p in idee]
    for rel, sorgente in sorted(da_fare):
        url = url_for(rel)
        html = render(sorgente, partials, url)
        html = bust(social_image(lingue(html, url, esistenti)), versions)
        if 'name="robots" content="noindex' not in html:  # pagine per i motori: date, dati strutturati, indice per le AI (seo.py)
            data = date.di(url, sorgente)
            html = html.replace("<!-- @data -->", seo.a_parole(data, url.startswith("/en/"))).replace("<!-- @idee -->", seo.schede())
            html = html.replace("<!-- @idee-pagine -->", seo.link_idee(idee)).replace("/*@slug*/{}", json.dumps({p["id"]: p["slug"] for p in idee}))
            html = seo.arricchisci(html, url, data)
            urls.append((url, data))
            pagine[url] = html
        missing = INCLUDE.findall(html)
        if missing:
            sys.exit(f"{rel}: include mancanti {missing}")
        dest = OUT / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(html)
    (OUT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{DOMAIN}{u}</loc><lastmod>{d}</lastmod></url>\n" for u, d in urls)
        + "</urlset>\n"
    )
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {DOMAIN}/sitemap.xml\n")
    (OUT / "llms.txt").write_text(seo.llms(pagine))
    date.salva()
    # /vai/amazon: passaggio che conta i clic verso Amazon (funzione netlify/functions/amazon.mjs)
    # /marketing-ideas/i/<id>: link di condivisione di una scheda (anteprima social, poi la pagina; netlify/functions/swipe-condividi.mjs)
    (OUT / "_redirects").write_text("/vai/amazon  /.netlify/functions/amazon  200\n"
                                    "/marketing-ideas/i/*  /.netlify/functions/swipe-condividi  200\n"
                                    + "".join(f"{a}  {b}  301\n" for a, b in REDIRECTS.items()))
    print(f"{len(urls)} pagine in {OUT}/")


if __name__ == "__main__":
    build()
    if "--serve" in sys.argv:
        import functools
        import http.server
        handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(OUT))
        print("Anteprima su http://localhost:8000")
        http.server.ThreadingHTTPServer(("", 8000), handler).serve_forever()
