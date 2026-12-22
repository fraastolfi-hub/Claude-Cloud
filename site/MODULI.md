# Moduli del sito: Netlify Forms + Brevo

**Dal 9 ottobre 2026** i moduli del sito inviano a `netlify/functions/invio.mjs` (`/.netlify/functions/invio`), che salva il contatto su Brevo e manda la notifica. La pagina conferma l'invio solo se la notifica è partita; altrimenti mostra l'errore con l'email di Francesco. Una copia va anche a Netlify Forms come archivio, con il campo `inviato=funzione`, e la funzione `submission-created` la salta per non mandare due notifiche. Codice comune in `netlify/lib/brevo.mjs`.

Per lo smontaggio (`revisione-homepage`) la funzione manda anche una **mail di conferma a chi ha compilato** (testo in `netlify/lib/brevo.mjs`, funzione `confirmation`; versione con l'offerta Hospitality Day se la richiesta arriva da /hday/). Parte solo se Brevo accetta le chiamate dalla funzione: su Brevo va spento il blocco degli IP sconosciuti.

Per i bonus (`strumenti-libro`) la funzione manda a chi si registra la mail con i link ai 7 strumenti (`bonusMail`), con `?accesso=1` che li sblocca su qualsiasi dispositivo. Sulla pagina /bonus/ gli strumenti si aprono subito dopo l'invio (chiave `library_unlocked` in localStorage, la stessa del vecchio sito). Gli strumenti stanno in `/bonus/<slug>/` (worksheet, matrice, attributi, coerenza, scala, livelli, canvas), noindex, con CSS e JS comuni in `assets/strumenti.css` e `assets/strumenti.js`.

Controllo rapido della configurazione: aprire `https://hotelpositioning.com/.netlify/functions/invio` nel browser. Mostra `true`/`false` per ogni variabile (nessun valore segreto). Servono `true` almeno `BREVO_API_KEY`, `NOTIFY_EMAIL`, `BREVO_SENDER_EMAIL`.

Prima, e per gli invii che arrivano solo da Netlify Forms, la funzione `netlify/functions/submission-created.mjs`:

1. salva o aggiorna il contatto su **Brevo**, nella lista del modulo;
2. manda un'**email di notifica** con tutti i campi all'indirizzo indicato in `NOTIFY_EMAIL`. La risposta all'email va direttamente a chi ha compilato il modulo.

| Modulo (nome su Netlify) | Dove si trova | Valore di FONTE su Brevo |
|---|---|---|
| `revisione-homepage` (Smontaggio della homepage; partial `src/partials/form-smontaggio.html`). Campi: `nome_ruolo`, `hotel`, `url`, `email`, `camere`, `concorrenti`, `riga` (facoltativo), più `pagina` | home (`/#richiedi`), /smontaggio/ e le pagine che includono il partial (/problemi/*, /casi/) | Smontaggio della homepage |
| `test-posizionamento` | /quiz/ | Test di posizionamento |
| `strumenti-libro` | /bonus/ | Strumenti del libro |
| `questionario` | /questionario/ (pagina nascosta, noindex, da mandare a chi acquista l'analisi completa) | Questionario di posizionamento |
| `tagliando` (Tagliando Hotel; non è un modulo Netlify: passa da `netlify/functions/tagliando.mjs`, vedi TAGLIANDO.md) | /tagliando/ | Tagliando Hotel |

Il vecchio modulo `candidatura` (la richiesta di analisi in quattro passi) è dismesso dal 9 ottobre 2026, insieme all'offerta che serviva. La funzione lo riconosce ancora, con l'etichetta «Richiesta analisi (vecchio modulo)», solo per gli invii arretrati.

Configurazione scelta: **una sola lista** per tutti i contatti, con il campo `FONTE` che indica il modulo di provenienza (su Brevo i contatti non hanno tag: si filtra e si segmenta su `FONTE`). Liste separate per modulo restano possibili con le variabili `BREVO_LIST_REVISIONE`, `BREVO_LIST_TEST` ecc.

Il filtro anti-spam di Netlify (campo nascosto `bot-field`) scarta gli invii automatici prima che arrivino a Brevo. Tutti gli invii restano consultabili anche su Netlify: Forms.

## Configurazione (una volta sola)

### Su Brevo
1. **Chiave API:** Impostazioni, poi SMTP e API, poi API Keys. Generate una chiave.
2. **Mittente:** Mittenti, domini e IP. Verificate l'indirizzo mittente (per esempio `consulting@francescoastolfi.net`) e, se possibile, autenticate il dominio.
3. **Lista:** Contatti, poi Liste. Create una lista (per esempio «Sito Hotel Positioning») e annotate il suo numero ID.
4. **Attributo FONTE:** Contatti, poi Impostazioni, poi Attributi. Create l'attributo `FONTE`, di tipo testo. Altri attributi facoltativi: `STRUTTURA`, `SITO`, `CAMERE`, `CONCORRENTI`, `PROFILO`, `PUNTEGGIO`, `PAGINA`, `TIPOLOGIA`, `PREZZO`, `CANALI`, `UNICITA`.

### Su Netlify
1. **Forms:** Project configuration, poi Forms. Attivate il rilevamento dei moduli (form detection) e fate un nuovo deploy.
2. **Variabili d'ambiente:** Project configuration, poi Environment variables.

| Variabile | Valore |
|---|---|
| `BREVO_API_KEY` | la chiave API di Brevo |
| `NOTIFY_EMAIL` | l'indirizzo che riceve le notifiche (più indirizzi separati da virgola) |
| `BREVO_SENDER_EMAIL` | il mittente verificato su Brevo |
| `BREVO_LIST_DEFAULT` | ID della lista unica |
| `BREVO_ATTRIBUTES` | `FONTE` (oppure un elenco separato da virgole degli attributi creati su Brevo) |

3. Fate un nuovo deploy. Poi inviate un modulo di prova dal sito pubblicato e controllate: l'invio su Netlify Forms, il contatto su Brevo, l'email di notifica.

Se qualcosa non arriva: Netlify, poi Logs, poi Functions, poi `submission-created`.

## Note
- In anteprima (localhost o link di anteprima) i moduli mostrano solo la conferma: l'invio reale parte solo da `hotelpositioning.com` o da un dominio `netlify.app`.
- Le email automatiche ai contatti (strumenti del libro, risultato del test) si configurano su Brevo come automazioni sull'ingresso in lista.
- La privacy policy (/privacy-policy/) descrive già Netlify e Brevo. I caratteri sono ospitati sul sito (assets/fonts), quindi non passa nulla a Google Fonts. Se cambiano fornitori o moduli, va aggiornata.

# Google Analytics e Pixel di Meta

Gli script partono solo dopo il consenso dato nel banner dei cookie (`src/partials/cookie-banner.html`, `src/assets/consent.js`). Prima della scelta, o dopo un rifiuto, non viene caricato nulla. La scelta dura 6 mesi; il link «Preferenze cookie» nel piè di pagina riapre il banner.

**Per attivarli** inserite gli ID in `src/partials/head.html`:

```html
window.HP_TRACKING = { ga4: 'G-XXXXXXXXXX', metaPixel: '123456789012345' };
```

- `ga4`: l'ID di misurazione della proprietà GA4 (Amministrazione, poi Stream di dati).
- `metaPixel`: l'ID del set di dati/Pixel (Gestione eventi di Meta).

Se un ID resta vuoto, quello strumento è disattivato anche con il consenso.

**Eventi già collegati:** a ogni modulo inviato con successo partono `generate_lead` su GA4 e `Lead` su Meta, con il nome del modulo (`revisione-homepage`, `test-posizionamento`, `strumenti-libro`). Su GA4 segnate `generate_lead` come evento chiave; su Meta usate `Lead` come conversione delle campagne.

## Campagna /cassetta/ (dal 30 ottobre 2026)

Landing per Meta ads a freddo: regala gli 8 strumenti del libro, poi propone il libro. Pagine noindex, fuori dal menu.

- `/cassetta/` · form `cassetta`: nome, email, tipo di struttura, camere, privacy (obbligatoria), `consenso_email` (facoltativo, per le mail successive). Dopo l'invio porta a `/cassetta/grazie/` (attributo `data-next`).
- `/cassetta/grazie/` · strumenti aperti + offerta libro. Qui parte l'evento `Lead` (una volta sola, con lo stesso id inviato dalla Conversions API).
- `/cassetta/ce-lho/` · pagina del link «Ce l'ho già» delle mail 2-7: su Brevo l'automazione esce al clic su questo link.
- `/vai/libro/?da=<fonte>` · link di passaggio verso Amazon: evento `VaiAmazon` con la fonte, poi redirect. Usarlo al posto del link Amazon diretto.
- Clic sui pulsanti Amazon di tutte le pagine (`a[href*="amazon."]`, in `site.js`, dall'11 novembre 2026): stesso evento `VaiAmazon`, con `da` = pagina-posizione (es. `libro-alto`, `en-book-fondo`), più `pagina`, `posizione`, `value` 8.80 (royalty per copia, come la conversione personalizzata «VaiAmazon» su Meta), `currency` EUR. Usa l'attivatore `VaiAmazon` già presente in GTM, nessuna modifica al contenitore. Con il consenso l'uscita verso Amazon aspetta 300 ms perché l'evento parta. Se un giorno il pixel si mette in `HP_TRACKING.metaPixel`, `consent.js` manda `InitiateCheckout` da solo.
- Funzione `invio`: salva il contatto in `BREVO_LIST_CASSETTA`; con il secondo consenso anche in `BREVO_LIST_CASSETTA_SEQUENZA` (la lista che fa partire le mail 2-7 su Brevo). Manda subito la mail 1 (`cassettaMail`).
- Conversions API: `META_PIXEL_ID` + `META_CAPI_TOKEN` (facoltativo `META_TEST_EVENT_CODE`). Parte solo se chi compila ha accettato i cookie di marketing.
- Pixel e GA4: gli ID vanno in `src/partials/head.html` (`window.HP_TRACKING`). Partono solo dopo il consenso; gli eventi chiamati prima della scelta aspettano e partono se l'utente accetta.

## Guida /guida/ (dal 30 ottobre 2026)

Lead magnet «Che hotel sei?», stessa infrastruttura della cassetta. Pagine noindex, fuori dal menu.

- `/guida/` · form `guida`: nome, email, camere (in fasce), privacy, `consenso_email` facoltativo. Dopo l'invio porta a `/guida/grazie/`.
- `/guida/` · dal 31 ottobre 2026 è la v3 corta «La formula del valore del tuo hotel». `/guida/formula/` rimanda qui.
- `/guida/` · form in due passi (nome+email, poi camere e consenso facoltativo); privacy come riga informativa (campo nascosto `privacy`). Pop-up d'uscita con un secondo form `guida`: email e camere. Pagina di ringraziamento senza camere: mostra libro e smontaggio. Mail 6 (template Brevo 81) senza CAMERE: tutte e due le proposte. Barra fissa su telefono verso `#form`.
- Evento `form_start` (tutti i form `data-hp-form`, una volta per visita, parametri `form` e `posizione` pagina/popup): in GTM serve un trigger Evento personalizzato `form_start` collegato a un tag GA4.
- `/guida-hotel-romagna/` · duplicato di /guida/ per la Romagna (stesso form `guida`, stessa pagina di ringraziamento, stessa mail 1 «formula»); in Brevo si riconosce da PAGINA = `/guida-hotel-romagna/`. Animazione dei prezzi su scala 80-180 € (110 € i vicini, 150 € tu).
- `/guida/conti/grazie/` · ringraziamento della v2.1 («Che hotel sei?»). La mail 1 (`guidaMail`) cambia oggetto e prima riga se il campo `pagina` è `/guida/conti/`; la Conversions API usa questa pagina come event_source_url.
- `/guida/conti/` · la v2.1 precedente (cinque conti + calcolatore `#conto-sconto`), noindex: la usa la mail 2 della sequenza. Stesso form `guida`; in Brevo si distingue dall'attributo PAGINA.
- `/guida/grazie/` · link al PDF e una sola proposta: smontaggio se 40+ camere, libro altrimenti (dal campo camere). Qui parte il Lead (`generate_lead`, form `guida`).
- PDF: `src/assets/guida/che-hotel-sei.pdf`. Sorgente in `materiali/guida-positioning/` (`python3 build_guida.py && node pdf.mjs`, poi copiare il PDF qui).
- Funzione `invio`: lista `BREVO_LIST_GUIDA`; con il secondo consenso anche `BREVO_LIST_GUIDA_SEQUENZA`. Mail immediata `guidaMail` con il PDF e il P.S. diviso per camere. Conversions API come la cassetta.

## Indagine AI Riccione /indagine-riccione/ (dal 7 dicembre 2026, prima /riccione-2027/)

Pagina non collegata al menu (noindex) per l'evento Riccione 2027 di Hospitality Marketing: download dell'indagine «Quali hotel consiglia l'AI a Riccione?» (18 pagine dal 14 dicembre 2026, prima 16; dati del 25 novembre 2026).

- `/indagine-riccione/` · form `riccione`: nome, email, hotel o azienda. Dopo l'invio porta a `/indagine-riccione/grazie/`, che apre il PDF e fa partire l'evento `Lead` (stesso id della Conversions API).
- PDF: `src/assets/riccione/indagine-ai-riccione.pdf`. Mail di consegna: `riccioneMail()` in `netlify/lib/brevo.mjs`.
- Lista Brevo: variabile `BREVO_LIST_RICCIONE`. Dal 10 dicembre 2026 l'indirizzo è `/indagine-riccione/`: `/riccione`, `/riccione-2027/` e `/riccione-2027/grazie/` rimandano qui (301), così i link e i QR già condivisi funzionano.

## Corso AI /corso-ai/ (dal 16 dicembre 2026, pre-lancio dal 17)

Pagina di pre-lancio del corso AI per il marketing degli hotel: un solo compito, l'email in cambio della scheda dell'hotel (noindex, fuori dal menu, traffico da annunci Meta). Testo in `materiali/corso-ai/prelancio-copy-v2.md`. La pagina di lancio con il pagamento sarà `/corso-ai/iscrizione/`.

- `/corso-ai/` · form `corso`: nome, email, hotel (privacy come campo nascosto «informativa letta»). Dopo l'invio porta a `/corso-ai/grazie/`, che fa partire l'evento `Lead` (stesso id della Conversions API).
- `/corso-ai/` · modulo in apertura: stesso form `corso` con la sola email, `data-pos="apertura"`. Nome e hotel si chiedono nella pagina di conferma.
- `/corso-ai/` · pop-up d'uscita (`#exit`, testi in `EXIT['/corso-ai/']` di `site.js`): stesso form `corso` con la sola email, `data-pos="popup"`, stessa lista e stessa pagina di conferma.
- `/corso-ai/grazie/` · manda alla scheda. Sotto, form `corso-dettagli` in un clic: «Oggi chi fa il marketing del tuo hotel?», campo `chi_marketing` (Io · Una persona in hotel · Un'agenzia · Un po' e un po'). L'email arriva nascosta da `sessionStorage hp-corso`, con nome e hotel se ci sono; se mancano (apertura e pop-up) compaiono i due campi, facoltativi; la sezione appare solo se c'è l'email. Ha `data-nolead`: `site.js` non manda un secondo `Lead`.
- `/corso-ai/scheda/` · la scheda dell'hotel, dieci campi. **Non è un modulo e non invia niente**: le risposte restano in `localStorage hp-scheda`. La pagina promette «a me non arriva niente», quindi non include il banner dei cookie né, di conseguenza, Google Tag Manager: il contenitore raccoglie in automatico email e telefoni dalle pagine. Non aggiungerli.
- Privacy policy: dal 17 dicembre descrive la lista del corso (dati, finalità l, Conversions API, durata, memoria di sessione). Dice che **le email riguardano solo il corso**: per proporre altro a questa lista serve prima una casella facoltativa nel modulo. Alla pubblicazione controllare la data «Ultimo aggiornamento».
- Contatore posti: `netlify/functions/corso-posti.mjs` legge gli iscritti della lista Brevo. In pagina compare solo da 5 in su; senza `BREVO_LIST_CORSO` resta nascosto.
- Lista Brevo: variabile `BREVO_LIST_CORSO`. Mail che consegna la scheda: `corsoMail()` in `netlify/lib/brevo.mjs`. Attributo Brevo facoltativo CHI_MARKETING (solo se elencato in `BREVO_ATTRIBUTES` ed esistente nell'account); la risposta arriva comunque nella notifica.

## Analisi in regalo /libro/analisi/ (dal 22 dicembre 2026)

Bonus per chi ha comprato *Hotel Positioning* (noindex, fuori dal menu): l'analisi di posizionamento completa (697 € + IVA, la stessa di /analisi/) gratis per i primi 3 hotel (dal 22 dicembre; prima 5). Nessuna recensione chiesta in cambio (le regole Amazon vietano le recensioni incentivate). /libro/check/ (prima versione, check di 20 minuti) rimanda qui.

- Form `analisi-libro`: nome, email, hotel, sito, numero d'ordine Amazon (dal 22 dicembre senza la domanda facoltativa). Niente pagina di grazie: conferma nella pagina. `data-nolead`: nessun evento `Lead` (non sporca le campagne del libro).
- Lista Brevo: variabile `BREVO_LIST_ANALISI_LIBRO`. Mail di conferma: `analisiLibroMail()` in `netlify/lib/brevo.mjs`. Il questionario (/questionario/) si manda a mano dopo aver controllato l'ordine.
