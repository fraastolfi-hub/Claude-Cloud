// Notifiche dell'area clienti Moko (12-2026): logica comune alla funzione delle risposte e a quella programmata.
// Il repository è pubblico: qui non c'è nessun contenuto del cliente. I titoli delle voci arrivano dalla pagina cifrata
// quando qualcuno con la password la apre (come le voci del registro) e restano solo in Netlify Blobs, con le risposte.
//
// Tre chiavi nello store «moko-decisioni», accanto a «stato» (le risposte):
//   voci       { inizio, vers: { pagina: impronta }, voci: { id: { t, g, c, k, pg, visto } } }  titolo, gruppo, contenitore, tipo, pagina, prima comparsa
//   notifiche  { ultimaEmail, ultimoAvviso, avvisi: [...] }                                     i cursori delle due email
//   accessi    { nome: { inizio, tocco, prima } }                                               sessioni di mezz'ora, per la riga «Dal tuo ultimo accesso»
//
// Le email: una a chi segue il piano quando un giro di risposte è finito (digest), una alla proprietà quando ci sono
// voci nuove da approvare (avviso, parte da un bottone nell'area). Nessun nome di persona sta in questo file.
import { esc } from './moko-registro.mjs';

export const K_VOCI = 'voci';
export const K_NOTIFICHE = 'notifiche';
export const K_ACCESSI = 'accessi';
export const BASE = 'https://hotelpositioning.com/clienti/moko/';
const MIN = 60 * 1000;
export const ATTESA = 10 * MIN;     // il digest parte quando da dieci minuti non arrivano risposte…
export const MASSIMO = 60 * MIN;    // …o comunque dopo un'ora dalla prima risposta del giro
export const SESSIONE = 30 * MIN;   // due aperture a meno di mezz'ora sono la stessa visita
export const PAUSA_AVVISO = 10 * MIN;
const PAGINE = new Set(['approva', 'verifiche']);
const NOMI_STATI = { cambia: 'Da cambiare', no: 'No', si: 'Sì', risposta: 'Risposte ai fatti', '': 'Annullate' };
const ORDINE = ['cambia', 'no', 'si', 'risposta', ''];

const testo = (v, max) => (typeof v === 'string' ? v.replace(/\u0000/g, '').slice(0, max).trim() : '');
const iso = (d) => (d instanceof Date ? d : new Date(d)).toISOString();
const dopo = (a, b) => !!a && (!b || a > b); // confronto tra ISO: stringhe ordinabili
export const vuotoVoci = () => ({ inizio: null, vers: {}, voci: {} });
export const vuotoNotifiche = () => ({ ultimaEmail: null, ultimoAvviso: null, avvisi: [] });

// ---------- le voci mandate dalla pagina ----------
export function pulisciVoci(d) {
  if (!Array.isArray(d?.voci)) return null;
  const pg = PAGINE.has(d.pg) ? d.pg : 'approva';
  const ver = testo(d.ver, 24);
  if (!/^[\w-]{1,24}$/.test(ver)) return null;
  const voci = d.voci.slice(0, 600).map((v) => ({
    id: testo(v?.id, 24), t: testo(v?.t, 180), g: testo(v?.g, 60), c: testo(v?.c, 60), k: testo(v?.k, 16), pg,
  })).filter((v) => /^[\w-]{1,24}$/.test(v.id) && v.t);
  return voci.length ? { pg, ver, voci } : null;
}

// unione: le voci già viste tengono la data della prima comparsa, le nuove la prendono adesso; niente si cancella.
// La prima volta che una pagina manda le sue voci è la base di quella pagina: non contano come nuove (visto = inizio dello store).
export function unisciVoci(stato, { pg, ver, voci }, ora = new Date()) {
  const s = stato || vuotoVoci();
  const adesso = iso(ora);
  if (!s.inizio) s.inizio = adesso;
  const prima = !(s.vers || {})[pg];
  let nuove = 0;
  for (const v of voci) {
    const old = s.voci[v.id];
    if (!old && !prima) nuove++;
    s.voci[v.id] = { t: v.t, g: v.g, c: v.c, k: v.k, pg: v.pg, visto: old?.visto || (prima ? s.inizio : adesso) };
  }
  s.vers = { ...(s.vers || {}), [pg]: ver };
  s.aggiornato = adesso;
  return { stato: s, nuove };
}

