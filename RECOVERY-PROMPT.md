## Recupero corrente 0.9.8 software-only

Ramo experiment/0.9.1-spectra, leggi BEATRENDERUPDATE.md, AGENTS.md, docs/EXPORT-098.md e docs/PROJECT-FORMAT.md. Consegnato archivio sorgente per uso privato su richiesta utente, senza nuovo motore hardware. Non dichiarare speedup M1 verificato. 0.9.7 rollback. Se un nuovo report arriva, analizzarlo senza richiedere obbligatoriamente Codex o Metal. Sezione candidata sotto è storica.

---

## Recupero 0.9.8 candidato NON CONSEGNATO

Il branch di sviluppo è experiment/0.9.8-validation, separato da experiment/0.9.1-spectra (0.9.7). Leggi checkpoint e docs/EXPORT-098.md, docs/PROJECT-FORMAT.md. Non generare ZIP fino al gate Mac, verificare reale margine di ottimizzazione senza abbassare qualità. Non confondere preflight sintetico o test Node/Linux con Apple VideoToolbox. Stato del bug workspace e migrazione skin nel checkpoint.

---

## Recupero corrente 0.9.7

Ramo experiment/0.9.1-spectra. Leggi BEATRENDERUPDATE.md, docs/PROJECT-FORMAT.md e docs/EXPORT-097.md. Il file .beatrender deve rimanere leggibile indipendentemente dalla versione applicativa che lo ha creato, mediante schema stabile/lettori/migrazioni; non ignorare dati sconosciuti. Collaudo privato Mac Save/Open e benchmark unico ancora da eseguire. Non promuovere a release definitiva.

---

## Recupero 0.9.6

Ramo experiment/0.9.1-spectra. Leggi BEATRENDERUPDATE.md e docs/EXPORT-096.md. Turbo ritirato; singolo exporter MP4 automatico. Benchmark M1 0.9.5 nel checkpoint; nuovo benchmark da acquisire.

---

## Recupero corrente 0.9.5

Ramo experiment/0.9.1-spectra; leggi BEATRENDERUPDATE.md e docs/EXPORT-095.md prima dello sviluppo. Default Auto; Turbo sperimentale; misurare report Mac e preservare rollback 0.9.4. Le sezioni storiche non prevalgono.

---

## Recupero corrente 0.9.4

Riprendi sul ramo experiment/0.9.1-spectra. Leggi BEATRENDERUPDATE.md, docs/EXPORT-094.md e, per la regia, docs/CODEX-SPECTRA-DIRECTOR.md. Non confondere benchmark Linux o simulazioni IPC con test Mac. Versioni sottostanti storiche.

---

## Recupero corrente 0.9.3

Leggi BEATRENDERUPDATE.md e docs/SPECTRUM-VISUALIZER.md sul branch experiment/0.9.1-spectra. Per regia usa docs/CODEX-SPECTRA-DIRECTOR.md. Versioni precedenti sono storico.

---

# Regia musicale Spectra — istruzione prioritaria

Per preset, regia, stress test artistico o montaggio sul progetto aperto leggi integralmente [docs/CODEX-SPECTRA-DIRECTOR.md](docs/CODEX-SPECTRA-DIRECTOR.md). Usa Spectra, media reali, MCP e verifica frame; non riscrivere il programma. La versione e i comandi correnti prevalgono su sezioni storiche. Sviluppo separato segue BEATRENDERUPDATE.md.

---

## Current recovery — 0.9.2

Resume [experiment/0.9.1-spectra](https://github.com/MaurizioPremici/BeatRenderStudio/tree/experiment/0.9.1-spectra). Read BEATRENDERUPDATE.md, docs/HOTFIX-092.md, actual source and regression tests; preserve rollback experiment/0.9.0. Latest state supersedes older embedded instructions.

---

# Prompt permanente di recupero BeatRender Studio

Riprendi il progetto BeatRender Studio esattamente dall'ultimo stato pubblicato su GitHub, senza ricominciare da zero.

Repository: https://github.com/MaurizioPremici/BeatRenderStudio
Branch operativo al 29/11/2026: experiment/0.9.0 (candidato Adaptive FX; rollback experiment/0.8.9). Verifica tutti i branch e i commit recenti; se il checkpoint indica una migrazione successiva, segui il branch documentato più recente. Non assumere che main sia il ramo corrente.

Leggi integralmente, in quest'ordine, sul branch operativo:
1. BEATRENDERUPDATE.md (checkpoint autorevole, stato, decisioni, test, blocchi, prossima azione).
2. AGENTS.md (regole operative).
3. docs/CODEX-MCP.md (MCP e flusso di editing).
4. docs/PRISM-DRIVER.md (motore Hybrid/Precision).
5. docs/DJ-MIXER.md e docs/DIAGNOSTICS.md (console audio, adapter hardware, test JSON, limiti).
6. docs/ADAPTIVE-FX.md e docs/presets/09_Adaptive_Cinema.json (regia automatica, cue temporali, keyframe, limiti).
7. CHANGELOG-IT.md, README.md, package.json (cronologia, architettura, versione e test).

Confronta HEAD con l'ultimo commit applicativo indicato nel checkpoint, distinguendo modifiche documentali da modifiche al codice. Verifica package.json e non usare vecchie etichette README come fonte della versione. Se hai accesso alla copia locale, controlla git status e modifiche non pubblicate; altrimenti dichiaralo. Non sovrascrivere cambiamenti dell'utente, non fondere branch e non resettare il repository senza autorizzazione.

Prima di modificare codice, conferma versione, branch, commit, ultima attività, stato dei test, blocchi e prossimo passo. Se qualcosa non coincide, risolvi la discrepanza con evidenze o dichiarala. Riprendi secondo la richiesta dell'utente e il checkpoint, senza anticipare funzionalità future.

Dopo ogni modifica significativa, decisione progettuale, collaudo o nuovo blocker, aggiorna BEATRENDERUPDATE.md e pubblicalo sul branch operativo, includendo data, versione, commit/tree applicativo, modifiche, test realmente eseguiti con esiti, limiti, decisioni, rollback e prossima azione. Aggiorna CHANGELOG-IT.md per modifiche applicative e AGENTS.md, README.md e guide tecniche quando cambiano le rispettive istruzioni. Mantieni la storia utile. Verifica la pubblicazione rileggendo i file da GitHub; non dichiarare salvato ciò che è solo locale. Se un'operazione non può essere pubblicata, avvisa subito. Se il branch operativo cambia, aggiorna anche questo prompt e mantieni un riferimento di recupero nel branch precedente.

Non aspettare che la chat raggiunga il limite: il checkpoint deve essere aggiornato durante il lavoro. Non generare ZIP duplicati salvo richiesta. Conserva Classic, Hybrid e PRISM Lab e non alterare audio, architettura o baseline senza motivazione e test. Per il montaggio usa MCP, non riscrivere il programma.

Stato verificato il 29/11/2026: 0.8.9 candidato, commit applicativo f758aa80be7a2ce87961d80764421573d9e7515a. Il prossimo passo è il collaudo integrato di Cue Markers, reset, Diagnostic Lab e DJ Mixer, senza MCP. Il MIDI hardware è predisposto, non collaudato. Questa fotografia è storica: prevale sempre il checkpoint aggiornato.
