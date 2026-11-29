# Diagnostic Lab — 0.8.9 candidate

Local opt-in capture. No MCP/Codex or network required.

## Manual test

Open Diagnostic Lab, switch Diagnostics ON, press Play and operate the editor normally. Change Audio Driver, sensitivity, Beat Sync, presets, effects, cue controls or DJ settings. Stop & Copy Report returns JSON; Save JSON retains the full trace when clipboard output is compacted. Pixel probes are optional: they use GPU readback and increase cost, so disable them for normal performance measurement.

The report records event IDs, observed requests, state changes, requested/effective driver and fallback, actual per-frame effect levels, raw/effective energies, rendering errors, timestamps, optional per-effect pixel comparison, detector onsets and DJ worklet telemetry. An observed click is not proof of success; NOT_RUN, missing or incomplete data must be reported honestly. The live capture is bounded and does not instrument the separate PRISM Lab window or native export completely.

## Automated comparison

Paste a diagnostic plan in the existing JSON Presets editor and Apply JSON. Review the armed name/step count; Play or Run plan starts it. Plans are data-only and validated, with a bounded allowlist, no arbitrary code or shell. Stop & Copy Report or Escape cancels. The runner restores the saved project model/configuration and leaves playback paused; audio delay history is not restored.

Use Copy test schema for actual keys/ranges. A short driver comparison (ensure the music is at least 5 seconds and the same photo covers this range):

```json
{"version":1,"type":"beatrender-diagnostic","name":"Driver A/B/C","steps":[{"op":"set","path":"controls.sensitivity","value":600},{"op":"set","path":"controls.audioDriver","value":"classic"},{"op":"segment","start":0,"end":5,"label":"Classic"},{"op":"set","path":"controls.audioDriver","value":"hybrid"},{"op":"segment","start":0,"end":5,"label":"Hybrid"},{"op":"set","path":"controls.audioDriver","value":"prism"},{"op":"segment","start":0,"end":5,"label":"PRISM"}]}
```

All segments use the existing visual settings except the specified parameters. The numerical driver traces use a fixed 5 ms media-time grid for comparison; actual displayed frames have their own measured times. For sensitivity, repeat segments with the same driver and sensitivity 100, 600, 1200. For DJ controls use paths such as dj.enabled, dj.colorFx, dj.color, dj.beatFx, dj.beatOn, dj.depth. Only safe registered actions can be automated; file import/export, destructive operations, hardware connection and full visual REC workflow remain user-controlled. Preset v1 remains compatible; this is a distinct plan type.

## Limits

Detector events are not independent ground truth. Physical audio/display latency and aesthetic quality cannot be certified from these logs alone. Frame probe comparisons use the same texture and shader time with a selected FX level zero; zero change may mean the effect has no visible content at that instant. No claim of comprehensive automatic coverage or GUI acceptance. Run npm test, npm run test:update089, npm run test:encode and npm run test:video in the actual checkout; perform a local Mac test and return the full report.
