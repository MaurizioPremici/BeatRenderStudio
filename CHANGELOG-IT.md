# 0.9.8 — Software-only, consegna per uso privato

- Correzioni workspace, progetto, pannelli e Obsidian del candidato incluse.
- Calibrazione comparata al percorso GPU/IPC già funzionante, budget ridotto, vantaggio stimato al netto della calibrazione, cache sessione; ottimizzazione buffer stream e fallback sicuro.
- Verifica MP4 cancellabile; regressioni V8 e Node/FFmpeg reali CPU passate. Nessun nuovo motore hardware, nessuna certificazione di speedup M1.

# 0.9.8 — Candidato di validazione (NO-GO consegna)

- Migrazione workspace legacy mediaOpen e salvataggio dimensioni esplicite; schema 1 invariato.
- Soft vignette, Spectrum Analyzer e Timeline aperti di default; Obsidian unica skin UI, luminosità e accento conservati anche da file legacy.
- Calibrazione end-to-end MP4 su percorsi ammessi, endpoint binario locale opzionale, fallback IPC, diagnostica trasporto e verifica finale ffprobe.
- Verifiche Node/FFmpeg CPU e simulazioni passate; collaudo Electron/M1 e margine prestazioni ancora aperti. Nessun ZIP.

# 0.9.7 — Portable Project + Export

- Open, Save, Save As, scorciatoie e recupero dello stato editabile in un unico file .beatrender con media incorporati.
- Schema progetto indipendente dalla versione applicativa; checksum, save atomico, apertura staged e rollback. Supporto futuro mediante lettori/migrazioni, non perdita silenziosa dei dati.
- Nuovo candidato WebGL1 RGB24 lossless e diagnostica separata WebGL2/PBO. Fallback automatico; qualità e timing invariati per contratto.
- 35 verifiche modello V8, 34 verifiche filesystem Node/Linux, 523 simulazioni export/controller. Collaudo GUI/Electron e velocità Mac ancora da misurare.

# 0.9.6 — Single MP4 Export

- Un solo export MP4, scelta encoder automatica, rimosso Turbo; preset WebM migrati a MP4.
- FBO/WebGL2 PBO e packing RGB24 lossless selezionati con test locale, fallback compatibility, diagnostica failure e tempi GPU/readback.
- 184 confronti GPU, 36 nuovi test FFmpeg, 67 regressioni stream, 496 simulazioni controller. Mac prestazioni da misurare.

# 0.9.5 — Turbo Export

- Ridotte letture texture inattive, FBO riusati, pass finale stateless diretto, texSubImage2D e check GL concentrati.
- Turbo MP4 sperimentale: preflight WebCodecs, IPC H264 compresso, FFmpeg stream copy CFR, verifica prima di salvataggio, fallback Auto in preflight.
- Copy performance report con tempi e trasferimenti. Default Auto invariato; nessun taglio qualità/FPS/risoluzione. Compressione browser differente possibile.
- 84 GPU A/B, 31 mux FFmpeg reale, 25 WebCodecs mock, 253 controller/UI simulati. Collaudo Mac e benchmark ancora aperti.

# 0.9.4 — Export Performance

- Riutilizzo texture still/blank, batch RGBA limitati, sovrapposizione render/IPC, mantenimento frame count e timeline.
- Auto VideoToolbox con probe e fallback CPU; modalità Software, WebM invariato.
- Progress reale separato render/encode, FPS, ETA render, size, fase, annullamento e salvataggio atomico.
- 67 encoder FFmpeg + 24 span FFmpeg + 24 core Node + 109 controller/UI simulato. Mac/GPU/VideoToolbox e tempi export completo ancora da verificare.

# 0.9.3 — Spectrum Visualizer

- 10 stili nel canvas effettivo, pannello richiudibile, posizione X/Y, opacità, scale, width/height, gradient colors, gain, thickness.
- Regia temporale spectrumOverlay nelle scene/cue, override manuale, copia preset completo, MCP 19° comando, diagnostica e rollback.
- Verificati 30 casi stile/formato e 49 check WebGL reali su Linux, 71 core. Mac/FFmpeg ancora da collaudare.

# 0.9.2 — Correzione compositor foto e skin