export const vociNuove = (vociStato, da) => {
  const s = vociStato || vuotoVoci();
  const taglio = [da, s.inizio].filter(Boolean).sort().pop() || null; // strettamente dopo la base e dopo il cursore
  return Object.entries(s.voci).filter(([, v]) => dopo(v.visto, taglio)).sort((a, b) => (a[1].visto < b[1].visto ? -1 : 1));
};

// ---------- le sessioni, per «Dal tuo ultimo accesso» ----------
// Risponde con l'inizio della visita precedente: tutto quello che è successo da lì in avanti è novità,
// e la riga non cambia mentre la stessa visita continua.
export function sessione(accessi, chi, ora = new Date()) {
  const a = accessi || {};
  const adesso = iso(ora);
  const me = a[chi];
  if (me && ora - new Date(me.tocco) < SESSIONE) me.tocco = adesso;
  else a[chi] = { inizio: adesso, tocco: adesso, prima: me ? me.inizio : null };
  return { accessi: a, da: a[chi].prima };
}

// le risposte degli altri da «da» in poi: una per voce (l'ultima), così un Sì poi annullato non conta due volte
export function novita(stato, vociStato, chi, da) {
  if (!da) return { da: null, risposte: 0, perChi: {}, perTipo: {}, vociNuove: 0 };
  const ultime = new Map();
  for (const e of (stato?.storia || []).slice().reverse()) if (dopo(e.quando, da) && e.chi !== chi) ultime.set(e.id, e);
  const perChi = {}, perTipo = {};
  for (const e of ultime.values()) {
    const n = e.chi || '?';
    perChi[n] = (perChi[n] || 0) + 1;
    perTipo[e.s] = (perTipo[e.s] || 0) + 1;
  }
  return { da, risposte: ultime.size, perChi, perTipo, vociNuove: vociNuove(vociStato, da).length };
}

// ---------- date e cornice delle email ----------
const fmt = (q, o) => new Date(q).toLocaleString('it-IT', { timeZone: 'Europe/Rome', ...o });
export const oraDi = (q) => fmt(q, { hour: '2-digit', minute: '2-digit' });
export const giornoDi = (q) => fmt(q, { weekday: 'long', day: 'numeric', month: 'long' });
const plur = (n, uno, piu) => `${n} ${n === 1 ? uno : piu}`;
const lista = (nomi) => (nomi.length > 1 ? `${nomi.slice(0, -1).join(', ')} e ${nomi[nomi.length - 1]}` : nomi[0] || '');

export function cornice({ sopra, titolo, intro, blocchi, bottone, piede }) {
  const html = `<!doctype html><html lang="it"><body style="margin:0;background:#F2EAE7;font-family:Helvetica,Arial,sans-serif;color:#301612">
<div style="max-width:560px;margin:0 auto;padding:28px 20px">
<p style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;margin:0 0 6px">${esc(sopra)}</p>
<h1 style="font-size:24px;line-height:1.2;margin:0 0 14px">${esc(titolo)}</h1>
${intro ? `<p style="font-size:15px;line-height:1.5;margin:0 0 20px">${esc(intro)}</p>` : ''}
${blocchi.map((b) => `<h2 style="font-size:16px;margin:22px 0 8px;padding-top:12px;border-top:1px solid #DCCFC9">${esc(b.titolo)}</h2><ul style="padding-left:18px;margin:0;font-size:15px;line-height:1.45">${b.righe.map((r) => r.html).join('')}</ul>`).join('\n')}
<p style="margin:28px 0"><a href="${esc(bottone.href)}" style="background:#C94C57;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold;display:inline-block">${esc(bottone.testo)}</a></p>
<p style="font-size:12px;color:#8a7470;margin:0">${esc(piede)}</p>
</div></body></html>`;
  const text = [sopra, '', titolo, '', ...(intro ? [intro, ''] : []),
    ...blocchi.flatMap((b) => [b.titolo.toUpperCase(), ...b.righe.map((r) => r.text), '']), `${bottone.testo}: ${bottone.href}`, '', piede].join('\n');
  return { html, text };
}

