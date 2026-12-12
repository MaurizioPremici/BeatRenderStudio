#!/bin/bash
set -euo pipefail
umask 077
export PATH="$HOME/.hermes/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
export HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_INSTALL_UPGRADE=1
ROOT="$(cd "$(dirname "$0")/.." && pwd -P)"
COMMIT="$(git -C "$ROOT" rev-parse HEAD)"
[[ "$COMMIT" == "$BR_INSTALL_COMMIT" ]] || { echo "Commit non corrispondente"; exit 1; }
[[ "$(uname -s)" == Darwin && "$(uname -m)" == arm64 ]] || { echo "Richiesto macOS Apple Silicon"; exit 1; }
[[ -z "$(git -C "$ROOT" status --porcelain --untracked-files=no)" ]] || { echo "Checkout modificato. Installazione interrotta."; exit 1; }
cd "$ROOT"
LOGROOT="$HOME/Library/Logs/BeatRenderStudio/0.9.10"
mkdir -p "$LOGROOT"
EVIDENCE="$(mktemp -d "$LOGROOT/install-XXXXXXXX")"
exec > >(tee -a "$EVIDENCE/install.log") 2>&1
trap 'rc=$?; if [[ $rc -ne 0 ]]; then echo "INSTALLAZIONE NON QUALIFICATA (exit $rc). Log: $EVIDENCE. Versione stabile non modificata."; fi' EXIT
echo "BeatRender Studio 0.9.10 — $COMMIT"
echo "Report: $EVIDENCE"
brew_add() {
  command -v brew >/dev/null || { echo "Homebrew necessario per installare $*"; return 1; }
  brew install "$@"
}
if ! command -v node >/dev/null || ! node -e 'process.exit(+process.versions.node.split(".")[0]>=22?0:1)' || ! command -v npm >/dev/null; then
  brew_add node
  export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
fi
command -v node >/dev/null && node -e 'process.exit(+process.versions.node.split(".")[0]>=22?0:1)' && command -v npm >/dev/null
command -v ffmpeg >/dev/null && command -v ffprobe >/dev/null || brew_add ffmpeg
command -v yt-dlp >/dev/null || brew_add yt-dlp
command -v python3 >/dev/null || brew_add python
command -v whisper-cli >/dev/null || brew_add whisper.cpp
WHISPER="$(command -v whisper-cli || true)"
if [[ -z "$WHISPER" ]] && command -v brew >/dev/null; then
  candidate="$(brew --prefix whisper.cpp)/bin/whisper-cli"; [[ ! -x "$candidate" ]] || WHISPER="$candidate"
fi
[[ -n "$WHISPER" && -x "$WHISPER" ]] || { echo "whisper-cli non disponibile"; exit 1; }
NODE="$(command -v node)"
echo "Node: $(node --version) / Whisper: $WHISPER"
if [[ "${BR_INSTALL_REUSE:-0}" == 1 ]]; then
  echo "Riutilizzo il runtime gia installato; verifico Electron."
  node -e 'const p=require("./package.json"),e=require("./node_modules/electron/package.json");if(e.version!==p.devDependencies.electron)throw Error("Electron installato non corrisponde al candidato")'
else
  echo "Installo il runtime applicativo..."
  npm install --include=dev --no-audit --no-fund
fi
ELECTRON="$ROOT/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"
[[ -x "$ELECTRON" ]] || { echo "Electron non installato"; exit 1; }
npm run build:prism
node -e 'if(!require("./desktop/prepare-prism.cjs").ready()) process.exit(1)'
MODEL_DIR="$HOME/Library/Application Support/BeatRenderStudio/models"
mkdir -p "$MODEL_DIR"
MODEL_NAME="$(node -p 'require("./desktop/lyrics-transcriber.cjs").MODEL.name')"
MODEL_URL="$(node -p 'require("./desktop/lyrics-transcriber.cjs").MODEL.url')"
MODEL_SHA="$(node -p 'require("./desktop/lyrics-transcriber.cjs").MODEL.sha256')"
MODEL_BYTES="$(node -p 'require("./desktop/lyrics-transcriber.cjs").MODEL.bytes')"
MODEL="$MODEL_DIR/$MODEL_NAME"
valid_model() {
  [[ -f "$1" && ! -L "$1" ]] && [[ "$(stat -f %z "$1")" == "$MODEL_BYTES" ]] && [[ "$(shasum -a 256 "$1" | awk '{print $1}')" == "$MODEL_SHA" ]]
}
if ! valid_model "$MODEL"; then
  echo "Scarico il modello Whisper multilingue ($MODEL_BYTES byte)..."
  TEMP_MODEL="$(mktemp "$MODEL_DIR/.download-XXXXXXXX")"
  if ! curl --fail --location --retry 3 --connect-timeout 20 --max-time 1800 --output "$TEMP_MODEL" "$MODEL_URL" || ! valid_model "$TEMP_MODEL"; then
    rm -f "$TEMP_MODEL"; echo "Download modello non valido"; exit 1
  fi
  if [[ -e "$MODEL" || -L "$MODEL" ]]; then mv "$MODEL" "$MODEL.invalid-$(date +%Y%m%d-%H%M%S)-$$"; fi
  mv "$TEMP_MODEL" "$MODEL"
