# BeatRender Studio 0.9.10 — Lyrics Studio + Video Editor

Candidate on `experiment/0.9.10-lyrics-studio`. Local Whisper lyrics, editable text track, typography animation, waveform, magnetic editing, ripple/rolling cuts, clip motion keyframes and rhythm montage planning. 94 MCP tools. [New features and acceptance](docs/LYRICS-VIDEO-010.md) · [Hermes prompt](docs/HERMES-LYRICS-EDITOR.txt).

The online installer is pinned to one commit and runs the Mac gates before updating Hermes. The 0.9.9 and 0.9.8 versions remain available. Native acceptance of 0.9.10 is pending until local reports pass.

---

# BeatRender Studio 0.9.8

Private-use software-only update. Download the source archive, extract and run Avvia-Mac.command using existing Node/npm/FFmpeg dependencies. Existing FFmpeg VideoToolbox support retained, no new Metal/IOSurface engine.

Workspace save compatibility, default-open panels, Obsidian-only UI and bounded automatic export calibration. [Project format](docs/PROJECT-FORMAT.md) · [Export](docs/EXPORT-098.md) · [Checkpoint](BEATRENDERUPDATE.md). Real Mac speed and full GUI acceptance are not certified; 0.9.7 remains rollback.

---

# BeatRender Studio 0.9.8 — validation candidate (not a release)

[Native pipeline validation](docs/EXPORT-098.md), [portable project schema](docs/PROJECT-FORMAT.md). Development branch experiment/0.9.8-validation, not the distribution branch. Save migration and Obsidian-only UI; actual native MP4 calibration with verified files and optional private binary transport. Mac/Electron acceptance and maximum-performance decision are pending. Do not distribute this candidate as final.

---

# BeatRender Studio 0.9.7

Portable editable projects: Open, Save, Save As and a single .beatrender file including original media, timeline, effects and controls. [Project format and compatibility](docs/PROJECT-FORMAT.md). Project schema version is independent of the app release; retain older readers/migrations. Unknown schemas/features fail safely.

[Export 0.9.7](docs/EXPORT-097.md): new gated WebGL1 RGB24 candidate, isolated WebGL2/PBO diagnostics, unchanged automatic MP4 export. Mac end-to-end and speed acceptance pending. See BEATRENDERUPDATE.md.

---

# BeatRender Studio 0.9.6

[Single automatic MP4 export](docs/EXPORT-096.md): VideoToolbox, isolated GPU framebuffer, asynchronous PBO and lossless RGB24 when the local parity/throughput probe approves. Real 0.9.5 M1 Auto benchmark successful; Turbo failed and is removed. New Mac path and throughput still need local measurement.

---

# BeatRender Studio 0.9.5

[Turbo Export](docs/EXPORT-095.md): shared renderer fast paths, opt-in canvas/WebCodecs AVC and compressed stream copy, measured performance report. Linux real GPU parity and FFmpeg mux checks passed; Apple Silicon direct encoder and actual throughput pending. Default Auto remains the existing path.

---

# BeatRender Studio 0.9.4

[Native export optimization and progress](docs/EXPORT-094.md): still texture spans, bounded output batches, verified VideoToolbox preflight/fallback, render/encoder progress, cancellation. CPU FFmpeg parity and source span regression verified on Linux; Mac hardware and end-to-end performance pending.

---

# BeatRender Studio 0.9.3

[ Spectrum Visualizer — 10 styles, positions, independent width/height, opacity, colors and Director/MCP ](docs/SPECTRUM-VISUALIZER.md). [Codex prompt](docs/CODEX-SPECTRA-DIRECTOR.md). 49 real WebGL checks on Linux and 71 core assertions. Mac native export and full GUI validation pending.

---

# BeatRender Studio 0.9.2

[Prompt operativo Codex / Spectra Visual Director](docs/CODEX-SPECTRA-DIRECTOR.md).

Current experimental candidate: photo compositor hotfix, import efficiency, 10 dark UI skins with brightness/accent and copy JSON, Spectra MIR/MCP, FX LAB. See [verified hotfix evidence](docs/HOTFIX-092.md) and [operational checkpoint](BEATRENDERUPDATE.md). Mac end-to-end and full FX bank acceptance still pending. 0.9.0 remains tested rollback.

---

# BeatRender Studio 0.9.0

## Candidate — Adaptive FX Director

