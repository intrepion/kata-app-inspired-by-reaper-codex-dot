# Trackstead authored coverage

With Node 24, run `npm ci --prefix coverage-tools`, then `npm --prefix coverage-tools run report`.
Includes authored application, audio, model and loopback server. Packed source makes statements and branches more informative than line coverage. Tests use deterministic browser and audio stand-ins to exercise real handlers, including scheduling, project I/O, editing and WAV structure. No actual microphone, speaker output, browser pixel fidelity, or delivery claim. The shipped in-VM lifecycle test is copied into a temporary stage and adapted only to tolerate instrumentation counters and collect its coverage.
No threshold is imposed and no runtime is modified.
