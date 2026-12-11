# Collaudo integrato MCP — 0.9.9-dev.5 su macOS ARM64

- Sorgente testato: `9ec23ebf672eb290107a31a63a2c96e5725dcdaf` (`experiment/0.9.9-mcp-full-control`). Baseline confronto: `cf2f684d5a3cfe49a0228210988ef1b3a17d3e9b` (0.9.8). macOS 15.3.1 ARM64, Electron 40.10.6, Node 26.7.0, npm 11.19.0 e FFmpeg 9.0.2.
- **81/81 strumenti PASS funzionali**, **633 chiamate** in `fixture-rerun-06`. Un ulteriore caso verifica un percorso interno alla matrice, non un 82º strumento. Processo JSON-RPC STDIO, socket Unix privato, IPC e due renderer Electron/WebGL reali. Versione handshake e `get_state.mcpVersion`: `0.9.9-dev.5`; app/package mostrano ancora 0.9.8. Nessuna delle 193 asserzioni preliminari è stata conteggiata come test runtime.
- **Dialoghi Classic reali:** gate incompleto; vedere esiti distinti sotto. Logo e import PRISM hanno attraversato loader e IPC reali, ma con risposta al confine picker fornita dalla fixture. Le uscite PRISM sono state effettivamente salvate da Electron in directory di prova tramite un handler `will-download` del runner; non si certifica un dialogo di destinazione PRISM.
- **Regressione:** 32/38 gruppi principali, 36/42 con i quattro gate aggiuntivi; sei fallimenti già noti, nessun nuovo gruppo rosso. `test:director` è PASS su Node/macOS, non solo nel preflight remoto.
- **Nessuna promozione.** `main`, configurazione MCP Regista e 249 blob tracciati della stabile invariati. I file sorgenti delle fixture hanno mantenuto lo SHA-256. Il commit di pubblicazione aggiunge solo documentazione/evidenze; nessun cambiamento applicativo.

## Matrice per strumento

`PASS*` indica un percorso file con risposta del picker pilotata nella passata integrata. La prova nativa separata è riportata sotto. Dettagli e trace in [evidenze JSON](MCP-099-dev5-9ec23eb-evidence.json); riproduzione in [runner](MCP-099-dev5-9ec23eb-runner.md).