fi
export BEATRENDER_WHISPER_CLI="$WHISPER" BEATRENDER_LYRICS_MODEL="$MODEL"
echo "Modello verificato: $MODEL_SHA"
mkdir -p "$ROOT/.install-runtime"
if [[ "${BR_INSTALL_REUSE:-0}" == 1 ]]; then
  "$ROOT/.install-runtime/python/bin/python" -c 'from ruamel.yaml import __version__; assert __version__ == "0.18.6"'
else
  python3 -m venv "$ROOT/.install-runtime/python"
  "$ROOT/.install-runtime/python/bin/python" -m pip install --disable-pip-version-check --no-cache-dir 'ruamel.yaml==0.18.6'
fi
echo "Collaudo regressioni..."
REG=0
"$NODE" "$ROOT/tools/qa-regression.cjs" "$EVIDENCE/regression" || REG=$?
echo "Collaudo reale Electron, Whisper ed export MP4..."
RUN="$EVIDENCE/native"
mkdir -p "$RUN/home" "$RUN/tmp" "$RUN/electron" "$RUN/runner"
printf '%s\n' '{"name":"beatrender-qa-010","version":"0.9.10","private":true,"main":"runner.cjs"}' > "$RUN/runner/package.json"
cp "$ROOT/tools/qa-mac-010.cjs" "$RUN/runner/runner.cjs"
NATIVE=0
(
  unset BEATRENDER_PID ELECTRON_RUN_AS_NODE NODE_OPTIONS
  export BR_QA_REPO="$ROOT" BR_QA_RUN="$RUN" BR_QA_NODE="$NODE" BR_QA_COMMIT="$COMMIT" HOME="$RUN/home" TMPDIR="$RUN/tmp/"
  "$ELECTRON" "$RUN/runner" "--user-data-dir=$RUN/electron"
) 2>&1 | tee "$RUN/run.log" || NATIVE=$?
echo "Risultati: regressioni=$REG, native=$NATIVE"
if [[ "$REG" != 0 || "$NATIVE" != 0 || ! -f "$RUN/results.json" ]]; then
  echo "NO-GO: gate non superati. Non registro il nuovo MCP in Hermes."
  echo "Candidato isolato: $ROOT"
  exit 1
fi
"$NODE" - "$RUN/results.json" "$COMMIT" <<'NODE'
const fs=require('node:fs'),A=require('node:assert/strict'),r=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
A.equal(r.tested,process.argv[3]);A.equal(r.counts.FAIL,0);A.equal(r.counts.PASS,8);A.equal(r.sourcesUnchanged,true);A.equal(r.remainingDialogs,0);A.equal(r.catalog.length,94);A.ok(!r.fatal);
NODE
echo "Registro solo il server BeatRender in Hermes..."
"$ROOT/.install-runtime/python/bin/python" "$ROOT/tools/register-hermes-010.py" register --root "$ROOT" --node "$NODE"
{
  echo '#!/bin/bash'
  echo 'set -euo pipefail'
  printf 'export PATH=%q\n' "$PATH"
  printf 'export BEATRENDER_WHISPER_CLI=%q BEATRENDER_LYRICS_MODEL=%q\n' "$WHISPER" "$MODEL"
  printf 'ROOT=%q\n' "$ROOT"
  echo 'unset BEATRENDER_PID ELECTRON_RUN_AS_NODE NODE_OPTIONS'
  echo 'cd "$ROOT"'
  echo 'exec "$ROOT/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron" "$ROOT" "--user-data-dir=$HOME/Library/Application Support/BeatRenderStudio-0.9.10" --beatrender-mcp-on'
} > "$ROOT/Avvia con Hermes.command"
{
  echo '#!/bin/bash'
  echo 'set -euo pipefail'
  printf 'ROOT=%q\n' "$ROOT"
  echo 'exec "$ROOT/.install-runtime/python/bin/python" "$ROOT/tools/register-hermes-010.py" rollback --root "$ROOT"'
} > "$ROOT/Ripristina MCP precedente.command"
chmod 700 "$ROOT/Avvia con Hermes.command" "$ROOT/Ripristina MCP precedente.command"
printf '%s\n' "$COMMIT" > "$ROOT/.install-ok"
echo "PASS dei gate automatici. Installato in: $ROOT"
echo "Prompt: $ROOT/docs/HERMES-LYRICS-EDITOR.txt"
echo "Report: $EVIDENCE"
echo "Se Hermes e gia aperto, ricarica MCP o apri una nuova sessione."
open "$ROOT" || true
