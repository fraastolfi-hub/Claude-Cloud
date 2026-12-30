#!/usr/bin/env python3
"""Aggiorna le schede di /marketing-ideas/ scritte nella pagina (per chi legge senza JavaScript, come molti bot AI).

Prende dall'archivio pubblico le idee a 5 stelle e poi le più recenti a 4, trenta in tutto.
Salva solo titolo, struttura e «perché funziona» (testo di Francesco), mai il testo originale delle pubblicità.
Scrive anche src/dati/idee-pagine.json: una pagina propria per ogni idea a 5 stelle (/marketing-ideas/<slug>/).
Lo slug e il titolo per Google («seo») non cambiano da soli: per un'idea nuova li propone dal titolo e si correggono a mano nel file.
Uso, ogni tanto:  python3 tools/aggiorna-idee.py && python3 build.py
"""
import json
import re
import struct
import unicodedata
import urllib.request
from pathlib import Path

URL = "https://hotelpositioning.com/.netlify/functions/swipe?elenco=1"
QUANTE = 30
d = json.load(urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"}), timeout=30))
if not d.get("ok") or len(d["esempi"]) < QUANTE:
    raise SystemExit("Archivio non disponibile: lascio le schede di prima.")
ok = [e for e in d["esempi"] if e.get("stato") == "pubblicato" and e.get("title") and e.get("brand") and e.get("why")]
ok.sort(key=lambda e: e["created_at"], reverse=True)
ok.sort(key=lambda e: -min(5, max(4, e.get("rating") or 0)) if (e.get("rating") or 0) >= 4 else 0)


def breve(t, massimo=320):
    out = ""
    for f in re.split(r"(?<=[.!?])\s+", re.sub(r"\s+", " ", t.replace("**", "")).strip()):
        if out and len(out) + len(f) > massimo:
            break
        out = f"{out} {f}".strip()
    return out


idee = [{"id": e["id"], "titolo": e["title"].strip(), "brand": e["brand"].strip(), "perche": breve(e["why"])} for e in ok[:QUANTE]]
f = Path(__file__).resolve().parent.parent / "src" / "dati" / "marketing-ideas.json"
f.write_text(json.dumps({"idee": idee}, ensure_ascii=False, indent=1) + "\n")
print(f"{len(idee)} idee in {f}")


# ---------- una pagina per ogni idea a 5 stelle ----------
FAMIGLIE = [  # come FAMIGLIE in src/pages/marketing-ideas/index.html
    ("Annunci", "#f7dc7c", ["Meta Ads", "Google Ads", "Carosello", "Reel / Video", "Post Instagram", "Stories", "TikTok", "LinkedIn"]),
    ("Email e messaggi", "#bcd7e6", ["Email / DEM", "Oggetto email", "WhatsApp / SMS", "Messaggio pre-arrivo", "Risposta a recensione"]),
    ("Pacchetti", "#f3bfa9", ["Pagina pacchetto"]),
    ("In hotel e stampa", "#d3c5e6", ["Signage / In struttura", "Brochure / Print", "Gadget / Packaging", "Menu", "Comunicato stampa"]),
    ("Siti e pagine", "#c6d9bd", []),
]


def misura(id_img):
    """larghezza e altezza dello screenshot (PNG o JPEG), per non far saltare la pagina mentre carica"""
    u = "https://hotelpositioning.com/.netlify/functions/swipe?img=" + id_img
    b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read()
    if b[:4] == b"\x89PNG":
        return struct.unpack(">II", b[16:24])
    i = 2
    while b[:2] == b"\xff\xd8" and i < len(b) - 9:
        if b[i + 1] in (0xC0, 0xC1, 0xC2):
            alt, larg = struct.unpack(">HH", b[i + 5:i + 9])
            return larg, alt
        i += 2 + struct.unpack(">H", b[i + 2:i + 4])[0]
    raise SystemExit(f"Immagine di formato non previsto: {id_img}")


def slug(t):
    t = unicodedata.normalize("NFKD", t.lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:60].strip("-")


fp = f.parent / "idee-pagine.json"
prima = {p["id"]: p for p in json.loads(fp.read_text())["pagine"]} if fp.exists() else {}
pagine = []
for e in sorted(ok, key=lambda e: e["created_at"], reverse=True):
    if not (e["id"] in prima or e.get("rating") == 5) or not e.get("images"):
        continue
    p, img = prima.get(e["id"], {}), e["images"][0]
    w, h = p["misure"] if p.get("img") == img else misura(img)
    tipi = [t.split(":", 1)[1] for t in e["tags"] if t.startswith("formato:")]
    fam = next((x for x in FAMIGLIE if set(x[2]) & set(tipi)), FAMIGLIE[-1])
    if not p:
        print("Idea nuova, controlla slug e titolo per Google:", e["title"])
    pagine.append({"id": e["id"], "slug": p.get("slug") or slug(e["title"]), "seo": p.get("seo") or e["title"].strip(),
                   "titolo": e["title"].strip(), "brand": e["brand"].strip(), "famiglia": fam[0], "tinta": fam[1],
                   "perche": e["why"].replace("**", "").strip(),
                   "mosse": [m.strip() for m in re.split(r"(?:^|\n)\s*[-•]\s+", e["steal"].replace("**", "")) if m.strip()],
                   "fonte": e.get("url") or "", "data": e["created_at"][:10], "img": img, "misure": [w, h]})
for i in prima.keys() - {p["id"] for p in pagine}:
    print("Pagina tolta (idea non più pubblicata): se serve, aggiungi un redirect in build.py per", prima[i]["slug"])
if len({p["slug"] for p in pagine}) != len(pagine):
    raise SystemExit("Due pagine con lo stesso slug: correggi idee-pagine.json")
fp.write_text(json.dumps({"pagine": pagine}, ensure_ascii=False, indent=1) + "\n")
print(f"{len(pagine)} pagine in {fp}")