| # | Strumento | Stato | Evidenza osservata |
|--:|---|---|---|
| 1 | `get_state` | PASS | `{"appVersion":"0.9.8","empty":true}` |
| 2 | `get_effects` | PASS | `{"effects":36,"bands":["bass","sub","beat","mid","high"]}` |
| 3 | `analyze_music` | PASS | `{"attacks":13,"windows":2,"duration":7.999977324263039}` |
| 4 | `spectra_extract` | PASS | `{"status":"ready","sourceDuration":7.999977324263039,"summary":{"attackCount":16,"frames":400}}` |
| 5 | `spectra_get_map` | PASS | `{"view":"frames","nextCursor":3,"page2":6}` |
| 6 | `spectra_cancel` | PASS | `{"started":"analyzing","stopped":"canceled","restart":"ready"}` |
| 7 | `spectra_director_schema` | PASS | `{"schema":1,"effects":36}` |
| 8 | `spectra_apply_director` | PASS | `{"cues":1,"before":"57f2a7f7e59b0d5ceb117df984fe445f46dc6c14f955959aedec76dc3080e3cb","after":"6595e79467f5274ac13b296bf11ae16b6f265975d6e81a82e16ffbd7d4704f27","fxLabPreserved":true}` |
| 9 | `set_spectrum_overlay` | PASS | `{"style":"dots","enabled":true}` |
| 10 | `inspect_media` | PASS | `{"photo":{"sha256":"3f67bbaa6a69a083248416ff53d6d5e4102d1e8ad64b5eef08e2a966112cf64c","bytes":7201,"width":384,"height":216},"video":{"sha256":"baeb0105ab617f22f4e3e7d373e1ef69fb7aea94b93a9d2fafff0329c841e145","bytes":7462,"width":320,"height":180},"invalidTimestampRejected":true}` |
| 11 | `plan_montage` | PASS | `{"proposedClips":3,"unchanged":true}` |
| 12 | `apply_montage` | PASS | `{"clips":2,"overlapRejected":true}` |
| 13 | `edit_timeline` | PASS | `{"effects":1,"batchRollbackVerified":true}` |
| 14 | `set_audio_driver` | PASS | `{"drivers":["classic","hybrid","prism"]}` |
| 15 | `seek` | PASS | `{"cursor":0.6,"paused":true}` |
| 16 | `preview_frame` | PASS | `{"sha256":"69fb8f47e5051cf22033aa3191dbd3a2750994b3167f1f7b5e6f2216e323ad07","bytes":16894,"width":640,"height":360}` |
| 17 | `undo` | PASS | `{"effects":0,"clips":2}` |
| 18 | `redo` | PASS | `{"effects":1}` |
| 19 | `open_export` | PASS | `{"opened":true,"ready":true,"noWrite":true}` |
| 20 | `get_visual_state` | PASS | `{"colors":9,"effects":36,"fxLab":true,"overlay":true}` |
| 21 | `get_editor_schema` | PASS | `{"effects":36,"neutralBrightness":100,"resetScopes":["global_effects","color_grading","fx_lab","director","spectrum_overlay","soft_vignette","circular_visualizer"]}` |
| 22 | `get_global_effects` | PASS | `{"effects":36,"includesDisabled":true}` |
| 23 | `set_global_effects` | PASS | `{"vignette":{"on":true,"value":38,"mode":"constant","band":"bass"},"staleRejected":true}` |
| 24 | `get_color_grading` | PASS | `{"controls":9}` |
| 25 | `set_color_grading` | PASS | `{"brightness":132,"green":107}` |
| 26 | `get_fx_lab` | PASS | `{"enabled":true,"solo":false}` |
| 27 | `set_fx_lab` | PASS | `{"effect":"prismaticRefraction","amount":26,"enabled":true}` |
| 28 | `get_director` | PASS | `{"initialDirector":null}` |
| 29 | `set_director` | PASS | `{"before":"d220b28206b30d4e93cbea53700d48b63035b2e8a9a429300e220a7e491f1721","after":"57f2a7f7e59b0d5ceb117df984fe445f46dc6c14f955959aedec76dc3080e3cb","fxLabPreserved":true,"requiresReplace":true}` |
| 30 | `reset_visual_effects` | PASS | `{"before":{"sha256":"dcd28a63ca77f17f27fd8a6fea058a48b1b0e56ee665ce6497ef960568929a6f","bytes":21709,"width":640,"height":360},"after":{"sha256":"cef54f5572c818a281adfea5114ace27dbc1b52e010a9560407dbd279321d4a4","bytes":15158,"width":640,"height":360},"source":{"sha256":"3f67bbaa6a69a083248416ff53d6d5e4102d1e8ad64b5eef08e2a966112cf64c","bytes":7201,"width":384,"height":216},"retainedTimelineRegions":1,"audioFramingResolutionUnchanged":true}` |
| 31 | `get_editor_controls` | PASS | `{"controls":44,"framing":"cover"}` |
| 32 | `set_editor_controls` | PASS | `{"softVignette":37,"circular":true,"sensitivity":124}` |
| 33 | `get_dj_mixer` | PASS | `{"enabled":false,"ready":false}` |
| 34 | `set_dj_mixer` | PASS | `{"requested":{"enabled":true,"low":3,"fader":87},"effective":3,"ready":true,"adapterError":null}` |
| 35 | `get_transport` | PASS | `{"duration":8,"playing":false,"monitorVolume":1}` |
| 36 | `transport_action` | PASS | `{"actions":12,"cursor":0.63808,"playing":false,"loop":false}` |
| 37 | `diagnose_project` | PASS | `{"coverage":{"duration":8,"gapCount":1,"gaps":[[4,8]],"coveredSeconds":4},"codes":["VISIBLE_TIMELINE_GAPS"],"ffmpeg":true}` |
| 38 | `get_export_report` | PASS | `{"status":"done","codec":"mp4","frames":null,"verification":{"frames":30,"width":1920,"height":1080,"fps":30,"duration":1,"videoStart":0,"audioStart":0,"audioDuration":1,"bytes":108100}}` |
| 39 | `start_media_import` | PASS* | `{"images":2,"videos":1,"audioSeconds":8,"fileDialog":"fixture seam","cancel":"canceled","replaceGuard":"Replacing imported music requires explicit replaceAudio=true"}` |
| 40 | `start_video_download` | PASS | `{"fixture":"MDN CC0 flower.mp4","duration":5.005,"imported":true}` |
| 41 | `remove_media` | PASS | `{"usedGuard":"Asset is used in timeline; removeClips=true requires explicit authorization","removedClips":0,"sourceHash":"36c15486b63cc7430dc4bdc083d08013894e87059eb516bab8dc467ecd88319d"}` |
| 42 | `start_project_operation` | PASS* | `{"saveAs":"done","save":"done","open":"done","cancel":"canceled","bytes":1467244,"sha256":"cf9dcd95a93b9a716afb38d2b21074a97419e6cf4ec6c36dc7220ada23205fea","dirtyGuard":true,"roundtrip":true,"dialog":"fixture seam"}` |
| 43 | `start_export` | PASS* | `{"status":"done","streams":[{"codec_name":"h264","codec_type":"video","width":1920,"height":1080,"duration":"1.000000","nb_frames":"30"},{"codec_name":"aac","codec_type":"audio","duration":"1.000000","nb_frames":"48"}],"sha256":"2d37ad286c284835817161b5fd1760000e6be880f27d6cf9cb3431d722e660f9","bytes":108100,"dialog":"fixture seam"}` |
| 44 | `get_jobs` | PASS | `{"records":6,"active":null}` |
| 45 | `get_job` | PASS | `{"status":"canceled","invalidIdRejected":true}` |
| 46 | `cancel_job` | PASS | `{"kind":"download","status":"canceled","cancelRequested":true,"mediaBinUnchanged":true}` |
| 47 | `get_project_status` | PASS | `{"name":null,"dirty":true}` |
| 48 | `edit_cues` | PASS | `{"created":1,"atomicBatch":true,"history":true,"revisionUpdated":true}` |
| 49 | `get_preset_library` | PASS | `{"presets":[],"current":"Elastic Phonk Extreme"}` |
| 50 | `get_preset` | PASS | `{"name":"Elastic Phonk Extreme","brightness":100}` |
| 51 | `preset_action` | PASS | `{"save":true,"load":true,"delete":true,"overwriteGuard":true}` |
| 52 | `diagnostics_start` | PASS | `{"status":"capturing","durationSeconds":4}` |
| 53 | `diagnostics_stop` | PASS | `{"status":"completed","counts":{"events":0,"frames":18,"pixels":0,"stateChanges":0}}` |
| 54 | `get_diagnostic_report` | PASS | `{"total":18,"firstPage":2,"nextCursor":2}` |
| 55 | `get_performance` | PASS | `{"recording":false,"take":null}` |
| 56 | `set_performance_controls` | PASS | `{"effect":"flash","intensity":25,"duration":0.2,"cueSnap":true,"cueTolerance":220}` |
| 57 | `performance_action` | PASS | `{"take":{"start":1,"end":2.090349,"keys":2,"pads":1},"padTime":1.2,"guardAudioTimeline":true,"replayToggled":true}` |
| 58 | `get_performance_take` | PASS | `{"keys":2,"pads":1,"snapTime":1.2}` |
| 59 | `prepare_performance_export` | PASS | `{"range":[1,2.090349],"job":"done","file":{"bytes":320938,"sha256":"a960d7ef5c53bfe2763f73c7341f162aeaaa85fbb5b79d1aa23ad2a97d40fbd8","video":"h264","audio":"aac","width":1920,"height":1080,"frames":"33"},"clear":true}` |
| 60 | `get_drop_toolbox` | PASS | `{"builtins":12,"channels":13}` |
| 61 | `set_drop_preset` | PASS | `{"duration":0.4,"noTimelineEdit":true}` |
| 62 | `drop_action` | PASS | `{"builtin":true,"savedLifecycle":true,"insertReadUpdate":true,"id":"19b88b20-471e-4a78-9676-ed92a8d9a6ad"}` |
| 63 | `set_fx_lab_solo` | PASS | `{"before":{"sha256":"6baa19b776eb011fbad79a752d27d0c372e524366be630c84796972a6a21a4fd","bytes":20086,"width":640,"height":360},"solo":{"sha256":"2f857222813ec83231d8534558c2334a415429e7b4dfcfb91429952a11cfd45b","bytes":16226,"width":640,"height":360},"cleared":true}` |
| 64 | `fx_lab_action` | PASS | `{"quickBlockSaveResetLoad":true,"enabled":true}` |
| 65 | `start_fx_lab_warmup` | PASS | `{"status":"done","compiled":50,"total":50}` |
| 66 | `get_workspace` | PASS | `{"tab":"color","zoom":1}` |
| 67 | `set_workspace` | PASS | `{"zoom":3,"collapsed":[1],"renderVisibilityUnchanged":true}` |
| 68 | `select_timeline` | PASS | `{"clipSelected":true,"cleared":true,"cursor":0.63808}` |
| 69 | `get_logo` | PASS | `{"loaded":false}` |
| 70 | `start_logo_import` | PASS* | `{"first":{"loaded":true,"name":"qa-unused.png","bytes":784,"width":384,"height":216,"scale":65,"opacity":100,"pending":false},"replaceGuard":true,"replace":true}` |
| 71 | `remove_logo` | PASS | `{"removed":true,"sourceExists":true}` |
| 72 | `get_prism_lab` | PASS | `{"built":true,"open":false,"connected":false,"busy":false}` |
| 73 | `open_prism_lab` | PASS | `{"job":"done","built":true,"open":true,"connected":true,"busy":false}` |
| 74 | `close_prism_lab` | PASS | `{"built":true,"open":false,"connected":false,"busy":false}` |
| 75 | `get_prism_state` | PASS | `{"revision":"59203ee3-28bb-4d6b-a923-a0d0c51df7ff:1","stack":1,"media":4}` |
| 76 | `get_prism_schema` | PASS | `{"effects":29,"bindings":12}` |
| 77 | `edit_prism_stack` | PASS | `{"shader":"colorAdjust","parameter":"exposure","staleRejected":true,"actions":12}` |
| 78 | `set_prism_controls` | PASS | `{"aspect":"16:9","precision":{"enabled":true,"status":"ready","offsetMs":15,"eventCount":16},"autopilot":{"pool":"presets","every":"20s","order":"sequence","morph":0}}` |
| 79 | `prism_action` | PASS | `{"presetSnapshotMIDI":true,"projectRoundtrip":true,"recording":{"status":"generated","options":{"aspect":"16:9","resolution":"720","format":"webm","duration":"manual"},"bytes":213155,"format":"webm","mimeType":"video/webm","savedFileVerified":false},"file":{"bytes":213155,"sha256":"013e227f01f08dcb9c25922dd7525f5119f745b1b6087de84602e8b02ed698eb","video":"vp9","audio":"opus","width":1280,"height":720},"downloads":[{"name":"prism-output-0-prism-project.prism.json","status":"completed"},{"name":"prism-output-1-prism-frame-1797023074273.png","status":"completed"},{"name":"prism-output-2-prism-2026-12-11-21-04-35.webm","status":"completed"}]}` |
| 80 | `preview_prism_frame` | PASS | `{"bypass":{"sha256":"bc2ccae48255a469eeb0c197340a7347060abd9a8b7b38e49bfc92d289d8b115","bytes":15710,"width":640,"height":360},"effects":{"sha256":"2f92a20dbed23fac3cab7411c1f5b88c3c41e85e0eeb5d40d6a15ad76ff6ccea","bytes":16409,"width":640,"height":360}}` |
| 81 | `start_prism_import` | PASS* | `{"loaded":["qa.png","qa.mp4","qa.wav"],"classicUnchanged":true}` |

