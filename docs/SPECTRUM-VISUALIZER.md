# Spectrum Visualizer — 0.9.3

## Uso

Apri **Spectrum Visualizer** nel pannello sinistro. Attiva Enable manual overlay, scegli uno stile e avvia Play (musica e foto/video già importati). Il nuovo visualizzatore è un overlay WebGL nel canvas effettivo, non il pannello di misura Spectrum Analyzer. Il vecchio Circular / elastic visualizer resta separato. Dieci stili: bars (Classic Bars), mirror (Mirror Bars), led (Segmented LED), line (Neon Spectrum Line), ribbon (Filled Spectrum Ribbon), dots (Dot Matrix), ring (Radial Ring), spokes (Radial Spokes), radialDots (Orbit Dots), twinLine (Dual Spectrum Lines).

- Opacity 0–100%.
- X/Y 0–100%: centro del rettangolo rispetto al video, Y=0 in alto.
- Width/Height 5–100%: dimensioni indipendenti in percentuale del frame prima dello scale.
- Scale 25–200%: moltiplica entrambe le dimensioni. Può far uscire intenzionalmente una parte dal frame.
- Response/Gain 0–300%: moltiplica le energie delle 16 bande visive già calibrate, non altera l'audio.
- Thickness 1–100%: spessore/spaziatura dipendente dallo stile.
- Color A/B: gradiente di due colori HEX.
- Follow Director: segue il campo spectrumOverlay dei cue/scene. Quando cambi un controllo manuale con Director attivo, eredita la configurazione visibile prevalente e passa a manuale, senza modificare gli altri FX. Riattiva Follow Director per riprendere la regia. Reset spegne la base manuale e torna alla modalità follow. Copy preset JSON copia la configurazione completa, incluso Director.

Per una forma circolare su 16:9, per esempio, width=22.5 e height=40 alla stessa scala; in 9:16 width=40 e height=22.5. Le dimensioni si riferiscono al frame, quindi anche gli stili radiali sono deformabili intenzionalmente. Non si tratta di waveform PCM: line/ribbon mostrano un inviluppo delle frequenze.

## JSON e MCP

Il blocco globale `spectrumOverlay` è salvato nei preset v1. Omissione conserva la configurazione globale precedente; null ripristina il default spento. Dentro un Director, scene/cue possono specificare spectrumOverlay (partial; enabled default true, altri valori default o ereditati dalla scena nominata). Omissione preserva overlay sottostante; enabled:false lo sopprime. Fade del cue modula le opacità delle sovrapposizioni; stile/posizione possono cambiare a ogni cue. Non è animazione per-parametro a keyframe del visualizzatore. Opacità di più layer durante dissolvenze sono blend compositato, non interpolazione geometrica. Il passaggio è dopo FX LAB, quindi l'overlay è leggibile anche sotto deformazioni intense; viene attenuato dalla transizione del clip (non un vero compositing pre-fade per valori intermedi). Nelle zone senza clip visibile il video resta nero come prima.

Esempio di blocco da aggiungere a un cue già esistente (non un preset intero):
```json
{"spectrumOverlay":{"enabled":true,"style":"mirror","opacity":68,"x":50,"y":88,"scale":100,"width":92,"height":18,"gain":110,"thickness":42,"colorA":"#ee508d","colorB":"#57d6ff"}}
```

MCP: spectra_director_schema include spectrumOverlaySchema; get_state include settings globali; spectra_apply_director accetta i nuovi blocchi in scene/cue. Il nuovo set_spectrum_overlay prende revision fresca e settings parziali (le stesse chiavi e range del blocco globale). Per controllo manuale passa followDirector:false e enabled:true. Per tornare alla regia passa followDirector:true. Non sostituisce il Director, non altera altri FX, timeline o audio.
```json
{"revision":"REVISIONE-REALE","settings":{"enabled":true,"style":"mirror","x":50,"y":88,"width":92,"height":18,"opacity":68,"followDirector":false}}
```

## Verifica e limiti

71 assertion del nucleo/preset/scene in V8; 47 Adaptive core, 268 FX LAB registry, 23 legacy preset nuovamente superate. Schema del nuovo comando MCP: richiesta valida + 6 input non validi rifiutati. Nessun test completo Electron/Mac/FFmpeg o socket MCP live in questo passaggio.

WebGL reale su Chromium Linux con ANGLE/SwiftShader/Xvfb: exact spectrum-overlay.js FNV 54d9134d, spectrum-overlay-renderer.js 5b0bf9ad e renderer.js aaf0a04f, renderer FX LAB 8ec0d8f7 e fixture GLSL Liquid già verificato. 49 assertion con una foto reale decodificata e bande sintetiche controllate; 30 casi di stile (10 × 384×216, 216×384, 320×320), tutti positivi e diversi nel relativo formato. Delta RGB medio vs base da 0.00180268 a 0.027773. Bypass e zero opacity/silenzio esatti. Opacity 80→40: delta 0.00773993→0.00387000. Larghezza 35→70%: bounding box 130→262 px, altezza invariata 42 px; altezza 22→44%: 42→83 px, larghezza invariata 130 px. Posizione X/Y, scala, colore, gain, combinazione con Liquid, full black/white fade e restore base positivi. Nessun errore di readback. Non è benchmark M1 né prova su audio reale. [Harness riproducibile](../tests/spectrum-overlay-webgl.html) usa un fixture sintetico e il vero renderer.

Anteprima ed export nativo usano lo stesso renderer e le stesse bande visuali; la vera codifica MP4/WEBM non è stata eseguita. Il visualizzatore non introduce nuove tracce o shader nel vecchio indice 36. Performance REC/replay resta incompatibile con overlay manuale attivo e Director/FX LAB: non registrare un take con questi strumenti finché non sarà esteso il formato take. Nessun nuovo ZIP certificato.
