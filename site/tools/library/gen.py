"""Genera /library/ e /en/library/. Dalla cartella site:  python3 -B tools/library/gen.py
data.json = idee ed esempi · extra.json = siti degli hotel e idee vicine · testi.py = le parole, testi_en.py = le stesse in inglese · template.html = la pagina, una sola per le due lingue"""
import json, os, re, subprocess, sys, html, unicodedata
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
EN = 'en' in sys.argv[1:]
if EN: import testi_en as T
else: import testi as T
W = T.P; URL = 'https://hotelpositioning.com/%slibrary/' % ('en/' if EN else '')
out = os.path.join(here, '../../src/pages/%slibrary/index.html' % ('en/' if EN else ''))
D = json.load(open(here + '/data.json', encoding='utf-8')); X = json.load(open(here + '/extra.json', encoding='utf-8'))
I = json.load(open(here + '/icone.json', encoding='utf-8'))
e = lambda s: html.escape(str(s), quote=True)
def ico(i): return '<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24">%s</svg></span>' % I[i]
tit = lambda i: T.IDEE[i][0]
ITA, FLAG, DOVE = set(), {}, {}
for d in D:
    for h in (d.get('examples') or []) + ([d['example']] if d.get('example') else []):
        if h.get('ita'): ITA.add(h['name'])
        if h.get('flag'): FLAG[h['name']] = h['flag']
        DOVE.setdefault(h['name'], []).append(d['id'])
# miniature: la home page dell'hotel, in src/assets/library/<nome>.webp. Chi non ce l'ha resta con l'icona
def foto(n):
    f = re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', n.lower()).encode('ascii', 'ignore').decode()).strip('-') + '.webp'
    return '/assets/library/' + f if os.path.exists(os.path.join(here, '../../src/assets/library', f)) else ''
USATE = {}
def img(n, alt): return '<img src="%s" width="720" height="450" alt="%s" loading="lazy" decoding="async">' % (foto(n), e(alt))
def rimandi(ids): return ''.join('<a href="#%s" data-apri="%s">%s</a>' % (i, i, e(tit(i))) for i in ids)
def hotel(n, qui):
    dove, cosa = T.HOTEL[n]; altre = [i for i in DOVE[n] if i != qui]
    s = '<li>' + ('<a class="ho-f" href="%s" target="_blank" rel="noopener">%s</a>' % (e(X['siti'][n]), img(n, W['alt'] + n)) if foto(n) else '')
    s += '<h4>%s</h4><p class="dove">%s%s</p><p>%s</p>' % (e(n), '🇮🇹\u00a0 ' if n in ITA else '', e(dove), e(cosa))
    if FLAG.get(n) in T.NOTA: s += '<p class="nota">%s</p>' % e(T.NOTA[FLAG[n]])
    s += '<p class="sito"><a href="%s" target="_blank" rel="noopener">%s</a></p>' % (e(X['siti'][n]), W['sito'])
    if altre: s += '<div class="rim"><span>%s</span>%s</div>' % (W['stesso'], rimandi(altre))
    return s + '</li>'
