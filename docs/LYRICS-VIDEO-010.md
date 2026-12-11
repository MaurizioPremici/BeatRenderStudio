# BeatRender Studio 0.9.10 — Lyrics Studio + Video Editor

Ramo: experiment/0.9.10-lyrics-studio. Base e rollback: f9f7a1175250b6bc9b9b6022e1908ad3ba357ebe (0.9.9). La 0.9.8 stabile non è stata modificata. Versione MCP 0.9.10-dev.2, 94 strumenti. Socket in ~/.beatrender-mcp-010 separato dalla versione precedente; launcher con --beatrender-mcp-on è un opt-in esplicito, non un servizio pubblico.

## Lyrics
- Traccia TEXT T1 separata, non sovrapposta. Aggiungi blocchi, trascina posizione e bordi, cambia testo e timing, correggi parole con gli orari o con il playhead, split/merge/duplica, Undo/Redo indipendente.
- Whisper.cpp locale: modello small multilingue verificato con SHA-256. FFmpeg decodifica l'audio originale registrato, mono 16 kHz, in una cartella temporanea privata; nessun invio a OpenAI o DeepSeek. Un job per volta, massimo 20 minuti di audio per richiesta, annullabile. Nessuna separazione vocale o forced alignment certificato. Sul cantato con base, riverbero, accenti e urla può essere necessario correggere parole/tempi. La provenienza è asr/estimated/imported/manual, non una probabilità. Verificato significa revisione esplicita dell'operatore.
- 13 famiglie tipografiche/fallback di sistema (non 13 file font inclusi), 12 preset grafici e 11 animazioni: none, fade, slide_up, slide_down, pop, bounce, pulse, glitch, typewriter, karaoke, word_pop.
- Stile globale o locale: font, peso, dimensione, allineamento, tracking, line height, posizione, colori, outline, ombra, background, opacità, ingresso/uscita, intensità.
- SRT/LRC/JSON import/export; SRT/LRC conservano i tempi dei blocchi, parole interne stimate. Progetti nativi conservano una estensione lyrics opzionale di schema 1. I progetti precedenti senza estensione restano leggibili; non sovrascrivere l'originale quando vuoi riaprire in un editor precedente.
- GPU: rasterizzazione Canvas2D della sola texture testo, cache per stile/parole evidenziate/dimensione, compositing nell'attuale framebuffer; stesso campionamento source clock per preview/export. Texture non allocate se non serve. Niente secondo encode o CPU readback aggiunto. Export strict in caso di errore, cache temporale; speedup reale da misurare.

## Video editor
- Forma d'onda a campionamento limitato, marker degli attacchi PRISM, snap magnetico frame/tagli/playhead/attacchi; Alt esclude snap.
- Ripple delete/trim, chiusura vuoti, inserimento/riempimento vuoti, rolling cut, split di tutte le clip visibili/operative nel modello, operazioni atomiche con Undo. Il ripple agisce solo sulla corsia video selezionata e FX agganciati alle clip: musica, testi, cue, FX globali, altre corsie restano sul tempo originale. Rifiuta sovrapposizioni e clip fuori dai limiti anziché alterarle implicitamente.
- Keyframe source-anchored di zoom/posizione, modalità cover/contain/inherit, easing, 7 preset Ken Burns. Salvataggio nativo; stessa interpolazione nell'export.
- plan_rhythm_montage usa attacchi misurati, energia relativa e durate reali dei media con programmazione dinamica. Non è un classificatore semantico di genere o un riconoscitore certo delle battute. get_edit_analysis controlla gap e distanza dagli attacchi.
- 9 nuovi tool Lyrics + 4 video editor; schema 94 nomi univoci. Le azioni esistenti restano compatibili. Vedi docs/HERMES-LYRICS-EDITOR.txt.

## Installazione e gates
L'installer online recupera il commit esatto, runtime Node/Electron 40.10.6, FFmpeg e Whisper.cpp tramite Homebrew se mancanti, e modello small. Richiede macOS ARM64, spazio disco e connessione. Non distribuisce font proprietari, credenziali, binari Mac precompilati o il modello dentro lo ZIP. Installa in directory separata; QA su home/profilo isolato e media sintetici. Registra soltanto mcp_servers.beatrender dopo PASS dei gate; backup configurazione, modello DeepSeek e altri server invariati. Avvia con Hermes.command attiva esplicitamente MCP; se Hermes è già aperto può richiedere reload MCP o una nuova sessione.

- tools/qa-regression.cjs esegue ogni gruppo anche dopo un errore, conserva exit code e log.
- tools/qa-mac-010.cjs: test automatico con Electron reale, WebGL, riconoscimento parlato sintetico locale, montaggio PRISM, modifica/undo testo, anteprima A/B, progetto, due MP4 1080p/30 fps decodificati e confronto pixel. Solo risposta dei dialoghi nativi in fixture, non mock di renderer, ASR, IPC, decoder/encoder o archive. Non dimostra accuratezza sul cantato o picker nativi.
- Il collaudo precedente 81/81 riguarda 0.9.9, non certifica 0.9.10. I sei test legacy corretti nel branch precedente devono essere rieseguiti. Preflight remoto: 65 asserzioni LyricsCore e 42 VideoEditorCore rieseguite sul codice finale del modello; 33 asserzioni compositor/MCP in mock GL nella fase Lyrics precedente. 94 contratti univoci verificati; nessuna affermazione di test native Apple Silicon in ambiente remoto.
- GO candidato/installer con gate; NO-GO per dichiarare release certificata finché non disponibili report locali PASS. Se un gate fallisce, conservare log e candidato isolato, lasciare Hermes invariato. Nessuna promozione di main/stabile.