[Director guide](docs/ADAPTIVE-FX.md) · [Adaptive Cinema preset](docs/presets/09_Adaptive_Cinema.json) · [Diagnostic plan 04](docs/diagnostics/test-adaptive-director-04.json). New automatic, manual timed and hybrid scene engine with independent FX and color grading, per-effect keyframes, deterministic source-time evaluation and diagnostic capture. Existing 0.8.9 remains rollback. 62 new assertions and 23 legacy preset assertions passed in a V8 harness; integrated Mac/FFmpeg/GUI validation pending. Read the current [checkpoint](BEATRENDERUPDATE.md) before development. No certified release or binary installer.

---

# BeatRender Studio 0.8.9

## Candidate — Cue Markers, Diagnostics and DJ Mixer
Read [BEATRENDERUPDATE.md](BEATRENDERUPDATE.md) and [RECOVERY-PROMPT.md](RECOVERY-PROMPT.md) first. On this experimental branch, Cue Markers, individual parameter resets, local JSON diagnostic plans and a single-channel DJ audio console are implemented in source. Open DJ Mixer from Audio Master. The DJ DSP affects music only; visual analysis remains upstream of processing. Hardware control is a device-independent adapter, not connected MIDI support. Native export uses static DJ settings; live DJ automation is not certified. Visual REC/replay retains the dry-audio policy. Diagnostic Lab can capture actual FX levels and optional pixel probes; paste a validated diagnostic plan into JSON Presets and apply, then Play/Run plan. The final source check passed 148 assertions in a V8 harness (core/DSP, simulated worklet and HTML IDs), not a full Electron/FFmpeg/macOS run. See [DJ Mixer](docs/DJ-MIXER.md) and [Diagnostics](docs/DIAGNOSTICS.md). Integrated local validation is pending. Main and previous experimental branches remain rollback options. The following release sections are historical.

## Optional PRISM driver — experimental branch
The Classic editor retains its original default; select **Audio Driver → Hybrid · PRISM Kick** or **PRISM Precision** to drive the existing BeatRender effects from the 0.8.6 PCM kernel. See [Driver guide](docs/PRISM-DRIVER.md) for mode mapping, envelope controls, analysis lifecycle, testing and rollback. This branch is experimental; `main` remains at 0.8.6. No new runtime dependencies or changes to the shaders, audible signal or PRISM Lab.


## PRISM Lab — Precision photo engine (experimental)
Classic remains byte-identical to 0.8.5, including its renderer, audio analysis, timeline, transport, presets, REC and launcher. The Classic header intentionally retains its old version. In PRISM Lab, **Precision** precomputes low-frequency log spectral flux and calibrated band envelopes from decoded PCM in a worker (about 5 ms sampling), then reads them at media time. Playback is available using the original analyzer during analysis; click the sync button to compare Original and Precision. The new mode uses measured attacks, not a fabricated constant BPM grid; the tempo display shows a dash when the local attack intervals are unreliable. A ±250 ms visual timing offset is available. The file playback and recording graph are not processed by Precision. Audio decoding failure, excessive PCM size or worker failure falls back to Original.

The **Photo rhythm** presets use the new Rhythmic Surface pass: Liquid Flow, Elastic Shock and Contour Current deform source UV coordinates, sample original image gradients, and vary chromatic displacement/contour lighting at measured attacks. No new spectrum overlay. Original PRISM effects and presets remain available. The new presets are stateless shader effects; upstream feedback effects and real-time MediaRecorder remain frame-rate-dependent. Upstream Autopilot's optional virtual-beat behavior remains unchanged; disable Autopilot for an isolated A/B comparison. The analysis cadence is not a guarantee of screen or encoded video latency.

Validation: `npm run test:prism-precision` covers eight synthetic hold-out mixes (105–232 nominal BPM, compression, varying attacks, stereo opposition): 256 matched, 3 extra, 0 missed, median absolute timestamp error 3.10 ms, p95 6.38 ms at a one-to-one ±45 ms matching tolerance. These are synthetic metrics, not evidence of superior real-song beat detection. The user-provided 4.7 s reference returned 17 unannotated attacks; ground truth and direct Original-vs-Precision A/B remain unavailable. New worker/controller TypeScript checked locally; mocked worker lifecycle, seeking, mode switch, offset and fallback tests passed; shader compiled and rendered in standalone software OpenGL ES 3 with exact dry bypass and distinct outputs. Full Vite build/Electron GUI and Mac AV synchronization not verified in the restricted environment.


