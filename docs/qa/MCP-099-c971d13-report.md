# Collaudo indipendente MCP 0.9.9-dev.2 — macOS ARM64

**Data:** 11 dicembre 2026. **Sorgente testato:** `c971d13bd7ed078532d35d6222a86d1e6d22fa19` (`experiment/0.9.9-mcp-full-control`). **Baseline per regressioni:** `cf2f684d5a3cfe49a0228210988ef1b3a17d3e9b` (0.9.8). Electron 40.10.6, Node 26.7.0, npm 11.19.0, macOS 15.3.1 ARM64 e FFmpeg 9.0.2. Il pacchetto e l’editor indicano 0.9.8; l’handshake del server indica 0.9.9-dev.2.

## Esito e perimetro

- **54/54 PASS funzionali** su Electron reale: client JSON-RPC STDIO indipendente → processo `mcp/server.cjs` reale → socket Unix di DEV → IPC Electron → renderer/editor reale. Il catalogo contiene esattamente 54 nomi univoci, tutti invocati. Le chiamate/risposte sono state controllate con asserzioni e riletture; non si è contato il solo handshake. Trace: **320 chiamate**, incluse sonde e rifiuti attesi.
- **Tre percorsi hanno un limite di collaudo UI:** import media, gestione progetto ed export. Il runner deterministico sostituisce solo la restituzione del file scelto (o dell’annullamento) al confine `dialog.show*Dialog`: nessun mock di IPC, loader/decoder, archivio, encoder, output o report. Nella prova separata col pannello macOS vero l’annullamento di apertura immagini ha prodotto un job `canceled`; il dialogo seguente è apparso, ma l’automazione non ha completato la selezione. Save/Open ed export con scelta nativa restano **non verificati**. Non classificare il timeout del driver GUI come difetto applicativo.
- **Nessuna promozione della stabile.** I 249 blob tracciati dell’installazione stabile coincidono con la baseline locale di distribuzione 0.9.8. Il collaudo usa HOME, userData, sessionData e socket separati e risorse sintetiche o MDN CC0. Le fixture in ingresso hanno mantenuto lo SHA-256. Nessun sorgente applicativo modificato.

## PASS/FAIL per strumento

`PASS*` = PASS funzionale su app reale con sola scelta del file sostituita. I dettagli misurati sono nel [JSON](MCP-099-c971d13-evidence.json).

