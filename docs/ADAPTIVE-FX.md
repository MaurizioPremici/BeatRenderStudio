# Adaptive FX Director — 0.9.0 experimental
     
## Scope

Open **Adaptive FX Director**, choose **Load starter scenes**, or paste a director-enabled version 1 JSON preset into **JSON Presets → Apply JSON**. Import music and a photo/video first for meaningful audio-driven preview. The original 36 visual effects and 9 color controls are reused. The Director does not process audio, create new smoke particles or fluid simulation, change the audio driver, sensitivity, export settings or DJ settings unless the outer preset explicitly supplies those controls.

Modes:
- Manual: timed cues only; normal global FX outside cues.
- Adaptive: source-audio scenes only; timed cues ignored.
- Hybrid: audio scenes plus priority timed cues.

Use any existing effect ID from Copy AI schema. All 36 may be used simultaneously. The panel controls enable, mode, intensity (blend between base and director), minimum automatic scene duration and transition duration. JSON controls the full scene and cue structure. **Copy AI schema** includes directorSchema. **Edit director JSON** reads the current configuration; save/load works through the existing preset library. Applying a legacy preset without a director clears it. The original version 1 format remains readable.

## Data contract

Outer preset: `{"version":1,"name":"My direction","director":{...}}`. The nested director has `version:1`, optional enabled (default true), mode, intensity 0–100, scenes, cues, auto and accent. Unknown fields/IDs, out-of-range values and overlapping cues are rejected before normal preset application.

A named scene has label, effects, colors. Effects are maps of registered IDs to on, value 0–100, mode constant/react/both, band sub/bass/mid/high/beat. Missing effects in a scene are off. Missing colors inherit the underlying grade. All nine color sliders can be independently set; no per-scene curves or shader-specific ring control automation in this candidate.

A timed cue has start/end **seconds** of the music clock, label, optional named scene, optional effect and color overrides, composition replace/overlay, fadeIn/fadeOut (seconds, inside interval). End is exclusive. With replace all omitted effects are off; overlay preserves unspecified automatic or global FX levels. Manual cues cannot overlap; combine independent curves in one cue instead. Up to 64 scenes, 2048 cues, 256 keyframes per effect, 32768 total keyframes, time domain 0–86400 s; cues beyond loaded music are warned and only encountered times are rendered.

Example: 1:15–1:45 = start 75, end 105. Each effect can have independent keyframes [seconds relative to cue start, slider value]; the first and last values hold before/after their respective keyframe times. Interpolation linear (default), smooth or step. A cue can combine ten or more effects with different values, bands and animation curves. Fades blend numerical FX levels and grade, not two video images. There are no overlapping cue priority ambiguities. A keyframe changes the slider-equivalent intensity, and the effect mode then applies its audio response.

```json
{"version":1,"name":"Timed demo","director":{"version":1,"mode":"manual","intensity":100,"cues":[{"label":"Liquid entrance","start":75,"end":105,"fadeIn":0.5,"fadeOut":0.8,"effects":{"wave":{"on":true,"value":65,"mode":"both","band":"sub","interpolation":"smooth","keyframes":[[0,0],[10,65],[20,90],[30,0]]},"punch":{"on":true,"value":45,"mode":"react","band":"beat"},"sparkle":{"on":true,"value":32,"mode":"both","band":"high"}},"colors":{"temperature":-20,"saturation":85}}]}}
```

See [Adaptive Cinema](presets/09_Adaptive_Cinema.json) for a complete automatic + timed preset with 3 timed cues, a ten-effect drop and independent ramps. Its times are illustrative, not detected drops in a particular song.

## Automatic analysis

Uses the existing OfflineSpectrum calibrated bass/mid/high tracks **before Sensitivity**, consistently across audio drivers and DJ settings. This is dominance of relative per-band activity, not absolute sound pressure, semantic section recognition or stem isolation. Causal trailing window (default 0.7 s), 100 ms classification grid, quiet threshold 0.12, dominance margin 0.12, persistence 0.35 s and minimum hold 1.8 s prevent chatter. Balanced and quiet are explicit classes. Transition defaults to 0.35 s; user values are bounded. Mapping must contain all 5 classes and reference existing scenes. Optional accent overlays with max level in auto mode; manual cue replacement takes precedence. Analysis schedules are cached by source spectrum and auto parameters. The renderer evaluates the same deterministic source-time function for preview and native export, including arbitrary seek. This is source-level parity, not certified pixel-identical output across FPS/resolution.

Priority: base → automatic scene/transition → manual cue/fade → director intensity → existing timeline FX regions → live pads → Circular Visualizer master switch → Drop mixer. To enable ring effects in scenes set outer controls.showVisualizer=true. User-scoped regions retain existing gating. This avoids silently rewriting or erasing the user's timeline.

**Current deliberate restriction:** Director and Performance REC/replay/Performance Export are mutually exclusive. Disable Director before recording or replaying existing takes. The normal video export path remains available. No recorded Director automation is certified yet. No true procedural smoke/liquid shaders, automatic semantic drop detection, hardware MIDI or MCP director mutation API added here.

## Local diagnostic test

[Plan 04](diagnostics/test-adaptive-director-04.json): import music (at least 8 s) and photo/video covering 0–8 s, no FX regions, stop REC/replay and MCP. Pixel probes ON. Paste plan, Apply JSON, Run plan once, Save JSON. 12 steps, 7 playback segments, 50 s nominal. Manual A has ten exact independent Constant levels; B has a triangular wave ramp and color grade; C suppresses all effects; auto and hybrid repeated at the same times. Legacy control must restore static behavior. Check rollback and absence of errors. Report frames include `adaptive` (scene, prior scene, transition weight, cue, cueWeight, classification, candidate, calibrated scores, confidence gap, intensity), effective FX levels and actual rendered colors. Compare identical source times; independent audio sampling grid is not a displayed frame. Confidence is a margin, not statistical probability. Pixel probes incur overhead. Numerical check does not prove aesthetic quality.

## Verification

Pure core and actual render-pipeline extraction tests are in `tests/adaptive-fx.test.cjs` and `tests/adaptive-fx-integration.test.cjs`. 30 + 32 assertions passed in a JavaScript V8 harness; real OfflineSpectrum synthetic PCM 90/600/4000 Hz with silence yields correct quiet/bass/mid/high classes. Also passed 23 existing preset assertions with actual HTML fixture. Actual DiagnosticCore validates Plan 04 against its schema and preset validator. No full npm/Electron/FFmpeg/macOS run or packaged installer verified. GO for private local validation only.
