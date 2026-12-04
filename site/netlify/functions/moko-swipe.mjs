// Raccolta idee dell'area clienti Moko (/clienti/moko/raccolta/, prima «swipe file»): schede e decisioni. Vedi ../lib/moko-swipe.mjs.
// Accesso con lo stesso token del registro (intestazione x-registro).
//   GET                                   → { ok, voci[], oggi, limite, leggibili[] } tutte le schede, le più recenti prima;
//                                            leggibili = social letti con Apify (vuoto senza APIFY_TOKEN)
//   GET ?id=<id>                          → { ok, voce }
//   GET ?img=<id>                         → lo screenshot della scheda (immagine)
//   POST { azione: 'nuova', link?, appunto?, img?: { tipo, dati(base64) }, chi, salva? } → { ok, voce } scheda «in lavorazione»;
//                                            la pagina poi lancia moko-swipe-background con id e tentativo.
//                                            Con salva: true, o con un link social che non si legge, senza appunto né screenshot, la scheda
//                                            resta «salvata» (per dopo): niente Claude, non conta nel tetto del giorno.
//   POST { azione: 'riprova', id, appunto?, img? }    → { ok, voce } nuovo tentativo (scheda salvata per dopo, dopo un errore
//                                            o un lavoro fermo); appunto e screenshot si possono aggiungere qui
//   POST { azione: 'idea', id, i, s, chi }            → s: '' (da verificare) | tieni | scarta, per l'idea numero i
//   POST { azione: 'nota', id, testo, chi }           → nota di verifica sulla scheda (testo vuoto la toglie)
//   POST { azione: 'elimina', id }                    → { ok }
import { randomUUID } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { tokenValido } from '../lib/moko-registro.mjs';
import { ID, LIMITE_GIORNO, MINUTI_LAVORO, STATI_IDEA, STORE, chiuso, giorno, leggibili, testo, unisci } from '../lib/moko-swipe.mjs';

const TIPI_IMG = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMG = 2.5 * 1024 * 1024; // la pagina riduce lo screenshot prima di mandarlo

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
});

class Rifiuto extends Error {
  constructor(status, errore) { super(errore); this.status = status; }
}

// screenshot mandato dalla pagina: null se non c'è, Rifiuto se non va bene
function immagine(img) {
  if (!img) return null;
  if (!TIPI_IMG.has(img.tipo) || typeof img.dati !== 'string') throw new Rifiuto(400, 'immagine');
  const buf = Buffer.from(img.dati, 'base64');
  if (!buf.length || buf.length > MAX_IMG) throw new Rifiuto(413, 'immagine');
  return buf;
}

async function leggiVoce(s, id) {
  const [v, r] = await Promise.all([s.get(`voci/${id}`, { type: 'json' }), s.get(`risultati/${id}`, { type: 'json' })]);
  return v ? unisci(v, r) : null;
}

async function tutte(s) {
  const { blobs } = await s.list({ prefix: 'voci/' });
  const out = [];
  for (let i = 0; i < blobs.length; i += 25) {
    const parte = await Promise.all(blobs.slice(i, i + 25).map((b) => leggiVoce(s, b.key.slice(5))));
    out.push(...parte.filter(Boolean));
  }
  return out.sort((a, b) => String(b.creato).localeCompare(String(a.creato)));
}

// modifica con l'etag: due persone che segnano nello stesso momento non si cancellano a vicenda
async function modifica(s, id, fn) {
  for (let t = 0; t < 5; t++) {
    const r = await s.getWithMetadata(`voci/${id}`, { type: 'json' });
    if (!r) throw new Rifiuto(404, 'scheda non trovata');
    const v = r.data;
    fn(v);
    v.aggiornato = new Date().toISOString();
    const { modified } = await s.setJSON(`voci/${id}`, v, { onlyIfMatch: r.etag });
    if (modified) return v;
  }
  throw new Rifiuto(409, 'occupato, riprova');
}

// tetto di spesa: conta un lavoro di Claude in più per oggi, o rifiuta se il tetto è raggiunto
async function contaLavoro(s) {
  const k = `conta/${giorno()}`;
  for (let t = 0; t < 5; t++) {
    const r = await s.getWithMetadata(k, { type: 'json' });
    const n = r?.data?.n || 0;
    if (n >= LIMITE_GIORNO) throw new Rifiuto(429, 'limite');
    const { modified } = await s.setJSON(k, { n: n + 1 }, r ? { onlyIfMatch: r.etag } : { onlyIfNew: true });
    if (modified) return n + 1;
  }
  throw new Rifiuto(409, 'occupato, riprova');
}

