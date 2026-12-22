# Handoff · Corso «Il reparto marketing del tuo hotel, fatto con l'AI»

Aggiornato al 17 dicembre 2026. Sostituisce la versione del 16 dicembre (quella dell'artifact).

> **17 dicembre, tarda sera.** La pagina `/corso-ai/` è stata rifatta e pubblicata di nuovo: impostazione del 16 dicembre, parole semplici, modulo con la sola email in apertura, mail di Pasqua e annuncio in vista. Da sistemare: sul telefono il banner dei cookie copre il modulo in apertura.
>
> **17 dicembre, sera. ONLINE** dalle 18:55 la nuova pagina di pre-lancio (approvata), con `/corso-ai/scheda/`, la nuova `/corso-ai/grazie/` e la nuova `corsoMail()`. Online anche la privacy policy aggiornata. Manca la lista Brevo del corso (`BREVO_LIST_CORSO` su Netlify): finché non c'è, gli iscritti si salvano senza lista dedicata. Prossime modifiche online solo su «pubblica». Date: iscrizioni dal 21 gennaio, corso il 17 e 24 febbraio 2027. In aula si usa solo Claude. Dove il testo qui sotto dice altro, vale questa nota. Dettagli tecnici in `site/MODULI.md`.

## In una riga
Corso in webinar di Francesco Astolfi per titolari e responsabili marketing di hotel e catene: in due mattine installano cinque assistenti AI (per Claude o ChatGPT) e portano in casa i lavori di marketing di tutti i giorni. Oggi è in fase di **validazione**: c'è solo la lista d'attesa, nessun pagamento.

## L'offerta (fonte unica: la landing)
| Voce | Valore |
|---|---|
| Formato | 2 mattine in webinar, a una settimana di distanza, **febbraio 2027** (date da fissare). In pagina: «tre ore e mezza» ciascuna |
| Posti | Massimo **30 hotel** per edizione |
| Prezzo | **599 € + IVA**. Prezzo di lancio **299 € + IVA** solo per chi è in lista |
| Sconto libro | **50 €** in meno per chi ha *Hotel Positioning* |
| Garanzia | Soddisfatto o rimborsato: entro **48 ore** dalla fine della prima mattina, rimborso totale, senza domande |
| Incluso | Registrazioni; un'ora di domande in diretta a 30 giorni; i 5 assistenti installati; la scheda dell'hotel; una guida di una pagina per assistente; i primi lavori fatti sul proprio hotel (home e Booking, una landing, una newsletter, una campagna Meta e una Google) |
| Strumenti | Claude Pro o ChatGPT Plus, circa 20 € al mese (a carico del partecipante) |
| I 5 assistenti | Copywriting (home, Booking, scheda Google) · Landing page · Email/newsletter (scheda Principale di Gmail) · Annunci Meta · Google Ads |
| Fuori dal corso | Posizionamento (venduto a parte), preventivi, traduzioni, recensioni |

## Pagine e file
| Cosa | Dove |
|---|---|
| Landing (online) | hotelpositioning.com/corso-ai/ · sorgente `site/src/pages/corso-ai/index.html` (noindex, fuori dal menu) |
| Pagina di conferma | `/corso-ai/grazie/` · `site/src/pages/corso-ai/grazie/index.html` |
| Contatore posti | `site/netlify/functions/corso-posti.mjs` |
| Invio moduli e mail di conferma | `site/netlify/functions/invio.mjs`, `site/netlify/lib/brevo.mjs` (`FORMS.corso`, `FORMS['corso-dettagli']`, `corsoMail()`) |
| Pop-up d'uscita | `EXIT['/corso-ai/']` in `site/src/assets/site.js` |
| Documentazione moduli | `site/MODULI.md`, sezione «Corso AI» |
| Bozza annunci Meta | `materiali/corso-ai/ads-bozza.md` (3 statici + 1 ironico, non caricati) |
| Foto | `site/src/assets/img/francesco-ritratto.webp` (ritratto B/N dell'hero) |
| Doc del corso (Claude Docs) | https://claude.ai/artifact/WeS7ednna1CbkkeR5urmYd · **non allineato**: dice ancora 390/290 e non ha la garanzia |
| Vecchia anteprima | artifact https://claude.ai/artifact/9LykVD2jSYEkMYTb3g61w6 · superata dalla landing sul sito |

## Come funziona la raccolta contatti
1. **Form `corso`** nella landing: nome, email, hotel (tre campi). Netlify Forms + funzione `invio` → lista Brevo `BREVO_LIST_CORSO` + mail di conferma.
2. Dopo l'invio si va a `/corso-ai/grazie/`: parte l'evento **`Lead`** (Pixel + Conversions API, stesso id).
3. Sulla pagina di grazie, **form `corso-dettagli`** facoltativo: città, ruolo (Titolare / Direttore / Responsabile marketing / Altro), nota, telefono. Ha `data-nolead`, quindi niente secondo `Lead`.
4. **Pop-up d'uscita**: stesso form `corso` con la sola email (`data-pos="popup"`). Si forza con `?exit=1`, si ripresenta dopo 3 giorni.
5. **Contatore**: «Già N hotel in lista per 30 posti», visibile solo da 5 iscritti in su.

## Struttura della landing (versione pubblicata il 17 dicembre)
1. **Hero**: «Due mattine per imparare a fare il marketing del tuo hotel con l'AI.» Ritratto, card «Una settimana dopo il corso» con tempi indicativi, prezzo di lancio in nota.
2. **Fascia prove**: autore di Hotel Positioning · Hospitality Day 2026 · «Clienti: Veridia Resort, Silva Splendid, Radisson Blu Bergamo».
3. **Il paradosso**: «Paghi un'agenzia per raccontare un hotel che conosci meglio tu.» 4 card (Mercoledì / Zero notti / «Oasi di relax» / ChatGPT).
4. **Adesso o dopo** (fondo scuro): chi inizia a febbraio e chi aspetta.
5. **Come funziona**: «Tu sai cosa vendere. L'assistente sa come si vende.» Scheda + assistenti = risultato, esempio prima/dopo su un hotel inventato, programma delle due mattine.
6. **Agenzia o in casa**: «Non devi licenziare l'agenzia. Devi smettere di pagarla per tutto.» Tabella a 9 righe.
7. **Chi tiene il corso**: Francesco, libro (50 € di sconto), 4 card clienti.
8. **Per chi è / non è**.
9. **Date e prezzo** (fondo scuro): «Costa un quarto della mensilità della tua agenzia. E gli assistenti restano tuoi.» Calcolatore agenzia, logistica, tre passi Adesso / Poi / Infine, box prezzo con barra posti, garanzia con icona, «Cosa porti a casa».
10. **FAQ** (9 domande, l'unico punto dove si nomina il posizionamento).
11. **Form lista d'attesa** e pop-up d'uscita.

## Decisioni prese (non rimetterle in discussione)
- Target: **titolari e responsabili marketing di hotel e catene**. Agenzie e freelance non ora: eventuale pagina separata `/corso-ai/agenzie/` più avanti.
- «Assistenti AI», non «skill» (la parola «skill» compare solo nella FAQ su Claude).
- Niente parola «mestiere».
- Calcolatore, versione A: «X € all'anno alla tua agenzia.» / «Il corso: 299 €. Una volta.»
- Revisione Copy Chief (Operator Stack) applicata il 17 dicembre: «Clienti:» al posto di «Lavori per», posizionamento tolto da tabella e lista, niente trattini lunghi, assistenti che «propongono» (decide l'albergatore).

## Regole di copy
- Tu, italiano nativo, niente trattini lunghi.
- Niente aggettivi vuoti («oasi di relax» si usa solo come esempio da evitare).
- Il posizionamento compare solo nella FAQ.
- Non reintrodurre le card con i dati dell'indagine AI (127 su 318, «2,5–3 volte», 75%).
- Non inventare testimonianze, risultati o numeri. L'esempio prima/dopo resta etichettato come hotel inventato.
- Pubblicazione: lavoro sul branch di sviluppo, su `main` solo quando Francesco scrive «pubblica» (ogni deploy costa 15 crediti Netlify). I file in `materiali/` non generano deploy.

## Da fare

### Bloccanti, a carico di Francesco
1. **Lista Brevo**: creare «Lista corso AI» nell'account consulting@francescoastolfi.net, mettere il suo numero in `BREVO_LIST_CORSO` su Netlify e rifare il deploy. Finché manca, i contatti arrivano solo su Netlify Forms e il contatore resta nascosto. (Il connettore Brevo di questa sessione puntava all'account sbagliato, Silva Splendid.)
2. **Metodo di pagamento** per quando si aprono le iscrizioni: oggi non esiste.
3. **Date** delle due mattine di febbraio.
4. **Consenso dei clienti** nominati (Veridia, Silva Splendid, Radisson Blu Bergamo, Tocq). Tocq, Radisson e Veridia passano da Fattore Italia.

### Fatti da confermare (sono già in pagina o negli annunci)
- Mattine «da tre ore e mezza»; «un'ora di domande in diretta a 30 giorni»; registrazioni incluse; «una guida di una pagina» per assistente.
- I tempi indicativi della card «Una settimana dopo il corso».
- «La newsletter arriva in Principale»: l'assistente email deve davvero controllarla così.
- «Costa un quarto della mensilità della tua agenzia»: vale per agenzie da circa 1.200 € al mese in su.
- Prezzi per le catene (più strutture, più posti?).
- Bio: «hotel e ristoranti indipendenti» ora che il target include le catene.

### Lancio (piano in 4 fasi)
1. **Validazione**, 14 giorni dal 7 gennaio: annunci Meta a freddo verso la lista. Serve una lista di circa 100–150 iscritti per riempire 30 posti, non 30 iscritti.
2. **Annunci**: rivedere `ads-bozza.md`, preparare le immagini (feed 1080×1350 e storie 1080×1920), caricarli su Meta **in pausa**. Pixel e Conversions API sono già pronti (evento `Lead` sulla pagina di grazie).
3. **Sequenza email** in Brevo da scrivere: dall'iscrizione fino all'apertura delle iscrizioni (date, poi prezzo di lancio, poi apertura a 599 €).
4. **Apertura**: prima a chi è in lista, poi a tutti a 599 €.
- Idea da valutare: una prima edizione in presenza in Romagna.

### Prodotto (fuori dalla landing)
- Preparare i 5 assistenti in versione «per l'albergatore», per Claude e come GPT personalizzati per ChatGPT.
- L'assistente **Google Ads** non esiste ancora: va scritto.
- Modello di **scheda dell'hotel** da compilare prima del corso.
- Guida di una pagina per ogni assistente.
- Allineare il Doc del corso a 599/299 e alla garanzia.

### Idee aperte (proposte, non decise)
- Aggiungere «Agenzia o freelance» al campo ruolo della pagina di grazie, per misurare quante agenzie arrivano.
- Spostare «Cosa porti a casa» più in alto nella landing.
- In «Come funziona» lo stesso concetto torna tre volte (titolo, terza card, frase finale): valutare se accorciare.

## Contesto di mercato (per le decisioni)
- Circa 32.900 alberghi in Italia (ISTAT 2024), di cui 3.000–5.000 raggiungibili in modo realistico. Gli hotel pronti a imparare sono una minoranza (stima 500–1.000), che basta per 30 posti.
- Agenzie e freelance che lavorano per hotel: nessun censimento, stima 1.000–3.000. Si parte dagli hotel per non disperdere il messaggio.