def scheda(d):
    i = d['id']; t, sp = T.IDEE[i]
    hs = [h['name'] for h in d.get('examples') or []] or ([d['example']['name']] if d.get('example') else [])
    # davanti l'hotel con la miniatura meno usata finora, così le schede non si somigliano
    if hs:
        primo = min(hs, key=lambda h: (not foto(h), USATE.get(h, 0), hs.index(h))); hs = [primo] + [h for h in hs if h != primo]; USATE[primo] = USATE.get(primo, 0) + 1
    gruppo = T.FAM[d['fam']][0] if d['type'] == 'pattern' else W['tipi']
    vicine = d.get('related') or X['vicine'].get(i, [])
    if not hs: sotto = W['nessuno']
    else: sotto = (W['esempio'] if len(hs) > 2 else '') + ', '.join(hs[:2]) + ('' if len(hs) <= 2 else W['altri'] % (len(hs) - 2) if len(hs) > 3 else W['altro'])
    ita = any(h in ITA for h in hs)
    s = '<article class="lc" id="%s" data-g="%s"%s>%s<h3><a href="#%s" data-apri="%s">%s</a></h3><p class="lc-d">%s</p>' % (i, d.get('fam', 'T'), ' data-ita' if ita else '', '<div class="lc-f">%s</div>' % img(hs[0], '') if hs and foto(hs[0]) else ico(i), i, i, e(t), e(sp))
    s += '<p class="lc-h">%s%s</p><span class="lc-v" aria-hidden="true">%s</span>' % ('🇮🇹\u00a0 ' if ita else '', e(sotto), W['guarda'] if hs else W['apri'])
    s += '<div class="lc-piu"><p class="gr">%s</p>' % e(gruppo)
    if hs: s += '<h3>%s</h3><ul class="ho">%s</ul>' % (W['chi'] if len(hs) > 1 else W['uno'], ''.join(hotel(n, i) for n in hs))
    else: s += '<h3>%s</h3><p>%s</p>' % (W['chi'], W['primo'])
    s += '<h3>%s</h3><p>%s</p>' % (W['diffuso'], e(T.QUANTI[d['stage']]))
    if vicine: s += '<h3>%s</h3><div class="rim">%s</div>' % (W['insieme'], rimandi(vicine))
    return s + '</div></article>'
gruppi = [(k, v) for k, v in T.FAM.items()] + [('T', T.TIPI)]
corpo, temi = '', ''
TUTTE = '<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg></span>'
for k, (nome, sp) in gruppi:
    # chi non ha ancora un esempio va in fondo al gruppo
    ds = sorted((d for d in D if d.get('fam', 'T') == k), key=lambda d: not (d.get('examples') or d.get('example')))
    corpo += '<section class="lg" data-gruppo="%s" aria-labelledby="g-%s"><div class="lg-t">%s<h2 id="g-%s">%s</h2><p>%s</p></div><div class="lgrid">\n%s\n</div></section>\n' % (k, k, ico(k), k, e(nome), e(sp), '\n'.join(map(scheda, ds)))
    temi += '<button type="button" data-g="%s" aria-pressed="false">%s<b>%s</b></button>' % (k, ico(k), e(nome))
temi += '<button type="button" data-g="*" aria-pressed="false">%s<b>%s</b></button>' % (TUTTE, W['tutte'])
desc = T.DESC
ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": T.NOME, "description": desc,
      "url": URL, "inLanguage": "en" if EN else "it", "version": "4.1",
      "isPartOf": {"@type": "WebSite", "name": "Hotel Positioning", "url": "https://hotelpositioning.com/" + ("en/" if EN else "")},
      "author": {"@type": "Person", "name": "Francesco Astolfi", "url": "https://hotelpositioning.com/%sfrancesco/" % ("en/" if EN else "")},
      "about": T.TEMA,
      "mainEntity": {"@type": "ItemList", "numberOfItems": len(D), "itemListElement": [
          {"@type": "ListItem", "position": n + 1, "url": URL + "#" + d['id'], "name": tit(d['id'])} for n, d in enumerate(D)]}}
P = open(here + '/template.html', encoding='utf-8').read()
for a, b in T.PAGINA:
    assert P.count(a) == 1, ('testi_en.py: da allineare al modello', P.count(a), a)
    P = P.replace(a, b)
vuote = sum(d['type'] == 'pattern' and not d.get('examples') for d in D)
assert (sum(d['type'] == 'pattern' for d in D), len(D), vuote) == (69, 88, 12)
for k, v in {'%%LDJSON%%': json.dumps(ld, ensure_ascii=False), '%%DESC%%': e(desc), '%%GRUPPI%%': corpo, '%%TEMI%%': temi}.items(): P = P.replace(k, v)
assert '%%' not in P
open(out, 'w', encoding='utf-8').write(P); print('ok', len(P))
if not EN: subprocess.run([sys.executable, '-B', os.path.abspath(__file__), 'en'], check=True)