| # | Strumento | Esito | Verifica |
|--:|---|---|---|
| 1 | `get_state` | PASS | `{"appVersion": "0.9.8", "empty": true}` |
| 2 | `get_effects` | PASS | `{"effects": 36, "bands": ["bass", "sub", "beat", "mid", "high"]}` |
| 3 | `analyze_music` | PASS | `{"attacks": 13, "windows": 2, "duration": 7.999977324263039}` |
| 4 | `spectra_extract` | PASS | `{"status": "ready", "sourceDuration": 7.999977324263039, "summary": {"attackCount": 16, "frames": 400}}` |
| 5 | `spectra_get_map` | PASS | `{"view": "frames", "nextCursor": 3, "page2": 6}` |
| 6 | `spectra_cancel` | PASS | `{"started": "analyzing", "stopped": "canceled", "restart": "ready"}` |
| 7 | `spectra_director_schema` | PASS | `{"schema": 1, "effects": 36}` |
| 8 | `spectra_apply_director` | PASS | `{"cues": 1, "before": "57f2a7f7e59b0d5ceb117df984fe445f46dc6c14f955959aedec76dc3080e3cb", "after": "6595e79467f5274ac13b296bf11ae16b6f265975d6e81a82e16ffbd7d4704f27", "fxLabPreserved": true}` |
| 9 | `set_spectrum_overlay` | PASS | `{"style": "dots", "enabled": true}` |
| 10 | `inspect_media` | PASS | `{"photo": {"sha256": "3f67bbaa6a69a083248416ff53d6d5e4102d1e8ad64b5eef08e2a966112cf64c", "bytes": 7201, "width": 384, "height": 216}, "video": {"sha256": "baeb0105ab617f22f4e3e7d373e1ef69fb7aea94b93a9d2fafff0329c841e145", "bytes": 7462, "width": 320, "height": 180}, "invalidTimestampRejected": true}` |
| 11 | `plan_montage` | PASS | `{"proposedClips": 3, "unchanged": true}` |
| 12 | `apply_montage` | PASS | `{"clips": 2, "overlapRejected": true}` |
| 13 | `edit_timeline` | PASS | `{"effects": 1, "batchRollbackVerified": true}` |
| 14 | `set_audio_driver` | PASS | `{"drivers": ["classic", "hybrid", "prism"]}` |
| 15 | `seek` | PASS | `{"cursor": 0.6, "paused": true}` |
| 16 | `preview_frame` | PASS | `{"sha256": "69fb8f47e5051cf22033aa3191dbd3a2750994b3167f1f7b5e6f2216e323ad07", "bytes": 16894, "width": 640, "height": 360}` |
| 17 | `undo` | PASS | `{"effects": 0, "clips": 2}` |
| 18 | `redo` | PASS | `{"effects": 1}` |
| 19 | `open_export` | PASS | `{"opened": true, "ready": true, "noWrite": true}` |
| 20 | `get_visual_state` | PASS | `{"colors": 9, "effects": 36, "fxLab": true, "overlay": true}` |
| 21 | `get_editor_schema` | PASS | `{"effects": 36, "neutralBrightness": 100, "resetScopes": ["global_effects", "color_grading", "fx_lab", "director", "spectrum_overlay", "soft_vignette", "circular_visualizer"]}` |
| 22 | `get_global_effects` | PASS | `{"effects": 36, "includesDisabled": true}` |
| 23 | `set_global_effects` | PASS | `{"vignette": {"on": true, "value": 38, "mode": "constant", "band": "bass"}, "staleRejected": true}` |
| 24 | `get_color_grading` | PASS | `{"controls": 9}` |
| 25 | `set_color_grading` | PASS | `{"brightness": 132, "green": 107}` |
| 26 | `get_fx_lab` | PASS | `{"enabled": true, "solo": false}` |
| 27 | `set_fx_lab` | PASS | `{"effect": "prismaticRefraction", "amount": 26, "enabled": true}` |
| 28 | `get_director` | PASS | `{"initialDirector": null}` |
| 29 | `set_director` | PASS | `{"before": "d220b28206b30d4e93cbea53700d48b63035b2e8a9a429300e220a7e491f1721", "after": "57f2a7f7e59b0d5ceb117df984fe445f46dc6c14f955959aedec76dc3080e3cb", "fxLabPreserved": true, "requiresReplace": true}` |
| 30 | `reset_visual_effects` | PASS | `{"before": {"sha256": "dcd28a63ca77f17f27fd8a6fea058a48b1b0e56ee665ce6497ef960568929a6f", "bytes": 21709, "width": 640, "height": 360}, "after": {"sha256": "cef54f5572c818a281adfea5114ace27dbc1b52e010a9560407dbd279321d4a4", "bytes": 15158, "width": 640, "height": 360}, "source": {"sha256": "3f67bbaa6a69a083248416ff53d6d5e4102d1e8ad64b5eef08e2a966112cf64c", "bytes": 7201, "width": 384, "height": 216}, "retainedTimelineRegions": 1, "audioFramingResolutionUnchanged": true}` |
| 31 | `get_editor_controls` | PASS | `{"controls": 44, "framing": "cover"}` |
| 32 | `set_editor_controls` | PASS | `{"softVignette": 37, "circular": true, "sensitivity": 124}` |
| 33 | `get_dj_mixer` | PASS | `{"enabled": false, "ready": false}` |
| 34 | `set_dj_mixer` | PASS | `{"requested": {"enabled": true, "low": 3, "fader": 87}, "effective": 3, "ready": true, "adapterError": null}` |
| 35 | `get_transport` | PASS | `{"duration": 8, "playing": false, "monitorVolume": 1}` |
| 36 | `transport_action` | PASS | `{"actions": 12, "cursor": 0.751606, "playing": false, "loop": false}` |
| 37 | `diagnose_project` | PASS | `{"coverage": {"duration": 8, "gapCount": 1, "gaps": [[4, 8]], "coveredSeconds": 4}, "codes": ["VISIBLE_TIMELINE_GAPS"], "ffmpeg": true}` |
| 38 | `get_export_report` | PASS | `{"status": "done", "codec": "mp4", "frames": null, "verification": {"frames": 30, "width": 1920, "height": 1080, "fps": 30, "duration": 1, "videoStart": 0, "audioStart": 0, "audioDuration": 1, "bytes": 108100}}` |
| 39 | `start_media_import` | PASS* | `{"images": 2, "videos": 1, "audioSeconds": 8, "fileDialog": "fixture seam", "cancel": "canceled", "replaceGuard": "Replacing imported music requires explicit replaceAudio=true"}` Annullamento reale verificato; selezione positiva non completata (timeout dell’automazione). |
| 40 | `start_video_download` | PASS | `{"fixture": "MDN CC0 flower.mp4", "duration": 5.005, "imported": true}` |
| 41 | `remove_media` | PASS | `{"usedGuard": "Asset is used in timeline; removeClips=true requires explicit authorization", "removedClips": 0, "sourceHash": "36c15486b63cc7430dc4bdc083d08013894e87059eb516bab8dc467ecd88319d"}` |
| 42 | `start_project_operation` | PASS* | `{"saveAs": "done", "save": "done", "open": "done", "cancel": "canceled", "bytes": 1467245, "sha256": "fe54e48e35e72a07e1d9118d5a2c26ee735e60f93d3740f9aa9432d4b0105090", "dirtyGuard": true, "roundtrip": true, "dialog": "fixture seam"}` Save/Save As/Open verificati su disco; selezione nativa non verificata. |
| 43 | `start_export` | PASS* | `{"status": "done", "streams": [{"codec_name": "h264", "codec_type": "video", "width": 1920, "height": 1080, "duration": "1.000000", "nb_frames": "30"}, {"codec_name": "aac", "codec_type": "audio", "duration": "1.000000", "nb_frames": "48"}], "sha256": "2d37ad286c284835817161b5fd1760000e6be880f27d6cf9cb3431d722e660f9", "bytes": 108100, "dialog": "fixture seam"}` MP4 reale verificato; selezione nativa della destinazione non verificata. |
| 44 | `get_jobs` | PASS | `{"records": 6, "active": null}` |
| 45 | `get_job` | PASS | `{"status": "canceled", "invalidIdRejected": true}` |
| 46 | `cancel_job` | PASS | `{"kind": "download", "status": "canceled", "cancelRequested": true, "mediaBinUnchanged": true}` |
| 47 | `get_project_status` | PASS | `{"name": null, "dirty": true}` |
| 48 | `edit_cues` | PASS | `{"created": 1, "atomicBatch": true, "history": true, "revisionUpdated": true}` |
| 49 | `get_preset_library` | PASS | `{"presets": [], "current": "Elastic Phonk Extreme"}` |
| 50 | `get_preset` | PASS | `{"name": "Elastic Phonk Extreme", "brightness": 100}` |
| 51 | `preset_action` | PASS | `{"save": true, "load": true, "delete": true, "overwriteGuard": true}` |
| 52 | `diagnostics_start` | PASS | `{"status": "capturing", "durationSeconds": 4}` |
| 53 | `diagnostics_stop` | PASS | `{"status": "completed", "counts": {"events": 0, "frames": 16, "pixels": 0, "stateChanges": 0}}` |
| 54 | `get_diagnostic_report` | PASS | `{"total": 16, "firstPage": 2, "nextCursor": 2}` |

