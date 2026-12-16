# Handoff · Corso «Il reparto marketing del tuo hotel, fatto con l'AI» — landing lista d'attesa

## Contesto
- **Cosa:** corso in webinar per titolari d'hotel tenuto da Francesco Astolfi (Hotel Positioning). **2 mezze giornate**, a una settimana di distanza, **febbraio 2027** (date da fissare).
- **Promessa:** spendere meno in agenzia e portare in casa una funzione strategica. Con **5 skill pronte per Claude o ChatGPT** l'hotel fa da solo: testi del sito/Booking/scheda Google, landing, newsletter/email, annunci Meta, Google Ads.
- **Fuori dal corso:** il posizionamento (venduto a parte), preventivi, traduzioni, recensioni e simili.
- **Prezzo:** ufficiale **599 € + IVA**, lancio **299 € + IVA** per chi è in lista. Max **30 hotel** per edizione. **−50 €** per chi ha il libro *Hotel Positioning*.
- **Garanzia:** soddisfatto o rimborsato. «Se alla fine della prima mattina pensi che il corso non faccia per te, scrivimi entro 48 ore e ti restituisco tutto. Senza domande.»
- **Conversione unica:** iscrizione alla lista d'attesa (nessun pagamento adesso). Traffico previsto: **annunci Meta a freddo**.
- **Validazione:** obiettivo 30 iscritti in lista in 14 giorni prima di fissare le date.

## File
| File | Cosa |
|---|---|
| `index.html` | Landing, file unico (~28 KB, CSS e JS inline, Poppins da Google Fonts) |
| Artifact claude.ai | https://claude.ai/artifact/9LykVD2jSYEkMYTb3g61w6 (slug `439336d5-7919-4f88-8a35-4df82f774839`) — versione di anteprima, privata |
| Doc del corso (Claude Docs) | https://claude.ai/artifact/WeS7ednna1CbkkeR5urmYd — programma e scheda dell'hotel. **Attenzione:** la tabella formati/prezzi lì dice ancora 390/290 e non cita la garanzia; la landing è la fonte giusta |

## Design system
- **Font:** Poppins (system-ui fallback).
- **Colori (`:root`):** `--navy #003146` · `--deep #001b27` · `--teal #00B2B2` · `--tealt #007a7a` · `--sun #F7C33F` (box garanzia) · `--mist #EEF7F7` · `--ink #1d2b33` · `--grey #5b6a72` · `--line #D9E3E6` · bianco.
- Header senza menu (solo logo + CTA), una sola azione nella pagina.

## Struttura della pagina (skill landing-hospitality, copy riscritto con neurocopy)
1. **Hero** — kicker «Corso in webinar per titolari d'hotel · febbraio 2027 · 30 posti». H1 «Due mattine per imparare a fare il marketing del tuo hotel *con l'AI.*». Sottotitolo con le 5 attività + «All'agenzia lasci solo quello che serve davvero». Scheda «Una settimana dopo il corso» con i tempi indicativi dei 5 lavori. Striscia di prove: Hotel Positioning; Veridia Resort, Silva Splendid, Radisson Blu Bergamo.
2. **Il paradosso** — H2 «Paghi un'agenzia per raccontare un hotel *che conosci meglio tu.*» + 3 card (Mercoledì/venerdì/lunedì fattura · «Oasi di relax» · ChatGPT senza istruzioni).
3. **Come funziona** — «Tu metti l'hotel. La skill mette il mestiere.» Principio in grassetto: «Un testo funziona quando chi conosce l'hotel incontra chi conosce il mestiere.» Scheda dell'hotel (mezz'ora prima del corso) + 5 card skill (copywriting, landing, email, Meta, Google Ads).
4. **Agenzia o in casa** — «Non devi licenziare l'agenzia. Devi smettere di pagarla per tutto.» Tabella di confronto.
5. **Chi tiene il corso** — Francesco Astolfi + 4 card clienti (Silva Splendid, Veridia, Radisson Blu Bergamo, Tocq).
6. **Per chi è / per chi non è.**
7. **Date e prezzo** — «Costa meno di un mese di agenzia. E le skill restano tue.» Quando / Dove («Online, in diretta. Registrazioni incluse») / prezzo barrato 599 → 299 / box garanzia giallo.
8. **FAQ** (`<details>`) — tra cui «Non sono pratico di tecnologia», «E se non fa per me?», «Claude o ChatGPT?», «Parliamo anche di posizionamento?».
9. **Lista d'attesa** (`#lista`) — form + reassurance, bottone «Tienimi un posto in lista».

## Form
- Campi: `nome`*, `hotel`*, `citta`*, `ruolo` (select: Titolare/Direttore/Responsabile marketing/Altro), `email`*, `tel` (facoltativo), `nota` («Cosa vorresti smettere di pagare fuori?»).
- JS: costante `BREVO_ACTION = ""`. Se valorizzata → `fetch` POST `no-cors` con `FormData`. Se vuota → apre `mailto:consulting@francescoastolfi.net` precompilato e mostra un messaggio «Quasi fatto».

## To-do
1. **Collegare il form a Brevo**: creare la lista «Lista corso AI», un form Brevo con gli stessi campi (attributi: NOME, HOTEL, CITTA, RUOLO, SMS facoltativo, NOTA) e mettere l'URL d'azione in `BREVO_ACTION`. In alternativa endpoint proprio (Netlify Forms / funzione serverless → API Brevo). Togliere il fallback mailto quando funziona. Fare un invio di prova.
2. **Email di conferma** automatica in Brevo dopo l'iscrizione (doppio opt-in se richiesto) e una sequenza breve fino all'apertura delle iscrizioni.
3. **Deploy** su dominio pubblico (Netlify o Lovable; account in memoria di Francesco), meta OG con immagine (screenshot dell'hero), favicon.
4. **Tracciamento**: Meta Pixel + evento `Lead` all'invio riuscito, GA4 con evento `generate_lead`, UTM salvate in campi nascosti del form.
5. **Prove reali**: inserire 2–3 risultati misurati di clienti (oggi la sezione usa solo nomi). Non inventare numeri.
6. **Consenso clienti**: confermare che Veridia, Silva Splendid, Radisson Blu Bergamo e Tocq accettano di essere nominati pubblicamente (Tocq, Radisson e Veridia sono gestiti da Fattore Italia).
7. **Da confermare con Francesco** (già scritti in pagina): date di febbraio 2027, sconto 50 € col libro, registrazioni incluse, finestra di rimborso 48 h dopo la prima mattina, tempi indicativi nella scheda «Una settimana dopo il corso».
8. **Allineare il Doc del corso** a 599/299 e alla garanzia.

## Lavoro sul prodotto (fuori dalla landing)
- Le 5 skill vanno preparate in versione «per l'albergatore», sia per **Claude** (skill) sia per **ChatGPT** (GPT personalizzati / istruzioni di progetto).
- La skill **Google Ads** non esiste ancora: da scrivere.
- Modello di **scheda dell'hotel** da compilare prima del corso.

## Regole di copy
- Niente aggettivi vuoti («oasi di relax», «esclusivo»); fatti concreti.
- Il posizionamento resta fuori dal corso: in pagina compare solo nella FAQ come servizio separato.
- Non reintrodurre le card con i dati dell'indagine AI (127 su 318, «2,5–3 volte», 75%): Francesco le ha tolte, il corso parla di risparmio sull'agenzia.
- Non inventare testimonianze o risultati.