## Dual engine — Classic + PRISM Lab (experimental)
One launcher (`Avvia-Mac.command`), one Electron application, two independent windows. The existing Classic editor is still the default. Click **PRISM Lab** in its header to open the original PRISM Lite workspace on another display if available. The included 75 upstream source/build files are from Mario Schebly's MIT-licensed PRISM Lite, pinned to `8c3694f27530703d7873179f4821972677ea76c5`. Attribution and full license are in `prism-lab/LICENSE`; the upstream documentation is in `prism-lab/README.md` (demo media omitted).

On the first launch, the prestart hook installs the pinned TypeScript/Vite development dependencies and builds PRISM locally. Internet is required for the initial npm dependency download. If that build fails, Classic still starts; retry with `npm run build:prism` and relaunch. No Vite server runs during normal use. PRISM uses a separate sandboxed window, local-only origin and storage partition. File import, modulation, shader stack and recording belong to PRISM; the Classic timeline, native FFmpeg exporter and REC are separate. Hardware camera/microphone/MIDI permissions are denied in this initial isolated host; use local files. Pause the unused player to avoid simultaneous audio. PRISM's upstream MediaRecorder export is distinct from Classic's offline FFmpeg export; codec availability depends on Chromium. Full PRISM build, GPU and Mac GUI validation are pending; no claim of improved accuracy until an A/B test. Focus on photo transformation (noise displacement, ripple, swirl, feedback, gradient maps and modulation); the original optional visualizer effects are retained for fidelity but not a development priority.


## 0.8.1 — Compact editing
- Drag either edge of a photo clip to resize it, without overwriting adjacent clips on the same track. Its existing scoped FX are kept within the new interval. Undo/Redo supported.
- Drag Black, White or directional Wipe from the toolbar beside Undo/Redo to a clip edge or shared cut; a shared cut splits the selected duration between both sides. These are dip/wipe transitions, not cross-dissolves. Exact trim/speed/fade fields remain in the Clip settings popup.
- Only the upper playback slider remains; seeking during playback preserves playback. Seeking outside an active loop disables the loop.
- Larger fixed-width spectrum monitor, neutral preview surround with top spacing, and optional Soft vignette in the right column; the vignette is a global feathered darkening in preview and export, saved in JSON as `controls.softVignette` (0–100). Default 0.
- Native macOS GUI remains to be verified.

Offline desktop music video editor for macOS Apple Silicon.

## 0.8.0 — Beat sync
Auto rhythm (default) estimates recurring timing from measured low-frequency attacks, suppressing off-grid attacks only in confidently regular sections; elsewhere it falls back to the raw detector. The estimate is not isolated kick audio or guaranteed tempo identification. Beat sync also offers Raw kick transients for syncopated music and Manual BPM grid (40–300 BPM, anchor at playhead); manual grid is a metronome and can pulse in silent sections. Timing offset in milliseconds shifts the visual trigger only (positive delays it). Sensitivity now boosts each detected attack's strength rather than its entire decay, preserving pulse timing at high gain. Preview and native export use the same event sampling. Existing JSON `band: "beat"` follows the selected mode. No changes to the audible audio signal.

## 0.8.3 — Drop Toolbox / Live Performance

- Use **Import photos** and the timeline; the redundant Background image field has been removed. There is no implicit background outside clip intervals.
- **Drop Toolbox**: 12 video-only presets, 13 independent visual parameters, intensity, duration and four time envelopes. Apply JSON updates the editor; Insert at playhead (or drag onto FX) creates a separate movable/trim-able block. Copy/Paste JSON and local Save/Load/Delete use a separate preset library. Read selected/Update selected edit a placed drop.
- **Performance / Live REC**: assign the pad to any existing effect or the current Drop preset. A click triggers a visual impulse at the music position. Outside REC, pads create ordinary FX blocks; during REC, pad hits and visual parameter snapshots are recorded in a session-local take. REC begins from the current playhead and plays the music; Stop REC or pause ends the take. Seeking or changing music ends/resets the take; timeline edits are blocked while recording. A new recording replaces the previous take after confirmation. Replay take samples the recorded state at media time; export take renders the recorded interval using the same snapshots and effects. Save take JSON saves the automation data, not the underlying media or a reloadable project. The editor currently records state changes as discrete keyframes (including slider changes), not a live screen capture.
- Live REC/replay/take export uses **unprocessed source audio** (bass boost=0, kick boost=0, master volume=100). Ordinary exports continue to respect explicitly chosen Audio Master settings. MP4/WebM output still encodes audio to AAC/Opus; this is not bit-for-bit stream copy. Audio-reactive visual triggers use source analysis, not a boosted audio signal. The pad and drop never set audio parameters.
- White Impact contains a strong flash; avoid high-intensity flash effects if photosensitive.
- Limitations: a complete Electron/macOS GUI performance test has not been run. There is still opaque top-track compositing; track opacity and additional experimental tools/libraries are not part of this release.

