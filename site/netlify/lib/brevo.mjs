// Codice comune alle funzioni dei moduli: contatto su Brevo e email di notifica.
// Le variabili d'ambiente sono descritte in functions/invio.mjs.

export const API = 'https://api.brevo.com/v3';

export const FORMS = {
  'candidatura': { label: 'Richiesta analisi (vecchio modulo)', list: 'BREVO_LIST_CANDIDATURA' },
  'revisione-homepage': { label: 'Lettura del posizionamento', list: 'BREVO_LIST_REVISIONE' },
  'test-posizionamento': { label: 'Test di posizionamento', list: 'BREVO_LIST_TEST' },
  'strumenti-libro': { label: 'Strumenti del libro', list: 'BREVO_LIST_BONUS' },
  'questionario': { label: 'Questionario di posizionamento', list: 'BREVO_LIST_QUESTIONARIO' },
  'scommessa': { label: 'La scommessa (landing /sfida/)', list: 'BREVO_LIST_SCOMMESSA' },
  // campagna Meta per il libro: chi spunta il secondo consenso entra anche nella lista che fa partire la sequenza
  'cassetta': { label: 'La cassetta (landing /cassetta/)', list: 'BREVO_LIST_CASSETTA', optIn: 'BREVO_LIST_CASSETTA_SEQUENZA', optInField: 'consenso_email' },
  // guida gratuita «Che hotel sei?» (landing /guida/), stessa logica della cassetta
  'guida': { label: 'La guida «Che hotel sei?» (landing /guida/)', list: 'BREVO_LIST_GUIDA', optIn: 'BREVO_LIST_GUIDA_SEQUENZA', optInField: 'consenso_email' },
  // Tagliando Hotel (/tagliando/): il controllo gratuito della pagina. FONTE = «Tagliando Hotel» è il filtro per la sequenza «errori dell'albergatore»
  // chi spunta il consenso facoltativo entra anche nella lista che fa partire la sequenza (come cassetta e guida)
  'tagliando': { label: 'Tagliando Hotel', list: 'BREVO_LIST_TAGLIANDO', optIn: 'BREVO_LIST_TAGLIANDO_SEQUENZA', optInField: 'consenso_email' },
  // Marketing ideas (/marketing-ideas/): chi usa «Adattalo al mio hotel» lascia l'email
  'marketing-ideas': { label: 'Marketing ideas: adattalo al mio hotel', list: 'BREVO_LIST_IDEAS' },
  // Idee per il tuo hotel (/idee/): l'albergatore lascia sito ed email e riceve idee scelte dall'archivio
  'idee': { label: 'Idee per il tuo hotel', list: 'BREVO_LIST_IDEE', optIn: 'BREVO_LIST_IDEE_SEQUENZA', optInField: 'consenso_email' },
  // il primo capitolo del libro gratis (landing /capitolo/, campagna Meta con obiettivo Lead): stessa logica della guida
  'capitolo': { label: 'Il primo capitolo (landing /capitolo/)', list: 'BREVO_LIST_CAPITOLO', optIn: 'BREVO_LIST_CAPITOLO_SEQUENZA', optInField: 'consenso_email' },
  // indagine «Quali hotel consiglia l'AI a Riccione?» (pagina /indagine-riccione/, evento Riccione 2027): una lista sola
  'riccione': { label: 'Indagine AI Riccione (/indagine-riccione/)', list: 'BREVO_LIST_RICCIONE' },
  // corso AI per il marketing degli hotel (pagina /corso-ai/): lista d'attesa, nessun pagamento
  'corso': { label: "Lista d'attesa corso AI (/corso-ai/)", list: 'BREVO_LIST_CORSO' },
  // secondo passo facoltativo, nella pagina di conferma: chi fa il marketing oggi, sullo stesso contatto (nessuna mail)
  'corso-dettagli': { label: 'Corso AI: dettagli dell\'hotel', list: 'BREVO_LIST_CORSO' },
  // bonus per chi ha comprato il libro (/libro/analisi/): l'analisi di posizionamento completa in regalo. Nessuna recensione richiesta in cambio
  'analisi-libro': { label: 'Analisi in regalo (bonus libro)', list: 'BREVO_LIST_ANALISI_LIBRO' },
};

