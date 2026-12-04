// Raccolta idee dell'area clienti Moko (/clienti/moko/raccolta/, prima «swipe file»): chi lavora al piano incolla un link o scrive un appunto,
// Claude ne ricava idee per l'hotel, e ogni idea resta «da verificare» finché qualcuno non la tiene o la scarta.
//
// Il repository è pubblico: qui non c'è nessun contenuto del cliente. Il contesto del brand (posizionamento, voce,
// campagne, regole) arriva a ogni richiesta dalla pagina cifrata; schede e idee restano solo in Netlify Blobs.
// Accesso: stesso token del registro (intestazione x-registro, vedi moko-registro.mjs).
//
// Store «moko-swipe»:
//   voci/<id>         la scheda: chi l'ha aggiunta, link, appunto, tentativo (0 = salvata per dopo), stati delle idee, nota
//                     (la scrive solo moko-swipe.mjs)
//   img/<id>          lo screenshot della scheda, se c'è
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

// social che non lasciano leggere i post senza accesso: un loro link da solo si salva «per dopo», senza Claude
export const SOCIAL = { 'instagram.com': 'Instagram', 'facebook.com': 'Facebook', 'fb.watch': 'Facebook', 'threads.net': 'Threads', 'threads.com': 'Threads', 'tiktok.com': 'TikTok', 'linkedin.com': 'LinkedIn', 'x.com': 'X', 'twitter.com': 'X' };
export function social(link) {
  try {
    const h = new URL(link).hostname.toLowerCase();
    const d = Object.keys(SOCIAL).find((x) => h === x || h.endsWith('.' + x));
    return d ? SOCIAL[d] : '';
  } catch {
    return '';
  }
}

// Instagram e TikTok si leggono con Apify (didascalia, copertina, numeri; da TikTok anche i sottotitoli) se su Netlify
// c'è la variabile APIFY_TOKEN. Senza, restano chiusi come gli altri social.
export const APIFY = { Instagram: 'apify~instagram-scraper', TikTok: 'clockworks~tiktok-scraper' };
export const conApify = () => Boolean(process.env.APIFY_TOKEN);
export const leggibili = () => (conApify() ? Object.keys(APIFY) : []);
// un link che Claude non può leggere: un social senza lettura con Apify. Da solo si salva per dopo.
export function chiuso(link) {
  const p = social(link);
  return Boolean(p) && !(conApify() && APIFY[p]);
}

export const giorno = (d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });

// la scheda come la vede la pagina: dati della scheda + risultato del tentativo in corso.
// tentativo 0 = salvata «per dopo»: Claude non ci ha ancora lavorato.
export function unisci(v, r) {
  if (!v.tentativo) return { ...v, stato: 'salvata' };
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
