# Current 0.9.10-dev.2 MCP contract

94 tools on `experiment/0.9.10-lyrics-studio`. Discover current tools/list. Read [Lyrics/video capabilities](LYRICS-VIDEO-010.md) and [operating prompt](HERMES-LYRICS-EDITOR.txt). Use local ASR job, lyrics revision-checked edits, plan_rhythm_montage, apply_video_edits and get_edit_analysis. Existing contracts below are historical for earlier builds. The new rendezvous is ~/.beatrender-mcp-010; previous builds are deliberately isolated.

---

# Current development MCP contract — 0.9.9-dev.5

The 81-tool candidate on experiment/0.9.9-mcp-full-control extends the original 19-tool contract below. Read [MCP-099-HANDOFF.md](MCP-099-HANDOFF.md) for the current tool families, live test gates and safety boundaries. Discover tools/list rather than assuming an old fixed count. Read get_state and its mcpVersion; use fresh revisions, get_editor_schema, get_visual_state and get_prism_state for separate PRISM revision. Native import/download/project/export and warmup use job polling. Preserve original media and verify real output. No automatic release promotion. The historical instructions below still apply to the stable 0.9.8 and to compatible paths, except where explicitly extended by the new contract.

---

# 0.9.8 private-use software-only update

No new MCP tools. User requested delivery without new hardware engine development. Preserve project and export constraints. Read current checkpoint; historical candidate-only status below no longer blocks private use, but Mac performance remains unverified.

---

# 0.9.8 validation candidate

No new MCP tools. User controls native project/export dialogs. Do not confuse an export panel action with actual completion. See docs/EXPORT-098.md and BEATRENDERUPDATE.md; candidate not authorized for ZIP distribution before Mac validation.

---

# 0.9.7 — Portable projects

[Project format](PROJECT-FORMAT.md) and [export](EXPORT-097.md). Open/Save/Save As are native project controls, not new MCP tools. The user controls project file dialogs and export. Preserve project state/schema and original media. Do not replace project state silently or infer save completion from an MCP export panel call.

---

# 0.9.6 — Single MP4 export

[EXPORT-096.md](EXPORT-096.md). One automatic MP4 exporter; open_export only opens its panel. Do not change format/FPS/bitrate without request. User chooses destination and starts export. No new MCP tools.

---

# 0.9.5 — Turbo Export

See [EXPORT-095.md](EXPORT-095.md). User chooses Auto/Turbo/Software and initiates export; open_export is unchanged. No claim of verified Apple Silicon hardware throughput. Preserve existing project and native output settings.

---

# 0.9.4 — Export

New native export progress and hardware preflight: see [EXPORT-094.md](EXPORT-094.md). open_export still only opens the panel; Codex cannot automatically choose a destination or start encoding. The 19 tool contracts remain unchanged.

---

# 0.9.3 — Spectrum Visualizer MCP

Il 19° comando set_spectrum_overlay accetta revision e settings parziali, schema in [guida overlay](SPECTRUM-VISUALIZER.md). spectra_director_schema espone il nuovo catalogo, get_state include impostazioni e spectra_apply_director accetta overlay nei cue. Per la regia segui [prompt corrente](CODEX-SPECTRA-DIRECTOR.md).

---

# Guida corrente — regia Spectra

Segui [CODEX-SPECTRA-DIRECTOR.md](CODEX-SPECTRA-DIRECTOR.md) per Spectra e regia FX. Le istruzioni storiche PRISM rimangono per montaggio/registrazione MCP, non prevalgono sul prompt corrente.

---

# BeatRender Director MCP (0.8.8 experimental)

## Install on your Mac

The MCP is bundled with the same BeatRender source folder. No separate Node packages, API keys, or cloud rendering are needed for this server. Run the existing BeatRender launcher and import your song and images/videos. Click **MCP OFF** in the header to enable it (it becomes **MCP ON**). This authorizes local tools to read imported media and modify the open timeline. Close it or turn it off when finished.

From Terminal, in this source folder:

```bash
codex mcp add beatrender -- "$(command -v node)" "$PWD/mcp/server.cjs"
codex mcp list
```