- Corretto errore WebGL 1282 nella copia del framebuffer opaco in RGBA, verificato con foto reale su Chromium/SwiftShader. Direct FBO e fallback foto originale.
- Sospesi rendering onerosi durante import; aggiornamento media bin senza ricostruzione completa della timeline; rimossa scrittura nera ridondante. Nessun benchmark Mac ancora.
- Dieci skin scure, luminosità UI 65–145%, accent picker, copia JSON palette e persistenza. Media bin con ellissi e pulsanti sempre contenuti.
- Tre shader provati su contesto WebGL reale, 503 assertion temi, harness locale per regressione. FX LAB completo e export Mac ancora da collaudare.

# 0.9.0 — Adaptive FX Director (candidato sperimentale)

- Regia automatica basata su attività spettrale relativa, manuale a intervalli, Hybrid con priorità cue.
- 36 FX e grading per scena, keyframe indipendenti, dissolvenze, sostituzione/sovrapposizione, JSON v1 esteso e pannello dedicato.
- Pipeline source-time comune preview/export; telemetria di classificazione, scena e cue. Compatibilità legacy e rollback 0.8.9.
- 62 nuove assertion in V8; 23 legacy preset; collaudo GUI, export reale e musica reale ancora da fare. Director esclusivo rispetto a Performance REC/replay. Vedi docs/ADAPTIVE-FX.md.

# BeatRender Studio 0.7.4 — Fast Import / Desktop

Editor video musicale locale, progettato per Mac Apple Silicon. Electron + WebGL + Web Audio API + FFmpeg. Questa è una build sorgente con avviatore, non un DMG o un'app macOS firmata/notarizzata. L'app non è un'estensione Chrome.

## Avvio su macOS ARM64

1. Estrai lo ZIP in una cartella permanente.
2. Verifica di avere Node.js, npm e FFmpeg. Con Homebrew, se necessario: `brew install node ffmpeg`.
3. Apri `Avvia-Mac.command` con doppio click. In alternativa, apri Terminale nella cartella estratta ed esegui `bash Avvia-Mac.command`.
4. Il primo avvio scarica Electron tramite npm e richiede Internet. I file multimediali e il rendering rimangono in locale. Gli avvii successivi utilizzano Electron già installato, senza connessione.

Se macOS blocca il doppio click su un file appena scaricato, usa l'alternativa da Terminale dopo aver verificato il contenuto dello script. Non disabilitare Gatekeeper.

## Uso

- Carica una fotografia e un file audio (per esempio JPG/PNG + MP3/WAV).
- Seleziona un preset: Neon Phonk, Techno, Phonk, Gabber, CRT VHS, Clean o Custom. Elastic Phonk Extreme è il nuovo preset iniziale, senza lampi aggressivi. Il preset Neon Phonk rimane disponibile.
- Premi Play sul lettore per l'anteprima. Le schede Colore / Effetti contengono tutti i controlli.
- Ogni effetto ha intensità, modalità Costante / Reattivo / Misto e, se reattivo, selezione Bassi / Medi / Alti / Beat. Il rilevatore è basato su energia spettrale e transienti, non è un beat tracker BPM certificato o un separatore di tracce.
- Scegli formato, inquadratura, zoom, posizione, intervallo audio, FPS, bitrate e codec. Fine = 0 usa l'intero brano.
- Premi Esporta video, scegli la destinazione e attendi il completamento. Il rendering è frame-by-frame, senza riprodurre la canzone durante l'export. Annulla cancella il file temporaneo. Evita la sospensione del Mac durante il rendering.

## Novità 0.7.0: montaggio video

