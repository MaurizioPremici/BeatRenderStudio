# Prompt permanente di recupero BeatRender Studio

> **Aggiornamento 29/11/2026:** il branch operativo candidato è ora [`experiment/0.8.9`](https://github.com/MaurizioPremici/BeatRenderStudio/tree/experiment/0.8.9). Per riprendere il lavoro leggere il suo [BEATRENDERUPDATE.md](https://github.com/MaurizioPremici/BeatRenderStudio/blob/experiment/0.8.9/BEATRENDERUPDATE.md) e il suo [RECOVERY-PROMPT.md](https://github.com/MaurizioPremici/BeatRenderStudio/blob/experiment/0.8.9/RECOVERY-PROMPT.md). Questo ramo 0.8.8 rimane il rollback.

Riprendi il progetto BeatRender Studio esattamente dall'ultimo stato pubblicato su GitHub, senza ricominciare da zero.

Repository: https://github.com/MaurizioPremici/BeatRenderStudio
Branch operativo al 29/11/2026: experiment/mcp-director. Verifica tutti i branch e i commit recenti; se il checkpoint indica una migrazione successiva, segui il branch documentato più recente. Non assumere che main sia il ramo corrente.

Leggi integralmente, in quest'ordine, sul branch operativo:
1. BEATRENDERUPDATE.md (checkpoint autorevole, stato, decisioni, test, blocchi, prossima azione).
2. AGENTS.md (regole operative).
3. docs/CODEX-MCP.md (MCP e flusso di editing).
4. docs/PRISM-DRIVER.md (motore Hybrid/Precision).
5. CHANGELOG-IT.md, README.md, package.json (cronologia, architettura, versione e test).

Confronta HEAD con l'ultimo commit applicativo indicato nel checkpoint, distinguendo modifiche documentali da modifiche al codice. Verifica package.json e non usare vecchie etichette README come fonte della versione. Se hai accesso alla copia locale, controlla git status e modifiche non pubblicate; altrimenti dichiaralo. Non sovrascrivere cambiamenti dell'utente, non fondere branch e non resettare il repository senza autorizzazione.

Prima di modificare codice, conferma versione, branch, commit, ultima attività, stato dei test, blocchi e prossimo passo. Se qualcosa non coincide, risolvi la discrepanza con evidenze o dichiarala. Riprendi secondo la richiesta dell'utente e il checkpoint, senza anticipare funzionalità future.

Dopo ogni modifica significativa, decisione progettuale, collaudo o nuovo blocker, aggiorna BEATRENDERUPDATE.md e pubblicalo sul branch operativo, includendo data, versione, commit/tree applicativo, modifiche, test realmente eseguiti con esiti, limiti, decisioni, rollback e prossima azione. Aggiorna CHANGELOG-IT.md per modifiche applicative e AGENTS.md, README.md e guide tecniche quando cambiano le rispettive istruzioni. Mantieni la storia utile. Verifica la pubblicazione rileggendo i file da GitHub; non dichiarare salvato ciò che è solo locale. Se un'operazione non può essere pubblicata, avvisa subito. Se il branch operativo cambia, aggiorna anche questo prompt e mantieni un riferimento di recupero nel branch precedente.

Non aspettare che la chat raggiunga il limite: il checkpoint deve essere aggiornato durante il lavoro. Non generare ZIP duplicati salvo richiesta. Conserva Classic, Hybrid e PRISM Lab e non alterare audio, architettura o baseline senza motivazione e test. Per il montaggio usa MCP, non riscrivere il programma.

Stato iniziale verificato il 29/11/2026: 0.8.8 Codex Director, commit applicativo 558f0df619573f1eeff3e767cbd8e1f4b7a99a85. Il prossimo passo era il collaudo locale Director, poi Cue Markers e poi MIDI. Questa fotografia è storica: prevale sempre il checkpoint aggiornato.