This registers the server in Codex using its official local STDIO support. Restart the Codex thread or app after registration if the tools do not appear. Open this repository as the Codex workspace so that it can read `AGENTS.md`. If you move the folder, update the registered absolute path. Codex and BeatRender must run under the same macOS user on the same machine. Allow the local socket connection if Codex requests permission; do not disable its sandbox globally. Close other BeatRender MCP sessions to avoid ambiguity. `BEATRENDER_PID` can select an explicit running BeatRender process. No additional MCP process is launched by the BeatRender app itself; Codex starts the STDIO server.

Alternative Codex configuration (adjust both absolute paths):

```toml
[mcp_servers.beatrender]
command = "/opt/homebrew/bin/node"
args = ["/absolute/path/to/BeatRenderStudio/mcp/server.cjs"]
tool_timeout_sec = 60
```

Do not duplicate the entry if the CLI has already registered it. Use `codex mcp list` to verify the registration. The app must remain open and MCP ON for tool calls to succeed; listing tools alone does not mean the editor is connected.

## Example request to Codex

> Read AGENTS.md and docs/CODEX-MCP.md. Use the BeatRender MCP to edit the open project directly. I have already imported my music and media. Analyze the track with PRISM Precision, inspect representative shots and build a rhythmically tight, varied techno montage. Use the existing Hybrid driver, V1 for the main edit and V2 only for useful inserts. Choose glitch, glow and deformation tastefully, with stronger effects in energetic sections; no constant flashing. Do not change the audio or original files. Keep any existing edit unless I explicitly ask to replace it. Apply your plan to the actual timeline, check a few important preview frames, then leave the project ready for export. Do not write source code to accomplish the montage.

## Tool workflow

| Tool | Purpose |
|---|---|
| `get_state` | Current revision, media IDs, clips and source ranges, track visibility, audio driver, FX, playhead and availability. |
| `get_effects` | Native BeatRender IDs, modes, bands, and transitions. |
| `analyze_music` | Starts/reuses the existing PCM PRISM worker. Poll until ready; accepts `start`, `end`, `maxEvents` (1–512), `windowSeconds` (1–30). Returns measured, offset-adjusted attacks `[time,strength]`, relative energy windows, and a tentative interval tempo when consistent. `nextStart` continues an event page. No semantic drop recognition. |
| `inspect_media` | One source frame from an imported `assetId`, optionally at `sourceTime` in the original video. JPEG, long edge <=640 px. |
| `plan_montage` | Non-mutating proposal from measured attacks, selected assets, range, attacks-per-cut, and style. Uses available source lengths and cycles through the selected assets. This is a starting point, not semantic AI direction. |
| `apply_montage` | Atomically append or explicitly replace timeline clips/FX; one Undo step. |
| `edit_timeline` | Atomic batch of insert, remove, split, move, trim, transition, effect, remove_effect, visibility operations. |
| `set_audio_driver` | Select `classic`, `hybrid`, or `prism`; does not alter audio or shader code. |
| `seek` | Pause and seek the real playhead. |
| `preview_frame` | Capture the actual paused preview, as one JPEG. Seek first. |
| `undo` / `redo` | Native timeline undo/redo. |
| `open_export` | Open the existing export panel. The user starts the native export and chooses destination. |

Every editing call takes a `revision` returned by `get_state`, `plan_montage` or a successful edit. If another edit occurs, obtain the latest revision and reassess. Import, REC, export and performance replay can block writes. Never blindly repeat a failed or timed-out edit. The montage is an editable timeline, not a rendered video.

### Example plan

Call `plan_montage` with an imported asset list and rhythm density:

```json
{"assetIds":["id-from-get-state","another-id"],"start":0,"end":16,"attacksPerCut":4,"style":"techno","replaceExisting":false}
```

The returned `clips` and `effects` are proposal data. Refine them after viewing the media. Send only the `revision`, `replaceExisting`, `clips`, and `effects` fields to `apply_montage`. `replaceExisting:true` clears all previous timeline clips and FX regions, but never deletes media files. Use it only with explicit permission for replacement, or use `false` on an empty timeline. `false` retains existing clips and effects and rejects overlaps within a video track.