// etichette leggibili per l'email di notifica
export const LABELS = {
  nome: 'Nome', nome_ruolo: 'Nome e ruolo', email: 'Email', telefono: 'Telefono',
  citta: 'Città', ruolo: 'Ruolo', nota: 'Cosa vorrebbe smettere di pagare fuori', chi_marketing: 'Chi fa il marketing oggi',
  hotel: 'Struttura', struttura: 'Struttura', sito: 'Sito', url: 'Homepage', camere: 'Camere', categoria: 'Categoria',
  concorrenti: 'Concorrenti', tipologia: 'Tipologia', prezzo: 'Prezzo medio a notte', canali: 'Canali di prenotazione', unicita: 'Unicità più importante', pubblicazione: 'Pubblicazione', riga: "Cosa vorrebbe che l'ospite capisse",
  semafori: 'Semafori (messaggio · prove · velocità)', problema: 'Problema principale', esito: 'Esito',
  profilo: 'Profilo del test', punteggio: 'Punteggio', pagina: 'Pagina', privacy: 'Privacy',
  // questionario dell'analisi completa
  nome_localita: 'Nome e località', numero_camere: 'Numero camere', stagionalita: 'Stagionalità', adr: 'ADR (€)',
  sito_web: 'Sito web', canali_prenotazione: 'Canali di prenotazione', quota_dirette: '% dirette', quota_ota: '% OTA',
  descrizione_frase: 'Descrizione in una frase', perche_noi: 'Perché voi', promessa: 'Promessa',
  cosa_offrono_loro: 'Cosa offrono loro', alternativa_sparizione: 'Alternativa se sparisse',
  ospite_che_torna: "L'ospite che torna", occasione: 'Occasione', vita_prima_di_prenotare: 'Il giorno prima di prenotare',
  difficile_copiare: 'Difficile da copiare', sorpresa_positiva: 'Sorpresa positiva', cosa_non_diamo: 'Cosa non diamo',
  cosa_rifiuti: 'Cosa rifiuta', unico_ospite: 'Un solo tipo di ospite', fastidio_competitor: 'Fastidio nella comunicazione degli altri',
  obiettivo_12_mesi: 'Obiettivo a 12 mesi', chi_comunica: 'Chi comunica, con che tono',
  link_tripadvisor: 'Recensioni TripAdvisor', link_booking: 'Recensioni Booking', link_google: 'Recensioni Google',
  note_materiali: 'Note e materiali', nome_referente: 'Referente',
  consenso_email: 'Mail successive (consenso)', ordine: 'Ordine Amazon', attesa: "Lista d'attesa (posti finiti)", domanda: 'Cosa vuole capire', sconto_anno: 'Sconto stimato (€/anno, dal calcolatore)',
};
export const SKIP = new Set(['form-name', 'bot-field', 'ip', 'user_agent', 'referrer', 'inviato', 'evento', 'mkt', 'fbp', 'fbc']);