## Riscontri su resa e operazioni

- Reset globale: stesse foto, playhead e timeline; rimane una regione FX (fuori dal timestamp verificato). FX Lab conserva i parametri, ma il master è off; grading neutro, overlay/Director/contenuti globali disattivati. Confronto RGB medio assoluto (scala 0–255) tra PNG sintetico 384×216 e JPEG allineato alla stessa dimensione: **75,052 → 3,028**. Non è uguaglianza pixel-a-pixel: ci sono ridimensionamento e JPEG. L’A/B Director non è mascherato dalla regione: delta RGB medio **2,325** per l’attivazione e **42,864** per la successiva modifica via Spectra.
- Progetto: annullamento simulato al confine picker, Save As/Save/Open con archivio nativo verificato, rollback dello stato artistico alla copia salvata. Dopo Open la rianalisi PRISM è asincrona: attendendo `ready`, timeline/media/audio coincidono. Una prima misura senza quest’attesa ha letto il fallback Classic e trovato l’export temporaneamente indisponibile; la riprova con attesa ha prodotto il risultato riportato.
- Export: MP4 **1920×1080 a 30 fps, 30 frame**, H.264 + AAC, 1 secondo per stream, `ffprobe` e decodifica completa con FFmpeg riusciti. Non è un benchmark GPU, né un test percettivo di sincronizzazione.
- Download reale su asset pubblico MDN CC0, guardia di autorizzazione, cancellazione con media bin invariato. Lo stderr di Electron riporta anche l’eccezione nativa prevista dalla cancellazione; il job ha restituito `canceled`.

