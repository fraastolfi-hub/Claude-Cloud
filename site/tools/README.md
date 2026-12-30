# Generatori

- `library/`: la pagina /library/ nasce dai dati.
  Le parole stanno in `testi.py` (idee, argomenti, racconti degli hotel), gli abbinamenti in `data.json`,
  i siti e le idee vicine in `extra.json`. Dalla cartella `site/`: `python3 -B tools/library/gen.py`.
  Le icone (Lucide, licenza ISC) sono in `icone.json`: una per argomento e una per scheda, stesso codice della scheda. I colori per argomento sono in `template.html`.
  La pagina mostra un argomento alla volta; la ricerca e «Solo con hotel italiani» guardano in tutte le 88 schede.
  Le miniature sono schermate delle home page (29-12-2026) in `src/assets/library/`: per toglierne una basta cancellare il file e rigenerare.
  La versione inglese (`en/`) ha ancora la struttura di prima.
- `problemi/`: le sei pagine /problemi/*. Il modello comune è in `common.py`, i contenuti
  di ogni pagina in `p_<slug>.py`. `python3 build_all.py` riscrive tutte e sei le pagine.

Dopo aver rigenerato, lancia `python3 build.py` dalla cartella `site/`.
- `library/en/`: la versione inglese di /en/library/. `python3 gen_en.py . ../../../src/pages/en/library/index.html` (dalla cartella `library/en/`) unisce `template_en.html` e `data_en.json`. Se cambia `data.json` italiano, va aggiornato a mano anche `data_en.json`.
