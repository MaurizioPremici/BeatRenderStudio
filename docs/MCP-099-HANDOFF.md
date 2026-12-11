# MCP Full Control: candidato 0.9.9-dev.5 (non rilasciato)

**Ramo:** experiment/0.9.9-mcp-full-control. **Baseline stabile:** 0.9.8, cf2f684d5a3cfe49a0228210988ef1b3a17d3e9b. Il package/app restano 0.9.8 durante la qualificazione; handshake server e get_state.mcpVersion sono 0.9.9-dev.5. Non usare il ramo stabile per sviluppare.

## Perimetro consegnato al collaudatore

81 strumenti dichiarati: 19 della baseline + 62 aggiunti. I primi 54 sono stati collaudati indipendentemente sul commit c971d13 con app Electron/macOS ARM64 reale, sostituendo soltanto le risposte di selezione file dove necessario (report docs/qa/MCP-099-c971d13-report.md). Quella evidenza non certifica il nuovo commit. La scelta positiva nei dialoghi reali rimane da verificare. Test fixture Director corretto in 0d87a24; nessuna asserzione rimossa. Non dichiarare risolti i sei fallimenti preesistenti di suite.

| Area | Strumenti nuovi o estesi |
|---|---|
| Classic visuale | get_visual_state, get_editor_schema, get/set_global_effects, get/set_color_grading, get/set_fx_lab, get/set_director, reset_visual_effects, get/set_editor_controls, set_spectrum_overlay |
| Audio e DJ | get/set_dj_mixer, get_transport, transport_action, set_audio_driver, analisi PRISM/Spectra |
| Timeline | edit_timeline e apply_montage; fade, resize_still, duplicate_clip, edit_effect, split_effect, duplicate_effect; insert/remove/trim/move/split/transition/visibility; Undo/Redo; select_timeline |
| Media e file | start_media_import, start_video_download, remove_media, start_project_operation, start_export, get_job/get_jobs/cancel_job, get_project_status; get_logo/start_logo_import/remove_logo |
| Preset/cue/drop | get_preset_library/get_preset/preset_action, edit_cues, get_drop_toolbox/set_drop_preset/drop_action |
| Performance | get_performance, set_performance_controls, performance_action, get_performance_take, prepare_performance_export; live patch visive ammesse durante REC, non driver/audio mix/media/FX Lab/Director; export replay autorizzato via start_export |
| FX Lab | set_fx_lab_solo, start_fx_lab_warmup, fx_lab_action, libreria quick/block e release |
| Workspace | get_workspace/set_workspace; dimensioni, tema Obsidian, pannelli, DJ console, cue collapse, tab, zoom, durata transizione, collapse traccia distinto da visibilità |
| Diagnostica | diagnose_project, diagnostics_start/stop/get_diagnostic_report, get_export_report; stato reale e metriche, non riscrittura codice |
| PRISM Lab separato | get_prism_lab/open_prism_lab/close_prism_lab, get_prism_state/get_prism_schema, edit_prism_stack, set_prism_controls, prism_action, preview_prism_frame, start_prism_import. Stack/parametri/modulazioni/history, preset/snapshot, Autopilot, media, playback/precision, A/B e recording. Mappature MIDI software validate. Revisione PRISM distinta dalla Classic. |

## Regole di sicurezza e semantica

- Usa esclusivamente strumenti tipizzati. Niente shell/eval/IPC generico, lettura indiscriminata di file, o modifica sorgente dal MCP Regista. Modalità sviluppatore Hermes usa ambiente BeatRenderDEV/Git/terminale separati.
- Input locali e destinazioni Classic restano selezionati tramite dialog nativi. Nessuna autorizzazione automatica di directory o accesso arbitrario al filesystem. Download con diritti confermati; non è una nuova sandbox di rete.
- Tutti i job lunghi restituiscono ID e devono essere interrogati fino a stato terminale. Non ripetere una scrittura dopo timeout. Non chiamare PASS un job queued/running/canceling.
- PRISM Lab usa il suo renderer sandboxed; il nuovo bridge ammette soltanto sei nomi pubblici e un import interno dal picker; verifica sender, main frame, request ID, limiti e timeout. Nessuna concessione di webcam/microfono/MIDI hardware.
- Il limite MCP di logo è 32 MiB; import PRISM via picker 256 MiB. File originali mai cancellati. La sostituzione audio segue il loader esistente, non promette rollback su decode failure. PRISM project JSON segue il formato nativo (relink media), non un archivio Classic.
- PRISM download di progetto/frame/take e recording: distinguere richiesta di download, blob realmente generato e file realmente salvato. Il report blob non verifica il file sul disco. MIDI software non significa hardware collegato. Curve RGB legacy non sono attive nel renderer Classic. Nessuna nuova composizione alpha/crossfade non prevista dall'app.
- Copertura operativa non equivale a parità integrale GUI: drag fisici, clipboard/destinazioni, dispositivi e permessi, tutte le combinazioni estetiche e stabilità lunga richiedono verifiche distinte.

## Gate Mac per Hermes

