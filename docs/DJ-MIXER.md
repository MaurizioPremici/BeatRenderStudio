# DJ Mixer — 0.8.9 candidate

Reference: [Pioneer DJM-A9](https://www.pioneerdj.com/it/product/dj-mixers/djm-a9/) and its [official manual](https://downloads.support.alphatheta.com/manuals/dj-mixers/DJM-A9/DJM-A9_DRI1785B_manual.pdf). The original BeatRender interface adapts the physical mixer concept to a single music channel. It is not a licensed emulation or measured sound match.

## Use

- Open **Audio Master → Open DJ Mixer**. Load a song and play it. Enable the DJ processing with the BYPASS/ON button; default is bypass.
- Drag rotary knobs up/down or sideways, or focus them and use arrow keys; nearby ↺ resets the individual value. The channel fader is vertical. The LED meter measures audio level after the existing master processing when the audio graph is available.
- Select a Sound Color FX button, then turn COLOR from center; PARAMETER changes its quantity. Six algorithms: Space, Dub Echo, Sweep, Noise, Crush, Filter.
- Turn FX SELECT to select a Beat FX. Set BPM manually or tap at least three times. Use beat arrows, TIME (0 = synced), LEVEL/DEPTH and the frequency buttons. Enable ON/OFF or hold X-PAD for momentary effect. The 14 algorithms are Delay, Echo, Ping Pong, Spiral, Helix, Reverb, Flanger, Phaser, Filter, Triplet Filter, Trans, Roll, Triplet Roll, Mobius. These are original implementations with simplified ranges/behavior compared with hardware.
- In visual REC/replay, DJ processing and the existing audio master are bypassed according to the existing dry policy. Changing the DJ panel does not modify the source file, playback speed, visual audio driver or raw visual-analysis signal.

## Architecture / hardware

dj-core.js contains validated DSP and parameter schema; dj-worklet.js is the live processor; dj-ui.js owns the UI, state and routing. DJMixer.set/command/applyCC/subscribe provide a device-independent adapter for a future MIDI host. There is no actual MIDI connection, mapping UI, soft takeover or hardware permission implementation yet.

desktop/dj-audio.cjs prepares temporary stereo 48 kHz audio through the same DSP for normal native export with static settings. The existing FFmpeg audio master is downstream. Exported delay/loop history starts at the selected segment, not a recorded live automation history. No guarantee of sample-identical preview/export, low latency, true-peak limiting, or native worklet availability until tested.

## Validation

97 DSP assertions on synthetic stereo PCM cover an observable change for each effect, bounded finite output, bypass, fader and deterministic block partition. A simulated worklet checks acknowledgment and measured gain/telemetry. Actual Mac listening, GUI interaction, CPU/latency, export, transitions/clicks and audio quality remain acceptance tests. If the worklet fails, the original playback route is retained and the error should be visible. Do not equate basic numerical differences with professional audio quality.