## Workspace 0.8.4
- Drag the two sidebar dividers or the divider below the preview; double-click to reset. Layout and Media collapse state are stored locally.
- Select FX with Cmd/Ctrl/Shift-click or drag a rectangle from an empty part of the FX track. Backspace/Delete removes selected FX or the selected media clip; Undo restores edits. Non-overlapping FX share a row. Right-click menu supports click or press-and-drag selection.
- Play/seek/loop a still or video timeline without music using a silent preview clock. REC and export still require a music track.
- Import music, photos and videos from the collapsible Media panel. The native picker remembers the last directory for each media type and falls back to the last used folder; file limits remain unchanged.

## Launch
Install Node.js and FFmpeg if missing: `brew install node ffmpeg`. For authorized video downloads install `brew install yt-dlp`. Run `Avvia-Mac.command` (the existing launcher filename is retained). The first launch installs Electron using npm.

## Editing
Load music and a background image, or import up to four videos and sixteen PNG/JPEG/WebP photos. Photos in the media bin start at five seconds in the timeline and can be trimmed (In/Out), cut, reordered or sped up like videos. The original source is preserved. Drag a source onto the timeline to add an upper video track. Use Cut, the trim fields, Speed, and Undo/Redo. Space and Enter toggle audio play/pause except while editing input fields.

The left Effects panel keeps its existing controls and has a neutral + button beside each effect. Click + to add a two-second region at the playhead, or drag + onto the effects track. Drag the region body to move it; drag its left/right handles to resize. Select FX Razor and click a region to split it; toggle Razor off to move again. Cut also splits the selected region at the playhead. Effects with no regions remain global. Each new FX block stores its own intensity, mode and band; select it and edit that effect in the left panel. When added inside a media clip, the effect is attached to that clip. Moving, trimming, changing speed and splitting clips remap attached intervals. FX not assigned to a clip remain timeline-relative; effects without FX blocks remain global. Existing JSON keys and built-in presets are compatible; optional `controls.showVisualizer` toggles the circular overlay (off at startup). JSON presets describe global controls, not timeline edits.

The Export, JSON Presets and Circular / Elastic Visualizer panels are initially collapsed. The Circular visualizer switch at the top controls the overlay. Each selected clip has Fade In and Fade Out (black/white or three directional wipes). Use adjacent fades for a dip to black/white; there is no cross-dissolve between overlapping clips. The compact, display-only frequency analyzer shows a continuous logarithmic FFT spectrum and a dB magnitude scale, the selected effect trigger range, and four calibrated activity meters. It does not change the soundtrack. The soundtrack controls the export duration by default. In timeline mode, gaps and the tail after the last visible clip are black, including visual overlays; music continues. A standalone background image (without timeline clips) still fills the song. Download progress and compact X cancellation remain available; the download log and desktop diagnostic button are removed, but import errors remain visible.

The interface uses an After Effects-inspired neutral gray/blue palette, not Adobe assets. UI labels and app messages are English. Codec/tool errors may reflect the underlying tool or OS language.

## Tests
`npm test`: all 21 test scripts passed in Linux, including dual-resolution stereo spectrum, photo resize, transition drop, non-pausing seek and audio mastering. `npm run test:encode`: MP4, WebM, cancel cleanup, and a decoded AAC three-tone test with both boost controls at +12 dB (amplitude ratios 45/95/2000 Hz: 4.52/5.49/1.01). `npm run test:video`: native FFmpeg tests including a montage with a longer soundtrack. The new tests cover clip-relative FX, independent settings after split, spectrum aggregation and mixed still/video decoding. Fade/wipe output and existing ring and eight FX rendered using software OpenGL ES on Linux. Native GUI interaction and Apple Silicon hardware playback/rendering have not been independently tested in this environment. No live network download was tested.

The project is session-local; saved JSON presets are local to the app. No source media is overwritten by editing. Historical Italian release notes: CHANGELOG-IT.md.

## 0.7.7 — Classic spectrum analyzer
Read-only continuous FFT spectrum, logarithmic frequency grid, neutral fill, and the actual selected FX trigger band. Click/focus an effect in the sidebar or select its timeline block. Constant and disabled FX show no trigger. The graph uses live Web Audio FFT magnitude in dB; the separate trigger percentages use the existing calibrated offline motor. No EQ, gain changes or new audio nodes.