Clip time uses seconds. `start` is the timeline position; `in` and `out` are source times. `speed` defaults to 1. `track` defaults to 1. For a photo, `out-in` is the desired still duration at speed 1. For a video, the range must fit the imported source. Example:

```json
{"revision":"revision-from-get-state","replaceExisting":false,"clips":[{"ref":"opening","assetId":"actual-id-from-get-state","start":0,"in":1,"out":3,"track":1,"speed":1}],"effects":[{"key":"punch","clipId":"opening","start":0,"end":2,"value":35,"mode":"react","band":"beat"}]}
```

Clip `ref` is a batch-local alias. After applying, use real clip IDs from `get_state`. FX region times are timeline times. Modes: `react`, `constant`, `both`. Bands: `beat` (Kick), `bass`, `sub`, `mid`, `high`. Intensities are 0–100; use `get_effects`. An effect key with scoped regions follows native time-gating rules. Existing enabled global FX remain in effect unless explicitly gated by regions or changed manually. A full-range region with `value:0` can suppress that key non-destructively. No new overlay generators are introduced by this release.

Example refinement with `edit_timeline`:

```json
{"revision":"fresh-revision","operations":[{"type":"split","clipId":"actual-clip-id","time":1.25,"ref":"right"},{"type":"effect","effect":{"key":"rgb","clipId":"right","start":1.25,"end":2,"value":25,"mode":"react","band":"high"}},{"type":"transition","track":1,"time":1.25,"style":"black","duration":0.12}]}
```

`transition` uses native black/white dip or directional wipes, not real two-source crossfades. A transition at a shared cut splits its duration between adjacent clips. Use actual cut times. Splits/moves/trims rebase clip-scoped regions in source time. This is the existing editor behavior, not a second renderer.

## Two-track workspace

V1 = Edit; V2 = Inserts. Both are compact and present by default. The disclosure arrow collapses the UI row only; the eye controls rendering/export visibility. Extra existing tracks remain supported. The Media Bin stores the sources and the MCP works with non-destructive clip ranges, so no temporary tracks are required for selections. V2 and higher visible clips are opaque replacements of underlying video during their intervals. There is no alpha mixing, nested composition, or real crossfade in this version. The native export uses the same visible timeline as preview. Effects and music retain their existing tracks.

## Scope and safety

MCP is OFF by default. The bridge uses a private Unix socket, owner-only permissions (0700 directory / 0600 socket and session metadata), and a random session token. It is not a public HTTP server. Only a fixed set of validated commands is supported. No arbitrary shell execution, file deletion, path-based file reading or source rewriting. Asset thumbnails are returned to Codex when requested, so avoid requesting frames of sensitive media unnecessarily. The source audio and video files remain untouched. Existing audio analysis, shaders, encoder and PRISM Lab are unchanged. The MCP works with the currently open Classic/Hybrid editor, not the separate PRISM Lab window.

This is an experimental first release: local JSON-RPC and the Unix socket are tested, including calls to the renderer dispatcher with simulated Electron IPC. The actual Mac GUI, local Codex connection and visually good cuts on a real track still require acceptance testing. The music data are measured low-frequency attacks and relative band energies, not an annotated score or ground truth. Cut timing in an exported video is also limited by output frame rate.

## Troubleshooting

- **No connected BeatRender session:** launch this version, switch MCP ON, and keep it open. Make sure Codex uses the local Mac, not a remote environment.
- **Multiple sessions:** close the extras or configure `BEATRENDER_PID` for the intended process.
- **Analysis pending:** poll `analyze_music` after local analysis; if it failed, the tool can retry with `retry:true`. Unsupported/oversized PCM follows existing PRISM limits.
- **Stale revision / editor busy:** call `get_state`, stop import/export/REC as appropriate, and recompute the edit. Do not resubmit a stale write.
- **MCP tool missing:** verify `codex mcp list`, confirm the Node and source paths, and restart the thread. See the official Codex MCP guide: https://developers.openai.com/codex/mcp.
- **Model test:** `npm run test:director`. This runs offline fixtures and the real local protocol without installing Electron or requiring Codex.
