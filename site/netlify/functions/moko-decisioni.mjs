// «Da approvare» e «Da confermare» dell'area clienti Moko: le risposte alle voci, e dal 12-2026 le notifiche.
// Il repository è pubblico: qui non c'è nessun contenuto del cliente. I testi delle voci stanno nella pagina cifrata;
// la pagina manda qui id e titolo (per scriverli nelle email), la risposta, la nota e chi ha risposto: restano in Netlify Blobs.
// Accesso: stesso token del registro (intestazione x-registro, vedi ../lib/moko-registro.mjs).
//   GET                              → { ok, stati: { id: { s, nota, chi, quando } }, aggiornato, vers }
//   GET ?controllo=1                 → true/false per Brevo e destinatari (nessun valore), i due cursori
//   GET ?anteprima=email             → l'email del giro di risposte che partirebbe adesso (non la manda)
//   GET ?anteprima=avviso&chi=…      → l'email di avviso alla proprietà (non la manda)
//   POST { id, s, nota?, chi }       → s: '' (torna da decidere) | si | no | cambia | risposta; «cambia» e «risposta» vogliono la nota
//   POST { azione:'voci', pg, ver, voci:[{id,t,g,c,k}] } → la pagina manda titoli e gruppi quando la sua impronta cambia
//   POST { azione:'accesso', chi }   → segna la visita e risponde con le novità dall'accesso precedente
//   POST { azione:'avvisa', chi }    → manda alla proprietà l'email con le voci nuove da approvare
// Lo store tiene anche le ultime 300 modifiche (storia): da lì nasce l'email del giro (functions/moko-notifiche.mjs).
import { getStore } from '@netlify/blobs';
import { firmaValida, invia, tokenValido } from '../lib/moko-registro.mjs';
import {
  K_ACCESSI, K_NOTIFICHE, K_VOCI, aggiorna, avviso, destinatariAvviso, destinatariNotifiche, digest, novita,
  pulisciVoci, sessione, unisciVoci, vociNuove, vuotoNotifiche, vuotoVoci,
} from '../lib/moko-notifiche.mjs';

export const STORE = 'moko-decisioni';
const CHIAVE = 'stato';
const STATI = new Set(['', 'si', 'no', 'cambia', 'risposta']);
const CON_NOTA = new Set(['cambia', 'risposta']);

const testo = (v, max) => (typeof v === 'string' ? v.replace(/\u0000/g, '').slice(0, max).trim() : '');
const vuoto = () => ({ stati: {}, aggiornato: null, storia: [] });
const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
});
const leggi = (store, chiave, vuoto) => store.get(chiave, { type: 'json' }).then((v) => v || vuoto());

