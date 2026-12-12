# MusicVisualizer: sidebar-only correction

User-directed rollback of the eleven-style video-overlay candidate 4e20bc4. Functional base 8096d0f (Mac QA repair retained). The original ten video overlay styles, renderer, export and 94-tool MCP schema are restored. The new sidebar monitor replaces the former Spectrum Analyzer in the right sidebar, keeps trigger labels and four meters, and contains a Settings button with local-only preferences.

Five original modules reused with identical Git blob SHAs from DesktopWidgets a97be1f375280dcd08c4aebdee17a7307afdd105. The original calibrated SpectrumLive consumes causal project PCM, not system capture. Figure response adapts the spectrum to project playback; it is not the original system-capture PRISM signal path. No new permissions or API calls. The graph updates at approximately 30 Hz, with native tier cadence. Seek resets peaks and PCM history. Settings are localStorage only and never enter the exported video or project archive.

Candidate only, Mac GUI and visual match not yet qualified. Added regression and native sidebar test to existing updater gates. No dependency changes, no stable branch promotion. Update explicitly with pinned commit; do not install the older experimental overlay branch.
