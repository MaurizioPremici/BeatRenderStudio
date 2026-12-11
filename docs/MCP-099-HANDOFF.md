# MCP Full Control: sviluppo 0.9.9 (non rilasciato)

Baseline applicativa: 0.9.8, cf2f684d5a3cfe49a0228210988ef1b3a17d3e9b. Branch dedicato experiment/0.9.9-mcp-full-control. Non toccare la stabile. Il server annuncia 0.9.9-dev.1; package/app restano 0.9.8 finché il candidato non è qualificato.

## Blocco 1
38 tool (19 precedenti + 19 nuovi): FX globali, colore, FX Lab, Director, neutralizzazione selettiva, controlli nativi audio/video, DJ, trasporto, diagnosi strutturale e report export. Tutti i setter richiedono revisione. Niente shell/eval nel MCP. Il codice del Director è stato isolato per non cancellare FX Lab. Nessuna riscrittura del motore.

Verifica pre-commit: 42 asserzioni eseguite nel runtime JavaScript di sviluppo, caricando i moduli originali e i nuovi validatori. Parsing sintattico dei file cambiati. NON è un test Electron/IPC/macOS. Test Node in tests/mcp-full-control.test.cjs; test protocollo aggiornato da 19 a 38 tool. Eseguire npm run test:director sul Mac e verificare GUI, lettura/scrittura reale, rifiuto revisione stale, neutralizzazione A/B, preservazione di audio, timeline e FX Lab, Director con effetto non oscurato da regioni. Il report Hermes della baseline segnala 32/38 gruppi verdi e 6 fallimenti preesistenti (preset-ui, media-bridge, transport, curves, gaps-groups, test:adaptive): non dichiarare suite verde, non disattivare test.

## Gate successivi
Importazioni, download con autorizzazione, operazioni lunghe con job asincroni, rimozione media, gestione progetto/preset/cue, diagnostica runtime, export controllato e matrice parità GUI. Nessun GO globale. Solo una copia DEV sul Mac, non due agenti che modificano gli stessi file in parallelo. Hermes può eseguire il collaudo dopo il pull del commit, senza modifiche al codice durante questa fase.