- **+ Importa video** apre un selettore multiplo di file locali (MP4, MOV, WebM, MKV e altri formati decodificabili da FFmpeg). Massimo quattro sorgenti contemporaneamente. Il programma prova prima la riproduzione diretta di MP4 H.264 e WebM VP8/VP9 compatibili, poi la copia del flusso H.264 in MP4 senza ricodifica. Solo quando necessario prepara un proxy VP8/WebM a 30 fps, senza ingrandire i sorgenti piccoli. L'export legge il sorgente, non il proxy.
- Trascina una sorgente sulla traccia VIDEO V1 oppure usa il pulsante +. Trascina le clip per riordinarle; sono in sequenza, senza spazi o sovrapposizioni. Puoi utilizzare più segmenti dalla stessa sorgente.
- Clicca la clip per modificarla; **Cut** divide al playhead. Seleziona In/Out (secondi nel file sorgente), Speed × (0,25–4) e premi Applica. Undo/Redo riguarda le modifiche della timeline, non i controlli grafici. Zoom timeline espande il righello orizzontale. Il file originale non viene modificato.
- Traccia EFFETTI FX: scegli l'effetto già esistente, inserisci l'inizio/fine in secondi della timeline e premi + FX; selezionando un intervallo esistente puoi aggiornarlo. Per crearne un altro dello stesso tipo, clicca il fondo della traccia FX. Gli effetti con intervalli sono attivi solo in quegli intervalli; quelli senza intervalli seguono i controlli globali. Eliminando l'ultimo intervallo di un effetto, l'effetto torna globale se attivo. Gli slider e l'editor JSON rimangono invariati. I preset JSON non contengono le clip o gli intervalli FX.
- La traccia musica caricata resta il riferimento temporale e l'unico audio esportato. I video sono silenziati; non si velocizza la canzone. Il progetto con video esporta al massimo la durata minore fra montaggio e brano; inizio/fine possono limitare ulteriormente l'export. Per usare l'intero brano, aggiungi/duplica clip fino a coprirne la durata. Se togli tutte le clip, torni alla foto singola.
- **URL video**: per contenuti per cui download e riuso sono autorizzati, installa il componente opzionale con `brew install yt-dlp`. Incolla un URL HTTP(S), conferma l'autorizzazione e premi Scarica. Il download usa yt-dlp senza configurazione personale, cookie o opzioni per aggirare DRM e restrizioni; i siti supportati possono cambiare e un URL potrebbe non funzionare. Non tutti i contenuti YouTube sono scaricabili o riutilizzabili: rispetta licenze, legge e condizioni del servizio (https://www.youtube.com/t/terms). Non è stato eseguito un download online in questa verifica. Import URL richiede Internet; file locali, preset e rendering rimangono locali.
- Libreria dei video e montaggio sono **di sessione**, non ancora salvati come progetto riapribile. I proxy e i download sono temporanei. Mantieni aperta l'app fino all'export e salva i file prodotti; i preset JSON personali rimangono separati. Alla chiusura i temporanei sono rimossi, salvo interruzioni anomale.

## Novità 0.6.0: preset JSON e composizione reattiva

Sotto il player si trova **Preset JSON**. Incolla il JSON ricevuto da un assistente e premi **Applica JSON**. Il validatore controlla versione, tipi, nomi, limiti e scelte prima di modificare i controlli; le chiavi sconosciute generano un errore e i campi omessi mantengono i valori correnti. Per salvare il risultato, modifica il nome e premi **Salva preset attuale**; i preset sono conservati in localStorage dell'app (profilo locale). Non sono file di progetto e non includono immagini, logo o audio. Per trasferirli su un altro computer o conservarli durante aggiornamenti, usa **Copia JSON** dopo **Leggi slider attuali**. Non disinstallare o cancellare i dati dell'app se vuoi conservare la libreria. La persistenza tra avvii Electron reali resta da collaudare.

**Copia schema per AI** copia l'intero snapshot e i limiti di ogni controllo, così un assistente può generare preset compatibili senza inventare chiavi. Il JSON applicabile è un oggetto `version`, `name`, `controls`, `colors`, `effects`. I valori numerici sono quelli degli slider, non frazioni normalizzate (per esempio luminosità 120, intensità effetto 40). Un effetto può avere `on`, `value`, `mode` (`constant`, `react`, `both`), `band` (`bass`, `sub`, `beat`, `mid`, `high`). Sono supportati anche preset parziali. Per esportare una configurazione completa, premi Leggi slider attuali. Per salvare modifiche fatte nel JSON, applicale prima di salvare il preset. I controlli file e i pulsanti di azione non fanno parte del formato preset.

8 nuovi effetti, per un totale di 36: Camera Punch / Beat Zoom, Radial Blur, Glow Burst, Vignette Pulse, Twinkling Stars, Rotation Nudge, Directional Smear, Neon Light Leaks. Sono regolabili singolarmente con le tre modalità e la banda audio. La vignettatura classica resta disponibile. Le stelle scintillano anche senza beat in modalità costante/mista; la componente reattiva segue la banda selezionata. Camera Punch, radial blur, rotation e smear interessano l'immagine di sfondo; glow burst e vignette pulse interessano l'intera composizione. Non sono plugin After Effects né una simulazione temporale di motion blur. Il preset Elastic Phonk Extreme abilita il nuovo stile senza flash/strobe aggressivo.

Verifica 0.6: 54 controlli esistenti (il conteggio FX è stato aggiornato da 28 a 36), 23 controlli preset, 12 controlli UI e salvataggio simulati, compilazione/linking shader e modifica dei pixel per ciascuno degli otto nuovi effetti su OpenGL ES software Linux. Encoder MP4/WebM e annullamento rieseguiti. Il collaudo UI/Electron e la resa reale sul Mac non sono certificati. La calibrazione audio 0.5 è invariata.

