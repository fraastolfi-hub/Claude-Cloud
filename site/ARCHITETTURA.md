# Hotel Positioning · architettura del sito

## Il problema del sito attuale

1. **La homepage smista, non posiziona.** Si apre con sei sintomi e rimanda subito altrove. Chi arriva non capisce che Francesco è *lo* specialista di posizionamento alberghiero, con un metodo che ha un nome e un libro.
2. **Sei landing quasi identiche.** `landing-booking`, `-prezzi`, `-sostituibili`, `-agenzie`, `-valore` e `-apertura` cambiano solo l'hero: le altre 13 sezioni sono le stesse. Per Google si fanno concorrenza a vicenda, e ogni modifica va ripetuta sei volte.
3. **Il metodo non ha una casa.** I 6 passaggi, la TAC del posizionamento e il Positioning Canvas sono il patrimonio intellettuale che rende Francesco un esperto, ma stanno sepolti nella pagina del libro.
4. **La scala delle offerte non si vede.** Quiz, smontaggio, strumenti, library, libro e analisi completa esistono, ma nessuna pagina li mette in fila e dice "parti da qui".
5. **Fatti incoerenti tra le pagine**, elencati in fondo a questo documento.

## Il principio

Una categoria, una persona, un metodo, una scala.

- **Categoria:** brand positioning per hotel indipendenti. Non marketing, non agenzia, non revenue.
- **Persona:** Francesco Astolfi, vent'anni da ogni lato del tavolo, operatore e non consulente ("vendo cicatrici").
- **Metodo:** Hotel Positioning, in sei passaggi. Il libro lo racconta, l'analisi lo applica.
- **Scala:** gratis (quiz, smontaggio, strumenti, library) → libro (€19,90) → analisi completa (€697 + IVA dal 29 ottobre 2026) → accompagnamento su misura, solo se è l'hotel a ricontattare Francesco. L'ingresso gratuito per tutti è lo smontaggio della homepage.

Ogni pagina ha **un'azione principale** e al massimo una secondaria, presa dal gradino subito sotto della scala.

## Alberatura

```
/                         Home · categoria + metodo + prova + scala        → CTA: Richiedi lo smontaggio gratuito (/#richiedi)
├── /metodo/              Il metodo in 6 passaggi (pagina pilastro SEO)     → Analisi · sec.: Libro
├── /analisi/             L'analisi completa: €697 + IVA + garanzia         → Acquista · sec.: Smontaggio
│   └── /problemi/        Sei ingressi per sintomo (destinazioni delle ads)
│       ├── booking/      "Ogni anno regali €150.000 a Booking"             → Modulo dello smontaggio (#richiedi)
│       ├── prezzi/       "Il tuo prezzo è fermo al 2022"
│       ├── sostituibili/ "Bellissimo. E identico a quello accanto"
│       ├── agenzie/      "Tre agenzie, stesso risultato"
│       ├── valore/       "Quanto vale davvero il tuo hotel?"
│       └── apertura/     "Sto aprendo: non voglio nascere commodity"
├── /casi/                Silva Splendid · Veridia · Yume Ramen             → Analisi
├── /clienti/moko/        Area riservata Moko (Manuale 2027, materiali, analisi), noindex, CIFRATA:
│                         il repo è pubblico, qui c'è solo testo AES-GCM. Si rigenera da
│                         ~/Desktop/Claude/moko/sito/genera.py (password e sorgenti solo sul Mac)
├── /libro/               Pagina di vendita del libro                        → Amazon · sec.: Strumenti gratis
├── /risorse/             Hub degli strumenti gratuiti: "parti da qui"
│   ├── /quiz/            Che hotel sei? 7 domande                           → risultato + Analisi o Libro
│   ├── /smontaggio/      Lo smontaggio della homepage (6 al mese)          → form
│   ├── /bonus/           Gli 8 strumenti del libro (i bonus)                → opt-in email
│   └── /library/         69 pattern + 19 categorie, con filtri              → Analisi
├── /francesco/           Chi sono: autorità, storia, cicatrici              → Analisi · sec.: Libro
└── /privacy-policy/
```

Gli URL di quiz, smontaggio, bonus, library, libro, francesco e privacy restano quelli di oggi: il libro stampato e le campagne ci puntano già. Il file `_redirects` porta i vecchi `landing-*` sulle nuove pagine `/problemi/*` mantenendo i parametri UTM.

### Perché le pagine per sintomo restano