const linkVoce = (id, v) => `${BASE}${v?.pg === 'verifiche' ? 'verifiche/' : 'approva/'}#dd-${encodeURIComponent(id)}`;
const rigaVoce = (id, v, sotto, nota) => {
  const t = v?.t || id;
  const dove = [...new Set([v?.c, v?.g].filter(Boolean))].join(' · '); // contenitore · gruppo (una volta sola se coincidono)
  return {
    html: `<li style="margin:0 0 12px"><a href="${esc(linkVoce(id, v))}" style="color:#301612;font-weight:bold;text-decoration:underline">${esc(t)}</a>`
      + (sotto ? `<br><span style="font-size:13px;color:#8a7470">${esc(sotto)}</span>` : '')
      + (nota ? `<br><span style="display:block;margin-top:4px;padding-left:10px;border-left:2px solid #DCCFC9">${esc(nota)}</span>` : '')
      + (dove ? `<br><span style="font-size:12px;color:#8a7470">${esc(dove)}</span>` : '') + '</li>',
    text: `- ${t}${sotto ? ` (${sotto})` : ''}${nota ? `\n  «${nota}»` : ''}${dove ? `\n  ${dove}` : ''}\n  ${linkVoce(id, v)}`,
  };
};

// ---------- 1. l'email a chi segue il piano: un giro di risposte, una email ----------
// Legge la storia dopo il cursore. Se l'ultima risposta è recente (meno di ATTESA) e il giro è corto (meno di MASSIMO) aspetta;
// con forza=true la prepara comunque (anteprima). Per ogni voce vale l'ultima risposta del giro.
export function digest(stato, vociStato, notifiche, ora = new Date(), { forza = false } = {}) {
  const n = notifiche || vuotoNotifiche();
  const righe = (stato?.storia || []).filter((e) => e.quando && dopo(e.quando, n.ultimaEmail)).sort((a, b) => (a.quando < b.quando ? -1 : 1));
  if (!righe.length) return null;
  const prima = righe[0].quando, ultima = righe[righe.length - 1].quando;
  if (!forza && ora - new Date(ultima) < ATTESA && ora - new Date(prima) < MASSIMO) return { attendi: true, n: righe.length, ultima };
  const finali = new Map();
  for (const e of righe) finali.set(e.id, e);
  const voci = vociStato?.voci || {};
  const per = {};
  for (const [id, e] of finali) (per[e.s in NOMI_STATI ? e.s : 'risposta'] ||= []).push([id, e]);
  const nomi = [...new Set(righe.map((e) => e.chi).filter(Boolean))];
  const chi = lista(nomi) || 'Qualcuno';
  const tot = finali.size;
  const conta = (s) => (per[s] || []).length;
  const parti = [conta('si') && `${conta('si')} Sì`, conta('no') && `${conta('no')} No`, conta('cambia') && `${conta('cambia')} Cambia`,
    conta('risposta') && plur(conta('risposta'), 'risposta a un fatto', 'risposte ai fatti'), conta('') && plur(conta(''), 'annullata', 'annullate')].filter(Boolean);
  const soloAnnullate = tot === conta('');
  const titolo = soloAnnullate ? `${chi} ha annullato ${plur(tot, 'risposta', 'risposte')}.`
    : nomi.length > 1 ? `${plur(tot, 'risposta', 'risposte')} di ${chi}.` : `${chi} ha risposto a ${plur(tot, 'voce', 'voci')}.`;
  const subject = `Moko · ${titolo.slice(0, -1)}${soloAnnullate ? '' : `: ${parti.join(', ')}`}`;
  const stessoGiorno = giornoDi(prima) === giornoDi(ultima);
  const quando = righe.length === 1 || oraDi(prima) === oraDi(ultima) && stessoGiorno
    ? `Alle ${oraDi(ultima)} di ${giornoDi(ultima)}.`
    : stessoGiorno ? `Tra le ${oraDi(prima)} e le ${oraDi(ultima)} di ${giornoDi(ultima)}.`
      : `Tra ${giornoDi(prima)} alle ${oraDi(prima)} e ${giornoDi(ultima)} alle ${oraDi(ultima)}.`;
  const blocchi = ORDINE.filter((s) => per[s]).map((s) => ({
    titolo: NOMI_STATI[s],
    righe: per[s].map(([id, e]) => rigaVoce(id, voci[id], [e.chi, oraDi(e.quando)].filter(Boolean).join(' · '), e.s === 'si' || e.s === '' ? '' : e.nota)),
  }));
  const email = cornice({
    sopra: 'Area Moko · le risposte', titolo, intro: quando, blocchi,
    bottone: { href: `${BASE}approva/`, testo: 'Apri Da approvare' },
    piede: "Email automatica dell'area Moko, una per ogni giro di risposte.",
  });
  return { email: { subject, ...email }, fino: ultima, n: tot, chi: nomi };
}