## Novità 0.5.0: dinamica audio

Il vecchio motore mediava valori FFT convertiti in dB e già tagliati a 1: master molto compressi potevano saturare BASS/HIGH. Ora integra la potenza FFT in scala lineare, calibra ogni banda sul brano (percentili 10/95, escursione minima 6 dB, soglia rumore e curva morbida), e applica una sensibilità senza clipping duro. Lo spettro è calcolato a circa 60 Hz per l'intero brano e interpolato in anteprima ed export. La potenza stereo viene sommata senza cancellazione di fase. Il nuovo rilevatore usa aumenti relativi dell'inviluppo delle basse frequenze, una soglia adattiva e un periodo refrattario di circa 140 ms; colpi estremamente ravvicinati possono essere uniti. Le intensità dei colpi rilevati sono calibrate separatamente (90° percentile, guadagno massimo 2,5). Il preset Elastic Phonk usa decay 75 ms per distinguere meglio i colpi. I meter mostrano valori numerici. Non cambia l'audio originale. L'analisi iniziale può richiedere più tempo per brani lunghi.

Test 0.5: `npm test` include i 30 controlli precedenti e 24 nuovi test dinamici, tra cui una miscela sintetica limitata con 16 casse su basso continuo, verifica dell'assenza di clipping persistente, stereo in opposizione di fase, sensibilità, silenzio e determinismo. La sincronizzazione con un brano reale e il collaudo UI su Mac restano da verificare. I risultati grafici riportati più avanti si riferiscono alla 0.4.0, lo shader è invariato.

## Elastic Phonk (0.4.0)

Preset ispirato al movimento del video di riferimento di 3,38 s (privo di audio). Nucleo scuro deformabile, due grandi lobi superiori, lobi laterali, glow a due scale e quattro elementi luminosi orbitanti. La deformazione usa l’inviluppo dei transienti dei bassi con attacco e decadimento regolabili, mentre un inviluppo separato (differenza tra filtri passa-basso a 65 e 20 Hz) guida la pulsazione sostenuta del sub-bass. Non è una separazione delle tracce kick/basso. Controlli indipendenti Kick Impact, Sub-bass Sensitivity, Attack (1–60 ms), Decay (25–400 ms), distorsione del contorno, intensità elastica, opacità del nucleo e velocità orbitale; colore e logo configurabili come prima. Nessuna copia del logo o degli elementi grafici originali. Il profilo reattivo è un'approssimazione, non una replica misurata della sincronizzazione audio del riferimento. Il preset usa Ring Beat Pulse e Ring Sparks in modalità costante per evitare di applicare l'inviluppo due volte; la forma e la luminosità restano reattive tramite lo shader.

## Controlli

9 controlli colore: saturazione, contrasto, luminosità, rosso, verde, blu, gamma, temperatura, tonalità.

28 effetti della versione 0.5, conservati: Neon Ring, Ring Beat Pulse, Ring Sparks, Bloom, Burn-in / ghost (doppia immagine, non persistenza temporale fisica CRT), Static Noise, Jitter, Glow Line, Screen Curvature, Ambient Light, Flickering, Horizontal Sync, RGB Shift, Frame Shininess, Bass Zoom, Camera Shake, Scanlines, Beat Flash, Audio Spectrum, Particles, Vignette, Digital Block Glitch, Pixelation, Film Scratches, Light Pulse, Wave Distortion, Kaleidoscope, Cinematic Bars. Gli effetti sono implementazioni shader originali, ispirate ai riferimenti visivi, non copie esatte di software terzi.

Preset export: YouTube 1080p/1440p/4K, Shorts, Reels, TikTok, Instagram 4:5 e 1:1. MP4 H.264/AAC e WebM VP9/Opus; 30 o 60 fps. I preset non garantiscono l'accettazione di qualsiasi durata o dimensione da ogni piattaforma. Seleziona un segmento breve per i social.

## Metadati e privacy

L'opzione «Pulisci metadati descrittivi» disabilita la copia delle informazioni descrittive globali e delle tracce, e dei capitoli da FFmpeg. Restano i dati tecnici necessari al contenitore e ai codec, ed eventuali identificatori dell'encoder. Non vengono simulati dispositivi, alterate identità o fabbricati tag per influenzare algoritmi di raccomandazione. Non ci sono prove che nascondere l'applicazione usata migliori il ranking. Nessun caricamento dei file su server; la funzione opzionale di download da URL contatta il sito selezionato.

