## 0.9.8 private-use delivery

The workspace migration, Obsidian-only UI and schema-1 reader described below are included in the unified software-only update. No change of file schema or original media. Full Electron/Mac roundtrip still needs practical validation; no claim that every prior project is certified.

---

## Schema-1 compatibility update (0.9.8 candidate)

Retired workspace.mediaOpen is migrated into panels.mediaPanel if that panel field is absent. Only left/right/preview dimensions are captured from local preferences; unknown project fields remain errors. The UI now uses only Obsidian; old theme IDs remain valid input and migrate the skin to Obsidian while preserving saved brightness/accent and all artistic data. Default open panels apply to a new session, not an override of saved panel state. Candidate validation pending on Electron/Mac.

---

# BeatRender portable project format

## Use

Open, Save and Save As are in the main editor header (Cmd/Ctrl+O, Cmd/Ctrl+S, Cmd/Ctrl+Shift+S). Save first chooses a .beatrender destination; later Save updates that file. Save As chooses a separate destination. The archive embeds original media, including files originally imported via temporary downloads, music and logo. The archive is not an exported video: the project remains editable.

Persisted state includes media bin, timeline clips, source times, speed, fades, FX regions/scopes, drop/pad events, track state, selections, timeline undo/redo, cue history, complete visual preset, Director, FX LAB, Spectrum, DJ, recorded performance/take, playback/export controls and editor layout/theme. Derived analysis and decode caches are regenerated. Live recording must stop and FX LAB solo must be cleared before save. Global preset libraries and the separate PRISM Lab session are not part of this project. Native dialogs and validation errors remain visible.

## Compatibility contract

The archive magic and project schema are not the application version. Format identifier BeatRenderProjectArchive, schemaVersion 1; embedded project identifier BeatRenderProject, schemaVersion 1. createdWith identifies the creating release but must never gate compatibility. Future releases must keep old schema readers or implement explicit, tested migrations and preserve project state. An unknown schema or unsupported feature is rejected before replacing the current project; the source archive is not modified. Applications predating this feature do not have a reader. Forward compatibility with not-yet-defined features cannot be guaranteed; never silently drop data. Keep round-trip fixtures from each schema when evolving the contract.

## Binary layout (schema 1)

8 bytes ASCII BRPROJ01; unsigned uint32 little-endian manifest length; UTF-8 JSON manifest; 32 raw bytes SHA-256 of the manifest; then for each manifest media entry, exactly size bytes followed by a 32-byte SHA-256 digest. The manifest contains project data and ordered media entries (id, role, name, size). No arbitrary filesystem extraction paths are interpreted. Media is copied in bounded chunks; output is staged in a private sibling temporary file and synced before rename. Opening extracts into a private staging directory, checks exact sizes and hashes, validates model/media and only then activates and verifies the workspace. On failure it attempts rollback and cleans staged files. Original media is never intentionally edited.

Limits: total archive 64 GiB, manifest 64 MiB, music 512 MiB, logo 32 MiB; existing source limits (16 photos, four videos). Media is stored without recompression so archive size reflects the input data.

## Evidence and gate

35 source-model checks in V8 with assertion shim; 34 actual Node/Linux filesystem checks, including original test media removed after save, byte-identical extraction, malformed archive rejection and previous archive unchanged on rejected save. Actual Electron UI and Mac end-to-end project restore are still to be verified. Required test: representative project with all relevant timeline/control features; Save/Save As; reopen in a new session and verify state; move archive without relying on original paths; test invalid archive without replacing current project. Preserve an older-schema fixture for future releases.
