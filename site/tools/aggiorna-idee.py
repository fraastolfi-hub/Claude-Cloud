#!/usr/bin/env python3
"""Aggiorna le schede di /marketing-ideas/ scritte nella pagina (per chi legge senza JavaScript, come molti bot AI).

Prende dall'archivio pubblico le idee a 5 stelle e poi le più recenti a 4, trenta in tutto.
Salva solo titolo, struttura e «perché funziona» (testo di Francesco), mai il testo originale delle pubblicità.
Uso, ogni tanto:  python3 tools/aggiorna-idee.py && python3 build.py
"""
import json
import re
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