export default async (req) => {
  if (!tokenValido(req.headers.get('x-registro'))) return json(401, { ok: false });
  const s = getStore({ name: STORE, consistency: 'strong' });

  try {
    if (req.method === 'GET') {
      const q = new URL(req.url).searchParams;
      const img = q.get('img');
      if (img) {
        if (!ID.test(img)) return json(400, { ok: false });
        const r = await s.getWithMetadata(`img/${img}`, { type: 'arrayBuffer' });
        if (!r) return json(404, { ok: false });
        return new Response(r.data, { headers: { 'content-type': TIPI_IMG.has(r.metadata?.tipo) ? r.metadata.tipo : 'image/jpeg', 'cache-control': 'private, max-age=86400', 'x-robots-tag': 'noindex' } });
      }
      const id = q.get('id');
      if (id) {
        if (!ID.test(id)) return json(400, { ok: false });
        const voce = await leggiVoce(s, id);
        return voce ? json(200, { ok: true, voce }) : json(404, { ok: false });
      }
      const [voci, c] = await Promise.all([tutte(s), s.get(`conta/${giorno()}`, { type: 'json' })]);
      return json(200, { ok: true, voci, oggi: c?.n || 0, limite: LIMITE_GIORNO, leggibili: leggibili() });
    }
    if (req.method !== 'POST') return json(405, { ok: false });

    let d;
    try { d = await req.json(); } catch { return json(400, { ok: false }); }
    const chi = testo(d?.chi, 40);
    const ora = new Date().toISOString();

    if (d?.azione === 'nuova') {
      const link = testo(d.link, 2000), appunto = testo(d.appunto, 3000);
      const buf = immagine(d.img);
      if (!link && !appunto && !buf) return json(400, { ok: false, errore: 'vuota' });
      // per dopo: chiesto da chi salva, o un link social da solo (Claude non avrebbe niente da leggere)
      const perDopo = d.salva === true || Boolean(link && chiuso(link) && !appunto && !buf);
      if (!perDopo) await contaLavoro(s);
      const v = { id: randomUUID(), creato: ora, chi, link, appunto, img: buf ? d.img.tipo : '', tentativo: perDopo ? 0 : 1, avviata: perDopo ? null : ora, stati: {}, nota: null, aggiornato: ora };
      if (buf) await s.set(`img/${v.id}`, buf, { metadata: { tipo: d.img.tipo } });
      await s.setJSON(`voci/${v.id}`, v, { onlyIfNew: true });
      return json(200, { ok: true, voce: unisci(v, null) });
    }

    const id = String(d?.id || '');
    if (!ID.test(id)) return json(400, { ok: false });

    if (d.azione === 'elimina') {
      await Promise.all([s.delete(`voci/${id}`), s.delete(`risultati/${id}`), s.delete(`img/${id}`)]);
      return json(200, { ok: true });
    }

    if (d.azione === 'riprova') {
      const prima = await leggiVoce(s, id);
      if (!prima) return json(404, { ok: false });
      const fermo = prima.stato === 'lavoro' && Date.now() - Date.parse(prima.avviata || prima.creato) > MINUTI_LAVORO * 60000;
      if (prima.stato !== 'errore' && prima.stato !== 'salvata' && !fermo) return json(409, { ok: false, errore: 'in_corso' });
      const appunto = testo(d.appunto, 3000);
      const buf = immagine(d.img);
      // un link social senza niente da leggere: Claude non lavorerebbe, quindi non si spende un posto del tetto
      if (prima.link && chiuso(prima.link) && !appunto && !buf && !prima.appunto && !prima.img) return json(400, { ok: false, errore: 'serve_appunto' });
      await contaLavoro(s);
      if (buf) await s.set(`img/${id}`, buf, { metadata: { tipo: d.img.tipo } });
      await modifica(s, id, (v) => {
        v.tentativo = (v.tentativo || 0) + 1;
        v.avviata = ora;
        if (appunto) v.appunto = appunto;
        if (buf) v.img = d.img.tipo;
      });
      return json(200, { ok: true, voce: await leggiVoce(s, id) });
    }

    if (d.azione === 'idea') {
      const i = Number(d.i);
      if (!Number.isInteger(i) || i < 0 || i > 5 || !STATI_IDEA.has(d.s)) return json(400, { ok: false });
      await modifica(s, id, (v) => {
        v.stati = v.stati || {};
        if (d.s === '') delete v.stati[i];
        else v.stati[i] = { s: d.s, chi, quando: ora };
      });
      return json(200, { ok: true, voce: await leggiVoce(s, id) });
    }

    if (d.azione === 'nota') {
      const t = testo(d.testo, 1500);
      await modifica(s, id, (v) => { v.nota = t ? { testo: t, chi, quando: ora } : null; });
      return json(200, { ok: true, voce: await leggiVoce(s, id) });
    }

    return json(400, { ok: false });
  } catch (e) {
    if (e instanceof Rifiuto) return json(e.status, { ok: false, errore: e.message });
    console.error('moko-swipe', e);
    return json(500, { ok: false });
  }
};

export const config = { path: '/api/moko-swipe' };
