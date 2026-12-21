# Late-Night Confession Music Video

A deterministic, frame-by-frame music video builder powered by **GSAP**, **Playwright (headless Chromium)**, and **FFmpeg**. It reads your local audio track and plain-text lyrics file, detects tempo and beat timestamps, builds beat-synced animations across the `pre-chorus`, `chorus`, and `outro`, and exports playable **MP4 (H.264 + AAC)** and **MOV** video files.

Default output is **1080x1920 at 30 fps** (9:16 vertical for TikTok, Reels, Shorts, and Messenger), with a **1920x1080 (16:9)** landscape option.

---

## Project Files

- **`package.json`** — Project dependencies (`gsap`, `playwright`) and npm scripts (`analyze`, `preview`, `render`, `render:landscape`, `verify`).
- **`timings.json`** — Editable timing configuration created by `npm run analyze`. Stores your `audioPath`, `lyricsPath`, detected BPM and beat timestamps, clip `audioRange`, section start/end times, and per-line caption timestamps (referenced by section and line number—no lyrics are stored here).
- **`src/cli.js`** — Command-line entry point for `analyze`, `preview`, `render`, and `verify`.
- **`src/time-utils.js`** — Helpers for parsing and formatting `"mm:ss.ss"` or numeric second timestamps and resolving file paths.
- **`src/lyrics-parser.js`** — Reads your plain-text lyrics file at runtime, groups lines under section headings (`verse`, `pre-chorus`, `chorus`, `outro`), and splits trailing parenthetical echo phrases for outro call-and-response captions.
- **`src/audio-analyzer.js`** — Decodes audio with FFmpeg, computes spectral-flux onsets to detect BPM and beat timestamps, and suggests `pre-chorus`, `chorus`, and `outro` boundaries as starting suggestions.
- **`src/audio-processor.js`** — Uses FFmpeg to trim the audio to your `audioRange`, apply smooth fade-in/fade-out curves, and run two-pass `loudnorm` (`-14 LUFS`, `-1.5 dBTP`) for balanced social-media volume without altering pitch or speed.
- **`src/timings-store.js`** — Loads, validates, normalizes, and saves `timings.json`.
- **`src/stage-payload.js`** — Combines `timings.json` and your runtime-parsed lyrics into clip-relative timestamps for the browser stage.
- **`src/preview-server.js`** — Local HTTP server for the live preview page and headless render stage, including byte-range streaming for audio scrubbing.
- **`src/video-renderer.js`** — Launches headless Chromium, steps GSAP frame-by-frame (`frame / fps`), pipes lossless PNG frames into FFmpeg alongside the processed audio, exports `.mp4` and `.mov`, and verifies both files.
- **`src/video-verifier.js`** — Runs `ffprobe` and full FFmpeg decode verification to confirm video/audio codecs, duration parity, A/V sync, and file integrity.
- **`src/public/index.html`** — Stage markup and live preview player UI (UI controls are hidden during headless rendering).
- **`src/public/styles.css`** — Responsive 9:16 and 16:9 stage styling, typography, polaroid framing, and preview controls.
- **`src/public/scenes.js`** — Original HTML5 Canvas and inline SVG artwork (night sky, city skyline, beat-reactive bokeh, rain, deterministic film grain, half-written draft note, five illustrated polaroid scenes, and outro motifs).
- **`src/public/timeline.js`** — GSAP master timeline choreographing the pre-chorus tension and heartbeat, chorus release and beat-synced polaroids, end-of-chorus confession card, and outro call-and-response fade-out.
- **`src/public/app.js`** — Drives both interactive live audio/scrubbing preview and deterministic frame-by-frame stepping (`window.__VIDEO_API__`).

---

## Lyrics Text File Format

Put your song lyrics in a plain `.txt` file on your computer. Use lowercase or capitalized section headers on their own lines:

- `verse`
- `pre-chorus`
- `chorus`
- `outro`

Under each header, place one lyric line per line. In the `outro` (or any section), if a line ends with a response in parentheses like `main line (echo response)`, the video automatically animates the main line first and slides in the parenthetical response afterward.

The project reads lyrics directly from your text file only when previewing or rendering.

---

## How to Adjust `timings.json`

After running `npm run analyze`, open `timings.json` in any text editor. All timestamps accept either `"mm:ss.ss"` (for example `"01:43.24"`) or plain seconds (for example `103.24`).

- **`audioPath` & `lyricsPath`**: Full paths to your local audio file and plain-text lyrics file.
- **`aspect`**: `"9:16"` (1080x1920 vertical) or `"16:9"` (1920x1080 widescreen).
- **`audioRange`**:
  - `start` / `end`: Exact cut window from the original song.
  - `fadeInSec` / `fadeOutSec`: Audio fade-in and warm fade-out lengths in seconds.
- **`sections`**:
  - `preChorus`, `chorus`, `outro`: Each has `occurrence` (1 for first occurrence, 2 for second, etc.), `start`, and `end`.
  - `chorus.confessionMomentStart` / `confessionMomentEnd`: Window at the end of the chorus for the centered `"this is for you."` card.
- **`captions`**:
  - Each entry maps a `section`, `occurrence`, and 0-based `lineIndex` to `start` and `end` timestamps in original song time.
  - Adjust any `start` or `end` to nudge that line earlier or later, then re-open `npm run preview` to check the timing before rendering.

---

## Windows Terminal Setup & Commands (PowerShell)

1. **Install Node.js (LTS) and FFmpeg** using `winget` in Windows PowerShell:

```powershell
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
```

Close and re-open PowerShell after installing so `node`, `npm`, and `ffmpeg` are on your `PATH`, then verify them:

```powershell
node -v
ffmpeg -version
```

2. **Install project dependencies and the headless browser (Chromium):**

```powershell
cd path\to\AM-IWBY
npm install
npx playwright install chromium
```

3. **Analyze your audio and lyrics to generate suggested timings:**

```powershell
npm run analyze -- --audio "C:\path\to\your-song.mp3" --lyrics "C:\path\to\your-lyrics.txt"
```

4. **Preview in your browser to check beats, sections, and captions:**

```powershell
npm run preview
```

Open `http://127.0.0.1:4173` in your browser. Use **Play/Pause**, the scrub bar, and the **Format** toggle (`9:16` / `16:9`) to verify sync. Edit `timings.json` if you want to fine-tune any section or line timestamp, then refresh the browser.

5. **Render the final video (one command):**

Default vertical (`1080x1920`, 30 fps):

```powershell
npm run render
```

Optional landscape (`1920x1080`, 30 fps):

```powershell
npm run render:landscape -- --out output\confession-video-16x9.mp4
```

6. **Find and verify the exported video files:**

```powershell
dir output
explorer output
npm run verify -- output\confession-video.mp4
```

Both `output\confession-video.mp4` (H.264 + AAC) and `output\confession-video.mov` are saved in the `output` folder.

---

## Sharing & Copyright Note

- For **private sharing** (Messenger, WhatsApp, AirDrop, Google Drive, iMessage), `confession-video.mp4` (or `.mov` for Apple devices/editors) plays directly with sound.
- **Public social media warning:** Posting copyrighted music publicly on TikTok, Instagram Reels, or YouTube Shorts can cause your video to be muted, geo-blocked, or taken down by automated copyright detection unless you upload a silent/platform-licensed version and attach the track through the platform's own in-app music library.
