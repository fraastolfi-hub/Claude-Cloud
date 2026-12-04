// Swipe file dell'area clienti Moko (/clienti/moko/swipe/): chi lavora al piano incolla un link o scrive un appunto,
// Claude ne ricava idee per l'hotel, e ogni idea resta «da verificare» finché qualcuno non la tiene o la scarta.
//
// Il repository è pubblico: qui non c'è nessun contenuto del cliente. Il contesto del brand (posizionamento, voce,
// campagne, regole) arriva a ogni richiesta dalla pagina cifrata; schede e idee restano solo in Netlify Blobs.
// Accesso: stesso token del registro (intestazione x-registro, vedi moko-registro.mjs).
//
// Store «moko-swipe»:
//   voci/<id>         la scheda: chi l'ha aggiunta, link, appunto, tentativo, stati delle idee, nota (la scrive solo moko-swipe.mjs)
//   risultati/<id>    quello che ha scritto Claude per un tentativo (lo scrive solo moko-swipe-background.mjs)
//   conta/<giorno>    schede lavorate quel giorno, per il tetto di spesa
// Due chiavi separate: la funzione in background legge con consistenza «eventual» e non deve mai sovrascrivere
// le decisioni prese nel frattempo sulla scheda.

export const STORE = 'moko-swipe';
export const LIMITE_GIORNO = 40; // schede lavorate da Claude in un giorno, nuove e «riprova» insieme
export const MINUTI_LAVORO = 6; // oltre questo tempo una scheda ferma «in lavorazione» si può rilanciare
export const ID = /^[0-9a-f-]{36}$/;
export const STATI_IDEA = new Set(['', 'tieni', 'scarta']);

export const testo = (v, max) => (typeof v === 'string' ? v.replace(/\u0000/g, '').slice(0, max).trim() : '');

export const giorno = (d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });

// la scheda come la vede la pagina: dati della scheda + risultato del tentativo in corso
export function unisci(v, r) {
  const pronto = r && r.tentativo === v.tentativo;
  const out = { ...v, stato: pronto ? r.stato : 'lavoro' };
  if (pronto) {
    for (const k of ['errore', 'fonte', 'titolo', 'cosa', 'perche', 'idee', 'fuori', 'scritta']) if (r[k] !== undefined) out[k] = r[k];
  }
  return out;
}

// contesto del brand e campagne mandati dalla pagina: solo testo, accorciato
export function pulisciContesto(contesto, campagne) {
  const c = testo(contesto, 24000);
  const camp = [...new Set((Array.isArray(campagne) ? campagne : []).map((x) => testo(x, 80)).filter(Boolean))].slice(0, 14);
  return { contesto: c, campagne: camp };
}