Usa un checkout DEV separato e profilo/socket dedicati. Registra hash del commit, versione Node/Electron, hardware, digest delle fixture; non toccare la stabile. Esegui `npm run test:director`, `npm run build:prism`, tutti i gruppi regressione già utilizzati e confronta con baseline. Non disattivare test. Conserva errori completi e output.
1. Verifica catalogo 81 nomi univoci e tutti i 54 percorsi precedenti, su app reale. Attendi PRISM ready dopo open. Completa le selezioni positive native import, Save As/Open/export e il cancel; se driver GUI non seleziona, coinvolgi l'utente nel dialogo reale, senza classificare timeout come bug app.
2. Prova i 27 nuovi tool nominali e le operazioni estese. Registra REC su fixture musicale, cambia effetti/colore durante REC, pad/snap cue, stop, paginazione take, replay, prepara export e verifica MP4 reale; respingi cambi audio/driver/timeline non permessi durante REC. Test clear/replacement guard, download take solo se autorizzato.
3. Prova Drop builtin/save/load/delete/insert/update, FX Lab quick/block/reset/release/Solo/warmup con shader realmente compilati, preview A/B, logo import/replace/remove e workspace readback. Test fade, still resize, duplicazione clip con FX, modifica/split/duplicazione FX e Undo/Redo, batch invalido atomico.
4. Avvia la finestra PRISM Lab reale dopo build TypeScript/Vite, attendi connected; verifica 29 shader dal catalogo reale, stack add/duplicate/move/enable/lock/param/binding/reset/undo/redo, revisioni stale, preset/snapshot, Autopilot e MIDI software. Importa immagine/video/audio/progetto via picker, confronta anteprime actual GPU, avvia/stop una breve registrazione e verifica blob e file salvato se disponibile; non chiamare file PASS da solo status generated. Stop prima di chiudere. Verifica che il Classic resti invariato. Esercita rifiuto nomi e sender non autorizzati nei test di bridge.
5. Concludi con report PASS/FAIL/BLOCKED/NOT TESTED per tool, percorso e requisito. Pubblica report su questo ramo in docs/qa. Non promuovere o installare la 0.9.9 stabile. Test preliminari di modelli/fixture sono distinti da Node/Electron/macOS reali. 

## Storico sviluppo (conservato)

# MCP Full Control: sviluppo 0.9.9 (non rilasciato)

Baseline applicativa: 0.9.8, cf2f684d5a3cfe49a0228210988ef1b3a17d3e9b. Branch dedicato experiment/0.9.9-mcp-full-control. Non toccare la stabile. Il server annuncia 0.9.9-dev.1; package/app restano 0.9.8 finché il candidato non è qualificato.

## Blocco 1
38 tool (19 precedenti + 19 nuovi): FX globali, colore, FX Lab, Director, neutralizzazione selettiva, controlli nativi audio/video, DJ, trasporto, diagnosi strutturale e report export. Tutti i setter richiedono revisione. Niente shell/eval nel MCP. Il codice del Director è stato isolato per non cancellare FX Lab. Nessuna riscrittura del motore.

Verifica pre-commit: 42 asserzioni eseguite nel runtime JavaScript di sviluppo, caricando i moduli originali e i nuovi validatori. Parsing sintattico dei file cambiati. NON è un test Electron/IPC/macOS. Test Node in tests/mcp-full-control.test.cjs; test protocollo aggiornato da 19 a 38 tool. Eseguire npm run test:director sul Mac e verificare GUI, lettura/scrittura reale, rifiuto revisione stale, neutralizzazione A/B, preservazione di audio, timeline e FX Lab, Director con effetto non oscurato da regioni. Il report Hermes della baseline segnala 32/38 gruppi verdi e 6 fallimenti preesistenti (preset-ui, media-bridge, transport, curves, gaps-groups, test:adaptive): non dichiarare suite verde, non disattivare test.

## Gate successivi
Importazioni, download con autorizzazione, operazioni lunghe con job asincroni, rimozione media, gestione progetto/preset/cue, diagnostica runtime, export controllato e matrice parità GUI. Nessun GO globale. Solo una copia DEV sul Mac, non due agenti che modificano gli stessi file in parallelo. Hermes può eseguire il collaudo dopo il pull del commit, senza modifiche al codice durante questa fase.

## Blocco 2 (dev.2, 54 tool)
Job locali e limitati per import foto/video/audio, download autorizzato, rimozione media bin, progetto open/save/save-as ed export reale con dialog nativo. Il job è avviato dopo la risposta MCP; status/get/cancel non richiedono chiamate bloccanti lunghe. Aggiunti cue edit atomico, preset library, cattura diagnostica con durata limitata e report paginato. Il MCP non accetta percorsi arbitrari: file locali e destinazione export restano selezionati dall'utente nei dialog; download usa il downloader preesistente, non una nuova sandbox di rete. Sostituzione musica usa il loader GUI e può resettare cue/analisi; su decode failure non promettere rollback. Cancellazione di una rimozione media non annulla un'operazione nativa già iniziata. Diagnostica è evidenza misurata, non correzione automatica del codice. Verificare su Mac ogni percorso, compresi annullamento dialog, download annullato, export con file verificato e casi negativi. Rimangono da inventariare Performance REC/replay, Drop, FX Lab Solo/warm-up, logo, controlli specifici di clip, workspace e PRISM Lab separato. Non dichiarare parità completa.

## Collaudo pre-Mac
Readback dei moduli del commit ae69b9987fdb23a8b71934c564c212554c1fbe19: 64 asserzioni eseguite nel runtime JavaScript (42 settings + 22 jobs/schema), catalogo 54 nomi univoci. Non sono test Node/Electron/GUI. Il successivo fix separa la validazione dell'intervallo export dalle patch estranee, corregge la revisione cue e evita la copia dell'intera cronologia cue nel calcolo della revisione. Aggiunto tests/mcp-editor-adapter.test.cjs per l'adapter reale con renderer simulato e iniezione errore UI. Eseguire i test di questo checkpoint su Mac, non usare una build precedente. Nessuna promozione della stabile.
