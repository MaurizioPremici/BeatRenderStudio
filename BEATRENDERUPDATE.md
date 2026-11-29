# BEATRENDERUPDATE — checkpoint operativo

## STATO CORRENTE — 0.9.7 Portable Project + Export (30/11/2026)

**Branch:** `experiment/0.9.1-spectra`
**Commit applicativo:** `1b5a0625ac5483c22f145206526b74ff49737e01`
**Tree applicativo:** `413cb77028a71df13efb5ad61fd40f74d1ba0f47`
**Rollback 0.9.6:** `2f46c4594bf704e78587a97af33d22fbd1596ac4`. Main invariato.
**Stato:** candidato per collaudo privato, non release commerciale certificata.

Richiesta utente: procedere al massimo senza consegne intermedie; aggiungere Save/Open/Save As e ripristino completo del progetto con formato indipendente dalla versione dell'app che lo crea. Decisione: singolo file portabile `.beatrender` con media originali incorporati, non solo riferimenti a percorsi temporanei. Versione schema 1 separata da appVersion (createdWith informativo). Obbligo permanente: conservare lettori/migrazioni dei vecchi schemi nelle versioni future; schema/funzione ignota rifiutata esplicitamente senza perdita o sovrascrittura. Le versioni precedenti alla funzione non possiedono il lettore.

Implementato: Open/Save/Save As, scorciatoie Cmd/Ctrl+O/S/Shift+S; stato editabile (media bin, clip/trim/speed/fade, tracce, regioni FX, drop/pad, cue e relativo undo/redo, preset completo, Director, FX LAB, Spectrum, DJ, take e replay, transport, export, UI/tema/workspace); ripristino mediante API modello esistenti, riattivazione media staged, verifica dello stato essenziale prima della conferma, rollback su errore, avviso chiusura progetto modificato. Media originali, musica e logo incorporati con checksum SHA-256, streaming per media, scrittura temp+sync+rename, niente percorsi di estrazione controllati dall'archivio. Cache derivate/analisi rigenerate, non salvate come stato; fermare registrazione live/disattivare solo FX LAB prima del save. Librerie preset globali e sessione separata PRISM Lab non incluse. Limiti iniziali 64 GiB archivio, 64 MiB manifest, 512 MiB musica, 32 MiB logo, limiti sorgenti esistenti. Vedi docs/PROJECT-FORMAT.md.

Export: 0.9.6 M1 reale done 6615 frame/124286.4 ms, sync RGBA; nuovo WebGL2 scartato dal gate (max 79/80/64). Nessuna accelerazione dimostrata. 0.9.7 aggiunge confronto isolato WebGL2 sync/PBO sul medesimo framebuffer e percorso WebGL1 FBO RGB24 sincrono se WebGL2 non selezionato. Richiede parità RGB esatta e throughput locale entro 3% del riferimento; in caso negativo mantiene sync RGBA. Packing riduce byte raw del 25% quando selezionato, non equivale a speedup. Nessuna modifica deliberata di FPS, risoluzione, timing, bitrate o effetti. docs/EXPORT-097.md.

Verifiche di questo ciclo: 35 asserzioni modello progetto in V8 con sorgenti reali e shim assert; 34 asserzioni reali Node/Linux filesystem con codice archive identico a blob 28262abe5d99608f805387360965a97c730fd039, test e281cb478a41aaccfa9b6a5711b99b0e4c8446f1; include rimozione sorgente temporanea di test, checksum, rifiuto troncamenti/dati extra/schema ignoto, mantenimento salvataggio precedente. 523 asserzioni orchestrazione export/progresso con renderer/IPC simulati incluso nuovo percorso WebGL1 RGB24. Test dei numeri di versione del creatore, non esecuzione reale di altre versioni. Non eseguiti Electron/Mac GUI end-to-end, nuovo shader packing su GPU Mac reale o suite completa. Nessun speedup certificato.

Prossimo gate unico: Mac, progetto rappresentativo con musica/foto/video, regioni FX/cue/Director/DJ/take, Save e Save As, chiusura/riapertura verificando timeline/stato, copia del progetto in altra directory senza dipendenza dai sorgenti; export stesso progetto e impostazioni benchmark precedenti, Copy performance report e controllo file/audio/sync. Non aggirare i gate di qualità. Prima di ogni sviluppo successivo rileggere questo checkpoint; non richiedere collaudi intermedi superflui.

---

## STATO CORRENTE — 0.9.6 Single automatic MP4 Export (29/11/2026)

**Branch:** `experiment/0.9.1-spectra`
**Commit applicativo:** f7061556337e71c59ce1d759fb4242c09404d3a1
**Test integrati fino a:** `f993bd229dbc39abb7be47b5ce854f288ebb70ee`
**Tree con test:** `53a96e1bebaf844007dde50bb67c05b106d84000`
**Rollback:** cf15a3bfe8d33f2e1699fffe7f494d01d2c9d021 (0.9.5), 5858a562f537a9f7a9d1f07d86a031ff3f7965ca (0.9.4). Main invariato.

Secondo report reale M1: Turbo 6615/6615, status failed, 116330.9 ms, 212182228 B AVC, 217666948 B file temporaneo riportato, 4 source uploads, 6615 output calls, readback 0, transportWait 103908.9 ms, model 1011.9, source 310.5, drawSubmit 3096.4, drain 204.3, finalize 0. Auto precedente done 123592.1 ms, raw 54867456000 B, 1654 output calls, h264_videotoolbox. Il vecchio report non includeva errore finale, causa non dimostrata; riduzione traffico 258.6x non equivale a speedup, Turbo NO-GO. Utente chiede un solo exporter, massimo velocità.

0.9.6: un solo MP4 H264/AAC nel desktop editor, Auto VideoToolbox con fallback libx264, eliminato Turbo e scelta codec/encoder UI e bridge; preset WebM migrato. Upstream PRISM Lab non toccato, helper encoder WebM storico conservato per regressioni. Nuovo renderer export WebGL2 separato con FBO, PBO ring 2–6 ordinato con fence, RGB24 lossless packing opzionale, batch fino 8/32 MiB. Selezione automatica su 4 campioni impostazioni reali con texture sintetica, confronto RGB e doppio probe throughput; fallback sync se non approvato. No cambio fps/risoluzione/timestamp/effetti, limitata tolleranza rasterizzazione esplicitata. Fallimento path accelerato interrompe e disabilita nuova path per sessione; report con failure e timings anche finalizzazione fallita.

Evidenze: 184 GPU A/B reali Linux (174 esatti, 7 max1/255, 3 noise sparse max21, tutti gate; packing exact 168/168 e PBO vs sync GL2 16/16). Microbenchmark locale sceglie correttamente sync (16.508 vs 18.058/17.808 ms/frame), nessuna prova speedup M1. Scartata modifica shader guard più lenta. 36 FFmpeg reali RGB24/RGBA 1080 quadrato 30/60, decoded RGB samples/audio identici; 67 export stream reali regressione, 496 controller/DOM/IPC simulati, 36 asynchronous readback / RGB parity assertions passed (simulated GL lifecycle). Preset legacy migrazione verificata. Dettagli [EXPORT-096.md](docs/EXPORT-096.md). No collaudo M1 nuovo path, no full suite Electron, no limite fisico dimostrato. GO collaudo privato; NO-GO release definitiva fino a prova reale.


## Collaudo locale Mac M1 — 0.9.6, report utente (29/11/2026)

Report ricevuto integralmente in chat: appVersion 0.9.6, status done, failure null, MP4 1920×1080/30 FPS/8 Mbps, h264_videotoolbox, 6615/6615 renderizzati e codificati. Percorso effettivo sync-rgba/raw, 3 source uploads, 1654 output calls, 54867456000 B trasferiti, 226559229 B output riportato. Elapsed 124286.4 ms (53.224 FPS, 1.774× realtime). Rispetto al report 0.9.5 Auto 123592.1 ms: +694.3 ms (+0.562%), nessun miglioramento dimostrato. Probe 623.4 ms; sottraendolo solo aritmeticamente restano 123663.0 ms, +70.9 ms rispetto alla baseline, non un benchmark indipendente. Numero upload (3 vs 4) e dimensione output differenti: progetto/configurazione completa identica non dimostrata. Commit locale non incluso nel report; file finale non ricevuto, qualità e A/V sync non verificati indipendentemente.

Tempi ms: model 1271.7, source 308.5, drawSubmit 774.8, readback 82612.6, transportWait 31778.6, drain 51.1, finalize 190.2, probe 623.4; readbackSubmit/gpuWait 0. Readback + transportWait = 114391.2 ms (92.04% del totale); includono attese GPU/encoder e non sono latenze fisiche isolate.

**Nuovo blocker:** acceleration.reason = WebGL2 render parity gate rejected; probe terminato prima delle prove throughput (measurements {}). RGBA e RGB24 entrambe accepted:false; quattro confronti RGB (max, mean sulla scala 0–255, frazione dei canali con delta >2): (0,0,0), (79,0.014727366255144033,0.00041168338477366257), (80,0.014430137602880658,0.0004071823559670782), (64,0.007260480967078189,0.0002290702160493827). Packing RGB24 byte-exact rispetto al candidato WebGL2 in tutti e quattro i campioni. Il gate export-accelerator.js richiede max <=2 normalmente, oppure per rumore legacy attivo max <=32, mean <=0.015 e largeFraction <=0.002. Tre massimi superano anche il limite speciale. Il report usa proporzioni di componenti RGB, non percentuali di pixel; il test usa texture sintetica e quattro set di argomenti del progetto, non le foto originali. Non è stato misurato un export accelerato reale su M1, né il suo throughput: la correttezza del fallback è confermata dal report, non un NO-GO assoluto della tecnologia PBO.

Verifica sorgente GitHub a HEAD 19a517253fe96680846871c931b9069370e15e74: export-accelerator.js confronta WebGL1 sync con renderer WebGL2/FBO attraverso PBO; il packing confronta i byte con il candidato WebGL2. app.js sceglie inizio, 1/3, 2/3 e ultimo frame, con stessa fixture sintetica; le metriche attuali non identificano l'FX/catena responsabile. renderer.js contiene hash procedurali sin/dot/fract sensibili a differenze numeriche: ipotesi da isolare, non causa dimostrata. Anche contesto, framebuffer, opzioni e compositing cambiano insieme.

**Prossima azione proposta:** prima di modificare il motore, separare comparatori WebGL1 sync vs WebGL2 sync (render), WebGL2 sync vs PBO RGBA nello stesso framebuffer (readback), RGB24 vs RGBA sullo stesso output (packing). Registrare per campione tempo, effetti legacy/LAB attivi, livelli, overlay, differenze per stadio, coordinate/istogramma dei delta e tempi; riprodurre gli effetti sospetti singolarmente e con history coerente. Non rilassare il gate, non cambiare shader o parametri artistici senza evidenze. Misurare i candidati ammessi su Mac, anche a parità di contenuto; se il percorso WebGL2 resta non accettabile, valutare soluzione di trasporto che conservi il renderer oppure pipeline nativa Metal/IOSurface/VideoToolbox con A/B e costi di sviluppo. Nessun nuovo codice, nessuna nuova suite eseguita durante questa analisi; soltanto verifica del report utente e del sorgente. GO al collaudo/uso privato del percorso compatibile; NO-GO accelerazione certificata e rilascio definitivo. Conservare commit applicativo f706155 e rollback.

---

## STORICO (non prevale sullo stato corrente)

# BEATRENDERUPDATE — checkpoint operativo

## STATO CORRENTE — 0.9.5 Turbo Export (29/11/2026)

**Branch:** `experiment/0.9.1-spectra`
**Commit applicativo:** `5087b449e03b5e94612c28faf79366488ee7aedd`
**Tree applicativo:** `296f4512dd0d39299b2a9092afcc3c5d5cfa8e57`
**Rollback 0.9.4:** 5858a562f537a9f7a9d1f07d86a031ff3f7965ca. Main invariato.

Richiesta utente: velocizzare ancora export al massimo tecnicamente possibile, senza sacrificare precisione. Ottimizzazioni condivise: skip 7 texture sample RGB/burn/bloom a livello zero; FBO per target creato e verificato una volta, sampler temporal attivi soltanto; ultimo pass stateless diretto al default framebuffer senza fade/history; texSubImage2D su sorgenti di dimensioni uguali; check WebGL strict concentrato al confine trasporto. Auto/Software e span/batch 0.9.4 conservati.

