# Recording Page42

[DEMO.mp4](DEMO.mp4) is a 90-second English screen recording. Select English subtitles in the player or open [SUBTITLES.srt](SUBTITLES.srt) if the player does not expose the embedded track. The [storyboard](STORYBOARD.md) maps each scene to the application.

## Reproduce the recording

Run from the Page42 root with the project dependencies installed, local Google Chrome, Node 24+, Python 3, macOS Samantha, FFmpeg with libx264 and ffprobe. The capture uses port 17426 on 127.0.0.1. Allow read-only requests to Stellar Testnet RPC and Horizon for Live. The Playground and example processors use bundled data.

These commands replace generated demo files. Use a working copy to retain the supplied cut.

```sh
node demo/record.mjs &&
python3 demo/narrate.py &&
sh demo/render.sh &&
python3 demo/verify.py
```

The recorder starts its own Vite server with a cache under `demo/.work/`. Playwright opens an isolated Chrome context, enlarges the page, adds a pointer ring and records browser frames with their capture times. The short terminal insert displays the actual stdout and commands from two local CLI processes. No desktop or personal browser session is captured. The camera and microphone are unused. The English voice is synthesized locally with macOS `say`.

## Check the evidence

- The opening Playground uses the [pinned reference](../src/trust.ts) and [local scenarios](../src/scenarios.ts). **Fix scenario** restores the clean export in memory. The terminal tests the [broken](../examples/broken.ts) and [fixed](../examples/fixed.ts) examples separately.
- Live starts around 00:59. The browser reads Testnet ledgers 6456930 through 6456939. The end field is exclusive. A new context needs no account or login. The recorder allows only the local app and the specified public read methods. Once the initial comparison succeeds, the recorder takes the browser offline before the simulation and restore.
- The supplied recording shortens the provider wait to fit the narration. Timing is editorial and should not be used as a benchmark. The counts, timestamp and statuses are the application’s own output.
- The Live run depends on provider retention. If this window expires, use a recent range for a new recording and revise the request allowlist, expected counts, narration, captions and notes together. The script stops if the recorded claims cannot be verified.

## Validate the supplied file

```sh
python3 demo/verify.py
```

This decodes the complete video and audio, checks the duration and frame count, compares the embedded captions to the SRT and transcript, and checks for narration during every cue. The verification script runs offline. [Source notes in Turkish](KANITLAR.md) document the capture and the two different data windows.
