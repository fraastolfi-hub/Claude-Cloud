// Swipe file dell'area Moko: il lavoro con Claude di una scheda, in background (Netlify risponde subito 202).
// POST con intestazione x-registro e corpo { id, tentativo, link?, appunto?, img?: true, contesto, campagne[] }
// → scrive risultati/<id> con il tentativo ricevuto; la pagina lo ritrova chiedendo le schede a moko-swipe.mjs.
// Link e appunto arrivano dalla pagina: la lettura qui è «eventual» e potrebbe non vedere ancora la scheda appena creata.
// Lo screenshot invece è troppo grande per il corpo di una funzione in background (256 KB): si legge dallo store, riprovando.
import { connectLambda, getStore } from '@netlify/blobs';
import { tokenValido } from '../lib/moko-registro.mjs';
import { ID, STORE, pulisciContesto, testo } from '../lib/moko-swipe.mjs';
import { lavora } from '../lib/moko-swipe-idee.mjs';

const TIPI_IMG = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function screenshot(s, id) {
  for (let t = 0; t < 12; t++) {
    const r = await s.getWithMetadata(`img/${id}`, { type: 'arrayBuffer' });
    if (r?.data?.byteLength) {
      const tipo = TIPI_IMG.has(r.metadata?.tipo) ? r.metadata.tipo : 'image/jpeg';
      return { type: 'image', source: { type: 'base64', media_type: tipo, data: Buffer.from(r.data).toString('base64') } };
    }
    await new Promise((ok) => setTimeout(ok, 5000));
  }
  return null;
}

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405 };
  if (!tokenValido(event.headers?.['x-registro'])) return { statusCode: 401 };
  let d;
  try {
    d = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '{}'));
  } catch {
    return { statusCode: 400 };
  }
  const id = String(d?.id || ''), tentativo = Number(d?.tentativo);
  if (!ID.test(id) || !Number.isInteger(tentativo) || tentativo < 1) return { statusCode: 400 };

  connectLambda(event);
  const s = getStore(STORE);
  const { contesto, campagne } = pulisciContesto(d.contesto, d.campagne);
  let r;
  try {
    const img = d.img ? await screenshot(s, id) : null;
    r = await lavora({ link: testo(d.link, 2000), appunto: testo(d.appunto, 3000), contesto, campagne, screenshot: img });
  } catch (e) {
    console.error('moko-swipe lavoro', e);
    r = { stato: 'errore', errore: e?.status === 429 ? 'Troppe richieste in questo momento: riprova tra un minuto.' : 'Qualcosa non ha funzionato. Riprova tra poco.' };
  }
  await s.setJSON(`risultati/${id}`, { ...r, tentativo, scritta: new Date().toISOString() });
  return { statusCode: 200 };
};
