// Quanti hotel sono nella lista d'attesa del corso AI (/corso-ai/), per il contatore in pagina.
// GET /.netlify/functions/corso-posti → {"iscritti": N}. Legge solo il numero dalla lista Brevo,
// nessun dato personale. Risposta tenuta in cache 5 minuti.
// Variabili: BREVO_API_KEY, BREVO_LIST_CORSO.
import { API } from '../lib/brevo.mjs';

const out = (code, body, cache) => ({
  statusCode: code,
  headers: { 'content-type': 'application/json', 'cache-control': cache ? 'public, max-age=60' : 'no-store', ...(cache ? { 'netlify-cdn-cache-control': 'public, max-age=300' } : {}) },
  body: JSON.stringify(body),
});

export const handler = async () => {
  const id = Number(process.env.BREVO_LIST_CORSO);
  if (!id || !process.env.BREVO_API_KEY) return out(200, { iscritti: null, nota: 'lista non configurata' });
  try {
    const r = await fetch(`${API}/contacts/lists/${id}`, { headers: { 'api-key': process.env.BREVO_API_KEY, accept: 'application/json' } });
    if (!r.ok) throw new Error(`Brevo ${r.status}`);
    const l = await r.json();
    return out(200, { iscritti: Number(l.uniqueSubscribers ?? l.totalSubscribers ?? 0) }, true);
  } catch (e) {
    console.error('corso-posti', e);
    return out(200, { iscritti: null });
  }
};
