# Trackstead authored coverage

With Node 24, run `npm ci --prefix .github/coverage --ignore-scripts --no-audit --no-fund`, then `npm --prefix .github/coverage run report`.
Includes authored application, audio, model and loopback server. Packed source makes statements and branches more informative than line coverage. Tests use deterministic browser and audio stand-ins to exercise real handlers, including scheduling, project I/O, editing and WAV structure. No actual microphone, speaker output, browser pixel fidelity, or delivery claim. The shipped in-VM lifecycle test is copied into a temporary stage and adapted only to tolerate instrumentation counters and collect its coverage.
No threshold is imposed and no runtime is modified.

The expanded suite reaches 123/123 lines and 431/438 branches (98.40%). Audio and model modules have full measured line and branch coverage.

Seven unhit alternatives remain included. Two are defensive missing-source handling; normal import and project validation populate the audio sources referenced by the timeline. Three are defensive checks for a missing recording timer or a recorder already stopped, not ordinary controls. One avoids downloading a serialized project over 80 MB; the suite validates import size and decoded memory limits without allocating an oversized encoded fixture. The last is the preview server's second containment check after path filtering. The live loopback server verifies defaults and explicit settings, with ephemeral ports and no open public listener.