## Limiti di questa versione

- Anteprima durante Play ed export usano la stessa analisi deterministica del file decodificato, con FFT e inviluppo dei transienti dei bassi. La preview richiede l'analisi iniziale e può saltare fotogrammi se il computer non mantiene 60 FPS. Non è un beat tracker BPM certificato.
- Neon Ring usa 16 bande interpolate e un inviluppo degli attacchi, non replica esattamente il video di riferimento. Caricare un PNG trasparente come logo è facoltativo. Colore, posizione, raggio, spessore, glow, deformazione e scala del logo sono regolabili nella sezione Visualizer circolare. Il preset Neon Phonk abilita il cerchio, la pulsazione e le particelle.
- Non c'è ancora salvataggio dei progetti su disco, mix audio originale, transizioni, sovrapposizione video multitraccia, né pacchetto .app/DMG precompilato. Il trimming avviene tramite campi numerici e Cut, non trascinando i bordi.
- L'encoder H.264 usa libx264, non VideoToolbox: 4K e 60 fps possono essere lenti e richiedono memoria significativa. Il rendering richiede WebGL; la velocità sul Mac M1 non è misurata.
- Il collaudo UI/Electron su macOS non è stato eseguito. Chromium nell'ambiente Linux di sviluppo blocca le pagine locali per policy amministrativa. Il test reale dell'encoder usa fotogrammi RGBA sintetici, non il motore grafico completo.
- Usa effetti intermittenti con moderazione. Evita lampeggi se sei sensibile alla luce; non è inclusa una certificazione per la sicurezza fotosensibile.

## Verifiche eseguite su Linux

`npm test`: 18 asserzioni di base, più 12 verifiche specifiche del nuovo rilevatore (kick sintetici, basso continuo, alte frequenze, silenzio, risposta Attack/Decay, determinismo e stereo in opposizione di fase).
`npm run test:encode`: esportazione reale di MP4 H.264/AAC e WebM VP9/Opus a 1920x1080, 30 fps, durata breve, decodifica, rimozione titolo descrittivo, annullamento e pulizia dei file temporanei.
`node --check`: sintassi dei file JavaScript e CJS.
Test grafico su Linux: compilazione e linking degli shader effettivi con Mesa OpenGL ES 3.2 software (llvmpipe), render 320×320 di un cerchio in condizioni di silenzio e di beat sintetico: 50.124 pixel RGB diversi, nessun errore OpenGL. Ulteriori render verificano che Kick Impact e Sub-bass Sensitivity modifichino indipendentemente i pixel prodotti dallo shader elastico. Non è un test del browser Electron, della resa su macOS o della sincronizzazione con il video di riferimento.

Non costituiscono un collaudo completo dell'app macOS.

## Verifica specifica 0.7.0 (Linux)

- `npm test`: 89 controlli preesistenti + 25 asserzioni di timeline = 114.
- `npm run test:video`: 34 asserzioni del decoder FFmpeg (proxy, ordine clip, proporzioni, trim e velocità, URL), più verifica end-to-end del percorso decoder → encoder MP4 con due clip sintetiche a 1080×1080, 12 fotogrammi e soundtrack decodificata. L'integrazione non attraversa la GPU/WebGL né Electron.
- `npm run test:encode`: MP4, WebM, annullamento e pulizia dei temporanei verificati.
- Sintassi JS/CJS verificata. La GUI, il protocollo media Electron, la fluidità, il download remoto e il rendering end-to-end con gli shader su Mac M1 non sono ancora collaudati.

## 0.7.1 — diagnostica importazione video
La 0.7.0 disabilitava entrambi i pulsanti quando mancava `window.nativeMedia`, senza spiegazione. La patch isola la registrazione dei bridge, stampa eventuali errori preload e aggiunge **Verifica collegamento desktop**, che controlla IPC, versione e presenza di ffmpeg, ffprobe e yt-dlp. Non disabilita sandbox o contextIsolation. Non modifica rendering, audio, timeline, preset o encoder. Se i pulsanti restano grigi, inviare il messaggio di diagnostica e l'eventuale errore `[BeatRender preload-error]` nel terminale. La causa esatta della mancata disponibilità del bridge sul Mac dell'utente non è ancora riprodotta.