## Dialoghi macOS reali — passata separata

| Percorso | Esito | Evidenza |
|---|---|---|
| `start_media_import` | PASS | `{"cancel":"canceled","image":{"id":"28324b93-6b77-41cd-85d4-cf68a3bcc4df","name":"qa.png","kind":"image","duration":7200,"width":384,"height":216},"video":{"id":"6e7d0486-2438-44e0-9426-c5c645f576d1","name":"qa.mp4","kind":"video","duration":3,"width":320,"height":180},"audio":{"status":"done","name":"qa.wav","duration":8,"analysis":"idle"}}` |
| `start_project_operation` | FAIL | `"{\"status\":\"canceled\"}\n\n'canceled' !== 'done'\n"` |
| `start_export` | PASS | `{"status":"done","sha256":"1821e2f75619bcb7762225ec8f4822c251bfcba29a5a2a71544005225ecb98ec"}` |

Il primo tentativo di riapertura è tornato `canceled`; il file Save As era presente e il round-trip è riuscito in modalità fixture. La riapertura positiva dal selettore reale resta non dimostrata: il driver ha identificato il file ma `AXPress` non è supportato dall’elemento.

## File di uscita — verifica indipendente con `ffprobe` e `ffmpeg -xerror`

| Percorso | Byte | Stream | SHA-256 |
|---|---:|---|---|
| classic | 108100 | `[{"codec_name":"h264","codec_type":"video","width":1920,"height":1080,"duration":"1.000000","nb_frames":"30"},{"codec_name":"aac","codec_type":"audio","duration":"1.000000","nb_frames":"48"}]` | `2d37ad286c284835817161b5fd1760000e6be880f27d6cf9cb3431d722e660f9` |
| performance | 320938 | `[{"codec_name":"h264","codec_type":"video","width":1920,"height":1080,"duration":"1.100000","nb_frames":"33"},{"codec_name":"aac","codec_type":"audio","duration":"1.100000","nb_frames":"53"}]` | `a960d7ef5c53bfe2763f73c7341f162aeaaa85fbb5b79d1aa23ad2a97d40fbd8` |
| prism | 213155 | `[{"codec_name":"vp9","codec_type":"video","width":1280,"height":720},{"codec_name":"opus","codec_type":"audio"}]` | `013e227f01f08dcb9c25922dd7525f5119f745b1b6087de84602e8b02ed698eb` |
| nativeClassic | 426059 | `[{"codec_name":"h264","codec_type":"video","width":1920,"height":1080,"duration":"1.000000","nb_frames":"30"},{"codec_name":"aac","codec_type":"audio","duration":"1.000000","nb_frames":"48"}]` | `1821e2f75619bcb7762225ec8f4822c251bfcba29a5a2a71544005225ecb98ec` |