Turbo MP4 opzionale: canvas -> VideoFrame -> VideoEncoder AVC AnnexB -> coda 3–12 frame -> IPC compresso -> FFmpeg stream copy + AAC. Nessun gl.readPixels/trasferimento RGBA esplicito in questo percorso. Richiesta prefer-hardware, non prova hardware/zero-copy. Probe reale di sei frame WebGL alla risoluzione/fps/bitrate richiesti; fallback Auto su indisponibilità; backend setts/ffprobe; timestamp/IDR-SPS-PPS/count/order verificati, abort su perdita/riordino, CFR 1/60000 e controllo ffprobe prima di rename atomico. Non riduce risoluzione/FPS, ma compressione hardware/browser può differire. Copy performance report con modalità, byte/contatori, tempi osservati. Default Auto fino a verifica M1.

Evidenze: 84 confronti real WebGL Chromium Linux SwiftShader, 82 identici e 2 singolo canale di un pixel differente di 1/255, tutti 36 legacy e fixture Liquid/Smoke/TimeEcho, overlay, fade, history/seek, resize, upload; median 18 frame 640x360 Liquid 1297.2→1181.4 ms (-8.9%), microbenchmark software GPU non M1. FNV renderer 783d8a1b / FX LAB 7cf2d79b. 31 check FFmpeg reali (backend a6cc0d00; test 5bbe0d0e): 30/60 FPS, CFR PTS/DTS/duration esatti, AVC stream copy mantiene pixel decodificati, AAC decodificato identico al percorso raw, audio offset, cancel. Fixture 60 FPS 910272 B compressi vs 111974400 B RGBA (123x riduzione traffico, non velocità export), sorgente H264 generata via x264 software. 25 assertion WebCodecs mock (7a1c8da0/e4bf6e25), 253 controller/progresso V8 simulato. Browser locale senza WebCodecs disponibile nel contesto accessibile; nessuna prova encoder WebCodecs/VideoToolbox/Apple Silicon reale, orientamento/colore e qualità compressione Mac da testare. Nessun benchmark integrato 210s né claim limite fisico assoluto. Test npm run test:turbo; export-core; export-stream. [Guida e risultati](docs/EXPORT-095.md). Prossimo: confrontare Auto/Turbo su identico tratto 10–20s e acquisire Copy performance report. GO collaudo privato, NO-GO release definitiva.

---

## STORICO (non prevale sullo stato corrente)

# BEATRENDERUPDATE — checkpoint operativo

## STATO CORRENTE — 0.9.4 Export Performance (29/11/2026)

**Branch:** `experiment/0.9.1-spectra`
**Commit applicativo:** `a3412ebfbc45c593f9ed7a2ff3d1a5c08c91073a` (core/frontend/backend), regressioni/test fino a `36c64ec1859a863fb38d8a5eb69bf4b5a8587dfd`.
**Tree con test:** `bf05bb190192d399701ef979baa6f8a3af487f43`
**Rollback 0.9.3:** fbf34f29b635c18be8dbecd5a96f307ea7dd2f9a. Main invariato.

Richiesta utente: export lentissimo e indicatore progresso. Individuato ridondante invio/upload del Buffer still per ogni frame. Nuova nextSpan per run statico/blank (FFmpeg decode/scale originale, video 1 frame, next legacy invariato); buffer sorgente mantenuto GPU. Tutti gli effetti e tempi render invariati. Writer output in batch max 4/32 MiB con 2 buffer e una sola IPC in flight, nessuna copia Buffer aggiuntiva in encoder, backpressure/strict GL readback/count. Auto MP4 verifica VideoToolbox tramite encode reale di 2 frame a dimensioni/fps/bitrate richiesti; software libx264 fallback esplicito, modalità Software selezionabile, WebM VP9 CPU invariato. Preference separata dai preset. Pannello flottante con progressione render/encode reale FFmpeg, fase, elapsed, FPS, speed, render ETA, bytes, upload/batch count, cancel anche finalizzazione. Saved soltanto a rename riuscita. Cancellazione/cleanup e file output atomico.

Evidenze: 67 assertion encoder FFmpeg reale Linux, 12 frame MP4/WebM CPU, immagini/audio decodificati identici single/batch, count e progress end corretti; 24 assertion span su funzioni reali estratte con foto+video+gap, 30/60 FPS e offset 0/.15: hash esatti, 54→17 source transfer (4.64→1.66 MB nel fixture), 27→11 a 30 FPS; 24 core Node; 109 orchestrator/UI V8 simulato. FNV encoder a7d22733, regione decoder bd6a5cec, export-core 22372b40. Hardware probe/fallback in mock, niente VideoToolbox reale. Nessun benchmark wall-clock M1 o export integrato Mac. Test: npm run test:export-core; npm run test:export-stream. Dettagli [docs/EXPORT-094.md](docs/EXPORT-094.md). Non dichiarare accelerazione quantitativa sul Mac finché misurata; GO collaudo privato, NO-GO release definitiva.

---

## STORICO (non prevale sullo stato corrente)

# BEATRENDERUPDATE — checkpoint operativo

## STATO CORRENTE — 0.9.3 Spectrum Visualizer (29/11/2026)

**Branch:** `experiment/0.9.1-spectra`
**Commit applicativo:** `b2f0d845cea706f89a5214938371de6b6abc900c`
**Tree applicativo:** `ea5ed5bee499a7410249c0d69f866430e91e941d`
**Rollback applicativo 0.9.2:** df4cca59165ba6fc32f22993d79c2e0a1b46505f; rollback 0.9.0 f787ede36e0d14324fd4e2bce4981be84178e9f9.

