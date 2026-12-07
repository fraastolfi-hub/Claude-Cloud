// «Da decidere» dell'area clienti Moko (/clienti/moko/decidere/): le risposte alle righe della lista corta.
// Il repository è pubblico: qui non c'è nessun contenuto del cliente. I testi delle righe restano nella pagina cifrata;
// qui arrivano solo l'id della riga, la risposta, la nota e chi ha risposto, e restano in Netlify Blobs.
// Accesso: stesso token del registro (intestazione x-registro, vedi ../lib/moko-registro.mjs).
//   GET                          → { ok, stati: { id: { s, nota, chi, quando } }, aggiornato }
//   POST { id, s, nota?, chi }   → s: '' (torna da decidere) | si | no | cambia | risposta
//                                  «cambia» e «risposta» vogliono la nota. → { ok, stato, aggiornato }
// Lo store tiene anche le ultime 300 modifiche (storia), per ricostruire chi ha deciso cosa.
import { getStore } from '@netlify/blobs';
import { tokenValido } from '../lib/moko-registro.mjs';

const STORE = 'moko-decisioni';
const CHIAVE = 'stato';
const STATI = new Set(['', 'si', 'no', 'cambia', 'risposta']);
const CON_NOTA = new Set(['cambia', 'risposta']);

const testo = (v, max) => (typeof v === 'string' ? v.replace(/\u0000/g, '').slice(0, max).trim() : '');
const vuoto = () => ({ stati: {}, aggiornato: null, storia: [] });
const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
});

export default async (req) => {
  if (!tokenValido(req.headers.get('x-registro'))) return json(401, { ok: false });
  const store = getStore({ name: STORE, consistency: 'strong' });

  if (req.method === 'GET') {
    const st = (await store.get(CHIAVE, { type: 'json' })) || vuoto();
    return json(200, { ok: true, stati: st.stati, aggiornato: st.aggiornato });
  }
  if (req.method !== 'POST') return json(405, { ok: false });

  let d;
  try { d = await req.json(); } catch { return json(400, { ok: false }); }
  const id = String(d?.id || '');
  const s = typeof d?.s === 'string' ? d.s : '';
  if (!/^[\w-]{1,24}$/.test(id) || !STATI.has(s)) return json(400, { ok: false });
  const nota = s ? testo(d.nota, 1500) : '';
  const chi = testo(d.chi, 40);
  if (CON_NOTA.has(s) && !nota) return json(400, { ok: false, errore: 'serve_nota' });

  // con l'etag due persone che rispondono nello stesso momento non si cancellano a vicenda
  for (let t = 0; t < 5; t++) {
    const r = await store.getWithMetadata(CHIAVE, { type: 'json' });
    const st = r?.data || vuoto();
    const ora = new Date().toISOString();
    if (s) st.stati[id] = { s, nota, chi, quando: ora };
    else delete st.stati[id];
    st.storia = [{ id, s, nota, chi, quando: ora }, ...(st.storia || [])].slice(0, 300);
    st.aggiornato = ora;
    const { modified } = await store.setJSON(CHIAVE, st, r ? { onlyIfMatch: r.etag } : { onlyIfNew: true });
    if (modified) return json(200, { ok: true, stato: st.stati[id] || null, aggiornato: ora });
  }
  return json(409, { ok: false, errore: 'occupato, riprova' });
};

export const config = { path: '/api/moko-decisioni' };