// ---------- 2. l'avviso alla proprietà: le voci nuove da approvare ----------
export function avviso(vociStato, notifiche, chi, ora = new Date(), { forza = false } = {}) {
  const n = notifiche || vuotoNotifiche();
  if (!forza && n.ultimoAvviso && ora - new Date(n.ultimoAvviso) < PAUSA_AVVISO) return { errore: 'presto', quando: n.ultimoAvviso };
  const nuove = vociNuove(vociStato, n.ultimoAvviso);
  if (!nuove.length) return { errore: 'niente' };
  const tot = nuove.length;
  const perC = new Map();
  for (const [id, v] of nuove) {
    const c = v.c || 'Da approvare';
    if (!perC.has(c)) perC.set(c, []);
    perC.get(c).push([id, v]);
  }
  const blocchi = [...perC].map(([c, vv]) => ({
    titolo: `${c} · ${plur(vv.length, 'voce nuova', 'voci nuove')}`,
    righe: tot <= 30 ? vv.map(([id, v]) => rigaVoce(id, v, '', '')) : [{ html: `<li>${plur(vv.length, 'voce', 'voci')}</li>`, text: `- ${plur(vv.length, 'voce', 'voci')}` }],
  }));
  const titolo = `${tot === 1 ? "C'è" : 'Ci sono'} ${plur(tot, 'voce nuova', 'voci nuove')} in «Da approvare».`;
  const email = cornice({
    sopra: 'Area Moko · da approvare', titolo,
    intro: `${tot === 1 ? "L'ha messa" : 'Le ha messe'} ${chi}. Per ognuna tre bottoni: Sì, No, oppure «Cambia» e due righe.`,
    blocchi, bottone: { href: linkVoce(nuove[0][0], nuove[0][1]), testo: 'Apri Da approvare' },
    piede: `Mandata da ${chi} dall'area Moko.`,
  });
  return { email: { subject: `Moko · ${plur(tot, 'voce nuova', 'voci nuove')} da approvare`, ...email }, n: tot, ids: nuove.map(([id]) => id) };
}

// ---------- destinatari ----------
const emails = (v) => String(v || '').split(',').map((x) => x.trim()).filter((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
// chi segue il piano: MOKO_NOTIFICHE_TO (più indirizzi separati da virgola); senza, l'indirizzo dei moduli del sito
export const destinatariNotifiche = (env = process.env) => ({ to: emails(env.MOKO_NOTIFICHE_TO).length ? emails(env.MOKO_NOTIFICHE_TO) : emails(env.NOTIFY_EMAIL), cc: [] });
// la proprietà: gli stessi dell'email del primo del mese
export const destinatariAvviso = (env = process.env) => ({ to: emails(env.MOKO_REGISTRO_TO), cc: emails(env.MOKO_REGISTRO_CC) });

// aggiorna una chiave con l'etag: due funzioni che scrivono insieme non si cancellano a vicenda
export async function aggiorna(store, chiave, fn, vuoto) {
  for (let t = 0; t < 5; t++) {
    const r = await store.getWithMetadata(chiave, { type: 'json' });
    const dati = r?.data || vuoto();
    const esito = fn(dati);
    if (esito === false) return { ok: true, dati };
    const { modified } = await store.setJSON(chiave, dati, r ? { onlyIfMatch: r.etag } : { onlyIfNew: true });
    if (modified) return { ok: true, dati };
  }
  return { ok: false };
}