Performance REC: take reale con pad agganciato al cue, lettura paginata, variazioni visive durante REC, protezione dei comandi audio/timeline, replay e MP4 del take. PRISM Lab: catalogo 29 shader, editing stack/stale revision, Precision, Autopilot, mapping MIDI software, A/B JPEG, progetto JSON/frame PNG e registrazione MediaRecorder. Lo stato del blob di PRISM da solo non certifica la scrittura: il WebM è stato verificato sul disco con un secondo processo. Non sono test di MIDI hardware, tenuta prolungata, parità totale GUI o sincronizzazione percettiva.

Una parallelizzazione del build Vite diretto e dell’avvio ha rimosso temporaneamente lo stamp prodotto da `prepare-prism` (Vite ripulisce `dist`), provocando `built:false` e un timeout a cascata; rifatto build tramite lo script ufficiale, verificato `ready()`, poi eseguita la passata sequenziale conservata. Un prototipo ha inoltre interpretato la risposta di selezione come annidata e confuso l’ID `pad` con il nome dell’effetto; non sono difetti confermati dall’app. Una precedente prova della fixture aveva mostrato sensibilità temporale del cue e non è stata usata come PASS. Le esecuzioni restano nei log locali. Nessun test applicativo disabilitato.

## Regressioni e build

