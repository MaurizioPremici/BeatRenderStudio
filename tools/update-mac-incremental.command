#!/bin/bash
# Install as "Aggiorna BeatRender.command" at the existing checkout root.
# Source-only updater, 0.9.10 compatibility contract. No Hermes config writes.
set -euo pipefail
umask 077
export PATH="$HOME/.hermes/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
ROOT="$(cd "$(dirname "$0")" && pwd -P)"
cd "$ROOT"
[[ "$(uname -s)" == Darwin && "$(uname -m)" == arm64 ]] || { echo "Richiesto Mac Apple Silicon"; exit 1; }
MODE=update
if [[ $# -gt 0 ]]; then
  [[ $# == 1 && "$1" == "--rollback" ]] || { echo "Argomento non valido"; exit 1; }
  MODE=rollback
fi
MARK="$ROOT/.install-ok"
PY="$ROOT/.install-runtime/python/bin/python"
[[ -f "$MARK" && -x "$PY" && -f "$ROOT/Avvia con Hermes.command" ]] || { echo "Installazione qualificata non trovata"; exit 1; }
LOCK="$ROOT/.install-runtime/update-lock"
mkdir "$LOCK" || { echo "Aggiornamento gia in corso o lock residuo: $LOCK"; exit 1; }
printf '%s\n' "$$" > "$LOCK/pid"
OLD=""
SWITCHED=0
write_marker() {
  printf '%s\n' "$1" > "$MARK.tmp.$$"
  mv -f "$MARK.tmp.$$" "$MARK"
}
finish() {
  rc=$?
  trap - EXIT INT TERM
  if [[ "$SWITCHED" == 1 ]]; then
    echo "NO-GO: ripristino il commit precedente $OLD"
    if git checkout --detach --no-overwrite-ignore "$OLD" && write_marker "$OLD"; then
      echo "Ripristino sorgenti completato."
    else
      echo "Ripristino automatico non completato. NON avviare BeatRender; conservare i log."
      rc=1
    fi
  fi
  rm -f "$MARK.tmp.$$" "$LOCK/pid"
  rmdir "$LOCK" || true
  exit "$rc"
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
OLD="$(cat "$MARK")"
HEAD="$(git rev-parse HEAD)"
[[ "$OLD" =~ ^[0-9a-f]{40}$ ]] && git cat-file -e "$OLD^{commit}"
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || { echo "Sorgenti locali modificati: nessuna sovrascrittura"; exit 1; }
"$PY" - "$ROOT" <<'PY'
import os, subprocess, sys
from pathlib import Path
from ruamel.yaml import YAML
root=Path(sys.argv[1])
cfg=YAML(typ="safe").load((Path.home()/".hermes/config.yaml").read_text())
server=cfg["mcp_servers"]["beatrender"]
if str(root/"mcp/server.cjs") not in server.get("args",[]):
    raise SystemExit("Percorso MCP diverso dall'installazione: nessun aggiornamento")
rows={}
for line in subprocess.check_output(["ps","-axww","-o","pid=,ppid=,command="],text=True).splitlines():
    p=line.strip().split(None,2)
    if len(p)==3: rows[int(p[0])]=(int(p[1]),p[2])
skip=set()
pid=os.getpid()
while pid>0 and pid not in skip:
    skip.add(pid);pid=rows.get(pid,(0,""))[0]
busy=[p for p,(_,c) in rows.items() if p not in skip and str(root) in c and ("Electron" in c or "mcp/server.cjs" in c)]
if busy: raise SystemExit("Chiudere BeatRender e la sessione MCP BeatRender in Hermes. PID: "+str(busy))
PY
protected=(package.json prism-lab desktop/prepare-prism.cjs desktop/lyrics-transcriber.cjs tools/install-mac-010.command tools/register-hermes-010.py)
if [[ "$MODE" == rollback ]]; then
  if [[ "$HEAD" != "$OLD" ]]; then TARGET="$OLD"; else TARGET="$(git rev-parse --verify refs/beatrender/previous-good)"; fi
  git diff --quiet "$HEAD" "$TARGET" -- "$protected[@]" || { echo "Rollback fuori dal contratto source-only"; exit 1; }
  git checkout --detach --no-overwrite-ignore "$TARGET"
  write_marker "$TARGET"
  echo "Ripristinato commit gia qualificato: $TARGET"
  exit 0
fi
[[ "$HEAD" == "$OLD" ]] || { echo "Checkout non qualificato: eseguire Ripristina BeatRender.command"; exit 1; }
REQUEST="${BR_UPDATE_COMMIT:-refs/heads/experiment/musicvisualizer-sidebar}"
if [[ "$REQUEST" != refs/heads/experiment/musicvisualizer-sidebar && ! "$REQUEST" =~ ^[0-9a-f]{40}$ ]]; then echo "Target aggiornamento non valido"; exit 1; fi
git fetch --no-tags --depth=100 https://github.com/MaurizioPremici/BeatRenderStudio.git "$REQUEST"
TARGET="$(git rev-parse FETCH_HEAD)"
if [[ "$REQUEST" =~ ^[0-9a-f]{40}$ && "$TARGET" != "$REQUEST" ]]; then echo "Commit richiesto diverso"; exit 1; fi
[[ "$TARGET" != "$OLD" ]] || { echo "Nessun aggiornamento disponibile"; exit 0; }
git merge-base --is-ancestor "$OLD" "$TARGET" || { echo "Aggiornamento non discendente: interrotto"; exit 1; }
git diff --quiet "$OLD" "$TARGET" -- "$protected[@]" || { echo "Patch non compatibile con updater source-only. Nessuna modifica applicata."; exit 1; }
NODE="$(command -v node)"
WHISPER="$(command -v whisper-cli)"
command -v npm >/dev/null
command -v ffmpeg >/dev/null
command -v ffprobe >/dev/null
command -v yt-dlp >/dev/null
ELECTRON="$ROOT/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"
[[ -x "$ELECTRON" && -x "$WHISPER" ]]
"$NODE" -e 'const p=require("./package.json"),e=require("./node_modules/electron/package.json");if(e.version!==p.devDependencies.electron)process.exit(1)'
MODEL="$HOME/Library/Application Support/BeatRenderStudio/models/ggml-small.bin"
MODEL_SHA="$("$NODE" -p 'require("./desktop/lyrics-transcriber.cjs").MODEL.sha256')"
[[ -f "$MODEL" && ! -L "$MODEL" && "$(shasum -a 256 "$MODEL" | awk '{print $1}')" == "$MODEL_SHA" ]] || { echo "Modello Whisper non valido"; exit 1; }
export BEATRENDER_WHISPER_CLI="$WHISPER" BEATRENDER_LYRICS_MODEL="$MODEL"
LOGROOT="$HOME/Library/Logs/BeatRenderStudio/updates"
mkdir -p "$LOGROOT"
EVIDENCE="$(mktemp -d "$LOGROOT/update-XXXXXXXX")"
exec > >(tee -a "$EVIDENCE/update.log") 2>&1
echo "Aggiornamento $OLD -> $TARGET"
echo "Report: $EVIDENCE"
git diff --stat "$OLD" "$TARGET"
# Keep the marker at the previous qualified commit until both gates succeed.
SWITCHED=1
git checkout --detach --no-overwrite-ignore "$TARGET"
# The source-only contract preserves the already-built PRISM source and dependencies.
"$NODE" -e 'if(!require("./desktop/prepare-prism.cjs").ready()) process.exit(1)'
"$NODE" "$ROOT/tools/qa-regression.cjs" "$EVIDENCE/regression"
RUN="$EVIDENCE/native"
mkdir -p "$RUN/home" "$RUN/tmp" "$RUN/electron" "$RUN/runner"
printf '%s\n' '{"name":"beatrender-qa-010","version":"0.9.10","private":true,"main":"runner.cjs"}' > "$RUN/runner/package.json"
cp "$ROOT/tools/qa-mac-010.cjs" "$RUN/runner/runner.cjs"
(
  unset BEATRENDER_PID ELECTRON_RUN_AS_NODE NODE_OPTIONS
  export BR_QA_REPO="$ROOT" BR_QA_RUN="$RUN" BR_QA_NODE="$NODE" BR_QA_COMMIT="$TARGET" HOME="$RUN/home" TMPDIR="$RUN/tmp/"
  "$ELECTRON" "$RUN/runner" "--user-data-dir=$RUN/electron"
) 2>&1 | tee "$RUN/run.log"
"$NODE" - "$EVIDENCE/regression/regression.json" "$RUN/results.json" "$TARGET" <<'NODE'
const fs=require("node:fs"),A=require("node:assert/strict"),args=process.argv.slice(2);
const g=JSON.parse(fs.readFileSync(args[0],"utf8")),r=JSON.parse(fs.readFileSync(args[1],"utf8"));
A.equal(g.commit,args[2]);A.ok(g.total>=43);A.equal(g.pass,g.total);
A.equal(r.tested,args[2]);A.equal(r.counts.FAIL,0);A.equal(r.counts.PASS,8);
A.equal(r.sourcesUnchanged,true);A.equal(r.remainingDialogs,0);A.equal(r.catalog.length,94);A.ok(!r.fatal);
NODE
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || { echo "Collaudo ha alterato sorgenti"; exit 1; }
git update-ref refs/beatrender/previous-good "$OLD"
write_marker "$TARGET"
SWITCHED=0
echo "PASS dei gate automatici. Commit installato: $TARGET"
echo "Nessuna reinstallazione, nessuna modifica a Hermes. Riaprire BeatRender e ricaricare il MCP."
echo "Report: $EVIDENCE"