## 0.7.8 — Timeline precision
- Spectrum below timeline; frame timecode, frame stepping, In/Out and selection loop for preview. Space and Enter toggle Play/Pause outside input controls.
- Larger seek handle and FX resize handles, no instructional footer or Audio analyzed label. Scroll position is preserved when adding FX.
- Right-click an FX or video/photo clip for Copy, Paste and Remove; right-click empty video/FX track to paste. Clip paste inserts after the clicked clip (or appends on empty track), includes independent copies of its scoped FX, speed, trim and fades. FX paste uses the clicked time, clipped to the target clip or available project duration. Clipboard is session-local; source media is not duplicated. Remove edits only the timeline; Undo/Redo supported. Loop affects preview only.

## 0.7.9 — Independent loop markers and compact spectrum
Click In/Out to set or remove each marker independently. Drag I/O handles on the timeline ruler to move them; right-click a handle to remove it. Shift-click In/Out sets the existing point at the playhead without removing it. I/O keyboard shortcuts toggle markers (Shift+I/O moves them). An incomplete manual range disables looping, while a selected clip/FX remains a fallback when no explicit markers exist. Spectrum and Bass/Kick/Mid/High readouts are compact in the right sidebar, above Export. Audio signal unchanged.

### Compact color controls and expanded audio sensitivity
- The original nine color sliders are restored: Saturation, Contrast, Brightness, Red, Green, Blue, Gamma, Temperature, Hue. Each uses one compact row, with its current numeric value and the original range/default. Preview and export share the original shader color transform.
- Existing `colors` JSON fields remain unchanged. Legacy `curves` fields are accepted and validated for compatibility, but are no longer rendered; loading a non-linear curve preset displays a warning. New presets do not export curves.

### Stacked media and track visibility
- Add or drop a video/photo to create a new upper video track at the playhead or drop time. Drag existing clips in time or between tracks. The highest visible clip wins at any time; this is opaque compositing, not alpha blending. Gaps and the tail after the last visible clip are black while music continues.
- Click the eye beside V1, V2, etc. to hide/show a track. Hidden sources and their scoped FX are excluded from preview and native export, without removing their edits. If every track is hidden the visual background is black; global FX and the soundtrack remain. Track visibility is undoable and session-local.
- FX remain attached to clip segments. The existing per-clip fades are fades to a solid color/wipe, not cross-dissolves between layers.

### 0.7.9 verification
`npm test` passed 791 assertions, including 152 multitrack/visibility checks. Native FFmpeg tests passed 34 assertions plus a montage export; MP4/H.264 and WebM/VP9 encoding and cancellation passed. A filtered layered MP4 was decoded and all sampled pixels matched the visible lower clip. Native macOS GUI and Apple Silicon hardware playback/rendering remain unverified.

### Audio Master (0.8.1)
Sub / Bass Boost (0–24 dB, 45 Hz peaking filter, Q 1.2), Kick Boost (0–24 dB, 95 Hz peaking filter, Q 2.2) and Master Volume (0–200%) affect preview and export. Defaults 0 dB/100% bypass processing. Active processing uses a compressor and sample ceiling in preview, and FFmpeg matching peaking filters, gain and peak limiter in native export. Dynamics and codec peaks may differ; no promise of identical waveform or true-peak limiting. Monitor volume/mute next to the transport is preview-only. The spectrum and beat analysis use unprocessed music. JSON fields: `controls.bassBoost`, `controls.kickBoost` and `controls.masterVolume`. The two filters have overlapping frequency response and cannot isolate a kick drum in a full mix. Peak protection may reduce overall gain.

Spectrum reference: [audioMotion-analyzer](https://github.com/hvianna/audioMotion-analyzer) (AGPL-3.0, research only; no source incorporated) and [Spectrum](https://github.com/tadmn/spectrum). The original native implementation uses separate left/right FFTs, maximum channel magnitude (avoids phase cancellation), 16384 samples below 180 Hz, 4096 above 320 Hz and a power-domain blend between. Logarithmic display, 480 points, short peak trace. The long low-band FFT has lower temporal resolution. The meter and beat detector still use the original unprocessed audio.

## 0.8.2
- Six collapsible effect groups, preserving effect IDs, controls and JSON. Selecting a timeline FX opens its group; expansion survives sidebar rebuilds.
- Timeline clips are visible only for their own interval. Gaps and tails are black in preview and export, with no global overlays in those gaps. A standalone background image remains supported.
