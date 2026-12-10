// Area Moko: ogni quarto d'ora guarda le risposte arrivate in «Da approvare» e «Da confermare» e, quando il giro è finito
// (nessuna risposta da dieci minuti, o un'ora dalla prima), manda UNA email a chi segue il piano con tutte le risposte.
// A: MOKO_NOTIFICHE_TO (più indirizzi separati da virgola); senza, NOTIFY_EMAIL. Mittente e chiave: BREVO_SENDER_EMAIL, BREVO_API_KEY.
// Il cursore (ultimaEmail) avanza solo dopo l'invio riuscito: se Brevo non risponde, si riprova al giro dopo.
import { getStore } from '@netlify/blobs';
import { invia } from '../lib/moko-registro.mjs';
import { K_NOTIFICHE, K_VOCI, aggiorna, destinatariNotifiche, digest, vuotoNotifiche, vuotoVoci } from '../lib/moko-notifiche.mjs';

const STORE = 'moko-decisioni';
const CHIAVE = 'stato';
const leggi = (store, chiave, vuoto) => store.get(chiave, { type: 'json' }).then((v) => v || vuoto());

// deps: { store, invia, env, ora } come in moko-decisioni.mjs; forza=true manda anche se il giro non è finito (prove)
export async function lavora(deps, { forza = false } = {}) {
  const { store, env } = deps;
  const ora = deps.ora ? deps.ora() : new Date();
  const dest = destinatariNotifiche(env);
  if (!dest.to.length) { console.log('notifiche: nessun destinatario, niente email'); return { esito: 'destinatario' }; }
  const [st, v, n] = await Promise.all([leggi(store, CHIAVE, () => ({ storia: [] })), leggi(store, K_VOCI, vuotoVoci), leggi(store, K_NOTIFICHE, vuotoNotifiche)]);
  const d = digest(st, v, n, ora, { forza });
  if (!d) { console.log('notifiche: niente di nuovo'); return { esito: 'niente' }; }
  if (d.attendi) { console.log('notifiche: giro ancora aperto,', d.n, 'risposte, ultima', d.ultima); return { esito: 'attendi', n: d.n }; }
  await deps.invia(d.email, dest, env, 'Area Moko');
  const r = await aggiorna(store, K_NOTIFICHE, (s) => { s.ultimaEmail = d.fino; }, vuotoNotifiche);
  console.log('notifiche: inviata,', d.n, 'voci, fino a', d.fino, r.ok ? '' : '(cursore non salvato)');
  return { esito: 'inviata', n: d.n, fino: d.fino, subject: d.email.subject };
}

export default async () => { await lavora({ store: getStore({ name: STORE, consistency: 'strong' }), invia, env: process.env }); };

export const config = { schedule: '*/15 * * * *' };