// deps: { store, invia, env, ora } — in produzione Netlify Blobs e Brevo; nelle prove uno store su file e un invio finto
export async function gestisci(req, deps) {
  const { store, env } = deps;
  const ora = deps.ora ? deps.ora() : new Date();
  if (!tokenValido(req.headers.get('x-registro'))) return json(401, { ok: false });
  const url = new URL(req.url);

  if (req.method === 'GET') {
    if (url.searchParams.get('controllo')) {
      const [n, v] = await Promise.all([leggi(store, K_NOTIFICHE, vuotoNotifiche), leggi(store, K_VOCI, vuotoVoci)]);
      const dn = destinatariNotifiche(env), da = destinatariAvviso(env);
      return json(200, {
        brevo: !!(env.BREVO_API_KEY && env.BREVO_SENDER_EMAIL), notifiche: dn.to.length > 0, destinatario: da.to.length > 0, copia: da.cc.length,
        voci: Object.keys(v.voci).length, nuove: vociNuove(v, n.ultimoAvviso).length, ultimaEmail: n.ultimaEmail, ultimoAvviso: n.ultimoAvviso,
      });
    }
    const ant = url.searchParams.get('anteprima');
    if (ant === 'email') {
      const [st, v, n] = await Promise.all([leggi(store, CHIAVE, vuoto), leggi(store, K_VOCI, vuotoVoci), leggi(store, K_NOTIFICHE, vuotoNotifiche)]);
      const d = digest(st, v, n, ora, { forza: true });
      return json(200, { ok: true, email: d?.email || null, n: d?.n || 0 });
    }
    if (ant === 'avviso') {
      const [v, n] = await Promise.all([leggi(store, K_VOCI, vuotoVoci), leggi(store, K_NOTIFICHE, vuotoNotifiche)]);
      const a = avviso(v, n, testo(url.searchParams.get('chi'), 40) || 'Hotel Positioning', ora, { forza: true });
      return json(200, { ok: true, email: a.email || null, n: a.n || 0 });
    }
    const [st, v] = await Promise.all([leggi(store, CHIAVE, vuoto), leggi(store, K_VOCI, vuotoVoci)]);
    return json(200, { ok: true, stati: st.stati, aggiornato: st.aggiornato, vers: v.vers || {} });
  }
  if (req.method !== 'POST') return json(405, { ok: false });

  let d;
  try { d = await req.json(); } catch { return json(400, { ok: false }); }
  const azione = typeof d?.azione === 'string' ? d.azione : '';
  const chi = testo(d?.chi, 40);
  // 14-12-2026: un nome con la sua password si firma solo con quella (risposte, accessi e avvisi)
  if (!firmaValida(chi, req.headers.get('x-persona'))) return json(403, { ok: false, errore: 'firma' });

  if (azione === 'voci') {
    const puliti = pulisciVoci(d);
    if (!puliti) return json(400, { ok: false });
    let nuove = 0;
    const r = await aggiorna(store, K_VOCI, (s) => { nuove = unisciVoci(s, puliti, ora).nuove; }, vuotoVoci);
    if (!r.ok) return json(409, { ok: false, errore: 'occupato, riprova' });
    return json(200, { ok: true, vers: r.dati.vers, voci: Object.keys(r.dati.voci).length, nuove });
  }

  if (azione === 'accesso') {
    if (!chi) return json(400, { ok: false });
    let da = null;
    const r = await aggiorna(store, K_ACCESSI, (a) => { da = sessione(a, chi, ora).da; }, () => ({}));
    if (!r.ok) return json(409, { ok: false, errore: 'occupato, riprova' });
    const [st, v, n] = await Promise.all([leggi(store, CHIAVE, vuoto), leggi(store, K_VOCI, vuotoVoci), leggi(store, K_NOTIFICHE, vuotoNotifiche)]);
    return json(200, { ok: true, ...novita(st, v, chi, da), avvisabili: vociNuove(v, n.ultimoAvviso).length, ultimoAvviso: n.ultimoAvviso });
  }

  if (azione === 'avvisa') {
    if (!chi) return json(400, { ok: false });
    const dest = destinatariAvviso(env);
    if (!dest.to.length) return json(200, { ok: false, errore: 'destinatario' });
    const [v, n] = await Promise.all([leggi(store, K_VOCI, vuotoVoci), leggi(store, K_NOTIFICHE, vuotoNotifiche)]);
    const a = avviso(v, n, chi, ora);
    if (a.errore) return json(200, { ok: false, errore: a.errore, quando: a.quando || null });
    try { await deps.invia(a.email, dest, env, 'Area Moko'); } catch (e) { console.log('avviso non partito:', e.message); return json(502, { ok: false, errore: 'invio' }); }
    const quando = ora.toISOString();
    await aggiorna(store, K_NOTIFICHE, (s) => {
      s.ultimoAvviso = quando;
      s.avvisi = [{ quando, chi, n: a.n }, ...(s.avvisi || [])].slice(0, 50);
    }, vuotoNotifiche);
    return json(200, { ok: true, n: a.n, quando });
  }

  if (azione) return json(400, { ok: false });

  // una risposta
  const id = String(d?.id || '');
  const s = typeof d?.s === 'string' ? d.s : '';
  if (!/^[\w-]{1,24}$/.test(id) || !STATI.has(s)) return json(400, { ok: false });
  const nota = s ? testo(d.nota, 1500) : '';
  if (CON_NOTA.has(s) && !nota) return json(400, { ok: false, errore: 'serve_nota' });

  // con l'etag due persone che rispondono nello stesso momento non si cancellano a vicenda
  const adesso = ora.toISOString();
  const r = await aggiorna(store, CHIAVE, (st) => {
    if (s) st.stati[id] = { s, nota, chi, quando: adesso };
    else delete st.stati[id];
    st.storia = [{ id, s, nota, chi, quando: adesso }, ...(st.storia || [])].slice(0, 300);
    st.aggiornato = adesso;
  }, vuoto);
  if (!r.ok) return json(409, { ok: false, errore: 'occupato, riprova' });
  return json(200, { ok: true, stato: r.dati.stati[id] || null, aggiornato: adesso });
}

export default (req) => gestisci(req, { store: getStore({ name: STORE, consistency: 'strong' }), invia, env: process.env });

export const config = { path: '/api/moko-decisioni' };