## Regressioni

`npm test` si ferma a `preset-ui`; eseguendo tutti i comandi indipendentemente: **31/38** riusciti. I quattro gate aggiuntivi `test:encode`, `test:video`, `test:export-stream` e `build:prism` sono riusciti (**35/42** totali).

| Gruppo | Baseline | Candidato | Errore osservato |
|---|---|---|---|
| `node tests/preset-ui.test.cjs` | FAIL | FAIL | TypeError: Cannot read properties of undefined (reading 'effects') |
| `node tests/media-bridge.test.cjs` | FAIL | FAIL | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: |
| `node tests/transport.test.cjs` | FAIL | FAIL | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: |
| `node tests/curves.test.cjs` | FAIL | FAIL | AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value: |
| `node tests/gaps-groups.test.cjs` | FAIL | FAIL | ReferenceError: performance is not defined |
| `npm run test:director` | PASS | FAIL | TypeError: Cannot read properties of undefined (reading 'map') |
| `npm run test:adaptive` | FAIL | FAIL | Error: native export wiring |

**Nuovo guasto della suite:** `tests/director.test.cjs:22:202` legge `live.tracks.map`; la VM di test non fornisce `MCPFullControl` e `MCPOperations`, ora richiesti da `director-ui.js`, e ottiene una risposta errore invece dello stato. In una prova diagnostica solo in memoria (senza modificare i file) la fornitura dei due stub minimi ripristina le 68 asserzioni. La baseline eseguita separatamente passa sia Director sia STDIO. Sul candidato `director-mcp.test.cjs`, `mcp-full-control.test.cjs`, `mcp-jobs.test.cjs` e `mcp-editor-adapter.test.cjs` passano lanciati separatamente; il precedente errore li salta nella catena `&&`. Il guasto è del fixture test, non un `get_state` fallito sull’app reale.

**Azioni prima del prossimo gate:** ripristinare il fixture simulato senza abbassare le asserzioni; completare la selezione nativa in import, progetto ed export con la modalità `native`; ripetere sull’esatto commit corretto. Nessuna dichiarazione di parità completa con la GUI.

## Riproduzione

Il [runner esterno](MCP-099-c971d13-runner.md) contiene sorgente, prerequisiti e comando per entrambe le modalità; non va installato nel sorgente dell’app. Il JSON contiene le asserzioni per ciascuna funzionalità, gli hash dei file, la prova nativa, tutte le regressioni e la traccia delle chiamate. Le revisioni e gli ID di sessione cambiano tra esecuzioni; i tempi non costituiscono criteri di accettazione.