## 0.7.2 — download trasparente, menu contestuale, video senza audio
- Menu contestuale nativo Electron per i campi modificabili (Taglia, Copia, Incolla, Seleziona tutto).
- Il progresso di yt-dlp non viene più soppresso. La UI distingue connessione, download (percentuale effettiva del flusso corrente, velocità e ETA se disponibili), preparazione file e conversione proxy FFmpeg. Le percentuali sono per fase/flusso, non percentuale complessiva. In assenza di stima, la barra è indeterminata.
- Log di estrazione, avvisi ed errori consultabile. Su errore si apre automaticamente. Retry limitati e timeout di 10 minuti per download, 15 minuti per proxy; annullamento anche durante la preparazione, con eliminazione dei temporanei.
- 'Scarica senza audio originale' attivo di default: preferisce un flusso solo video, con fallback a un file combinato; il remux finale elimina tutte le tracce audio senza ricodificare il video. Se disattivato, conserva l'audio originale nel file sorgente; il montaggio continua a usare esclusivamente la musica caricata separatamente.
- Abilitato runtime Node per yt-dlp (`--js-runtimes node`), già necessario all'avvio desktop. Richiede yt-dlp aggiornato con componenti EJS compatibili; nessun download automatico di codice EJS da terzi. Se il log indica una versione vecchia, `brew upgrade yt-dlp`; documentazione: https://github.com/yt-dlp/yt-dlp/wiki/EJS. Non aggira restrizioni di accesso del sito.
- 25 nuovi controlli su argomenti, parsing progresso, subprocess reali, errori, timeout, annullamento, remux senza audio verificato da FFprobe e progresso proxy effettivo. 169 asserzioni preesistenti passate nuovamente, più export MP4/WebM e montaggio sintetico. Nessun download YouTube reale né collaudo UI nativo su macOS eseguito. La causa del blocco remoto precedente non è ancora accertata. Motore audio, shader, encoder, preset e nucleo timeline invariati.

## 0.7.3 — Fast Preview

- Prima FFprobe verifica codec, contenitore, formato pixel, dimensioni, audio e orientamento. Per MP4 H.264 8 bit 4:2:0 e WebM VP8/VP9 compatibili, l'anteprima usa direttamente il file; non crea copie né ricodifica. Per H.264 compatibile in un contenitore differente prova il remux MP4 video-only. Il protocollo Electron usa il MIME corrispondente al file.
- Fallback VP8 più rapido (cpu-used 8, 4 thread, keyframe ogni secondo, massimo 960x540 senza upscale, 30 fps). Non cambia la risoluzione di export.
- Download senza audio: se il sorgente è già senza audio, non viene copiato o ricodificato. Altrimenti rimuove le tracce sonore con stream copy, conservando un contenitore compatibile quando possibile.
- Test: 23 nuovi controlli su FFmpeg reale e selezione diretta/remux/fallback; hash del flusso H.264 invariato nel remux, 217 asserzioni complessive dei test npm e decoder video, oltre a montaggio MP4 ed encoder MP4/WebM e annullamento. Su clip sintetica 3 s, 640x360, 84 ms per la preparazione diretta contro 606 ms per la vecchia conversione VP8 su Linux (singola misurazione, escluso caricamento UI, non benchmark macOS).
- La compatibilità diretta è una selezione conservativa basata su FFprobe, non una prova di decodifica effettiva in Electron su Mac; la riproduzione e lo scrubbing di file lunghi restano da verificare. Per formati incompatibili serve ancora un proxy. Nessun test rete YouTube o benchmark Mac eseguito. Motore audio, shader, preset, timeline ed encoder finali invariati.

## 0.7.4 — Fast Import
- Per URL, yt-dlp preferisce H.264 (AVC) e VP9 compatibili, dando precedenza a flussi video-only se richiesto. Mantiene i fallback per gli altri siti. A parità di limite nominale 1080 pixel di altezza, la preferenza codec può scegliere una risoluzione inferiore quando non esiste la variante H.264 più grande.
- VP8/VP9/AV1 8 bit 4:2:0 compatibili in WebM non vengono convertiti; se in altro contenitore si prova il remux WebM senza ricodifica. Compatibilità effettiva del decoder Electron da verificare su Mac.
- Se la conversione è inevitabile, si prova H.264 VideoToolbox su macOS con fallback CPU libx264 ultrafast, poi VP8 se necessario. Il proxy è a risoluzione ridotta; la sorgente originale resta il riferimento dell'export. Il log URL mostra codec, dimensioni e percorso selezionato; il progresso indica il metodo di conversione.
- 19 nuove asserzioni: rimux VP9 con hash del flusso identico, classificazione AV1, policy download, percorso hardware (solo argomenti), conversione software effettiva. Benchmark sintetico Linux 20s 1280x720: VP8 4504 ms, H.264 CPU 1451 ms. Non è un test del Mac o di VideoToolbox. Regressioni core, preset, timeline, import, decoder, export MP4/WebM passate. Download da siti reali e GUI Electron Mac non collaudati.


