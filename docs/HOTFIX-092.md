# BeatRender Studio 0.9.2 — photo compositor hotfix and UI skins

## Verified fault and fix
The 0.9.1 FX LAB captured the default framebuffer (WebGL alpha:false) using copyTexSubImage2D into an RGBA texture. Reproduced in Chromium 144, ANGLE/SwiftShader with Xvfb: source pixel [204,77,51,255], INVALID_OPERATION 1282, destination [0,0,0,0]. This mechanism matches the user screenshots: procedural smoke was visible on a black source, and reducing the amount only darkened it. Direct RGBA FBO rendering replaces the copy. Renderer.drawBase writes to the prepared texture; FX LAB ping-pongs and presents with clip fade applied once. If a shader fails during preview, preserve source image and show error; strict native export/probe rejects instead of silently omitting FX. Shader compilation failures are cached to avoid repeated compilation.

## Real WebGL evidence
On Linux Chromium 144 / ANGLE SwiftShader / Xvfb, the exact renderer.js and fx-lab-renderer.js (FNV-1a fd7b415e and 8ec0d8f7), with the exact Liquid Distortion, Volumetric Smoke and Time Echo GLSL (f12e5378, 3259ab5e, 2b005ae0) were exercised with a real decoded photo. The harness registers the three tested shader IDs and an intentionally failing test ID; no claim that all 50 were compiled. Neutral source 384×216, preset Liquid 65% Constant and Smoke 25% Constant; no music:
- Base texture equals direct legacy render exactly (RGB mean absolute delta 0).
- Liquid delta 0.0392436, 93.9417% pixels changed.
- Smoke delta 0.0240743, 64.2192% pixels changed.
- Combined delta 0.0540962, 97.1861% pixels changed; animation 0.0536878 at two timestamps.
- All FX off exactly restores base; complete black fade mean 0.
- Intentional failed shader preserves baseline exactly; strict rendering rejects.
- Successful second image upload, canvas resize and temporal rendering. Time Echo history reaches 3, probe leaves history at 3, backward seek resets to 0.
- Readbacks had no WebGL errors in corrected path. User photo is not stored in repository.

Use tests/fx-lab-webgl.html in a WebGL-capable local Chromium browser to reproduce with a generated fixture. Optional button compiles all 50 shaders. Mac/Electron GPU, native FFmpeg export and full visual quality acceptance remain pending.

## Import
Native photo import code was identical to 0.9.0. Reduced avoidable renderer work: requestAnimationFrame skips expensive preview passes during imports; photo import updates media bin/selection and not entire timeline/FX panel twice. Original image source remains intact. Ready still switches no longer upload an unnecessary black texture first. Decode/upload timing recorded on the source asset for inspection. No local Mac duration benchmark yet. Preview may freeze while importing; playback clock/audio are not deliberately changed.

## Interface
Header Skin picker: ten dark presets (Graphite Original, Obsidian, Midnight Blue, Carbon Amber, Amethyst, Deep Forest, Copper Night, Burgundy, Slate Steel, Deep Ocean), UI brightness 65–145%, accent color picker, Reset and Copy Theme JSON. Theme saved locally under BeatRender.theme.v1. Copy exports exact resolved CSS palette (258 color tokens) plus version, theme ID/name, brightness and accent. UI only: does not modify shader settings, audio, photo/video pixels or export. No body brightness filter. 503 pure palette assertions passed. Graphite 100% retains existing CSS color tokens. Media bin now uses bounded grid/row widths and ellipsis, so + and × remain accessible with long filenames. Actual macOS narrow-panel visual test pending.
