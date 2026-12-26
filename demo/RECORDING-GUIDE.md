# Page42 · Every payment counts

[Film](DEMO.mp4) · [English subtitles](SUBTITLES.srt) · [Storyboard](STORYBOARD.md) · [Script](DEMO-SCRIPT.md)

The 90-second film combines original motion graphics, a synthetic English narrator and an original AI-generated instrumental score. Select English captions in your player. The master is 1920 × 1080 at 30 fps.

## What the film shows

- Friday evening is a fictional setup. The two illustrated receipts use the equal-value payments in the [Playground scenario](../src/scenarios.ts). The duplicate exists only in the simulated export.
- The browser frames come from the running app, captured at 2880 × 2640. Camera motion, highlights and the pointer were added in the edit. The provider wait is condensed.
- Live reads Stellar Testnet ledgers 6456930 through 6456939. The [capture notes](LIVE-RESULTS.txt) distinguish this check from an earlier walkthrough. The simulated omission and restore operate on a local copy.
- The final command card summarizes the output of `npm run orbit`. This command uses an archived capture of the same range and works offline once dependencies are installed. Fresh network queries depend on provider retention.

## Verify the master

Run `python3 demo/verify.py` from the repository root with FFmpeg and ffprobe installed. The script decodes the video and audio, checks timing and compares the English subtitle track with both text files.

## Separate screen walkthrough

The original capture utilities produce a different technical walkthrough under `demo/.work/`. They leave the film and its subtitles untouched. They require the project dependencies, Chrome, macOS with the Samantha voice, Python 3, FFmpeg and read access to Testnet. The recorder uses localhost port 17426 and requires the provider to retain the selected ledgers.

```sh
node demo/record.mjs && python3 demo/narrate.py && sh demo/render.sh
```
