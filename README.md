# BeatRender Studio 0.7.9

Offline desktop music video editor for macOS Apple Silicon.

## Launch
Install Node.js and FFmpeg if missing: `brew install node ffmpeg`. For authorized video downloads install `brew install yt-dlp`. Run `Avvia-Mac.command` (the existing launcher filename is retained). The first launch installs Electron using npm.

## Editing
Load music and a background image, or import up to four videos and sixteen PNG/JPEG/WebP photos. Photos in the media bin start at five seconds in the timeline and can be trimmed (In/Out), cut, reordered or sped up like videos. The original source is preserved. Drag a source onto the timeline to add an upper video track. Use Cut, the trim fields, Speed, and Undo/Redo. Space and Enter toggle audio play/pause except while editing input fields.

The left Effects panel keeps its existing controls and has a neutral + button beside each effect. Click + to add a two-second region at the playhead, or drag + onto the effects track. Drag the region body to move it; drag its left/right handles to resize. Select FX Razor and click a region to split it; toggle Razor off to move again. Cut also splits the selected region at the playhead. Effects with no regions remain global. Each new FX block stores its own intensity, mode and band; select it and edit that effect in the left panel. When added inside a media clip, the effect is attached to that clip. Moving, trimming, changing speed and splitting clips remap attached intervals. FX not assigned to a clip remain timeline-relative; effects without FX blocks remain global. Existing JSON keys and built-in presets are compatible; optional `controls.showVisualizer` toggles the circular overlay (off at startup). JSON presets describe global controls, not timeline edits.

The Export, JSON Presets and Circular / Elastic Visualizer panels are initially collapsed. The Circular visualizer switch at the top controls the overlay. Each selected clip has Fade In and Fade Out (black/white or three directional wipes). Use adjacent fades for a dip to black/white; there is no cross-dissolve between overlapping clips. The compact, display-only frequency analyzer shows a continuous logarithmic FFT spectrum and a dB magnitude scale, the selected effect trigger range, and four calibrated activity meters. It does not change the soundtrack. The soundtrack controls the export duration by default. When the timeline runs out, its final frame is held while the music and reactive effects continue, unless an ending fade or wipe was chosen (the transition remains at its endpoint). Download progress and compact X cancellation remain available; the download log and desktop diagnostic button are removed, but import errors remain visible.

The interface uses an After Effects-inspired neutral gray/blue palette, not Adobe assets. UI labels and app messages are English. Codec/tool errors may reflect the underlying tool or OS language.

## Tests
`npm test`: 698 assertions across core, audio, presets, timeline, media bridge, download, preview and pointer/keyboard fixtures. `npm run test:encode`: MP4, WebM and cancel cleanup. `npm run test:video`: native FFmpeg tests including a montage with a longer soundtrack. The new tests cover clip-relative FX, independent settings after split, spectrum aggregation and mixed still/video decoding. Fade/wipe output and existing ring and eight FX rendered using software OpenGL ES on Linux. Native GUI interaction and Apple Silicon hardware playback/rendering have not been independently tested in this environment. No live network download was tested.

The project is session-local; saved JSON presets are local to the app. No source media is overwritten by editing. Historical Italian release notes: CHANGELOG-IT.md.

## 0.7.7 — Classic spectrum analyzer
Read-only continuous FFT spectrum, logarithmic frequency grid, neutral fill, and the actual selected FX trigger band. Click/focus an effect in the sidebar or select its timeline block. Constant and disabled FX show no trigger. The graph uses live Web Audio FFT magnitude in dB; the separate trigger percentages use the existing calibrated offline motor. No EQ, gain changes or new audio nodes.

## 0.7.8 — Timeline precision
- Spectrum below timeline; frame timecode, frame stepping, In/Out and selection loop for preview. Space and Enter toggle Play/Pause outside input controls.
- Larger seek handle and FX resize handles, no instructional footer or Audio analyzed label. Scroll position is preserved when adding FX.
- Right-click an FX or video/photo clip for Copy, Paste and Remove; right-click empty video/FX track to paste. Clip paste inserts after the clicked clip (or appends on empty track), includes independent copies of its scoped FX, speed, trim and fades. FX paste uses the clicked time, clipped to the target clip or available project duration. Clipboard is session-local; source media is not duplicated. Remove edits only the timeline; Undo/Redo supported. Loop affects preview only.

## 0.7.9 — Independent loop markers and compact spectrum
Click In/Out to set or remove each marker independently. Drag I/O handles on the timeline ruler to move them; right-click a handle to remove it. Shift-click In/Out sets the existing point at the playhead without removing it. I/O keyboard shortcuts toggle markers (Shift+I/O moves them). An incomplete manual range disables looping, while a selected clip/FX remains a fallback when no explicit markers exist. Spectrum and Bass/Kick/Mid/High readouts are compact in the right sidebar, above Export. Audio signal unchanged.

### Color curves and expanded audio sensitivity
- The Color panel now has a master RGB curve and separate R, G and B curves. Click to add an anchor, drag to move it, right-click or Delete to remove an interior anchor; numeric input/output coordinates and per-channel/all resets are available. The histogram is a sampled input-image histogram (RGB view shows luminance), not an audio graph. It updates with video frames at a maximum of four times per second. Before/After bypasses color grading in preview only; export uses the actual grade.
- Hue, Saturation and Temperature are compact numeric controls. The original brightness, contrast, gamma and channel-gain controls remain in the collapsed Fine adjustments section for compatibility with existing JSON. Curves are applied after those original adjustments and before the graphic overlays.
- Preset JSON accepts optional `curves` with `rgb`, `red`, `green`, `blue` arrays of 2–32 integer `[input,output]` points in 0–255 units, strictly increasing input and endpoints 0 and 255. Missing fields are left unchanged as before. Built-in presets and Reset controls reset curves to linear.
- Audio sensitivity is immediately below Music, before Preset; 0–1200% (100% unchanged; 0% disables audio modulation, constant effects remain). The gain response remains soft, not hard-clipped. High settings deliberately compress the differences between stronger triggers. Audio playback volume and the FFT itself are unaffected.

### Stacked media and track visibility
- Add or drop a video/photo to create a new upper video track at the playhead or drop time. Drag existing clips in time or between tracks. The highest visible clip wins at any time; this is opaque compositing, not alpha blending. A gap is black; after the last visible clip the last visible frame is held while music continues.
- Click the eye beside V1, V2, etc. to hide/show a track. Hidden sources and their scoped FX are excluded from preview and native export, without removing their edits. If every track is hidden the visual background is black; global FX and the soundtrack remain. Track visibility is undoable and session-local.
- FX remain attached to clip segments. The existing per-clip fades are fades to a solid color/wipe, not cross-dissolves between layers.

### 0.7.9 verification
`npm test` passed 698 assertions, including 152 multitrack/visibility checks. Native FFmpeg tests passed 34 assertions plus a montage export; MP4/H.264 and WebM/VP9 encoding and cancellation passed. A filtered layered MP4 was decoded and all sampled pixels matched the visible lower clip. The GLSL curves were independently exercised in software OpenGL ES (identity, isolated red, master RGB, and bypass). Native macOS GUI and Apple Silicon hardware playback/rendering remain unverified.