## 0.7.6
Pannelli JSON e visualizer chiusi, switch circolare OFF, bordo media importati, + neutro, cancel X. Foto locali PNG/JPEG/WebP (max 16, durata iniziale 5 s) sulla timeline con decodifica nativa. FX per blocco indipendenti, rebase su taglio/trim/speed/spostamento; corretta tolleranza floating point ai confini clip. Fade da/verso nero e bianco, tre wipe, spettro FFT live 64 bande logaritmiche con picchi e dBFS. Regressioni Node e FFmpeg, test OpenGL software; GUI macOS da verificare.

## 0.7.7
Analizzatore classico a curva continua, griglia logaritmica e banda effettiva del trigger FX evidenziata. Lettura soltanto visiva, nessuna variazione al percorso audio. 308 controlli precedenti + 28 nuovi passati; GUI Mac non verificata.


## 0.7.8 — Timeline Precision
Spectrum sotto la timeline, timecode HH:MM:SS:FF, trasporto, In/Out, loop della selezione, Play/Pause con Space e Invio, maniglie FX e seek più grandi, ripristino dello scroll. Rimosso testo di istruzioni sotto timeline e stato Audio analyzed. Menu contestuale Copy/Paste/Remove per video/foto/FX, copie indipendenti e Undo/Redo. Il loop riguarda soltanto l’anteprima.

## 0.7.9 — Curve colore, monitor compatto e sensibilità
- Curve RGB/master e R/G/B con ancoraggi, interpolazione cubica, istogramma immagine, confronto Before/After (solo preview) e reset. LUT GPU condivisa da preview ed export; bypass identità per compatibilità con i preset esistenti.
- Preset JSON: curve opzionali, valori colore precedenti conservati. Controlli tinta/saturazione/temperatura compatti, regolazioni legacy richiudibili.
- Audio Sensitivity sopra Preset, da 0 a 1200%; 100% invariato, 0% azzera i trigger, nessuna modifica al segnale audio.
- Spettro nella colonna destra sopra Export; barre BASS/KICK/MID/HIGH. Marker In/Out indipendenti, trascinabili, eliminabili individualmente e scorciatoie I/O.

### Timeline multilivello e visibilità
Nuovi media su tracce superiori indipendenti; l’occhio nasconde la traccia e i suoi FX sia in anteprima sia in export. Trascinamento temporale e tra tracce, Undo/Redo. Compositing opaco: vince la clip visibile più alta; nessuna sovrapposizione alpha.

## 0.8.0
- Auto rhythm, transient mode and manual BPM grid; separate strength from decay.
- Restore original nine compact color sliders; remove curve rendering and histogram. Legacy curve JSON validated but ignored.

## 0.8.1 — Compact editing
- Analizzatore più grande, larghezza stabile con Export aperto/chiuso; margine superiore e cornice neutra della preview.
- Transizioni trascinabili sui tagli; controlli clip compatti nel popup. Foto ridimensionabili dai bordi.
- Un solo cursore di riproduzione, seek senza pausa; vignetta morbida globale opzionale anche nell’export.
- Audio Master: Bass Boost 0–24 dB, volume 0–200%, protezione dai picchi; controllo monitor indipendente. Analisi audio originale invariata.

- Filtri parametrici separati Bass 45 Hz e Kick 95 Hz, entrambi 0–24 dB; protezione dei picchi. Spettro stereo a doppia risoluzione FFT e peak hold, senza alterare i trigger.

## 0.8.2
- Clip visibili solo nel proprio intervallo. Vuoti e coda neri anche in export, audio invariato.
- 36 effetti in 6 categorie richiudibili, ID e preset invariati.

