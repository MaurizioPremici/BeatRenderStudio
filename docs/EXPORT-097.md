# Export 0.9.7 — gated compatibility-preserving acceleration

0.9.6 real M1 report: 6615 frames done in 124286.4 ms, sync RGBA, WebGL2 parity rejection with maximum RGB channel differences 79/80/64. Do not weaken the gate. The WebGL2 PBO path now compares same-framebuffer synchronous readback against PBO independently of renderer differences.

When WebGL2 is not selected, a separate WebGL1 FBO RGB24 packing candidate is evaluated using exact RGB equality against compatibility rendering and exact packing equality. The measured candidate must meet the local throughput gate (within 3% of compatibility sync). Selection is automatic, retains fallback sync RGBA, and never deliberately reduces FPS/resolution, changes timing or removes effects. If selected, RGB24 uses three bytes per pixel instead of four (25% less raw transport), not a guaranteed wall-clock reduction. Candidate failure preserves fallback behavior.

523 orchestration/progress assertions passed in V8 with simulated renderer and IPC, including packed WebGL1 export. No new real GPU shader or Apple Silicon timing proof; the full application/Electron suite was not run. Next measure same workload/settings as 0.9.6, inspect Copy performance report and verify actual output/audio/frame count. Do not claim acceleration before measurement.
