// Feedback di chi ha comprato 100 Hotel Concept (pagina /feedback/).
//
// POST { azione: 'invia', feedback: {...} }   → salva una risposta (chiunque abbia il link)
// POST { azione: 'lista', admin }             → tutte le risposte, solo con la chiave di Nicola (VOYAGER_ADMIN)
//
// Le risposte stanno in Netlify Blobs, store «voyager», chiave 100-hotel-concept/feedback.

import { t, json, leggiCorpo, adminOk, modifica, store, v2 } from '../lib/voyager.mjs';

const CHIAVE = '100-hotel-concept/feedback';
const PROFILI = ['albergatore', 'architetto', 'consulente', 'altro', ''];
const MAX = 3000;

const gestisci = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { ok: false });
  const d = leggiCorpo(event);
  if (!d) return json(400, { ok: false, errore: 'richiesta' });

  try {
    if (d.azione === 'lista') {
      if (!adminOk(d.admin)) return json(403, { ok: false });
      const fb = (await store().get(CHIAVE, { type: 'json' })) || { voci: [] };
      return json(200, { ok: true, feedback: fb.voci });
    }

    if (d.azione !== 'invia') return json(400, { ok: false, errore: 'azione' });
    const f = d.feedback || {};
    if (t(f.sito)) return json(200, { ok: true }); // campo trappola: lo compilano solo i bot
    if (!Number.isInteger(f.voto) || f.voto < 0 || f.voto > 10) return json(400, { ok: false, errore: 'Manca il voto da 0 a 10.' });
    const voce = {
      voto: f.voto, perche: t(f.perche, 2000), profilo: PROFILI.includes(f.profilo) ? f.profilo : '',
      scheda: t(f.scheda, 300), applicato: t(f.applicato, 2000), manca: t(f.manca, 2000),
      collega: t(f.collega, 2000), nome: t(f.nome, 80), ruolo: t(f.ruolo, 120), struttura: t(f.struttura, 160),
      citta: t(f.citta, 80), email: t(f.email, 160), consenso: f.consenso === true, fonte: t(f.fonte, 40), ts: Date.now(),
    };
    await modifica(CHIAVE, (s) => {
      if (s.voci.length >= MAX) throw new Error('archivio pieno');
      s.voci.push(voce);
    }, () => ({ voci: [] }));
    return json(200, { ok: true });
  } catch (e) {
    console.error('feedback-guida', d.azione, e);
    return json(500, { ok: false, errore: e.message || 'errore' });
  }
};

export default v2(gestisci);