## 0.8.3 — Drop Toolbox / Live Performance
- Rimosso Background image duplicato; importazione foto attraverso il media bin.
- 12 preset Drop video-only, 13 parametri, 4 inviluppi, blocchi indipendenti e JSON separato (applica, incolla, copia, salva, carica, leggi/aggiorna blocco).
- Pad assegnabile a un FX o al preset Drop. REC cattura le variazioni visive e gli impulsi al tempo della musica; Replay, Export take e salvataggio automazioni JSON. Audio master bypassato durante REC/replay/export take. Audio ricodificato dal contenitore scelto, non modificato dai Drop.
- Test: 24 suite automatiche, export MP4/WebM, 34 verifiche video FFmpeg e shader OpenGL ES software. GUI Electron su Mac non verificata. Opacità multitraccia e nuove librerie non incluse.

## 0.8.4 — Workspace
- Selezione multipla FX, rettangolo, Backspace/Delete, Undo, righe riutilizzate. Menu contestuale trascinabile.
- Riproduzione di una timeline senza musica, con clock indipendente.
- Divisori ridimensionabili e persistenti, Media richiudibile, Import music sopra Import photos/videos, ultime cartelle native memorizzate.

## 0.8.5 — Dual engine (sperimentale)
- PRISM Lab: copia dei 75 file sorgente/configurazione originali MIT, commit upstream `8c3694f27530703d7873179f4821972677ea76c5`, licenza e attribuzione incluse.
- Un solo launcher; build locale TypeScript/Vite automatica al primo avvio, Classic parte anche se la build fallisce. Finestra separata e secondo monitor se disponibile. Stato e motore separati. Test GUI/GPU sul Mac ancora da eseguire.

## 0.8.6 — PRISM Precision (sperimentale)
- Classic congelato, analisi PCM indipendente in worker solo per PRISM Lab; confronto Original/Precision, clock del file e offset visivo ±250 ms.
- Rhythmic Surface: tre deformazioni interne alla foto, cinque preset Photo rhythm. Nessuna modifica audio.
- Test sintetico hold-out: 256/256 attacchi, 3 eventi extra, errore mediano 3,10 ms, p95 6,38 ms (tolleranza ±45 ms). Test GLSL su OpenGL ES software. Build Vite e GUI Apple Silicon ancora da collaudare; nessuna superiorità sul brano reale certificata.

## 0.8.7 — Hybrid Engine (branch sperimentale)
- Driver Classic predefinito; Hybrid sostituisce solo il Kick, PRISM Precision anche Bass/Mid/High. Sub e texture a 16 bande restano Classic.
- Analisi PCM PRISM originale in worker separato, Attack/Hold/Decay, offset visivo, stessi shader e campionamento per preview/export. Drop e Pad manuali invariati; REC conserva il driver effettivo.
- 92 verifiche nuove, 25 suite Classic e test sintetici PRISM eseguiti localmente. GUI Electron e latenza reale ancora da collaudare sul Mac; nessuna superiorità sul brano reale certificata.

## 0.8.8 — Codex Director (branch sperimentale)
- MCP locale STDIO, socket privato, attivazione manuale; analisi musicale PRISM, ispezione frame, pianificazione e modifica timeline con revisioni, batch atomici, Undo/Redo. V1 Edit e V2 Inserts compatte/richiudibili; tracce extra conservate, compositing opaco.
- Tutorial in AGENTS.md e docs/CODEX-MCP.md. Export con conferma utente. Collaudo Codex + Electron sul Mac ancora da eseguire; nessun riconoscimento semantico dei drop validato.
- Checkpoint documentale: BEATRENDERUPDATE.md. Prossimi passi concordati: collaudo Director, Cue Markers per Pad/REC, poi MIDI Learn. Nessun nuovo codice in questo aggiornamento documentale.

## 0.8.9 — candidato sperimentale (29/11/2026)

Cue Markers, reset individuali, Diagnostic Lab con piani JSON dichiarativi e DJ Mixer a un canale con 20 effetti audio originali, EQ e predisposizione CC. Nessuna modifica al segnale sorgente dell'analisi visuale; policy dry REC conservata. Export DJ a impostazioni statiche, non automazione live verificata. 129 assert core/DSP passati in runtime V8 con shim assert; test completi Electron/FFmpeg e Mac ancora da eseguire. Nessun ZIP di rilascio certificato.

## 0.8.9 — aggiornamento del candidato

Console ispirata ai controlli fisici del DJM-A9, un canale, EQ verticale, fader e pulsanti FX; hardening del routing audio, rollback diagnostico e selezione marker ravvicinati. 148 controlli V8 superati sui sorgenti pubblicati, 17 file sottoposti a parsing. Restano da eseguire npm test completo, GUI/AudioWorklet su macOS ed export nativo; nessuna release definitiva.