export const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function brevo(path, body) {
  const r = await fetch(API + path, {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Brevo ${path} ${r.status}: ${await r.text()}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}

export function contact(d, formName, form) {
  const full = (d.nome || d.nome_ruolo || d.nome_referente || '').trim();
  const [first, ...rest] = full.split(/\s+/);
  // su questo account Brevo nome e cognome si chiamano NOME e COGNOME (non FIRSTNAME/LASTNAME)
  const attributes = { NOME: first || '', COGNOME: rest.join(' ') };
  const extra = {
    STRUTTURA: d.hotel || d.struttura || d.nome_localita || '', SITO: d.sito || d.url || d.sito_web || '', CAMERE: d.camere || d.numero_camere || '',
    CONCORRENTI: d.concorrenti || '', PROFILO: d.profilo || '', PUNTEGGIO: d.punteggio || '',
    FONTE: form.label, PAGINA: d.pagina || '',
    CITTA: d.citta || '', RUOLO: d.ruolo || '', NOTA: d.nota || '', CHI_MARKETING: d.chi_marketing || '',
    TIPOLOGIA: d.tipologia || '', PREZZO: d.prezzo || '', CANALI: d.canali || '', UNICITA: d.unicita || '',
  };
  const want = (process.env.BREVO_ATTRIBUTES || '').trim();
  const keys = want === '1' ? Object.keys(extra) : want.split(',').map((k) => k.trim().toUpperCase()).filter((k) => k in extra);
  for (const k of keys) attributes[k] = extra[k];
  if (d.camere && ['guida', 'cassetta', 'capitolo'].includes(formName)) attributes.CAMERE = d.camere;
  for (const k of Object.keys(attributes)) if (attributes[k] === '') delete attributes[k];
  const id = Number(process.env[form.list] || process.env.BREVO_LIST_DEFAULT);
  const optIn = form.optIn && d[form.optInField] ? Number(process.env[form.optIn]) : 0;
  const listIds = [id, optIn].filter(Boolean);
  return { email: d.email, attributes, updateEnabled: true, ...(listIds.length ? { listIds } : {}) };
}

export function notification(d, form) {
  const rows = Object.entries(d)
    .filter(([k, v]) => !SKIP.has(k) && v !== '' && v != null)
    .map(([k, v]) => `<tr><td style="padding:6px 14px 6px 0;color:#6E6E73;vertical-align:top">${esc(LABELS[k] || k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`)
    .join('');
  const who = d.hotel || d.struttura || d.nome_localita || d.email;
  return {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: 'Hotel Positioning' },
    to: process.env.NOTIFY_EMAIL.split(',').map((e) => ({ email: e.trim() })).filter((x) => x.email),
    ...(d.email ? { replyTo: { email: d.email, ...((d.nome || d.nome_referente) ? { name: d.nome || d.nome_referente } : {}) } } : {}),
    subject: `${/^\/en\//.test(d.pagina || '') ? '[EN] ' : ''}${form.label}: ${who}`,
    htmlContent: `<div style="font:15px/1.5 -apple-system,Helvetica,Arial,sans-serif;color:#1D1D1F"><p style="font-size:18px;font-weight:600;margin:0 0 14px">${esc(form.label)}</p><table style="border-collapse:collapse">${rows}</table></div>`,
  };
}

// Salva il contatto. Se Brevo rifiuta un attributo o la lista, riprova con meno dati:
// meglio un contatto con la sola email che nessun contatto.
export async function saveContact(d, formName, form) {
  const full = contact(d, formName, form);
  const noCamere = full.attributes && 'CAMERE' in full.attributes ? [{ ...full, attributes: Object.fromEntries(Object.entries(full.attributes).filter(([k]) => k !== 'CAMERE')) }] : [];
  const tries = [full, ...noCamere, { email: full.email, updateEnabled: true, attributes: { FONTE: form.label }, ...(full.listIds ? { listIds: full.listIds } : {}) }, { email: full.email, updateEnabled: true }];
  let last;
  for (const body of tries) {
    try { return await brevo('/contacts', body); } catch (e) { last = e; console.error('contatto non salvato, riprovo con meno dati:', e.message); }
  }
  throw last;
}

// Mail di conferma a chi richiede la lettura. Testo approvato da Francesco il 9 ottobre 2026.
// Versione /hday: in più il paragrafo sull'offerta dell'Hospitality Day.
export function confirmation(d) {
  if (/^\/en\//.test(d.pagina || '')) return confirmationEn(d);
  const nome = ((d.nome_ruolo || d.nome || '').split(',')[0].trim().split(/\s+/)[0]) || '';
  const hotel = (d.hotel || '').trim() || 'il tuo hotel';
  const hday = /\/hday/.test(d.pagina || '');
  const p = [
    `Ciao${nome ? ' ' + nome : ''},`,
    `ho ricevuto la richiesta di lettura per ${hotel}.`,
    'Nei prossimi 3 giorni lavorativi metto la prima riga della tua homepage accanto a quella dei concorrenti che mi hai indicato, con il logo coperto. Ti mando una pagina con il verdetto (posizionato, sostituibile o invisibile) e un indizio su dove cercare il tuo motivo.',
    'Nel frattempo prova tu: copri il logo sulla tua homepage e su quella di un concorrente, e leggi le due prime frasi. Se si possono scambiare, sai già da dove partiamo.',
    'Se hai qualcosa da aggiungere, rispondi a questa mail.',
  ];
  if (hday) p.push("Ci siamo visti all'Hospitality Day: con la lettura ti mando anche il link per l'analisi completa a €697 + IVA invece di €2.500. Vale fino al 31 ottobre, se dopo il verdetto vuoi andare avanti.");
  const firma = ['Francesco Astolfi', 'Hotel Positioning'];
  return {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    to: [{ email: d.email, ...(nome ? { name: nome } : {}) }],
    replyTo: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    subject: `Ho ricevuto la tua richiesta${nome ? ', ' + nome : ''}`,
    textContent: p.join('\n\n') + '\n\n' + firma.join('\n'),
    htmlContent: `<div style="font:16px/1.55 -apple-system,Helvetica,Arial,sans-serif;color:#0a0a0a;max-width:560px">${p.map((x) => `<p style="margin:0 0 14px">${esc(x)}</p>`).join('')}<p style="margin:22px 0 0">${firma.map(esc).join('<br>')}</p></div>`,
  };
}

// Versione inglese della conferma (richieste da /en/...): la lettura si consegna in inglese.
function confirmationEn(d) {
  const nome = ((d.nome_ruolo || d.nome || '').split(',')[0].trim().split(/\s+/)[0]) || '';
  const hotel = (d.hotel || '').trim() || 'your hotel';
  const p = [
    `Hi${nome ? ' ' + nome : ''},`,
    `I've received the positioning read request for ${hotel}.`,
    'Within the next 3 working days I will put the first line of your homepage next to the first line of the competitors you named, with the logo covered. I will send you one page with the verdict (positioned, replaceable or invisible) and a clue about where to look for your reason.',
    'In the meantime, try it yourself: cover the logo on your homepage and on a competitor\'s, and read the first two sentences. If they can be swapped, you already know where we start.',
    'If you want to add anything, just reply to this email.',
  ];
  const firma = ['Francesco Astolfi', 'Hotel Positioning'];
  return {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    to: [{ email: d.email, ...(nome ? { name: nome } : {}) }],
    replyTo: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    subject: `I've received your request${nome ? ', ' + nome : ''}`,
    textContent: p.join('\n\n') + '\n\n' + firma.join('\n'),
    htmlContent: `<div style="font:16px/1.55 -apple-system,Helvetica,Arial,sans-serif;color:#0a0a0a;max-width:560px">${p.map((x) => `<p style="margin:0 0 14px">${esc(x)}</p>`).join('')}<p style="margin:22px 0 0">${firma.map(esc).join('<br>')}</p></div>`,
  };
}

// Mail a chi si registra su /bonus: i link agli strumenti, con ?accesso=1 che li sblocca su qualsiasi dispositivo.
const STRUMENTI = [
  ['01', 'I 6 step del posizionamento', 'worksheet'], ['02', 'La matrice delle 4 caselle', 'matrice'],
  ['03', 'I 200 attributi', 'attributi'], ['04', 'Coerenza in 7 punti di contatto', 'coerenza'],
  ['05', 'Dal fatto alla trasformazione', 'scala'], ['06', 'I 5 livelli di consapevolezza', 'livelli'],
  ['07', 'Il Positioning Canvas', 'canvas'],
];
const STRUMENTI_EN = [
  ['01', 'The 6 steps of positioning', 'worksheet'], ['02', 'The 4-box matrix', 'matrice'],
  ['03', 'The 200 attributes', 'attributi'], ['04', 'Consistency across 7 touchpoints', 'coerenza'],
  ['05', 'From fact to transformation', 'scala'], ['06', 'The 5 levels of awareness', 'livelli'],
  ['07', 'The Positioning Canvas', 'canvas'],
];
export function bonusMail(d) {
  if (/^\/en\//.test(d.pagina || '')) return bonusMailEn(d);
  const nome = ((d.nome || '').trim().split(/\s+/)[0]) || '';
  const base = 'https://hotelpositioning.com';
  const links = [...STRUMENTI.map(([n, t, s]) => [n, t, `${base}/bonus/${s}/?accesso=1`]), ['08', 'Il test del posizionamento', `${base}/quiz/`]];
  const intro = [`Ciao${nome ? ' ' + nome : ''},`, 'ecco gli otto strumenti del libro. Si compilano sul sito, dieci minuti l\'uno, e le risposte restano salvate sul dispositivo che usi.', 'Comincia dal primo: i sei step sono la base, gli altri si appoggiano lì.'];
  const chiusa = ['Se ti blocchi su uno strumento, rispondi a questa mail.', 'Francesco Astolfi\nHotel Positioning'];
  return {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    to: [{ email: d.email, ...(nome ? { name: nome } : {}) }],
    replyTo: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    subject: 'Gli otto strumenti del posizionamento',
    textContent: [...intro, links.map(([n, t, u]) => `${n} · ${t}\n${u}`).join('\n\n'), ...chiusa].join('\n\n'),
    htmlContent: `<div style="font:16px/1.55 -apple-system,Helvetica,Arial,sans-serif;color:#0a0a0a;max-width:560px">${intro.map((x) => `<p style="margin:0 0 14px">${esc(x)}</p>`).join('')}<ol style="list-style:none;padding:0;margin:18px 0">${links.map(([n, t, u]) => `<li style="margin:0 0 10px"><a href="${u}" style="color:#0a0a0a;font-weight:700">${n} · ${esc(t)}</a></li>`).join('')}</ol>${chiusa.map((x) => `<p style="margin:0 0 14px">${esc(x).replace('\n', '<br>')}</p>`).join('')}</div>`,
  };
}

function bonusMailEn(d) {
  const nome = ((d.nome || '').trim().split(/\s+/)[0]) || '';
  const base = 'https://hotelpositioning.com';
  const links = [...STRUMENTI_EN.map(([n, t, s]) => [n, t, `${base}/en/tools/${s}/?accesso=1`]), ['08', 'The positioning test', `${base}/en/quiz/`]];
  const intro = [`Hi${nome ? ' ' + nome : ''},`, 'here are the eight tools from the book. You fill them in on the site, ten minutes each, and your answers stay saved on the device you use.', 'Start with the first one: the six steps are the foundation, the others build on it.'];
  const chiusa = ['If you get stuck on a tool, reply to this email.', 'Francesco Astolfi\nHotel Positioning'];
  return {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    to: [{ email: d.email, ...(nome ? { name: nome } : {}) }],
    replyTo: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    subject: 'The eight positioning tools',
    textContent: [...intro, links.map(([n, t, u]) => `${n} · ${t}\n${u}`).join('\n\n'), ...chiusa].join('\n\n'),
    htmlContent: `<div style="font:16px/1.55 -apple-system,Helvetica,Arial,sans-serif;color:#0a0a0a;max-width:560px">${intro.map((x) => `<p style="margin:0 0 14px">${esc(x)}</p>`).join('')}<ol style="list-style:none;padding:0;margin:18px 0">${links.map(([n, t, u]) => `<li style="margin:0 0 10px"><a href="${u}" style="color:#0a0a0a;font-weight:700">${n} · ${esc(t)}</a></li>`).join('')}</ol>${chiusa.map((x) => `<p style="margin:0 0 14px">${esc(x).replace('\n', '<br>')}</p>`).join('')}</div>`,
  };
}

// Mail 1 della campagna /cassetta/: la consegna degli strumenti (testo di funnel-libro-cassetta-v1, email 1, oggetto A).
// Le mail 2-7 partono dall'automazione su Brevo, solo per chi è nella lista BREVO_LIST_CASSETTA_SEQUENZA.
export function cassettaMail(d) {
  const nome = ((d.nome || '').trim().split(/\s+/)[0]) || '';
  const base = 'https://hotelpositioning.com';
  const primo = `${base}/bonus/worksheet/?accesso=1`;
  const altri = [...STRUMENTI.slice(1).map(([n, t, s]) => [n, t, `${base}/bonus/${s}/?accesso=1`]), ['08', 'Il test del posizionamento', `${base}/quiz/`]];
  const p1 = [
    `Ciao${nome ? ' ' + nome : ''},`,
    'i link ai tuoi otto strumenti sono in fondo a questa mail. Prima di aprirli, però, fai una cosa che ti prende due minuti.',
    'Apri la homepage del tuo hotel e quella di un concorrente vicino.\nCopri i due loghi con la mano.\nLeggi la prima riga di tutti e due.',
    'Se le puoi scambiare senza che nessuno se ne accorga, hai appena trovato il punto da cui partire.',
    'Non è un difetto tuo. Succede quasi sempre agli hotel curati: si lavora tanto sul prodotto, e la frase che lo vende la si scrive l\'ultimo giorno, di fretta, copiando un po\' da tutti.',
    'Il foglio 01 serve a riscriverla partendo dai fatti, non dagli aggettivi.',
  ];
  const ps = 'P.S. Domani ti racconto di un hotel che aveva tutto: 118 camere, la SPA più grande del Lazio, il più recensito della zona. Ed era invisibile lo stesso.';
  const firma = 'A domani,\nFrancesco';
  const para = (x) => `<p style="margin:0 0 14px">${esc(x).replace(/\n/g, '<br>')}</p>`;
  return {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    to: [{ email: d.email, ...(nome ? { name: nome } : {}) }],
    replyTo: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    subject: 'I tuoi 8 strumenti [comincia dal 01]',
    tags: ['cassetta-email-1'],
    textContent: [...p1, `Apri il foglio 01 →\n${primo}`, 'Gli altri sette:', altri.map(([n, t, u]) => `${n} · ${t}\n${u}`).join('\n\n'), firma, ps].join('\n\n'),
    htmlContent: `<div style="font:16px/1.55 -apple-system,Helvetica,Arial,sans-serif;color:#0a0a0a;max-width:560px">${p1.map(para).join('')}<p style="margin:20px 0 22px"><a href="${primo}" style="display:inline-block;background:#15181c;color:#fcfbf8;font-weight:600;text-decoration:none;padding:13px 20px;border-radius:4px;border:1px solid #15181c">Apri il foglio 01 →</a></p><p style="margin:0 0 8px">Gli altri sette:</p><ul style="list-style:none;padding:0;margin:0 0 18px">${altri.map(([n, t, u]) => `<li style="margin:0 0 8px"><a href="${u}" style="color:#0a0a0a">${n} · ${esc(t)}</a></li>`).join('')}</ul>${para(firma)}${para(ps)}</div>`,
  };
}

// Conversions API di Meta: l'evento Lead lato server, con lo stesso id del pixel (Meta lo conta una volta sola).
// Parte solo se chi compila ha accettato i cookie di marketing (campo mkt=1) e se ci sono META_PIXEL_ID e META_CAPI_TOKEN.
export async function metaLead(d, headers = {}) {
  const pixel = process.env.META_PIXEL_ID, token = process.env.META_CAPI_TOKEN;
  if (!pixel || !token) return 'saltato: META_PIXEL_ID o META_CAPI_TOKEN mancanti';
  if (d.mkt !== '1') return 'saltato: niente consenso ai cookie di marketing';
  const { createHash } = await import('node:crypto');
  const sha = (v) => createHash('sha256').update(String(v).trim().toLowerCase()).digest('hex');
  const nome = (d.nome || '').trim().split(/\s+/)[0];
  const user = {
    em: [sha(d.email)], ...(nome ? { fn: [sha(nome)] } : {}),
    client_ip_address: headers['x-nf-client-connection-ip'] || (headers['x-forwarded-for'] || '').split(',')[0].trim() || undefined,
    client_user_agent: headers['user-agent'] || undefined,
    ...(d.fbp ? { fbp: d.fbp } : {}), ...(d.fbc ? { fbc: d.fbc } : {}),
  };
  const body = { data: [{
    event_name: 'Lead', event_time: Math.floor(Date.now() / 1000), action_source: 'website',
    event_source_url: `https://hotelpositioning.com/${d['form-name'] === 'guida' && /\/guida\/conti\//.test(d.pagina || '') ? 'guida/conti' : d['form-name'] === 'corso' ? 'corso-ai' : d['form-name']}/grazie/`, ...(d.evento ? { event_id: d.evento } : {}),
    user_data: user, custom_data: { form: d['form-name'], struttura: d.struttura || '', camere: d.camere || '' },
  }], ...(process.env.META_TEST_EVENT_CODE ? { test_event_code: process.env.META_TEST_EVENT_CODE } : {}) };
  const r = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`Meta CAPI ${r.status}: ${txt.slice(0, 300)}`);
  return `inviato${body.test_event_code ? ' (con codice di test)' : ''}: ${txt.slice(0, 120)}`;
}

// Mail della guida: il link al PDF, subito. La sequenza successiva parte da Brevo (lista BREVO_LIST_GUIDA_SEQUENZA).
// Due pagine, due promesse: /guida/ (la formula del valore, testo v2) e /guida/conti/ (i cinque conti, testo v1).
export function guidaMail(d) {
  const nome = ((d.nome || '').trim().split(/\s+/)[0]) || '';
  const pdf = 'https://hotelpositioning.com/assets/guida/che-hotel-sei.pdf';
  const conti = /\/guida\/conti\//.test(d.pagina || '');
  // blocchi: [testo, corsivo]; il pulsante va dopo i blocchi «prima»
  const v = conti ? {
    subject: 'La tua guida. Fermati a pagina 5.',
    pre: 'C\'è un conto che quasi nessuno fa.',
    prima: [[`Ciao${nome ? ' ' + nome : ''},\necco la guida:`]],
    dopo: [
      ['Comincia da pagina 2: la sera delle fatture.\nPoi, a pagina 5, fermati.'],
      ['È il conto dello sconto.\nIl vicino abbassa di dieci euro. Tu abbassi.\nLì c\'è un conto che quasi nessuno fa.\nFallo con i tuoi numeri. Ci vuole un minuto.'],
      ['Il resto si legge in mezz\'ora. Con un caffè, meglio.'],
      ['Nei prossimi giorni ti scrivo qualche riga.\nPoche, e solo su quello che c\'è nella guida.'],
      ['Francesco'],
    ],
    ps: 'Il PDF è tuo. Giralo pure a chi lavora con te alla reception o sui prezzi. Di solito è lì che lo sconto si decide.',
  } : {
    // nessun saluto con il nome: apre con una scena, regge anche senza nome (finestra d'uscita)
    subject: 'Ecco la formula del valore del tuo hotel',
    pre: 'Non partire da lì. Parti dalle fatture.',
    prima: [
      ['La formula è a pagina 10.\nLo so. Vorresti andare subito lì.\nNon farlo.', true],
      ['Comincia da pagina 2.\nLa sera delle fatture.\nPoi, a pagina 5, fermati.'],
      ['È il conto dello sconto.\nIl vicino abbassa di dieci euro. Tu abbassi.\nFallo con i tuoi numeri. Ci vuole un minuto.'],
      ['Quando arrivi a pagina 10, la formula ti sembrerà ovvia.\nÈ il segno che l\'hai capita.'],
    ],
    dopo: [['Diciotto pagine. Un quarto d\'ora. Un caffè.'], ['Francesco']],
    ps: 'La guida ti dice dove sei. Come si cambia, è un\'altra storia. Te la racconto nei prossimi giorni.',
  };
  const para = ([x, it]) => `<p style="margin:0 0 14px">${it ? '<em>' : ''}${esc(x).replace(/\n/g, '<br>')}${it ? '</em>' : ''}</p>`;
  const txt = (l) => l.map(([x]) => x);
  return {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    to: [{ email: d.email, ...(nome ? { name: nome } : {}) }],
    replyTo: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    subject: v.subject,
    tags: ['guida-email-1'],
    textContent: [...txt(v.prima), `Apri la guida → ${pdf}`, ...txt(v.dopo), `P.S. ${v.ps}`].join('\n\n'),
    htmlContent: `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(v.pre)}</div><div style="font:16px/1.55 -apple-system,Helvetica,Arial,sans-serif;color:#0a0a0a;max-width:560px">${v.prima.map(para).join('')}<p style="margin:6px 0 22px"><a href="${pdf}" style="display:inline-block;background:#ffd22e;color:#0a0a0a;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:10px;border:2px solid #0a0a0a">Apri la guida →</a></p>${v.dopo.map(para).join('')}<p style="margin:0 0 14px"><strong>P.S.</strong> ${esc(v.ps)}</p></div>`,
  };
}

// Mail della lista d'attesa del corso AI: consegna la scheda dell'hotel (/corso-ai/scheda/). Un solo link, nessun prezzo.
export function corsoMail(d) {
  const nome = ((d.nome || '').trim().split(/\s+/)[0]) || '';
  const scheda = 'https://hotelpositioning.com/corso-ai/scheda/';
  const prima = [`Ciao${nome ? ' ' + nome : ''},\nsei in lista. Come promesso, ecco la scheda del tuo hotel.`];
  const dopo = [
    'Sono dieci domande. I metri dalla spiaggia, l\'ora della colazione, perché chi torna torna. Tu le sai a memoria. ChatGPT no.',
    'Aprila dal computer, se puoi. Ti serve mezz\'ora. Se oggi non ce l\'hai, fanne tre: il resto lo trovi dove l\'hai lasciato.',
    'Poi provala. Chiedi a ChatGPT di descrivere il tuo hotel, prima senza scheda e poi con la scheda. Le frasi da incollare sono in fondo alla pagina.',
    'Leggi le due risposte, una sopra l\'altra. In una ci sei tu.',
    'Il 21 gennaio ti scrivo con le iscrizioni aperte, prima per chi è in lista. Fino ad allora la scheda è già tua.',
    'Francesco',
  ];
  const ps = 'Una domanda non ti è chiara? Rispondi a questa mail. Se non la capisci tu, l\'ho scritta male io.';
  const para = (x) => `<p style="margin:0 0 14px">${esc(x).replace(/\n/g, '<br>')}</p>`;
  return {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    to: [{ email: d.email, ...(nome ? { name: nome } : {}) }],
    replyTo: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    subject: 'Ecco la scheda del tuo hotel. Prima la spesa.',
    tags: ['corso-email-1'],
    textContent: [...prima, `Apri la scheda → ${scheda}`, ...dopo, `P.S. ${ps}`].join('\n\n'),
    htmlContent: `<div style="display:none;max-height:0;overflow:hidden;opacity:0">Dieci domande, mezz'ora. Stasera la provi.</div><div style="font:16px/1.55 -apple-system,Helvetica,Arial,sans-serif;color:#0a0a0a;max-width:560px">${prima.map(para).join('')}<p style="margin:6px 0 22px"><a href="${scheda}" style="display:inline-block;background:#ffd22e;color:#0a0a0a;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:10px;border:2px solid #0a0a0a">Apri la scheda →</a></p>${dopo.map(para).join('')}<p style="margin:0 0 14px"><strong>P.S.</strong> ${esc(ps)}</p></div>`,
  };
}

// Mail dell'analisi in regalo (bonus per chi ha il libro): conferma, il questionario si manda a mano dopo aver controllato l'ordine o la foto del libro.
export function analisiLibroMail(d) {
  const nome = ((d.nome || '').trim().split(/\s+/)[0]) || '';
  const testo = d.attesa ? [
    `Ciao${nome ? ' ' + nome : ''},\nho ricevuto la tua richiesta${d.hotel ? ' per ' + d.hotel : ''}. I 3 posti per l'analisi in regalo sono presi: ti ho messo in lista d'attesa.`,
    'Se si libera un posto, ti scrivo io.',
    'Francesco',
  ] : [
    `Ciao${nome ? ' ' + nome : ''},\nho ricevuto la richiesta per il tuo regalo di Natale: l'analisi di posizionamento${d.hotel ? ' di ' + d.hotel : ''}.`,
    `Il posto non è ancora confermato. ${(d.ordine || '').trim() ? 'Controllo l\'ordine' : 'Rispondi a questa mail con una foto del libro, o con il numero d\'ordine: mi basta per sapere che ce l\'hai. Poi controllo'} e ti mando il questionario entro 2 giorni lavorativi: ti prende dieci minuti. Dal questionario compilato, in 2 giorni ricevi i due documenti: l\'analisi di posizionamento e il piano marketing.`,
    'Se intanto vuoi prepararti, rileggi il primo passaggio del libro e prova a rispondere in una riga: perché un ospite dovrebbe scegliere il tuo hotel e non quello vicino? Partiamo da lì.',
    'Francesco',
  ];
  const para = (x) => `<p style="margin:0 0 14px">${esc(x).replace(/\n/g, '<br>')}</p>`;
  return {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    to: [{ email: d.email, ...(nome ? { name: nome } : {}) }],
    replyTo: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    subject: d.attesa ? 'Sei in lista d\'attesa per l\'analisi' : 'Il tuo regalo di Natale: l\'analisi di posizionamento',
    tags: ['analisi-libro-email-1'],
    textContent: testo.join('\n\n'),
    htmlContent: `<div style="font:16px/1.55 -apple-system,Helvetica,Arial,sans-serif;color:#0a0a0a;max-width:560px">${testo.map(para).join('')}</div>`,
  };
}

// Mail dell'indagine AI su Riccione: il link al PDF, subito.
export function riccioneMail(d) {
  const nome = ((d.nome || '').trim().split(/\s+/)[0]) || '';
  const pdf = 'https://hotelpositioning.com/assets/riccione/indagine-ai-riccione.pdf';
  const capitolo = 'https://hotelpositioning.com/capitolo/?da=riccione-email';
  const prima = [`Ciao${nome ? ' ' + nome : ''},\necco l'indagine: quali hotel consiglia l'AI a Riccione.`];
  const dopo = [
    'Sono 18 pagine. Se hai poco tempo, parti da pagina 2 (il riassunto) e dalle pagine 5 e 6: i 21 bisogni degli ospiti e i tre hotel che le AI nominano di più per ognuno.',
    'Poi cerca il tuo hotel nell\'appendice, alle pagine 16 e 17: ci sono tutti i 248 hotel nominati, con il numero di risposte in cui compaiono.',
    'Se non ci sei, o ci sei poco, la pagina 15 ti dice da dove partire.',
    'Francesco',
  ];
  const ps = `Il metodo dietro l'indagine è nel mio libro, Hotel Positioning. Il primo capitolo lo scarichi gratis qui: ${capitolo}`;
  const para = (x) => `<p style="margin:0 0 14px">${esc(x).replace(/\n/g, '<br>')}</p>`;
  return {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    to: [{ email: d.email, ...(nome ? { name: nome } : {}) }],
    replyTo: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    subject: 'Quali hotel consiglia l\'AI a Riccione: l\'indagine',
    tags: ['riccione-email-1'],
    textContent: [...prima, `Scarica l'indagine (PDF) → ${pdf}`, ...dopo, `P.S. ${ps}`].join('\n\n'),
    htmlContent: `<div style="display:none;max-height:0;overflow:hidden;opacity:0">2.059 risposte, 248 hotel: il tuo dov'è?</div><div style="font:16px/1.55 -apple-system,Helvetica,Arial,sans-serif;color:#0a0a0a;max-width:560px">${prima.map(para).join('')}<p style="margin:6px 0 22px"><a href="${pdf}" style="display:inline-block;background:#ffd22e;color:#0a0a0a;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:10px;border:2px solid #0a0a0a">Scarica l'indagine (PDF) →</a></p>${dopo.map(para).join('')}<p style="margin:0 0 14px"><strong>P.S.</strong> Il metodo dietro l'indagine è nel mio libro, Hotel Positioning. <a href="${capitolo}" style="color:#0a0a0a">Il primo capitolo lo scarichi gratis qui</a>.</p></div>`,
  };
}

// Mail del primo capitolo: il link al PDF, subito. La sequenza successiva parte da Brevo (lista BREVO_LIST_CAPITOLO_SEQUENZA).
export function capitoloMail(d) {
  const nome = ((d.nome || '').trim().split(/\s+/)[0]) || '';
  const pdf = 'https://hotelpositioning.com/assets/capitolo/hotel-positioning-capitolo-1.pdf';
  const libro = 'https://hotelpositioning.com/vai/libro/?da=capitolo-email-1';
  const prima = [
    `Ciao${nome ? ' ' + nome : ''},\necco il primo capitolo di Hotel Positioning.`,
  ];
  const dopo = [
    'Comincia dalle pesche di mio nonno. Sono tre pagine, e sono il motivo per cui ho scritto il libro.',
    'Poi leggi il capitolo fino in fondo. L\'ultima pagina è un test: dieci secondi, una persona che non conosce il tuo hotel, una domanda.\nFallo stasera. La risposta che ricevi ti dice da dove partire.',
    'Nei prossimi giorni ti scrivo qualche riga. Poche, e solo su quello che c\'è nel capitolo.',
    'Francesco',
  ];
  const ps = `Se dopo il test vuoi andare avanti, il libro intero è qui, 19,90 €: ${libro}`;
  const para = (x) => `<p style="margin:0 0 14px">${esc(x).replace(/\n/g, '<br>')}</p>`;
  return {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    to: [{ email: d.email, ...(nome ? { name: nome } : {}) }],
    replyTo: { email: process.env.BREVO_SENDER_EMAIL, name: 'Francesco Astolfi' },
    subject: 'Il primo capitolo. Il test è all\'ultima pagina.',
    tags: ['capitolo-email-1'],
    textContent: [...prima, `Apri il capitolo → ${pdf}`, ...dopo, `P.S. ${ps}`].join('\n\n'),
    htmlContent: `<div style="display:none;max-height:0;overflow:hidden;opacity:0">Comincia dalle pesche di mio nonno.</div><div style="font:16px/1.55 -apple-system,Helvetica,Arial,sans-serif;color:#0a0a0a;max-width:560px">${prima.map(para).join('')}<p style="margin:6px 0 22px"><a href="${pdf}" style="display:inline-block;background:#ffd22e;color:#0a0a0a;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:10px;border:2px solid #0a0a0a">Apri il capitolo →</a></p>${dopo.map(para).join('')}<p style="margin:0 0 14px"><strong>P.S.</strong> Se dopo il test vuoi andare avanti, <a href="${libro}" style="color:#0a0a0a">il libro intero è qui</a>, 19,90 €.</p></div>`,
  };
}