Servono alle campagne: chi clicca su "commissioni Booking" deve trovare la sua frase nell'hero. Però diventano **corte e specifiche**: hero, i dieci segnali di quel sintomo, un ponte verso il metodo, l'offerta compatta e il form. Il racconto completo (garanzia, caso Silva, FAQ, tre strade) vive solo in `/analisi/`, una volta sola.

## Navigazione

- **Barra in alto:** Il metodo · Casi · Libro · Risorse gratis · Chi sono · [Richiedi lo smontaggio]
- **Ticker:** novità del libro, collegato a `/libro/`
- **Footer:** quattro colonne (Metodo, Risorse, Libro e Francesco, Contatti e note legali) con una frase-manifesto.
- **CTA fissa su mobile:** solo sulle pagine con form (analisi, sintomi, smontaggio).

## Tono di voce (vincolante)

Vedi [TONO.md](TONO.md), e prima di tutto gli aggiornamenti del 7 e 9 ottobre 2026 in cima: si dà del "tu", frasi corte ed esempi concreti, il dato prima dell'aggettivo, niente provocazioni, niente lineette lunghe.

## Fatti canonici (usare solo questi)

| Tema | Versione canonica | In conflitto con |
|---|---|---|
| Esperienza | 20 anni tra ospitalità e viaggi | — |
| TUI | Da stagista a responsabile marketing, TUI.it da 0 a 30 milioni | — |
| Ata Hotels | Responsabile marketing, gruppo di 20 hotel | "responsabile digital" (home) |
| Web agency | Direttore di una web agency verticale sugli hotel | — |
| Ristorazione | Yume Ramen: 5 locali, da 0 a 2,5 M€, inventato da lui. Enzu Asian Food: altri 5 locali, ghost kitchen lanciata nel 2020 | "due catene portate alla vendita" (vecchia landing `analisi-gratuita.html`) |
| Hotel seguiti | "Decine di hotel" | "142 hotel seguiti" (landing-booking) |
| Silva Splendid | 118 camere, SPA da 1.600 m² (la più grande del Lazio). Posizionamento: **L'Hotel Benessere di Fiuggi**. Fatturato da 3,5 a oltre 7 M€ in cinque anni, insieme alla ristrutturazione. Tariffa media circa ×2. Recensioni Booking da 8,6 a 9 | "Deep Reset Destination" (landing-booking) |
| Veridia | The nature resort of Chia. Vendite dirette sopra il 60%. Nessun prima/dopo di fatturato | — |
| Clienti attuali | Veridia Resort (Chia), Silva Splendid (Fiuggi), Tocq Hotel (Milano), Radisson Blu Bergamo ChorusLife | — |
| Palco | Hospitality Day 2026. Anche Hospitality a Riva del Garda, anni fa: si cita senza anno | — |
| Analisi | Dal 9 ottobre 2026 non esiste più un'analisi gratis. Analisi di posizionamento completa: €697 + IVA (dal 29 ottobre 2026), 6 documenti con i primi 90 giorni, consegna in 2 giorni dal questionario, garanzia «Se non ti convince, ti pago io»: rimborso totale + €500 entro 30 giorni dalla consegna. Si arriva dopo lo smontaggio, quando l'hotel decide; chi vuole saltarlo scrive a consulting@francescoastolfi.net. /hday/: €697 + IVA, 10 posti, entro il 31 ottobre 2026. Dettagli in TONO.md | "4 a settimana, entro 72 ore" (vecchia landing `analisi-gratuita.html`) |
| Lettura recensioni | In cinque lingue (italiano, inglese, russo, arabo, cinese), con il supporto dell'AI per le traduzioni: dirlo sempre così, mai come conoscenza diretta delle lingue | — |
| Smontaggio | Smontaggio della homepage: gratis, fatto a mano da Francesco, massimo 6 al mese, solo hotel e resort dalle 40 camere, lo ricevi in 3 giorni lavorativi, una pagina, nessuna call. La prima riga della homepage accanto a 2-3 concorrenti con il logo coperto, un verdetto (posizionato / sostituibile / invisibile), un indizio su dove sta il motivo. Niente frasi pronte né alternative. È l'unica richiesta del sito: modulo in homepage (`/#richiedi`), in /smontaggio/ e nelle pagine /problemi/ e /casi/ | — |
| Libro | 150 pagine, 10 figure, 6 passaggi, €19,90 su Amazon (https://www.amazon.it/dp/B0HL3Z4XL7/), anche Kindle, rimborso Amazon 14 giorni. Recensioni Amazon: 4, tutte da 5 stelle (al 27 novembre 2026; sul sito «5 su 5 su Amazon · 4 recensioni»). Bonus gratuiti: gli 8 strumenti. Dal 16 novembre 2026 il primo capitolo (Introduzione + cap. 1) si scarica gratis da /capitolo/ (lead magnet della campagna Meta) | — |
| Acquisto analisi | https://buy.stripe.com/aFa8wI5uaduM6LM3fr3AY00 | — |
| Dati legali | Francesco Astolfi, Via Cupa 5, 47923 Rimini (RN), P. IVA 04283940403, consulting@francescoastolfi.net | — |

## Cose da decidere (per Francesco)

1. (Risolto: la landing è stata unita alla homepage.) La landing `analisi-gratuita.html` (mappa del compset, "4 a settimana", consegna in 72 ore) prometteva un'offerta diversa. Dal 9 ottobre 2026 quell'offerta non esiste più: l'ingresso gratuito è lo smontaggio.
2. Il gradino "affiancamento continuativo / fractional CMO" esiste nei fatti (Tocq, Radisson), ma nessuna pagina lo vende. In `/analisi/` compare solo come "dopo l'analisi, se serve", senza prezzo.
3. Le domande del quiz non erano leggibili dal sito pubblicato: sono state riscritte da zero e vanno validate.
4. I form non inviano ancora dati: vanno collegati al CRM o al servizio di email marketing.

## Registro di marcia dell'area clienti Moko
- Dal 4-12-2026 (B2) la lista sta nella Panoramica cifrata, sezione «Il mese» (`/clienti/moko/#questo-mese`; `/registro/` e `#checklist` rimandano lì). Tre elenchi, Da fare, Fatto e Non si fa, un mese alla volta con le frecce; nel mese in corso Da fare mostra in cima anche le voci dei mesi passati rimaste aperte. Logica in `assets/moko-area.js` (`registro()`), markup in genera.py (`questo_mese_html()`).
- Stati salvati invariati: `''`, `fatto`, `saltato` (in pagina «Non si fa»). Gli id delle voci sono posizionali (`m{mese}-o{n}`, `-p`, `-d`, `-c`), quindi cambiare l'ordine delle voci nel generatore sposta gli stati già segnati.
- La stessa lista è nell'app per telefono «Moko 2027» (vedi sotto), che salva sullo stesso store.
- Stato condiviso in Netlify Blobs (store `moko-registro`) tramite `netlify/functions/moko-registro.mjs` (`/api/moko-registro`). Accesso solo con l'intestazione `x-registro`, ricavata nel browser dalla chiave della password; nel repository c'è solo l'impronta (`netlify/lib/moko-registro-token.mjs`, riscritta da genera.py). Nessun testo del cliente nel repository: le voci arrivano dalla pagina cifrata.
- `netlify/functions/moko-registro-mensile.mjs`: il primo del mese alle 7 UTC manda il promemoria via Brevo (voci del mese e voci passate non chiuse). Gira solo sul deploy di produzione.
- Variabili: `MOKO_REGISTRO_TO` (destinataria), `MOKO_REGISTRO_CC` (copie, separate da virgola), più `BREVO_API_KEY` e `BREVO_SENDER_EMAIL` già usate dai moduli. Senza `MOKO_REGISTRO_TO` non parte niente.

## «Da decidere» dell'area clienti Moko (/clienti/moko/decidere/)

- Una lista corta (al massimo 25 righe) di idee da approvare e fatti da chiedere, scritta da genera.py nella pagina cifrata. Per le idee Sì, No o Cambia (con una nota); per i fatti una risposta scritta.
- Le risposte stanno in Netlify Blobs (store `moko-decisioni`, chiave `stato`, con le ultime 300 modifiche in `storia`) tramite `netlify/functions/moko-decisioni.mjs` (`/api/moko-decisioni`). Stesso accesso del registro (`x-registro`). Nel repository solo id delle righe e codice: i testi restano nella pagina cifrata.
- Le risposte non cambiano da sole lo stato delle approvazioni nel generatore: chi cura l'area le riporta a mano e rigenera.

## Raccolta idee dell'area clienti Moko (prima «swipe file»)
- Pagina cifrata `/clienti/moko/raccolta/` (il vecchio `/swipe/` rimanda lì; menu Idee, generata da `moko/sito/genera.py`, script `assets/moko-swipe.js`): si salva un link, un appunto o uno screenshot; Claude propone fino a tre idee, ognuna «da verificare» finché qualcuno non la tiene o la scarta.
- `netlify/functions/moko-swipe.mjs` (`/api/moko-swipe`): schede, stato delle idee, note, screenshot. `netlify/functions/moko-swipe-background.mjs`: legge il link e chiede le idee a Claude (`claude-opus-5-5`), fino a 15 minuti. Codice comune in `netlify/lib/moko-swipe.mjs` e `moko-swipe-idee.mjs`.
- Store Netlify Blobs `moko-swipe`: `voci/<id>` (scheda e decisioni), `risultati/<id>` (quello che scrive Claude), `img/<id>` (screenshot), `conta/<giorno>` (tetto di 40 schede al giorno).
- Accesso con lo stesso token del registro (`x-registro`). Il contesto del brand viaggia nella pagina cifrata e arriva alla funzione a ogni richiesta: nel repository non c'è testo del cliente.
- Lettura dei link: pagine web e YouTube (oEmbed). Instagram e TikTok con Apify, se c'è la variabile `APIFY_TOKEN`: attori `apify/instagram-scraper` (didascalia, copertina, numeri) e `clockworks/tiktok-scraper` (didascalia, copertina, numeri, sottotitoli di TikTok quando ci sono; niente trascrizione a pagamento), una corsa sincrona per scheda con tetto di 0,05 $. Costo indicativo: Instagram circa 0,0023 $ a post, TikTok circa 0,003 $ + 0,001 $ di avvio. Il video non si vede. Senza la variabile, o se Apify sbaglia (credito finito, chiave non valida, post privato), il link resta non letto e servono appunto o screenshot; gli altri social non si leggono mai.
- Salvare per dopo: con «Salva per dopo», o con un link social senza appunto né screenshot, la scheda nasce con `tentativo: 0` (stato «salvata», filtro «Da guardare»): niente Claude e niente posto nel tetto del giorno. Le idee partono con l'azione `riprova`, che accetta anche appunto e screenshot aggiunti sulla scheda; per un link social ne serve almeno uno.
- Variabili: `ANTHROPIC_API_KEY`, già usata da Tagliando e Idee; `APIFY_TOKEN` (facoltativa) per leggere Instagram e TikTok. La lista delle schede dice alla pagina quali social si leggono (`leggibili`).

## App per telefono «Moko 2027» dell'area clienti Moko (/clienti/moko/idee/)
- Pagina cifrata installabile sul telefono (prima «app delle idee»), script `assets/moko-idee.js` e `moko-idee.css`, generata da genera.py (`idee_shell()`, dati in `idee_payload()`). È il punto d'ingresso per chi segue il piano dall'hotel.
- Quattro schede: Il mese (la lista Da fare, Fatto, Non si fa, uguale alla Panoramica, su `/api/moko-registro`), Social (le idee per i post, come prima), Raccolta (apre la pagina `/clienti/moko/raccolta/` senza chiedere di nuovo la password, con la pillola «Torna all'app») e Decidere (la lista di `/api/moko-decisioni`).
- La chiave resta in `sessionStorage` (`mk-moko-key`), la stessa dell'area: le pagine dell'area aperte dall'app non chiedono la password. `mk-da-app` mostra la pillola di ritorno.
- Il nome di chi segna dal telefono arriva dai dati cifrati (`chi` nel payload), non dal file pubblico. In locale, senza funzioni, l'app va in modalità prova e salva in `localStorage` (`mk-idee-prova`, `-rg`, `-dd`).

## Una pagina per ogni idea a 5 stelle

`/marketing-ideas/<slug>/` nasce da `src/modelli/idea.html` e `src/dati/idee-pagine.json`; la costruisce `build.py` (testi e dati strutturati in `seo.py`).
Per aggiornarle: `python3 tools/aggiorna-idee.py && python3 build.py`. Un'idea nuova a 5 stelle riceve slug e titolo per Google dal titolo: si correggono a mano nel JSON prima di pubblicare, poi lo slug non si cambia più (se serve, redirect in `build.py`).
Il testo originale delle pubblicità non va in queste pagine.

## Marketing ideas: tipo di hotel e condivisione

Il menu «Che hotel hai?» usa le etichette `settore:` (elenco in `TIPI_HOTEL`, nella pagina). Una voce compare solo da 8 idee pubblicate in su (`MIN_TIPO`): «Lusso» è già previsto e si accende da solo quando le idee vengono etichettate.
Il bottone per condividere è `[data-condividi="url"]` in `site.js`: apre il menu di condivisione su telefono e tablet, copia il link su computer.