Nuova richiesta utente: inserire visualizzatore delle frequenze nel video, dieci stili diversi, opacity/XY/scale/width regolabili. Nuovo pannello Spectrum Visualizer (chiuso all'avvio), 10 stili bars/mirror/led/line/ribbon/dots/ring/spokes/radialDots/twinLine; width e height indipendenti, scale, posizione, due colori, gain/thickness, follow Director, reset e copia preset completo. Renderer WebGL 1 overlay indipendente dopo FX LAB, stessa pipeline preview/export; 16 bande visuali calibrate, nessuna modifica audio. Vecchio ring e Spectrum Analyzer invariati. Nuovo blocco spectrumOverlay in preset e scene/cue, manual takeover dalla configurazione visibile, MCP set_spectrum_overlay con revision, get_state/schema aggiornati: 19 tool. Diagnostic Lab cattura layer e probe pixel, rollback confronta configurazione. Il prompt Codex permanente docs/CODEX-SPECTRA-DIRECTOR.md pubblicato a13f9b9, aggiornato per visualizer.

Evidenze: 71 assertion overlay, 47 Adaptive, 268 FX LAB e 23 preset legacy V8. 49 assertion reali Chromium Linux ANGLE/SwiftShader/Xvfb su foto reale, 30 stili/formati, bypass esatto, opacity 80→40 delta .00773993→.00387000, width 35→70 box 130→262 px senza cambio altezza, height 22→44 box 42→83 senza cambio larghezza, XY/scale/color/gain/Liquid coesistenza/fade totale positive. Sorgenti esatti FNV 54d9134d/5b0bf9ad/aaf0a04f, fixture LAB ridotto per Liquid. Validazione schema MCP 1 accettazione/6 rifiuti. Vedi docs/SPECTRUM-VISUALIZER.md e tests/spectrum-overlay-webgl.html. Il nuovo harness sintetico è aggiunto per riproducibilità; risultati citati ottenuti con harness foto reale separato. No suite npm/Electron completa, Mac GPU/MP4 e MCP live da verificare. REC/replay non supporta overlay manuale attivo; i fade intermedi overlay attenuati sono approssimazione compositing; niente keyframe per parametro overlay in questo candidato. GO collaudo privato, NO-GO release definitiva.

---

## STORICO (non prevale sullo stato corrente)

# BEATRENDERUPDATE — checkpoint operativo

## STATO CORRENTE — 0.9.2 hotfix foto e skin (29/11/2026)

**Branch:** `experiment/0.9.1-spectra`
**Commit applicativo verificato:** `df4cca59165ba6fc32f22993d79c2e0a1b46505f`
**Tree applicativo:** `dc16d9ddc8de24519e50f6fd1f0516a592d81609`
**Rollback collaudato del vecchio motore:** `experiment/0.9.0`, f787ede36e0d14324fd4e2bce4981be84178e9f9. Main e 0.9.0 non modificati.

Richieste utente: effetti FX LAB su foto risultavano solamente fumo sopra nero; import più lento; 10 skin scure, picker, luminosità interfaccia e copia esatta dei settings; screenshot con righe media oltre larghezza pannello. Bug riprodotto realmente: copia default framebuffer alpha:false → RGBA genera GL_INVALID_OPERATION 1282, texture nera. Commit 982d26e corregge con render diretto in FBO RGBA e fallback foto originale su errore, native export strict. Import: sospese draw pesanti durante timeline.importing; eliminate ricostruzioni timeline/controls per import foto; eliminato upload nero ridondante quando still già pronto. Nessuna misurazione tempi Mac. Commit df4cca5 aggiunge 10 skin, luminosità 65–145%, accent picker e Copy Theme JSON (258 token CSS), persistenza locale e layout media bin minmax/ellipsis. Versione 0.9.2. Color & Effects originali e export non alterati dai temi. 503 assertion palette.

**Prova effettiva:** Chromium 144 Linux ANGLE/SwiftShader con Xvfb. FNV sorgenti renderer.js fd7b415e, fx-lab-renderer.js 8ec0d8f7; shader Liquid f12e5378, Smoke 3259ab5e, Time Echo 2b005ae0. Foto reale decodificata in 384×216, Liquid 65 Constant / Smoke 25 Constant. Base texture esatta, zero delta bypass e fallback, delta Liquid .0392436, Smoke .0240743, combinati .0540962; animazione .0536878. Reimport, resize, fade completo, strict reject, history 3/probe 3/seek 0 positivi. Nessun errore WebGL nel percorso corretto. Test su tre shader esatti con registro ridotto di fixture, non all-50 né Mac. I file sorgente della foto utente non sono pubblicati. Aggiunto harness locale tests/fx-lab-webgl.html, da eseguire sul Mac; compilazione opzionale di tutti i 50. Guida docs/HOTFIX-092.md.

### Funzionalità 0.9.1 ereditate
Spectra v0.1.2: 19 bande FFT / 6 gruppi, PCM 20 ms, multiresolution, FFT stereo accoppiata, decimazione anti-alias, RMS/peak dBFS, onset, tempo stimato con confronto detector Classic/PRISM/Spectra, centroid/bandwidth/rolloff/flatness, chroma approssimata, correlazione stereo, sezioni e candidati drop/build/break con score euristico, JSON Director/full/CSV, worker cancellabile e cache per brano. 85 assertion core. Benchmark precedente v0.1.1 fixture 30s stereo 44.1k 17.592→8.027s in V8 (2.19×, non M1). MCP 5 strumenti spectra_extract/get_map/cancel/director_schema/apply_director, paginazione e stale revision/analysisId; socket privato. 16 schema e 10 worker/protocol assertions precedenti; Mac bridge live non verificato.

FX LAB: 50 shader separati WebGL 1 + 36 legacy, 6 categorie, 250 parametri specifici, 24 quick looks, intensity/mode/band, bypass/solo, JSON blocco e salvataggio, automazioni amount/parametri, scene/cue fxLab nel Director, diagnosi livelli e pixel. 268 registry assertions; manual overrides (effetti legacy e colori e FX LAB) salvabili, rilascio singolo/globale; 47 Adaptive core + 32 integrazione + 23 preset regressioni in V8. Temporal history dipende da frame e seek; fumo/liquidi/2.5D/depth/thermal sono shader stilizzati, non simulazioni fisiche vere. Performance REC/replay incompatibili con Director/FX LAB attivi. Export nativo previsto, non FFmpeg end-to-end collaudato. Non dichiarare 50 shader certificati. 21 pannelli preesistenti chiusi all'avvio, Skin aggiunto chiuso. L'utente deve poter modificare Color/Effects anche durante preset; manual override ha priorità.

**Prossimo collaudo:** usare 0.9.2; ripetere preset Liquid Smoke Cinematic sullo stesso still; testare bypass, reimport e misurare import sul Mac; verificare larghezza media bin, skin picker/copy, poi Compile bank e harness WebGL. Se effetti o errori persistono, raccogliere diagnostica e non cambiare soltanto intensità. Priorità real-world GPU e export, non aggiungere effetti prima di stabilizzare. GO collaudo mirato, NO-GO release definitiva.

---

## STORICO (non prevale sullo stato corrente)

# BEATRENDERUPDATE — checkpoint operativo

## STATO CORRENTE — candidato 0.9.0 Adaptive FX Director (29/11/2026)

**Branch operativo:** `experiment/0.9.0`
**Commit applicativo verificato:** `a49a2059601f8b309860f38389efef33fdadea67`
**Tree applicativo:** `17a0bfc696630ce8b5ba97393a8b440f82ea83af`
**Versione package.json:** 0.9.0, candidato sperimentale.
**Rollback:** `experiment/0.8.9` al commit bff825f426ddd9c944d1cd983e24088d93b9965b. Non modificato il codice 0.8.9 né main.

L'utente ha richiesto espressamente la nuova funzione Adaptive FX Director, con massima espressività: indicare un intervallo da minuto X a Y, attivare anche 10 effetti diversi con valori propri, generare preset che cambiano durante il brano. Implementato nuovo motore data-only `adaptive-fx.js`, collegato al pannello `adaptive-ui.js`, validatore preset v1, pipeline condivisa anteprima/export nativo, Diagnostic Lab. Modalità manual/adaptive/hybrid; scene con 36 FX e color grading, 64 scene/2048 cue, keyframe per effetto con interpolazione linear/smooth/step, dissolve e composizione replace/overlay. Cue manuali prioritari rispetto all'auto, tempi secondi ed end esclusivo; cue non sovrapposti, sovrapposizioni di singoli effetti rappresentabili con curve in un cue. Originale segnale musicale upstream e calibrazione Classic pre-sensitivity per scelta automatica. Smoothing, margin, quiet, persistence, minHold e transizione, cache source-time. Effetti e grade valutati in comune nei due percorsi render, senza scrivere sulla timeline o sui controlli audio. Timeline FX manuali/pad/Drop e master ring conservano priorità. Pannello ON/OFF, mode, intensity, min hold, transition, starter, JSON. Preset legacy senza director lo disattiva/azzera. JSON schema aggiornato.

**Decisioni/limiti dichiarati:** modalità Director e Performance REC/replay sono mutuamente esclusive per ora (evitare take incoerenti e snapshot enormi). Normale export resta disponibile ma non collaudato. Nessuno shader smoke/liquid reale; usa i 36 FX esistenti. Non riconosce semanticamente strumenti, ritornelli/drop o qualità musicale assoluta. Non aggiunta API MCP di scrittura Director. Limiti dettagliati [guida Adaptive FX](docs/ADAPTIVE-FX.md).

**Evidenze:** 30 core + 32 integration assertion passate in V8 con sorgenti reali, estrazione della funzione render, OfflineSpectrum reale su PCM sintetico, e fixture file. Anche 23 assertion preset preesistenti in V8 con HTML effettivo. Piano diagnostico 04 validato dal vero DiagnosticCore (12 passi/7 segmenti/50 s nominali); test UI/electron/macOS/native FFmpeg end-to-end non eseguiti. Nessun pacchetto binario firmato o ZIP installabile testato. GO al collaudo privato, NO-GO al rilascio certificato.

**Prossimo test locale:** scaricare ramo 0.9.0 come sorgente e avviare con launcher esistente; provare [09_Adaptive_Cinema](docs/presets/09_Adaptive_Cinema.json), 3 cue illustrativi e 10 FX indipendenti nella seconda scena; poi [test-adaptive-director-04.json](docs/diagnostics/test-adaptive-director-04.json), foto ≥8 s e musica, Pixel probes ON, Apply JSON/Run plan/Save JSON. Verificare anche confronto preview/export, tempo di prima compilazione analisi su brani lunghi, GUI e resa. Testare più brani reali; non modificare l'algoritmo senza evidenze.

## Collaudo locale 04 — Adaptive FX Director 0.9.0 (29/11/2026)

Report utente BeatRender-Diagnostics(3).json (5.290.977 byte) letto integralmente e analizzato con Python. Piano BR090 Adaptive Director 04 completato 12/12 operazioni e 7/7 segmenti; 57,869 s wall (50 s nominali di playback), 2167 frame, 1881 in playback nei segmenti, 86 probe pixel MEASURED tutti a delta positivo (15 ID FX distinti), 10000 righe trace, 71 eventi, 19 cambi di stato, zero perdite. Zero errori draw/WebGL, blank, fallback nei 1881 frame in playback; 269 fallback durante preparazione PRISM in pausa, previsti. Rollback MODEL_RESTORED riportato (playback resta in pausa, buffer delay non ripristinati).

Ricalcolo indipendente di 67716 livelli FX e 16929 valori colore dai preset effettivi, energie registrate, tempo sorgente e schedule automatico verificato: 84645 confronti, scarto massimo zero nei frame in playback. 302 frame del cue A con dieci livelli costanti distinti esatti (10,18,26,34,42,50,58,66,74,82%); tutti i dieci FX hanno evidenza pixel positiva in almeno un probe durante la sessione. Cue B: rampa wave, dissolvenze, grading, punch e sparkle conformi; picchi wave campionati 79,57336%, 79,28208%, 79,96264%, 80% nei quattro pass. Cue C: 300 frame con tutti i 36 FX azzerati, anche in Hybrid. Legacy: 76 frame con director null e 36 FX a zero. ShaderTime e sampleTime coincidono esattamente nei frame in playback. Auto in entrambi i pass e Hybrid ripete schedule quiet→balanced a 2.8 s→mid a 5.2 s→balanced a 7.0 s; blend 0.35 s e cueWeight conformi. Ricostruzione indipendente approssimata del classificatore a partire dalle righe a 5 ms (inversione sensitivity 4 e interpolazione sulla griglia 60 Hz) riproduce gli stessi eventi; candidati identici, massimo scarto score 0,001212. Non è verifica della dominanza percettiva o delle sezioni semantiche. Tracce numeriche identiche su tempi comuni, no errori window. In questa musica i primi 8 s esercitano solo quiet/balanced/mid; bass/high non osservati come scena attiva nel collaudo locale (già test PCM sintetico). FPS diagnostici ≈37,62, overhead probe mediana 14,4 ms p95 18,425 ms, non benchmark prestazioni normali.

**GO uso creativo privato della 0.9.0**, nessun difetto accertato nel piano 04. NO-GO certificazione integrale: export nativo non verificato, resto brano e varietà musicale non coperti, REC/replay incompatibilità intenzionale ancora presente; qualità estetica e sincronizzazione fisica non provate. Non richiedere ripetizione del piano 04 senza motivazione. Il report è del test 04, non del preset artistico Midnight Director 180 fornito in chat; i tempi artistici sono scelte manuali, non drop identificati sul brano. Nessuna modifica applicativa; solo aggregati, nessun caricamento del report grezzo o dati media.

---

## STORICO 0.8.9 (non prevale sullo stato corrente)

# BEATRENDERUPDATE — checkpoint operativo

## STATO CORRENTE — candidato 0.8.9, 29/11/2026

**Branch operativo:** `experiment/0.8.9`
**Commit applicativo verificato:** `57f187c8d3e4e90c74428c2ad3ef93d4ce142172`
**Tree applicativo:** `a9c331693845f339882f66abaffc626780647198`
**Versione package.json:** 0.8.9 (candidato, non rilascio certificato).
**Rollback:** `experiment/mcp-director` 0.8.8, `experiment/prism-driver` 0.8.7. Il ramo main resta separato. Le sezioni storiche sottostanti non prevalgono su questo stato.

L'utente ha autorizzato il batch unico, poi richiesto un pannello DJ dedicato al solo audio, con interfaccia predisposta per controller hardware. Il codice pubblicato include:
- Cue Markers separati da In/Out, pulsante rosso a destra di Clear, M, modifica nome/tempo/colore, navigazione, undo/redo dedicati, snap opzionale REC Pad. Reset dei cue al cambio canzone.
- Reset individuali su controlli registrati, colori, FX e mixer. Non dichiarare copertura integrale o assenza di regressioni senza collaudo UI.
- Diagnostic Lab: cattura opt-in, Apply JSON del piano dichiarativo e Play/Run plan, report locale con parametri, eventi, energia audio, livelli FX, frame, confronto pixel, diagnostica DSP e rollback del modello. Distinguere le azioni osservate da esiti provati. Confronti A/B/C su segmenti identici; limiti di copertura, overhead e assenza di ground truth vanno dichiarati. Vedi diagnostic-core.js, diagnostic-ui.js e Copy test schema. Export nativo e finestra PRISM separata non completamente coperti.
- DJ Mixer: un canale, 3-band EQ, trim/fader, 6 Color FX (Space, Dub Echo, Sweep, Noise, Crush, Filter), 14 Beat FX (Delay, Echo, Ping Pong, Spiral, Helix, Reverb, Flanger, Phaser, Filter, Triplet Filter, Trans, Roll, Triplet Roll, Mobius), BPM manuale/TAP, divisioni, X-PAD, depth, selezione bande FX e meter. Implementazioni DSP originali, ispirate alla categoria di console DJ, non emulazioni certificate di hardware. Worklet per anteprima e DSP condiviso per elaborazione statica dell'export nativo. Il segnale che pilota l'analisi visiva resta upstream, originale. L'audio dry durante REC/replay visivo è preservato come policy; la registrazione di automazioni DJ live nell'export non è dimostrata e resta fuori copertura. Inizializzazione AudioWorklet, comportamento reale su Mac e parità export da collaudare. Nessuna promessa di equivalenza sonora con console commerciali.
- Interfaccia device-independent `DJMixer.applyCC`, `set`, `command`, `subscribe` e schema; nessun dispositivo MIDI reale connesso, MIDI Learn/host e permessi hardware ancora da implementare/validare. MCP mantenuto, collaudo rinviato.
- Preset v1 conservati; separazione dei preset estetici/calibrazione globale con checkbox Include Audio Settings rimane proposta, non assumere implementata.

**Evidenze verificate in questa sessione:** sorgenti e test riletti dal commit applicativo indicato; eseguiti i file tests/update089.test.cjs (32 assert) e tests/dj.test.cjs (97 assert) in runtime JavaScript V8 con shim assert per equal/throws/ok, 129 assert passati; il secondo esercita tutti i 20 FX su PCM stereo sintetico, bypass, limiti, partizioni dei blocchi. Parsing tramite new Function riuscito per 14 file JS/CJS (inclusi core, UI, app, backend encoder e test). Non è un'esecuzione di npm test, non è collaudo Electron, AudioWorklet, FFmpeg end-to-end o GUI macOS. Nessun pacchetto ZIP creato/pubblicato in questa verifica. Il branch è candidato sperimentale: **GO a ulteriore validazione, NO-GO a rilascio definitivo finché non passano regressioni e test locali**.

**Prossimo passo:** eseguire suite npm test/test:update089/test:encode/test:video e collaudo GUI macOS, routing dry/DJ, export statico, diagnostica manuale e piani JSON su segmenti ripetibili, reset e marker/REC. Verificare anche la leggibilità del mixer e l'eventuale impatto sulle prestazioni. Pubblicare una sola consegna dopo verifica, non ZIP per ogni modifica. Tutte le nuove decisioni vanno registrate qui. Il recupero parte dal [RECOVERY-PROMPT.md](RECOVERY-PROMPT.md).

### Ultima decisione e verifica — console DJ professionale

L'utente ha chiesto esplicitamente un layout ispirato a una console reale: manopole dove l'hardware ha rotativi, pulsanti dove ha pulsanti, fader verticali e indicatori LED, non slider generici. Riferimento verificato: Pioneer DJ DJM-A9, [scheda ufficiale](https://www.pioneerdj.com/it/product/dj-mixers/djm-a9/) e [manuale ufficiale](https://downloads.support.alphatheta.com/manuals/dj-mixers/DJM-A9/DJM-A9_DRI1785B_manual.pdf), sezioni Sound Color FX e Beat FX. Adattamento originale al solo canale musicale disponibile; niente copie di firmware, marchi grafici o quattro deck fittizi. Sono presenti manopole interattive di trim/EQ, COLOR/PARAMETER, selettore Beat FX, BPM, TIME, LEVEL/DEPTH; fader, meter, pulsanti FX, TAP, divisioni, selezione frequenze, X-PAD, ON/OFF e bypass. Nel ciclo finale l'EQ è disposto verticalmente accanto al fader, come un channel strip fisico. Il modulo controller è un adapter con ID/valori validati, non una connessione hardware già operativa. Solo musica: il segnale di analisi per i visivi rimane non processato, e la policy dry del REC visivo resta invariata. Gli effetti sono algoritmi originali approssimati: non dichiarare equivalenza sonora con il DJM-A9, né sincronismo BPM automatico certificato, né MIDI Learn già funzionante.

Ultimo commit applicativo: 57f187c8d3e4e90c74428c2ad3ef93d4ce142172; migliorie finali: rollback diagnostico del Drop Toolbox e dei cue, selezione di cue sovrapposti, disarmo del piano quando si applica un preset normale, attesa dell'ack DJ durante i piani, fallback del routing audio in caso di inizializzazione incompleta, compatibilità dei test UI isolati per i reset. Vedi anche [guida DJ](docs/DJ-MIXER.md) e [guida diagnostica](docs/DIAGNOSTICS.md).

**Verifica finale del sorgente pubblicato:** 148 asserzioni in V8: 32 cue/diagnostic core, 97 DSP su stereo sintetico, 4 processore Worklet simulato (bypass, ack revisione, gain 50%, telemetria RMS/delta), 1 unicità ID HTML, 14 ID richiesti presenti. Parsing di 17 sorgenti JS/CJS (per il modulo Worklet esclusa la riga import). Nella simulazione con 3072 campioni, input RMS 0.1412919684 e output RMS 0.0706459842, rapporto 0.5. Non è stato eseguito npm test completo, né una sessione Electron reale, né l'export FFmpeg con il nuovo DSP. Il container non può risolvere github.com (git ls-remote fallisce); gli aggiornamenti sono stati fatti via connettore GitHub, non tramite clone locale. Nessun ZIP prodotto. Stato **candidato 0.8.9, GO al collaudo, NO-GO al rilascio definitivo**. Non confondere l'esistenza del codice con accettazione di tutte le funzionalità.

---

## Storico del checkpoint 0.8.8 e discussioni successive

**Data:** 28 novembre 2026  
**Versione applicativa:** 0.8.8 — Codex Director (sperimentale)  
**Repository:** https://github.com/MaurizioPremici/BeatRenderStudio  
**Branch operativo:** `experiment/mcp-director`  
**Ultimo commit applicativo congelato:** `558f0df619573f1eeff3e767cbd8e1f4b7a99a85`  
**Tree applicativo:** `783bb61bb8da6875385adec2df2da47a87a85906`

Questo documento conserva le decisioni della conversazione, le priorità e il punto esatto da cui riprendere se la chat raggiunge il limite. È un handoff, non una nuova release. Il commit che introduce questo documento modifica soltanto documentazione. Aggiornare questo checkpoint dopo ogni ciclo significativo, distinguendo implementazione, evidenze, collaudo utente e idee future. Non ricominciare il progetto da zero.

## 1. Obiettivo e criteri non negoziabili

BeatRender è nato per animare una fotografia a tempo di musica, soprattutto techno, phonk e gabber. È diventato un editor audiovisivo locale, con foto, video, effetti, montaggio, performance live e direzione automatizzata tramite Codex. L'evoluzione non deve sacrificare il risultato originario: l'immagine deve reagire con precisione ai colpi e sembrare trasformarsi dall'interno, non soltanto essere uno sfondo con overlay o zoom.

- Un'unica applicazione/launcher sul Mac Apple Silicon. Non creare installer separati per i due ambienti.
- Priorità: qualità del risultato visivo, precisione ritmica, stabilità e velocità operativa. GUI compatta, sezioni richiudibili, poco ingombro.
- Conservare Classic, Hybrid e PRISM Lab; non sostituire un motore funzionante senza A/B e rollback.
- Non modificare la musica originale con gli effetti visivi. I controlli Audio Master sono separati; REC/replay/export take devono mantenere la politica di audio dry già implementata.
- Non confondere rilevamento dei transienti, beat tracking, struttura musicale, BPM e interpretazione artistica. Un attacco misurato non è necessariamente una cassa isolata, una battuta, un drop o un punto utile per il montaggio.
- Non dichiarare precisione, compatibilità, test o pubblicazione non verificati. Usare misure e confronti ripetibili sullo stesso materiale.
- Evitare dipendenze o nuovi motori se l'infrastruttura attuale basta. Niente refactoring indiscriminato. Per le richieste di montaggio, Codex deve usare l'MCP, non riscrivere il programma.
- Pubblicare le modifiche sul repository; non creare ZIP duplicati salvo richiesta. Congelare una base ripristinabile prima di interventi rischiosi.

## 2. Basi Git verificate

| Branch | Versione | Commit applicativo | Ruolo |
|---|---|---|---|
| `main` | 0.8.6 | `003d1b7ee10979a4149b60f572e600bc1f54184e` | Base dual engine / Precision, da lasciare invariata per ora |
| `experiment/prism-driver` | 0.8.7 | `5602f64db5b8b76259726bfd3479e4a12b3175f6` | Hybrid: punto di rollback provato dall'utente |
| `experiment/mcp-director` | 0.8.8 | `558f0df619573f1eeff3e767cbd8e1f4b7a99a85` | Base corrente per il collaudo Director |

Verificati tramite GitHub il 28/11/2026. Il tree applicativo 0.8.8 comprende 163 file. Dopo l'aggiunta del presente checkpoint, HEAD del branch Director sarà un discendente documentale del commit applicativo indicato, non una diversa versione del programma. Per riprendere, leggere HEAD e controllare il diff rispetto al checkpoint; non sovrascrivere eventuali nuovi commit dell'utente. Il numero di versione autorevole è in `package.json`; alcune sezioni storiche del README e vecchie etichette UI possono riferirsi a versioni precedenti.

## 3. Evoluzione del prodotto e architettura

### Editor Classic fino alla 0.8.4

- Importazione di foto/video e musica; media bin; timeline editabile; trim, speed, split, trascinamento, gap e coda neri; transizioni dip/wipe; occhi per la visibilità.
- Effetti a bande audio (constant/react/both), preset JSON, controlli colore, sensitività, zoom e spettro. 36 effetti in sei famiglie alla 0.8.2.
- Timeline con più tracce video opache: prevale la clip visibile più in alto. Non è un compositor con alpha mixing; non promettere blend/vere dissolvenze incrociate.
- Drop Toolbox e Performance Pad/REC dalla 0.8.3: 12 preset Drop, 13 parametri visivi, inviluppi, JSON separato, inserimento e modifica blocchi. Pad assegnabile a un FX o Drop; impulsi anche consecutivi. REC memorizza cambiamenti e attivazioni sul tempo della musica, replay ed export take. Il take JSON non contiene i media.
- 0.8.4: selezione multipla, Backspace, Undo/Redo, righe FX, menu contestuale trascinabile, playback senza musica, divisori e pannelli compatti, ultima cartella d'importazione.
- Rendering video nativo FFmpeg, anteprima GPU. Il clock musicale è la sorgente della timeline.

### PRISM Lab (0.8.5–0.8.6)

La svolta è nata dall'osservazione dei video di PRISM Lite: deformazioni locali, colore e feedback che lavorano sui pixel reali, con risposta musicale percepita più convincente. Non attribuire a ChatGPT la paternità di PRISM senza evidenza. È stato individuato il repository MIT di Mario Schebly, https://github.com/mariobilly/prism-lite, fissato al commit `8c3694f27530703d7873179f4821972677ea76c5`. La licenza e l'attribuzione restano in `prism-lab/LICENSE`. Sono stati importati 75 file sorgente/configurazione originali; media demo esclusi. Le modifiche successive sono proprie di BeatRender.

PRISM Lab è una finestra Electron indipendente (secondo monitor se disponibile), nello stesso launcher. Proprie impostazioni, player, storage, renderer WebGL2/GLSL multipass, framebuffer di feedback, Web Audio API, modulazione individuale parametri e LFO. Non dipende da Three.js o PixiJS per questo comportamento. Export originale MediaRecorder distinto da FFmpeg Classic. Prima installazione build locale TypeScript/Vite, con dipendenze npm; nessun server Vite necessario durante l'uso. Se la build fallisce, Classic resta disponibile. Il contenitore iniziale nega camera/microfono/MIDI; non confondere eventuali capacità MIDI upstream con una funzione utilizzabile nell'app Classic.

Precision (0.8.6) aggiunge analisi preventiva PCM in worker, campionamento ~5 ms, bande calibrate, flusso spettrale a bassa frequenza, eventi temporali, inviluppi e offset ±250 ms. Original e Precision rimangono confrontabili. Effetto Rhythmic Surface (Liquid Flow, Elastic Shock, Contour Current), preset Liquid Beat, Elastic Impact, Contour Current, Acid Melt, Reactive Portrait. Deformazione delle UV, contorni dell'immagine, distorsione cromatica, non solo overlay. Le barre Elegant Spectrum aggiunte in precedenza (Fine White Lines, Silver Mirror, Ice Center Wave, Ivory Dot Matrix, Soft Rounded Bars) restano opzionali; il loro sviluppo è sospeso perché non è la priorità.

Evidenze riportate nella 0.8.6: otto mix sintetici hold-out, 256 attacchi corretti su 256, 3 eventi extra, errore temporale mediano 3,10 ms, p95 6,38 ms (matching uno a uno ±45 ms). Test shader software OpenGL ES. Questi numeri non misurano il ritardo visivo end-to-end né garantiscono la precisione su tracce reali. Filmato di riferimento di circa 4,7 s: 17 attacchi rilevati senza ground truth. L'utente ha riferito che PRISM funziona; non è una certificazione di tutti i moduli.

### Hybrid Engine (0.8.7)

Decisione importante: non sostituire gli effetti BeatRender con quelli PRISM. Usare il kernel ritmico PRISM per pilotare i nostri Glitch, Flicker, Glow, Shake, Zoom, RGB Split, Punch, Vignette, ecc. Conservare tutti i controlli/preset.

| Audio Driver | Attacchi/Kick | Bass, Mid, High | Sub e texture 16 bande |
|---|---|---|---|
| Classic (default) | Classic | Classic | Classic |
| Hybrid | PRISM Precision | Classic | Classic |
| PRISM Precision | PRISM Precision | PRISM | Classic |

Il kernel condiviso nasce da `prism-lab/src/audio/precision.mjs` e `flux.mjs`; `tools/build-prism-driver.cjs` genera `prism-driver-kernel.js`. `prism-driver.js` gestisce il worker e l'adattatore; preview ed export campionano lo stesso driver. Attack/Hold/Decay, offset visivo, sensitivity; l'offset non sposta l'audio. Constant FX, Drop e Pad manuali indipendenti. REC conserva il driver; i take vecchi senza driver usano Classic. Durante analisi/fallimento, anteprima Classic esplicita, REC ed export bloccati per il driver richiesto fino a quando è pronto. Limite attuale PCM 120 milioni di campioni su massimo otto canali; timeout worker 180 s.

**Conferma utente del 28/11:** dopo la prova della nuova integrazione: «si molto meglio». È un riscontro positivo diretto sul risultato percepito; non rappresenta una misura strumentale o una verifica di ogni export. Non rompere questa versione. Il branch `experiment/prism-driver` rimane il rollback di riferimento.

## 4. Codex Director (0.8.8): cosa è già disponibile

L'utente importa personalmente i file. Codex deve effettuare l'editing dentro la stessa applicazione aperta, velocemente e senza simulare click, ricodificare esternamente ogni frammento o modificare i file sorgente. Riceve i dati numerici dell'analisi PRISM, non deve dedurre il ritmo da screenshot dello spettro. Ispeziona pochi fotogrammi rappresentativi per valutare la composizione. Il piano automatico è una base da rifinire, non una garanzia di regia creativa.

**Decisione timeline finale:** l'utente aveva ipotizzato cinque tracce (3 sorgenti, una temporanea per tagli, una finale) per aiutare Codex, non perché desiderasse personalmente cinque tracce. Dopo valutazione, ha approvato **due tracce video di default, V1 Edit e V2 Inserts**, compatte e richiudibili. Media Bin contiene le sorgenti; gli estratti sono riferimenti non distruttivi alle porzioni dei file. Tracce extra legacy restano disponibili. FX e A1 Music restano. Collassare una riga cambia solo la GUI; occhio distinto per la visibilità in anteprima/export. V2 opaca sopra V1, niente blending alpha per ora. Non introdurre cinque tracce o un nuovo compositor come prerequisito per il primo test.

MCP locale STDIO avviato da Codex, socket Unix privato, token di sessione, directory 0700 / socket e metadati 0600. Attivazione manuale MCP ON/OFF (default OFF). Stesso utente macOS e stessa macchina, nessun servizio cloud o pacchetto Node aggiuntivo per MCP. Comandi validati; niente shell arbitraria o accesso a file per percorso; operazioni di editing atomiche, revisioni per concorrenza, Undo/Redo. Il server agisce sul Classic/Hybrid editor aperto, non sulla finestra PRISM Lab.

File principali: `director-core.js`, `director-ui.js`, `desktop/director-bridge.cjs`, `mcp/server.cjs`, `mcp/tools.cjs`, `mcp/local-transport.cjs`, `tests/director.test.cjs`, `tests/director-mcp.test.cjs`. Guide complete: [AGENTS.md](AGENTS.md), [docs/CODEX-MCP.md](docs/CODEX-MCP.md), [docs/PRISM-DRIVER.md](docs/PRISM-DRIVER.md).

Tool esistenti: `get_state`, `get_effects`, `analyze_music`, `inspect_media`, `plan_montage`, `apply_montage`, `edit_timeline`, `set_audio_driver`, `seek`, `preview_frame`, `undo`, `redo`, `open_export`. L'analisi restituisce eventi [tempo, intensità], finestre energetiche, tempo stimato quando coerente, paginazione. Nessun riconoscimento semantico dei drop validato. L'export panel viene aperto, il salvataggio va avviato/confermato dall'utente. Le modifiche con sostituzione integrale del montaggio richiedono autorizzazione esplicita. Non cambiare audio mix; non usare flash aggressivi di default.

Evidenze riportate dal precedente ciclo: 68 controlli Director + 39 MCP (107 totali), test socket reale e processo STDIO, simulazione IPC renderer, test Classic/Hybrid/FFmpeg. Il vecchio test `prism-integration` non era stato rieseguito nel ciclo 0.8.8. Questi test non sono stati rieseguiti durante la scrittura di questo checkpoint. **Il collaudo effettivo Codex + GUI Electron + qualità del montaggio reale non è ancora fatto.**

## 5. Prossimo passo immediato: collaudo locale (previsto 29/11/2026)

Congelare funzionalità: l'utente ha detto che proverà la 0.8.8 il giorno successivo. Non aggiungere marker o MIDI prima del primo test, salvo richiesta esplicita.

1. Verificare che il branch Director sia quello installato e che il nuovo commit documentale non alteri il codice. Aprire `Avvia-Mac.command`.
2. Importare musica e alcuni video/foto. Controllare che Hybrid e preview funzionino ancora.
3. Attivare MCP. Da Terminale nella cartella sorgente:

```bash
codex mcp add beatrender -- "$(command -v node)" "$PWD/mcp/server.cjs"
codex mcp list
```

Se già registrato, non duplicare il server; controllare percorso assoluto. Aprire una nuova sessione Codex nella cartella sorgente, sul Mac locale. Leggere AGENTS.md e docs/CODEX-MCP.md. Se richiesto, autorizzare il socket locale, non disabilitare globalmente il sandbox.

4. Chiedere a Codex un montaggio di prova breve, poi estendere. Usare lo stesso brano e gli stessi effetti della prova Hybrid. Prima `get_state`, poi `analyze_music` fino a ready, `inspect_media`, `plan_montage`, revisione fresca e applicazione. Verificare `get_state`, `seek`, `preview_frame`.
5. Verificare tagli, copertura, corretta selezione sorgenti, effetti, sincro percepito, assenza di modifiche all'audio, Undo/Redo, editabilità manuale, e preview vs export. Provare due tracce, collapse ed eye separati. Testare colpi ravvicinati.
6. Esportare dal pannello nativo dopo revisione. Non chiamare l'operazione conclusa se manca il file.
7. In caso di problemi, correggere il problema isolato, mantenere la base 0.8.7. Eseguire `npm run test:director`, `npm run test:prism-driver`, `npm run test:prism-precision`, `npm test`, `npm run test:encode`, `npm run test:video` quando disponibili. Registrare risultati e ambiente. Non fondere i branch automaticamente.

Prompt di collaudo: «Leggi AGENTS.md e docs/CODEX-MCP.md. Utilizza l'MCP beatrender per realizzare un videoclip professionale con i media già importati. Analizza il ritmo tramite PRISM Precision, usa Hybrid, seleziona le sequenze migliori e sincronizza tagli, transizioni ed effetti con la musica. Esegui il montaggio direttamente nella timeline di BeatRender. Controlla fotogrammi rappresentativi e correggi i problemi. Non modificare il sorgente, i media originali o l'audio. Lascia il montaggio pronto per l'export.»

## 6. Prossimo aggiornamento concordato: Cue Markers

**Stato: richiesto e approvato come prossima funzionalità, non implementato in 0.8.8. Priorità prima del MIDI, dopo collaudo Director.**

Motivazione esplicita dell'utente: il Performance Pad + Drop Toolbox è una soluzione tattica al limite degli algoritmi, perché permette di colpire esattamente i punti musicali scelti dall'orecchio, anche quando sono consecutivi e molto ravvicinati. L'algoritmo non riesce necessariamente a mettere insieme la composizione artistica e il ritmo da solo. Non eliminare il Pad o sostituirlo con una griglia automatica.

Workflow approvato:
- Primo ascolto del brano: individuare i passaggi musicali.
- Secondo ascolto: premere un tasto per aggiungere segnaposto nei punti esatti.
- Terzo ascolto/performance: avviare REC, seguire i marker e usare il Pad (Drop o FX). Rivedere ed esportare.

Requisiti concordati:
- Traccia Cue Markers compatta e richiudibile, allineata al righello musicale sopra/vicino ad A1, con indicatori verticali discreti. Non occupare inutilmente la GUI. La chiusura non cancella marker e non modifica il rendering.
- Tasto M e pulsante Add Marker; timestamp preso dall'effettivo playhead / clock musicale, anche durante riproduzione. Non mettere il marker sul frame visuale approssimato se il tempo audio è disponibile.
- Numero di marker non arbitrariamente limitato dall'interfaccia, supporto a eventi consecutivi/ravvicinati senza debounce che ne perda qualcuno; gestire limiti di memoria ragionevoli. Colori, nomi, spostamento, cancellazione e navigazione precedente/successivo.
- I cue sono **riferimenti** e non attivano effetti automaticamente. Non confonderli con In/Out o con i blocchi Drop/FX. Non generano video da soli.
- Snap del Pad ai cue **opzionale e disattivato di default**. Utile per piccoli ritardi umani, ma non deve fondere o saltare marker vicini. Non alterare gli attacchi intenzionali. L'algoritmo di snap e la tolleranza esatta sono da scegliere/testare, non ancora concordati.
- Esporre i cue all'MCP così Codex può rispettare le indicazioni artistiche dell'utente, anche quando differiscono dai transienti rilevati. Il controllo dei marker da parte di Codex dovrà essere esplicito, validato e reversibile; non sovrascrivere i cue dell'utente senza autorizzazione.

Proposta tecnica da validare, non codice già esistente: modello Cue separato dai clip/FX e dagli In/Out, timestamp in secondi del brano, ID stabili, ordinamento, nome/colore, Undo/Redo e import/export JSON dedicato o estensione compatibile del progetto/take. Collegare marker al brano corretto per evitare riutilizzo accidentale quando si importa un'altra canzone. Mostrare cue nel monitor anche durante REC senza modificare il segnale audio. Per lo snap, usare una finestra temporale esplicita, determinismo e comportamento documentato per cue equidistanti o già utilizzati; evitare di quantizzare forzatamente due pressioni consecutive sullo stesso cue. La registrazione deve conservare il timing effettivo quando snap OFF. Non introdurre questa proposta come requisito già implementato.

Gate di accettazione: M durante playback e da fermo; marker ravvicinati senza perdite; no effetti attivati da soli; undo, spostamento/cancellazione/navigazione, collapse; coerenza dopo seek/loop e import brano; Pad/REC/replay/export identici con snap OFF; snap ON verificato anche per coppie ravvicinate e pressioni ripetute; lettura cue via MCP; nessun cambio dei kernel ritmici o regressione GUI.

## 7. Roadmap successiva: controller MIDI esterno (idea concordata)

L'utente vuole poter mappare controller come in Ableton, per pilotare visivi e player. **Stato: proposta futura, non implementata nel Classic editor.** Prima Cue Markers, prima ancora test Codex Director. Non acquistare hardware né dichiarare compatibilità prima dei test.

- MIDI Learn: selezionare un parametro o azione e muovere il controllo fisico; memorizzare mapping. Fader → intensità FX; knob → zoom/colori/deformazioni; pad → Glitch/Flicker/Drop; pulsanti → Play/Pause/Stop/Loop/REC; encoder → playhead; candidato Marker add/next/prev.
- Mappature persistenti JSON, import/export/reset, device/channel/CC/note, supporto press/release e toggle/momentary ove utile. Soft Takeover per fader/knob assoluti così non saltano i valori.
- Registrare la performance MIDI via il sistema REC esistente: input fisico e input GUI devono chiamare le stesse azioni e usare il tempo musicale. Non iniettare eventi tastiera o manipolare l'audio.
- Valutare Web MIDI API in Electron con permessi espliciti e limitati; considerare il codice upstream `prism-lab/src/midi/` solo come riferimento riutilizzabile con attribuzione. La configurazione di isolamento attuale non autorizza hardware MIDI in PRISM Lab. Non dichiarare il supporto effettivo prima di un test dispositivo sul Mac. Nessun accesso SysEx non necessario.
- Candidati hardware discussi a titolo di esempio, non acquisti: Akai MIDImix, Novation Launchpad, Korg nanoKONTROL2.
- Test di mapping, scollegamento/riconnessione, note ravvicinate, latch/hold, loop/seek, REC e replay/export, salvataggio mappe e rollback.

## 8. Priorità future non immediate

Migliorare interpretazione delle sezioni e drop con evidenza reale e indicazioni dell'utente; non inventare beat assenti. Migliorare trasformazione interna delle foto, qualità estetica e latenza effettiva con A/B. Vero compositing alpha e dissolvenze incrociate solo dopo stabilità e necessità dimostrata; non richiesti per il primo montaggio Codex. Non espandere i visualizer adesso. Non trasformare il progetto in una workstation ancora più complessa prima di collaudare quella esistente.

## 9. Nota per il prossimo agente

Leggi questo file per primo, poi AGENTS.md, docs/CODEX-MCP.md, docs/PRISM-DRIVER.md e verifica git. Distingui sempre le funzionalità esistenti dalle idee elencate qui. Il prossimo lavoro è **collaudare Director 0.8.8**; non iniziare d'ufficio Marker o MIDI. L'utente ha confermato il miglioramento percepito Hybrid; proteggere quello stato. Dopo il collaudo, riprendere dall'ultimo problema reale oppure Cue Markers, secondo la richiesta. Conservare gli hash, le decisioni, i risultati e i blocker, aggiornare questo file senza cancellare la storia utile. Non promettere lavoro in background.


## 10. Recupero conversazioni e manutenzione permanente (29/11/2026)

Verifica GitHub nella nuova chat: package.json conferma 0.8.8; rispetto a 558f0df619573f1eeff3e767cbd8e1f4b7a99a85 il branch conteneva un solo commit documentale (AGENTS.md, BEATRENDERUPDATE.md, CHANGELOG-IT.md, README.md), nessuna modifica applicativa. Non verificata la copia locale Mac. Creato [RECOVERY-PROMPT.md](RECOVERY-PROMPT.md), commit documentale 6394af203867ea74333038a8476a323e47aa67a4. L'utente richiede aggiornamento del checkpoint su GitHub dopo ogni modifica significativa, decisione, test o blocker, senza attendere la fine della chat. Aggiornare le altre guide se pertinenti e verificare la pubblicazione. Il prossimo passo resta il collaudo Director 0.8.8. Nessun test applicativo rieseguito e nessuna modifica al codice in questa sessione di recupero.

## Riscontro utente — 29/11/2026, 12:11 CET

L'utente riferisce che il Circular visualizer con Hybrid · PRISM Kick appare più reattivo, gradevole e meglio sincronizzato con la musica. Screenshot: brano I Still Feel The Same.wav, sensibilità 632%, 854 attacchi riportati dall'interfaccia. Riscontro qualitativo soggettivo, non benchmark controllato né prova di accuratezza assoluta. Non modificare il driver o assumere 632% come default universale sulla base di questa prova. Il collaudo MCP è rinviato su richiesta dell'utente; priorità Cue Markers, pulsante rosso a destra di Clear, distinto da REC, scorciatoia M. Nessuna implementazione o test applicativo eseguito in questo aggiornamento documentale.

## Sessione di calibrazione audio e nuovo requisito GUI — 29/11/2026

- L'utente vuole salvare continuativamente su GitHub tutte le discussioni rilevanti per BeatRender, incluse osservazioni, idee, decisioni, prove e problemi, anche in assenza di modifiche al codice. Aggiornare questo checkpoint durante ogni sessione, senza aspettare il limite della chat. Usare RECOVERY-PROMPT.md per la ripresa.
- Calibrazione Hybrid: confronto proposto sul medesimo loop di circa 15 secondi, stessa immagine/preset e altri parametri invariati, sensitivity 100/300/600/900/1200% (ultimo solo se consentito; valori sperimentali, non risultati). Osservare sincronismo, dinamica fra colpi, recupero e saturazione. Aggiornamento durante playback previsto ma non verificato direttamente nella GUI. Non imporre una sensitivity universale. Formula esatta dello slider non verificata nel sorgente in questa discussione.
- Distinguere spettro FFT, visualizer a 16 bande e segnali che pilotano gli effetti: la documentazione PRISM-DRIVER.md indica che Hybrid usa PRISM per Kick/Beat e Classic per Bass/Mid/High/Sub/16 bande; PRISM Precision usa anche i propri inviluppi low/mid/high. Non equiparare bande a strumenti isolati. Separazione in stem (voce/batteria/basso/altro) discussa come possibilità futura, non approvata per implementazione. Verificare nel codice il routing effettivo del Circular Visualizer e del Glitch prima di attribuire il miglioramento a un identico impulso. Il riscontro estetico dell'utente non dimostra accuratezza temporale assoluta.
- Beat sync: default documentati Attack 5 ms, Hold 18 ms, Decay 85 ms, Timing offset 0 ms nella schermata utente. Sensitivity scala l'intensità del colpo prima del decay; offset sposta l'impulso visivo, non l'audio. Prove suggerite (non validate): 1/5/40, 2/15/65, 10/25/140, 30/40/250 ms; confrontare soprattutto decay 40 vs 250 mantenendo gli altri parametri identici. Generata foto di prova cinematografica con volto, neon rosso/ciano e scale per rendere leggibili deformazioni, RGB split, zoom e glitch; asset nella chat, non caricato nel repo.
- **NUOVO REQUISITO APPROVATO DALL'UTENTE: pulsante di ripristino accanto a ogni selettore di valore.** Ogni controllo regolabile deve poter tornare individualmente al proprio valore originale. Proposta tecnica da validare: piccolo pulsante con icona reset, tooltip con default, accanto a slider/campi numerici/selettori di parametri; usare la definizione autorevole dei default esistenti, non valori inventati o l'ultimo preset caricato. Reset singolo, non globale; aggiornare GUI e stato effettivo attraverso il normale percorso del controllo, mantenere gli altri valori invariati, preservare preview/export/REC e Undo ove già supportato. Verificare i default specifici per modalità e per effetti, e distinguere selettori di parametri da selezione di asset, preset e comandi di trasporto. Nessun reset deve cancellare media o timeline. Testare almeno sensitivity, Attack/Hold/Decay, offset, effetti, colore e Audio Master. Requisito da implementare, non ancora presente o collaudato. Nessun codice modificato in questo aggiornamento.
- Priorità corrente: MCP rinviato; Cue Markers e reset individuali GUI da pianificare nel prossimo ciclo secondo indicazioni utente; MIDI successivo. Non alterare Hybrid senza evidenze.

## Preset visivi e calibrazione audio — proposta da valutare

L'utente chiede se passando da CRT/VHS a un altro preset debba cambiare anche Audio Sensitivity. Raccomandazione (non ancora approvata): separare preset estetici da calibrazione globale del brano (sensitivity, driver, Attack/Hold/Decay, offset); mantenere intensità e bande dei singoli effetti nel preset. Eventuale opzione esplicita Include Audio Settings per richiamare anche la calibrazione, disattivata di default; preservare compatibilità JSON e replay/REC. La documentazione attuale indica che i preset JSON possono contenere controls.sensitivity e altri parametri audio, ma non è stato verificato il comportamento specifico di CRT/VHS nel codice. Nessuna modifica applicativa.

## Diagnostic Lab — workflow manuale JSON → Play → report (29/11/2026)

Requisito chiarito dall'utente: riutilizzare il sistema di importazione dei preset JSON già disponibile. L'assistente fornisce una configurazione; l'utente la incolla, avvia Play normalmente e restituisce un output numerico accurato da interpretare senza guardare la fotografia o registrare lo schermo. Nessun MCP/Codex necessario. Proposta GUI minima: Diagnostics ON/OFF, armare la cattura prima del Play, Stop & Copy Report (anche Save JSON per tracce lunghe). Registrare configurazione effettiva iniziale, modifiche durante playback, versione/commit, driver effettivo e stato ready/fallback, clock media e timestamp monotoni, attacchi/forza grezzi, bande grezze e post-sensitivity, inviluppi, livello per effetto e modalità/banda, parametri effettivamente inviati al renderer, frame realmente elaborati, errori GPU e metriche pixel misurate prima/dopo ciascun effetto isolato o in pass diagnostici deterministici. Un log dei soli parametri non dimostra l'effetto sul framebuffer. Evitare screenshot/video come requisito di scambio. Report sintetico con dettaglio JSON e PASS/FAIL/INCONCLUSIVE/NOT_RUN; non simulare misure mancanti. Per timing assoluto usare fixture audio con transienti di riferimento indipendenti, non i timestamp dello stesso detector come ground truth. Per foto generica usare confronto a frame equivalenti con/senza effetto, seed e stato temporale controllati; se non confrontabile, INCONCLUSIVE. Misurare risoluzione e FPS effettivi; a 60 fps i frame distano circa 16,7 ms, quindi inviluppi di 5 ms vanno misurati separatamente a livello numerico, non dedotti da frame. Separare benchmark diagnostico con readback GPU da test prestazioni live (overhead), non alterare audio, clock o preset. Verifica preview ed export distinta. Nessuna certificazione di estetica o latenza fisica schermo/altoparlanti dai soli log.

Verifica sorgente 0.8.8: preset.js accetta version 1, controls.sensitivity 0–1200, audioDriver classic/hybrid/prism, prismAttack, prismHold, prismDecay, beatOffset e effetti con on/value/mode/band; preset parziali mantengono parametri omessi. L'effetto Digital Block Glitch ha ID blocks. offline.js definisce applySensitivity(x,g)=g*x/(1+(g-1)*x) con x limitato 0..1, g>=0 e g=0 restituisce 0. prism-driver.js applica la curva alla forza dell'attacco prima dell'inviluppo, preservando la durata; Hybrid conserva le altre bande Classic. preset.js calcola level=0 se spento, altrimenti value/100 moltiplicato per 1 (constant), energia della banda (react), oppure 0.35+0.65*energia (both). Queste sono formule di sorgente, non prove di comportamento del renderer end-to-end. Esistono già tests/prism-driver.test.mjs e test di preview/export in package.json: riutilizzarli, non reinventarli. Nessun nuovo runner o diagnostica implementato; nessun test eseguito. Prossimo passo: definire formato di cattura e implementare sulla pipeline reale dopo approvazione; preservare preset v1 e aggiungere diagnostica separata dal formato preset, senza obbligare l'utente a nuovi manifest. Questo requisito non sostituisce automaticamente Cue Markers e reset individuale: priorità da concordare.

## Batch prossimo aggiornamento — decisione utente 29/11/2026

L'utente approva l'aggiunta del Diagnostic Lab alla lista delle modifiche e chiede di continuare a raccogliere le richieste, realizzandole insieme in un unico aggiornamento da consegnare, evitando download di numerosi ZIP intermedi. Non pubblicare pacchetti da scaricare per ciascuna singola funzione; sono ammessi commit interni incrementali e test isolati per ridurre il rischio, seguiti da test integrati e una sola consegna. Per ora fase di raccolta requisiti, non avviare l'implementazione o creare una release prima della chiusura del batch.

Backlog corrente:
1. Cue Markers: approvato; pulsante rosso a destra di Clear, scorciatoia M, distinto da REC, inserimento durante Play e gestione marker secondo §6.
2. Reset individuale accanto a ogni selettore di parametro: approvato, ripristino default autorevole senza alterare gli altri valori.
3. Diagnostic Lab: approvato; JSON preset esistente → Play → Stop & Copy Report / Save JSON, senza MCP; diagnostica numerica verificabile della pipeline audio, effetti e pixel con limiti espliciti, come nella sezione precedente. Da implementare e validare, non ancora disponibile.
4. Separazione dei preset visivi dalla calibrazione audio globale (eventuale Include Audio Settings): proposta da confermare; verificare compatibilità dei preset storici prima di cambiare comportamento.

MIDI Learn resta in roadmap successiva, non incluso automaticamente nel prossimo batch; collaudo MCP sospeso su richiesta utente, integrazione da conservare. Conservare Hybrid e le altre baseline. Ordine tecnico suggerito (non vincolante): strumentazione diagnostica e test di base, modifiche GUI/marker, eventuale gestione preset se approvata, regressione integrata e consegna unica. Versione 0.8.9 solo candidata, non pubblicata. Nessun codice modificato o test eseguito in questo aggiornamento documentale.

## Diagnostic Lab — copertura globale controlli e piano test JSON

Estensione richiesta/discussa per 0.8.9: durante il playback manuale osservare tutti i controlli dell'app (pulsanti, slider, selettori, scorciatoie, preset, reset, trasporto, marker, timeline, Performance Pad, REC, export). Registrare ID semantico, timestamp monotono/media time, stato precedente e nuovo, azione richiesta/applicata/rifiutata, risultato e cambiamenti indiretti. Inventario e copertura esplicita, NOT_RUN o UNINSTRUMENTED per ciò che non è esercitato/strumentato; un click non dimostra l'esito. Cattura solo locale e quando Diagnostics è attivo, nessuna credenziale, input estraneo o percorso assoluto superfluo. Monitorare sensitivity, livelli per banda/effetto, driver effettivo e fallback, inviluppi, frame e metriche pixel; distinguere overhead della cattura e campioni persi.

Proposta A/B/C Compare: stesso segmento audio, foto, preset, parametri, risoluzione/FPS, stato iniziale e seed; cambiare solo Classic/Hybrid/PRISM Precision, attendere readiness, confrontare attacchi, energie, inviluppi, livelli effettivi e pixel a tempi media equivalenti, senza confondere fallback con driver richiesto. Per valutare accuratezza assoluta degli attacchi serve ground truth indipendente. Non dichiarare qualità estetica dal solo report.

L'utente chiede se il JSON fornito dall'assistente possa cambiare ogni voce. Preset v1 attuale supporta solo campi ammessi dal validatore; non può azionare ogni comando. Proposta per Diagnostic Lab: mantenere preset v1 compatibile; aggiungere piano test JSON dichiarativo versionato, con azioni e parametri tipizzati e registrati in allowlist, senza esecuzione di codice arbitrario, shell, percorsi arbitrari o accesso esterno. Caricamento e avvio esplicito dall'utente, preview del piano, stop/cancel, limiti di durata e numero azioni, snapshot/rollback della configurazione e stato controllato. Azioni riusano gli handler reali dell'app: impostare valori e driver, attivare effetti, selezionare preset, play/pause/stop, seek/loop, pad, marker e reset dove disponibili. Operazioni che scrivono file o sostituiscono progetto richiedono conferma separata; niente modifiche ai media originali. Dati non osservabili riportati esplicitamente. Esempio concettuale: riprodurre lo stesso intervallo con Hybrid e sensitivity 100/600/1200, poi confrontare driver a sensitivity fissa; un unico report JSON con configurazione effettiva, eventi e misure prima/dopo. Non confondere logging manuale con automazione; entrambi previsti, senza MCP. Nessun formato definitivo, codice o test implementato; proposta da integrare nel batch unico, senza nuovi ZIP intermedi.

## Collaudo Diagnostic Lab — piano 01

Piano ripetibile: [test-driver-sensitivity-01.json](docs/diagnostics/test-driver-sensitivity-01.json). Verificato con DiagnosticCore.validatePlan e il validatore preset effettivo, usando base valida di prova in V8: 17 passi, 7 segmenti, 51 secondi nominali di playback. Non eseguito nella GUI. Importare brano ritmico e foto coprente 0–8 s, senza blocchi FX o transizioni, MCP/REC/replay spenti, Pixel probes attivo, Diagnostics OFF. Incollare nel JSON Presets, Apply JSON, poi Play oppure Run plan. Non intervenire durante l'esecuzione; attendere fine e usare Save JSON per ottenere report integrale. Confronta Hybrid a 0/100/600/1200%, Classic e PRISM a 600%, Glitch blocks reattivo su beat a 80%, ring/ringPulse, e controllo positivo blocks constant 80%. Il piano disattiva temporaneamente DJ e Audio Master, resetta gli effetti globali, usa lo stesso segmento; rollback finale da verificare. Sensitivity 0 deve azzerare il livello del glitch reattivo; modalità constant deve dare 0.8 a parità di gate. Controllare fallback, tracce 5 ms, frame, pixel, step e rollback, senza assumere verità musicale indipendente. Nessun risultato GUI ancora disponibile.

## Esito collaudo utente Diagnostic Lab — piano 01 (29/11/2026)

**GO circoscritto alla prima prova locale. NO-GO a certificazione globale.** Report utente 0.8.9 / Electron 40.10.6, audio 220.48 s stereo 44.1 kHz, foto, preview 960×540. Ricevuto report compatto (`detailOmitted:true`), non il JSON integrale. Piano 17/17 passi, 7/7 segmenti; tempo parete 58.849 s, 51 s nominali di playback. 2.200 frame registrati (1.913 nei segmenti in playback), 98 eventi, 24 cambiamenti di stato, 115 probe pixel MEASURED, zero drawErrors in tutti i gruppi, nessuna perdita nei buffer diagnostici, nessun evento error, rollback MODEL_RESTORED riportato. Fallback Classic durante analisi iniziale PRISM; nessun fallback nei segmenti riprodotti. Versione indicata nel report 0.8.9; hash applicativo locale non incluso, non attribuire con certezza a uno specifico commit.

Picchi energia (Bass/Mid/High/Kick), sensibilità Hybrid: 0% 0/0/0/0; 100% 44.56/61.53/64.36/100; 600% 82.83/91.97/91.46/100; 1200% 90.61/94.78/95.71/100. Picco blocks reattivo: 0/0.8/0.8/0.8; ringPulse: 0/1/1/1. Classic 600%: Kick 0.96406, blocks 0.771248; PRISM 600%: Kick 1, blocks 0.8. I picchi uguali non dimostrano sensibilità inefficace; mancano medie e distribuzioni a tempi equivalenti. Peak clipping/near-saturation dinamica da valutare su tracce integrali, non dedurre frequenza di saturazione dai soli massimi. Classic transient 702, rhythm 547, PRISM 854 eventi sull'intero brano: conteggio, non accuratezza. Nessun ground truth indipendente.

Pixel probe effettivi: ring 84/84 con delta non nullo; ringPulse 13/13; blocks 15/18. Controllo positivo blocks constant 0.8: 3/3 con 47.50–50.91% pixel modificati e meanAbs normalizzato RGB 0.04676–0.05311. Tre probe blocks a livelli 0.001039, 0.017662 e 0.051805 hanno delta zero; shader renderer.js usa condizione hash>1.-f[18]*.7 per attivare gli spostamenti di blocchi, quindi è plausibile che livelli deboli non attivino alcuna banda in un frame; non classificare come bug senza test controllato. Probe non allineati tra run: non confrontare direttamente i loro delta medi come qualità driver. Ring constant rimane visibile a sensitivity zero, ringPulse e blocks reattivi si azzerano come previsto.

Prestazioni osservate in modalità diagnostica: 1.913 frame in 51 s nominali ≈37.5 FPS; nessuna prova di frame rate senza diagnostica. Costo readback+ridisegno: mediana 15.3 ms, p95 23.27 ms, max 119.8 ms (durante attesa iniziale; durante segmenti max 61.6 ms). Possibile influenza della strumentazione e della schedulazione; confrontare con Pixel probes OFF prima di ottimizzare il motore. Due click Play durante attesa iniziale registrati; il piano ha proseguito correttamente. Copertura inventario 629 NOT_RUN, 12 OBSERVED_NOT_CERTIFIED (ID, non numero di funzioni). Non promuovere a test di tutti i controlli, DJ, cue, export o reset individuali.

**Prossima azione:** chiedere all'utente Save JSON nel Diagnostic Lab per recuperare il file integrale dello stesso test, se ancora presente, senza ripeterlo. Mancano righe dei 10.200 campioni numerici a 5 ms, frame individuali e timestamp degli attacchi. Con essi verificare formula per-frame, distribuzioni/duty cycle, tempi dei trigger e parità Hybrid/PRISM sulle stesse coordinate temporali. Poi eventuale confronto Pixel probes OFF e test separati su tutti gli FX/DJ/reset/cue. Miglioramento diagnostico proposto: report sintetico per segmenti con quantili, mean, durata sopra soglia, controllo esplicito degli invarianti, oltre ai picchi. Nessuna modifica applicativa in questo aggiornamento. Conservati solo aggregati e risultati, non il report grezzo o identificativi media dell'utente.

## Report integrale del piano 01 e nuovi piani FX 02/03

Ricevuto JSON integrale (4.608.218 byte, 2.200 frame, 10.200 righe di analisi 5 ms, 115 probe). Analisi numerica indipendente in Python dei dati utente: su 1.913 frame in playback, 0 drawErrors, 0 frame blank, 0 fallback, errore massimo tra livello blocks e 0.8×beat (o 0.8 in segmento constant) = 0, errore massimo ringPulse rispetto a beat = 0. Hybrid/PRISM a gain 6: beatRaw/beatEffective identici nei 1.600 tempi della griglia comune (errore max 0 alla precisione del report). Classic/Hybrid a gain 6: bass/mid/high/sub identici alla precisione del report. Media beatEff per Hybrid 0/100/600/1200%: 0/0.08157/0.13122/0.14112; campioni beat>=0.95 rispettivamente 0/0.25/0.25/0.6875%; supporto positivo uguale 42.0625% per i tre gain non nulli. Crescita monotona per ogni tempo, rendimenti decrescenti; non modificare sensitivity/driver sulla sola base di questi dati. Classic 600% media beat 0.09551; PRISM 600% 0.13122. DSP DJ in bypass: 402 finestre distinte di telemetria associate a frame in playback, massimo meanAbsDelta 0. Non certifica routing fisico o tutti gli FX. Ritardi campionamento interno rispetto media clock pari a 0 nei frame analizzati; non dimostra latenza audio/video fisica. Rimangono assenti onset di riferimento indipendenti. Nessuna modifica applicativa.

L'utente richiede il collaudo di tutti gli effetti. Pubblicati e verificati con DiagnosticCore.validatePlan e il validatore preset/DJ reale (runtime V8, stato di prova valido, non esecuzione GUI):
- [Piano 02 — 36 FX visivi](docs/diagnostics/test-visual-fx-matrix-02.json), commit 7dcbe10706845926a65d8eb6eff3bd2404122ff0, FNV-1a del JSON compatto 53941426. 99 passi, 49 segmenti, 159 s nominali; baseline senza FX, 36 prove individuali Constant (ringPulse/ringSparks richiedono ring di supporto), 6 gruppi Reactive e 6 Mixed, tutti 36×3 accoppiamenti. 3–6 s per baseline e Constant, 3–7 s per gruppi; Hybrid 600%, envelope 5/18/85 ms e offset 0; bande scelte per effetto, tutti i cinque segnali esercitati; livelli 80%, flash/flicker 25%. Criteri: verificare livelli attesi e assenza di errori per ogni frame; delta pixel misurato per FX isolati. Nei gruppi, verificare soprattutto formule; pixel zero può essere dipendente dal contenuto/fase o da interazioni; non promuovere a certificazione estetica. Pixel probes ON. Non osservare l'anteprima se sensibili a lampeggiamenti.
- [Piano 03 — 20 FX DJ](docs/diagnostics/test-dj-fx-matrix-03.json), commit acfda92add27f439063cb5e9d292582f5c6d155e, FNV-1a f6c00ed1. 70 passi, 29 segmenti, 87 s nominali. Bypass e neutral ON, 6 Color FX e 14 Beat FX separati, fader 0/50%, trim ed EQ -12 dB singolarmente, reset bypass. Stesso segmento 3–6 s, Color 70%, Beat depth 65%/time 250 ms, visual reference blocks react per controllo indipendenza visuale. Pixel probes OFF per questo piano; confrontare telemetria worklet con impostazioni effettive e revisione, scartare transitori/stale windows, bypass delta zero, fader 0 uscita zero, fader 50 RMS circa metà su finestre non silenziose, verifica energia e traccia visiva invariata. Effetti DSP originali non certificati rispetto a console commerciali; non inferire parità export. Volume monitor basso.

Procedura per entrambi: stessa canzone e foto coprente 0–7 s, nessun blocco FX/transizione, audio pronto, MCP/REC/replay/Diagnostics OFF, JSON Presets → incolla tutto → Apply JSON → Run plan (una volta), non interagire; a fine piano Save JSON (non clipboard), rinominare report rispettivamente BR089-Report-02-Visual.json e BR089-Report-03-DJ.json e inviare all'assistente. Il secondo piano separato evita il limite 120 passi/180 s e consente di non sovrascrivere il report precedente. Nessun aggiornamento ZIP necessario; stato locale 0.8.9, commit esatto non verificato tramite report. Attendere esiti prima di intervenire sul motore. Conservati solo risultati aggregati e piani, nessun media/report grezzo.

## Collaudo locale piano 02 — 36 effetti visivi (29/11/2026)

L'utente segnala «nn fun» e allega BeatRender-Diagnostics(1).json. Sintomo esatto non ancora specificato: non è lecito dichiarare che l'intera app funzioni o correggere alla cieca. Analisi integrale del file (14.678.916 byte): piano BR089 Visual FX Matrix 02 completato 99/99 passi e 49/49 segmenti, 169.885 s wall, 6.366 frame totali e 5.977 in playback nei segmenti, 31.800 righe analisi, 316 probe pixel MEASURED, 541 eventi, 149 cambiamenti di stato, zero perdite. Zero errori draw/WebGL, frame blank e fallback nei 5.977 frame in playback. Ricostruite le configurazioni cumulative dai preset del piano e confrontati tutti i livelli FX con le formule constant/react/both su ciascun frame in playback: zero scarti oltre 1e-8 (215.172 confronti). Tutti i 36 effetti hanno almeno un delta pixel positivo nel proprio segmento Constant (ringPulse/ringSparks con ring di supporto). 213 probe in segmenti C; un campione Film Scratches a livello 0.8 ha delta zero, altri positivi. In R 46 probe, 26 FX con delta positivo; in M 48 probe, 35 FX con delta positivo. Film Scratches ha un probe a delta zero in R e uno in M, compatibile con attivazione intermittente dello shader; non concludere bug dal singolo frame. Restano 10 coppie effetto/modalità R e una M senza delta positivo misurato; formule corrette non certificano la resa di ciascun effetto in ogni modalità. Baseline/preset e intervalli test intenzionalmente ripetuti 3–6/7 s, molti FX Constant, perciò non riproduce un normale preset musicale. Rollback dichiarato MODEL_RESTORED, playback volutamente in pausa; buffer delay audio non ripristinati. FPS diagnostici ≈37.59, mediana probe 13.9 ms, p95 19.125 ms, max 58.6 ms. Non certificato export, GUI manuale, tempi fisici, test 03 DJ o completezza di tutti i controlli. Chiedere quale comportamento non funziona (durante il piano, dopo il rollback, oppure avvio del test DJ). Non richiedere ripetizione del piano 02 senza una ragione specifica. Nessuna modifica applicativa; salvati solo aggregati, non file grezzo o identificativi media.

## Piano 03 DJ e cinque preset visivi — 29/11/2026

Report locale integrale piano 03: 70/70 passi, 29/29 segmenti, 96.657 s wall, 3.622 frame totali e 3.276 in playback, zero draw/GL error, blank o fallback nei segmenti, zero perdite. Analisi Python di 667 finestre telemetriche distinte non silenziose con revisione coincidente (23 per segmento). Tutti i 20 FX DJ hanno mediana meanAbsDelta positiva (0.01675–0.06057); non ogni finestra necessariamente non nulla. Bypass, neutral ON e reset bypass: mediana delta zero e RMS ratio 1. Fader 0: max output peak 0; fader 50: mediana RMS ratio 0.5; trim -12 dB: 0.251189. EQ low/mid/hi -12 dB: mediana RMS ratio rispettivamente 0.754926/0.760718/0.969141, risposta presente, non certificazione frequenza. Zero clipping nelle 667 finestre osservate. Le 29 griglie di analisi (17.400 righe totali) identiche a tempi uguali, livello blocks = 0.8×beat con errore 0 nei frame in playback. Confermata separazione del segnale analitico visuale dal DJ durante questo test. Rollback MODEL_RESTORED riportato. Pixel probes erano ON nonostante indicazione OFF: non usare FPS come benchmark normale. Non certificati output fisico, qualità sonora, ogni valore/parametro, hardware, export o automazioni DJ live. Nessun bug bloccante accertato; 11 combinazioni visive R/M ancora senza delta positivo misurato.

Creati cinque preset estetici v1 indipendenti in docs/presets/: Chrome Riot (glitch phonk), Aurora Orbit (neon elastico turchese), Dead Channel 1994 (VHS analogico), Violet Dream (dreamwave particelle e luce), Black Ice (cinematografico monocromatico). Tutti impostano esplicitamente 36 FX e colori/curve, azzerando gli effetti residui; non includono driver, sensitivity, timing audio, volume, DJ o parametri export. Usare preferibilmente Hybrid e sensitivity 600% impostati separatamente. Validati con il vero validatore preset.js e verifica fingerprint canonico coincidente con file consegnati. Non visualizzati in GUI, quindi estetica da verificare. Nessuna modifica applicativa, nessun ZIP necessario. Salvataggio solo aggregati e preset, non report utente.

## Preset creator-inspired — Acid Night Drive

Richiesta utente: ricercare tecniche di creator YouTube e fornire preset JSON direttamente in chat. Riferimenti consultati (descrizioni/tutorial e note dell'autore, non riproduzione dei video): VerticDesigns https://www.youtube.com/watch?v=DYFFcZcL2hQ (bass zoom, shake, RGB split); NAING GYI https://www.youtube.com/watch?v=rNPXWswymp8 (Avee, compositing e RGB split); NO LIMITS PHONK https://nolimitsphonk.com/journal/resurge-visualizer/ (scena notturna, verde acido, attacchi, particelle). Creato preset originale [06_Acid_Night_Drive.json](docs/presets/06_Acid_Night_Drive.json), validato con preset.js effettivo in V8 e riletto dal repo. 13 FX attivi, ring circolare verde, RingPulse Constant per modulazione audio interna dello shader, movimenti reattivi su beat, RGB/high e particelle. Eccezione esplicita rispetto ai cinque preset puramente visivi: configurazione autocontenuta include Hybrid, sensitivity 600%, Attack/Hold/Decay 3/15/90 ms, offset 0, per uso con un solo incolla. Valori creativi da collaudare, non copiati dai creator. Non modifica DJ, master volume o export; nessuna modifica applicativa, estetica non verificata in GUI.

## Preset Solar Prism

Richiesta: nuovo preset completamente diverso da Acid Night Drive, JSON in chat. Creato [07_Solar_Prism.json](docs/presets/07_Solar_Prism.json), visualizer astratto caleidoscopico, grading caldo oro/magenta, wave, zoom e rotazione reattivi, glow e light leaks. Nessun ring, blocks, shake o RGB shift. Tutti i 36 FX impostati esplicitamente, 10 attivi; calibrazione autonoma Hybrid 400%, Attack/Hold/Decay 8/20/140 ms e offset 0. Valori creativi, estetica e dinamica da collaudare in GUI. Validato con preset.js effettivo in V8 e riletto dal repo. Non modifica DJ, master volume o export; nessuna modifica applicativa.

## Preset Liquid Smoke

Creato [08_Liquid_Smoke.json](docs/presets/08_Liquid_Smoke.json), preset originale di approssimazione ottica liquido/fumo con wave, curve, smear, radialBlur, burn, bloom e luce; non contiene simulazione fluida né fumo procedurale reale. 36 FX espliciti, 11 attivi, ring off; Hybrid 400%, Attack/Hold/Decay 14/25/190 ms. Nessuna modifica DJ, master o export. Validato con il sorgente preset.js in V8 e riletto dal repo; resa estetica non collaudata. Nessuna modifica applicativa.

## Nuovo requisito utente — Adaptive FX Director (29/11/2026)

L'utente osserva che i preset mantengono lo stesso stile lungo il brano e richiede cambi automatici di gruppi di effetti in funzione della prevalenza di bassi, medi, alti. Verificato il sorgente 0.8.9: preset v1 accetta solo version/name/controls/colors/curves/effects; effectLevels usa una singola banda per FX, modalità constant/react/both e moltiplicatore di intensità; activeEffects applica gating temporale, pad e drop. Non esiste selezione condizionale automatica di scene basata sulla dominanza nel preset JSON. Non presentare JSON v1 reattivi come un vero director. Le regioni timeline/MCP possono realizzare un montaggio preanalizzato con cambi temporali, ma non costituiscono questo nuovo motore automatico.

Proposta da implementare in aggiornamento successivo, non ancora codice: modalità opt-in Adaptive FX Director con scene indipendenti (bass/mid/high/quiet/balanced, overlay kick), selezione su energie pre-sensitivity del brano originale, normalizzazione e calibrazione robusta per banda (non semplice max delle bande raw né confronto dei livelli saturati), soglia minima per silenzio, margine di cambio, isteresi, permanenza minima e crossfade; parametri iniziali esplorativi, non ottimali certificati: finestra 0.5–1 s, hold 1–2 s, transizione 0.2–0.5 s. Considerare mix tra scene quando bande simili, evitare flicker e tagli a ogni cassa; kick come accento a parte, senza confondere rilevamento attacco e dominanza spettrale. Scene musicali descrittive: bassi = wave/liquid, punch/zoom; medi = scie/wave/sfumature; alti = particles/sparkle/RGB; quiet = grade e movimento discreto; crescendo = maggiore intensità/densità. Smoke/liquid fisici richiedono shader distinti non presenti in 0.8.9; approssimazione ottica solo con FX esistenti. Nuovo formato dati versionato, preset v1 invariati e nessuna esecuzione arbitraria. Preferire analisi precomputata sul tempo audio e timeline di scene deterministica per seek, replay, preview e native export; nessuna alterazione del segnale analitico dovuta al mixer DJ. Diagnostic Lab deve registrare energie normalizzate, classe attiva, motivazione, confidenza, transizioni, pesi scene, timestamp, e confrontare livelli e pixel. Test sintetici per dominanza, livelli di mastering, silenzio, pari energia, cambi rapidi, seek e riproducibilità fra FPS; validazione su più brani e controllo estetico utente. Non assumere che una semplice banda individui strofe/ritornelli/drop o strumenti separati. Stato: requisito acquisito, nessuna implementazione o nuovo ZIP in questo passaggio.

## Preset creativo Spectra — Neon Overdrive 220 (29/11/2026)

Input utente Spectra v0.1.2, analysisId 8fcb40a8-9da6-4044-94de-946843037f20, brano I Still Feel The Same.wav 220.48 s stereo 44.1 kHz, 11024 frame, 854 attacchi PRISM, 18 sezioni, analysisWallMs 1588 / controllerWallMs 1650. 163.43 BPM stimato solo 8/28 finestre. Richiesta stress creativo su tre foto già in timeline. [Preset 10](docs/presets/10_Spectra_Neon_Overdrive_220.json) con 28 cue contigui, transizioni sui cambi spettrali e sugli attacchi misurati più vicini, 36/36 legacy e 50/50 FX LAB esercitati nella valutazione numerica a energia sintetica non nulla. Max 4 legacy, 4 LAB, 8 insieme al centro dei cue. Modalità manuale su mappa Spectra, intensità individuale reattiva/mixed/constant, no modifica timeline, audio driver, sensitivity, mixer, export. Disabilitati i vecchi FX base, base FX LAB vuota e grading neutro; visualizer circle on solo nel cue Cyber pulse (parametri ring dichiarati). Il preset è stato validato e ricalcolato con moduli reali di 0.9.2; resa estetica, prestazioni M1, shader non ancora tutti provati e history export restano da verificare. Non è piano di diagnostica automatica e non prova formalmente ogni shader. Nessun report audio originale caricato su GitHub.

## Preset creativo Spectra — Subzero Pulse 210 (29/11/2026)

L'utente ha confermato verbalmente che Neon Overdrive 220 funzionava bene e i cambi erano appropriati. Nuovo report Spectra: 210 s stereo 44.1 kHz, 25 sezioni, 10.500 frame, 938 attacchi PRISM, 1.476 s motore / 1.540 s controller. Quota di potenza sub+bass 73,55%; BPM stimato ~149,9 concordante tra detector, periodicità bloccata 1/27 PRISM, 12/27 Classic, 2/27 Spectra. Preset [Subzero Pulse 210](docs/presets/11_Spectra_Subzero_Pulse_210.json) con 38 cue contigui, basato su confini misurati, attacchi vicini e suddivisioni creative; 132–145 s trattato come sequenza di impulsi sub con pochi attacchi, non quattro drop musicali certi. Ripartenze intorno a 20.597, 100.598, 145.374, 170.987 e climax 198.780–208.567. 30/36 legacy + 50/50 LAB distinti, max 8 insieme (4 legacy, 4 LAB). Validato roundtrip e 190 campioni intra-cue con motore effettivo, determinismo seek su nove tempi. Keyframe finali posti dentro il cue per evitare rigetto floating point del validatore. Nessuna modifica timeline, audio driver, sensitivity, mixer o export. Reset effetti base e grading, ring off per scelta creativa; override manuali disponibili. No collaudo visivo/M1 su nuovo brano né precisione semantica certificata. Nessun report audio originale pubblicato.

## Prompt Codex / Spectra Visual Director (29/11/2026)

Feedback positivo utente su Subzero Pulse, inclusa precisione percepita del drop. Pubblicato docs/CODEX-SPECTRA-DIRECTOR.md come istruzione permanente per autonomia artistica sugli FX, Spectra, query paginata, schema, applicazione autorizzata e revisione visiva MCP. Verificati 18 tool reali, 9 query e una chiamata apply con validateCall, esempio preset con validatePreset. Nessuna modifica applicativa; nessun MCP live Mac certificato. Aggiornati AGENTS, recovery, guida MCP e README.

## Benchmark utente Mac M1 — 0.9.5 Auto, 29/11/2026

Report reale fornito dall'utente, status done: 1920×1080, 30 FPS, MP4 8 Mbps, requestedMode auto, transport raw, h264_videotoolbox. 6615/6615 renderizzati e codificati (220.5 s nominali), elapsed 123592.1 ms = 53.523 FPS, 1.784× realtime. 4 source uploads, 1654 output calls, 54867456000 B raw, 223656303 B output (8.115 Mbps incluso audio/overhead). Tempi osservati JS: model 1335.4 ms, source 302.4 ms, drawSubmit 581.2 ms, readback 84213.7 ms (68.14%), transportWait 30861.3 ms (24.97%), drain 65.5 ms, finalize 94.9 ms, residuo non attribuito 6137.7 ms. Readback + transportWait = 115075 ms (93.11%). Readback include attesa GPU asincrona, transportWait include backpressure encoder: non sono misure isolate di banda memoria o tempo GPU. Conferma funzionale Auto/VideoToolbox e contatori export su M1, non certificazione pixel/AV sync del file (file non ricevuto). Nessun confronto con 0.9.4 o Turbo ancora. Decisione: prima confrontare Turbo sul medesimo progetto/range 1080p30/8 Mbps e acquisire Copy performance report, controllando resa e sincronizzazione. Se fallback raw o vantaggio insufficiente, valutare PBO/fence WebGL2 o percorso nativo Metal/IOSurface sulla base di misure. Non promettere speedup assoluto o sottrarre tutta la fase readback come tempo eliminabile. Nessuna modifica applicativa in questo passaggio.