| Test già rosso nella baseline | Esito al candidato | Errore |
|---|---|---|
| `node tests/preset-ui.test.cjs` | FAIL | TypeError: Cannot read properties of undefined (reading 'effects') |
| `node tests/media-bridge.test.cjs` | FAIL | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: |
| `node tests/transport.test.cjs` | FAIL | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: |
| `node tests/curves.test.cjs` | FAIL | AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value: |
| `node tests/gaps-groups.test.cjs` | FAIL | ReferenceError: performance is not defined |
| `npm run test:adaptive` | FAIL | Error: native export wiring |

PASS reali aggiuntivi: `npm run build:prism` (nuova compilazione `tsc --noEmit && vite build`, 74 moduli, stamp `ready()`), `test:encode`, `test:video`, `test:export-stream`. `npm test` senza separazione si ferma al primo errore; il runner ha eseguito tutte le voci, incluse quelle successive al primo FAIL. `test:director` include il fixture riparato e i nuovi controlli di bridge IPC: questi ultimi sono test simulati, separati dalle evidenze Electron della matrice.

**Decisione operativa: nessuna pubblicazione del candidato.** Restano la revisione del report, i sei test baseline rossi, la copertura positiva dei picker specialistici (logo/PRISM) e i limiti di dispositivo/performance/parità sopra dichiarati.
