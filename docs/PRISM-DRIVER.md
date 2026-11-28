# Optional PRISM driver — 0.8.7 experimental

The Classic editor opens exactly as before, with **Audio Driver = Classic**. To compare the new analysis, load a photo/video and music, choose the same effects and settings, then select **Hybrid · PRISM Kick** or **PRISM Precision**. Analysis is performed only when a new driver is requested; the cached result is reused for this song. No PRISM Lab window, npm dependency or separate installation is required for the driver.

| Driver | Kick / Beat | Bass, Mid, High | Sub / 16-bin visualizer |
| --- | --- | --- | --- |
| Classic | Existing Auto rhythm, Raw transients or Manual BPM grid | Classic | Classic |
| Hybrid | PRISM Precision measured attacks | Classic | Classic |
| PRISM Precision | PRISM Precision measured attacks | PRISM low/mid/high PCM envelopes | Classic |

Every effect with Reactive or Mixed mode continues to read its existing selected frequency band. Constant effects, manual Drop blocks and manual Performance Pads keep their existing behavior. No audio filters, audio routing, shader code, PRISM Lab files, timeline model or encoding code were changed. The new drivers use measured low-frequency spectral-flux attacks, not a new independent full-song onset or drop detector. The original waveform does not change. The existing optional audio mixer remains available, independently of the driver, and the REC dry-audio policy remains unchanged.

Under **Beat sync**, the new driver exposes Attack/Hold/Decay in milliseconds (default 5/18/85). Timing offset is the existing visual offset: positive delays the measured attack, negative advances it. This offset does not shift audio or continuous frequency bands. Classic uses its original envelope and beat mode. Audio sensitivity scales hit strength before the pulse decay, rather than stretching the pulse. All parameter values are supported in the existing version-1 JSON (`controls.audioDriver`, `prismAttack`, `prismHold`, `prismDecay`, `beatOffset`, `sensitivity`). Existing JSON lacking these fields retains current values under the original partial-preset policy. Performance takes capture the effective driver in their response settings; old takes without a driver continue using Classic.

During analysis or if analysis fails, the status explicitly indicates Classic preview; REC and export are blocked until the chosen driver is ready. Select Classic for immediate rollback, or retry inside Beat sync. Switching to Classic during analysis cancels the worker. After analysis succeeds, switching drivers does not repeat it. Loading a new song discards the old analysis. The current kernel limits decoded PCM to 120 million samples across at most eight channels and uses a 180-second worker timeout.

## Implementation and validation

`tools/build-prism-driver.cjs` generates `prism-driver-kernel.js` directly from the unchanged `prism-lab/src/audio/precision.mjs` and `flux.mjs` in 0.8.6. `prism-driver.js` runs the same detector in a trusted, fixed Blob worker, with transferred copies of the PCM. The adapter samples the same PRISM envelopes on the media clock; both Classic preview and native export call the adapter. The renderers and original audio processing remain separate.

Run `npm run test:prism-driver` for kernel regeneration/parity, actual worker execution, trigger mapping, sample timing, gain envelope, preset and REC checks. `node tools/build-prism-driver.cjs --check` detects source/kernel divergence. `npm run build:prism-driver` is only needed after editing the shared source. A source comparison is not an end-to-end video latency measurement; actual Mac GUI, Web Worker initialization under Electron and perceived musical superiority still need local testing. The measured detector is not a guaranteed beat tracker for all music. Use the same image, track and preset for A/B.

This is the experimental branch; the published stable main remains 0.8.6. Select Classic to switch back without restarting, or use main to roll back all adapter/UI changes.
