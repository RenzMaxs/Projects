# Confession film

A seven-scene film with a local preview. The main export is **output/confession-video.mp4**. It contains H.264 video at 1080 × 1920, 30 fps, and stereo 48 kHz AAC. The MOV uses the same encoded tracks.

## Ubuntu quick start

This Ubuntu 26.04 project already has the tools installed. To play the finished film in your default video player, open Terminal with Ctrl+Alt+T and run the following commands.

```bash
cd "$HOME/Documents/Projects-P/Music-Video"
xdg-open output/confession-video.mp4
```

If the player has trouble with the codecs, use `ffplay -autoexit -x 450 -y 800 output/confession-video.mp4`. Open the folder with `xdg-open output`.

### Preview and export on Ubuntu

Open the [portrait preview](http://127.0.0.1:4173/) or [landscape preview](http://127.0.0.1:4173/?format=wide). If the preview is offline, start it from the project folder.

```bash
npm run preview
```

Leave that terminal open while previewing. Use the space bar, the scene buttons or the scrubber to check timing. Reduce motion turns off camera moves, flashes and beat pulses. After editing the files, restart the preview with Ctrl+C and `npm run preview`, then refresh the page.

To rebuild the MP4 and MOV, use a second terminal. Each render replaces the matching files after validation.

```bash
cd "$HOME/Documents/Projects-P/Music-Video"
npm run render
xdg-open output
```

Use `npm run render -- --wide` for separate 1920 × 1080 files or `npm run render -- --demo` for the independent demo. Run `npm run analyze` to refresh the timing report.

### Fresh installation on Ubuntu 26.04

Skip this section if the project is already set up. If you move to another machine, extract the source ZIP, put **song.mp3** and **lyrics.txt** beside **package.json**, then open a terminal in that folder. Filenames are case sensitive. Use Node.js 22 or newer.

```bash
sudo apt update
sudo apt install nodejs npm ffmpeg
node --version
npm ci
npx playwright install --with-deps chromium
npm test
```

## Windows setup

In PowerShell, install the free tools with Windows Package Manager.

```powershell
winget install --id OpenJS.NodeJS.LTS --exact --source winget --accept-package-agreements --accept-source-agreements
winget install --id Gyan.FFmpeg --exact --source winget --accept-package-agreements --accept-source-agreements
```

Close PowerShell and reopen it so the new programs are on PATH. Open the project folder in File Explorer and choose **Open in Terminal**. If working from the source ZIP, extract the ZIP first and place your own two files beside package.json. Use Node 22 or newer.

```powershell
node --version
ffmpeg -version
ffprobe -version
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd test
```

[Playwright's browser installer](https://playwright.dev/docs/browsers) downloads the Chromium build for the locked package version. Once installed, the project runs locally. There are no accounts, API keys, paid services, Python requirements or skill installations.

### Preview, render and play on Windows

Keep **song.mp3** and **lyrics.txt** in the project root. The current files already work. No need to paste anything into the source. Check for hidden duplicate extensions in Windows.

```powershell
npm.cmd run preview
```

Wait for the address printed in the terminal. Open [the local player](http://127.0.0.1:4173/) or run this in a second PowerShell window.

```powershell
Start-Process "http://127.0.0.1:4173/"
```

Play or pause with the button or space bar, scrub, or choose any scene. Reduce motion turns off camera moves, flashes and beat pulses in the preview. The audio clock drives playback. A slow computer can skip preview frames. The export waits for every frame. Restart the preview with Ctrl+C and the preview command after editing files, then reload the tab.

**One render command builds both movies.** Run it from the same folder. It also works with the preview closed.

```powershell
npm.cmd run render
```

Find, inspect and play the result.

```powershell
Get-ChildItem .\output\confession-video.* | Select-Object FullName,Length
ffprobe -v error -show_entries "stream=codec_name,width,height,avg_frame_rate,duration:format=size,duration" -of json .\output\confession-video.mp4
Start-Process .\output\confession-video.mp4
explorer.exe .\output
```

Re-running replaces the matching exports after validation. Close any player that locks the files. To check the landscape layout, open [the wide player](http://127.0.0.1:4173/?format=wide) on the same server. To launch directly in landscape or export 1920 × 1080 with separate `-wide` names, use the following commands. Stop any existing preview before starting another.

```powershell
npm.cmd run preview -- --wide
# Press Ctrl+C when done previewing.
npm.cmd run render -- --wide
Start-Process .\output\confession-video-wide.mp4
```

For a separate test with original music and unrelated notes, use `npm.cmd run preview -- --demo` or `npm.cmd run render -- --demo`. These use the same seven scene designs and add the prefix `demo-` to the output names.

## Adjust the cut

Edit **timing.json**. A private copy called **timing.local.json** takes precedence if it exists. Save JSON as UTF-8, use decimal seconds and use forward slashes for absolute Windows paths. The selected second pair goes straight into the outro. These are editable suggestions for the supplied recording.

| Section | Start in source | End in source | Lines |
|---|---:|---:|---:|
| Pre-chorus | 102.966667 | 119.400 | 4 |
| Chorus | 119.400 | 146.066667 | 8 |
| Outro | 146.066667 | 175.800 | 7 |

- `audio` and `lyrics` select the files. The plain UTF-8 text can contain the whole song. Keep each sung line on its own line under the headings `pre-chorus`, `chorus` and `outro`. Brackets and case variations work. Label the other sections too. Alternatively use exactly three unlabeled blocks separated by blank lines in that order.
- `occurrence` selects the first or last copy of repeated groups. Set it to `"first"` for the earlier pair and update the source cuts and line arrays together. The title is derived in memory from the end of the local pre-chorus. All sung captions, including the player view, use full lines from the private file.
- `start` and `end` refer to the original audio. Keep neighboring boundaries equal for a continuous cut. Separated cuts get short fades. Each section duration rounds to the nearest frame. A null time uses a rough duration-based estimate snapped to a nearby beat.
- `lines` lists start offsets from that section's start. Raise an offset by 0.10 to delay that line by three frames. Each line lasts until the next one. Use `null` for an automatic entry or `[]` for all automatic times. Automatic cues interpolate between manual anchors and prefer nearby beats. Clear old arrays before changing to a file with different line counts.
- `responses` gives each parenthetical reply's delay from its line start. Both parts remain visible together. Use `[]` for automatic delays.
- Leave `bpm` and `firstBeat` null to detect tempo and beat positions. Set either manually for another interpretation. The measured pulse is about 135 BPM, or about 67.5 in half time. This never changes playback speed or pitch.
- `quiet` adds seconds of silence after the warm fade. The last 2.5 seconds are deliberately dark and quiet.
- Run `npm run analyze` on Ubuntu or `npm.cmd run analyze` on Windows to update **output/analysis.json**. It lists source beats, rough estimates, applied section settings, and resolved scene times in the finished film. It contains no captions. The hand-tuned defaults use local vocal alignment. The automatic fallback uses rhythm and duration, so check the words by ear with a different recording.

## Edit the story

**scenes.json** sits beside **timing.json**. Edit `message` to change the short note in both Doc and Chat, and `text` on the dusk scene to change the draft. Keep the message to three short lines for the clearest result. The other scene text fields control app headers and the closing dedication. Send is an animation. No message leaves the player.

Keep the seven unique IDs. Reorder objects within each section to change the order. To move a scene to a different song section, also change its `section` field. Song sections play in musical order. The setting labels the preview buttons. Action and camera describe the drawing selected by the ID. The transition field selects match, swipe, flash, fold, lower, dissolve or fade. Linked transitions are designed for the supplied pairs.

Leave scene starts and ends null for equal shares snapped to beats. The last scene follows the beat nearest the last line. To override a boundary set the outgoing scene's end or the incoming scene's start to seconds from the start of that song section. Leave the other side null or match both values. Allow at least 0.45 seconds per scene. The analysis report shows resolved movie times.

## File guide

| Path | Purpose |
|---|---|
| package.json, package-lock.json | Commands and exact JavaScript and font dependencies |
| timing.json, scenes.json | Source paths, musical timing, adjustable scene list and confession |
| src/main.js | Loopback-only preview server and command entry point |
| src/audio.js | Local input, sample cuts, gain, headroom, fades and numeric report |
| src/score.js | Text parsing, beat analysis, captions and scene boundaries |
| src/render.js | Frame capture, H.264/AAC encode, MOV copy and verification |
| src/demo.js | Independent test score and short example captions |
| web/index.html, web/style.css, web/preview.js | Player shell, local fonts, controls and audio clock |
| web/film.js | Seven paused GSAP timelines, caption layout and transitions |
| web/brush.js, web/art.js, web/apps.js | Drawing tools, park, character, plane, skyline and four fictional screens |
| test/score.test.js | Parsing, tempo, boundaries and input validation tests |
| PRODUCT.md, DESIGN.md, .impeccable/design.json | Preview brief, layout and design tokens |
| SKILLS.md | Skill search, sources, tools and one-time timing work |
| .gitignore | Excludes private inputs, renders, dependencies and temporary data |
| .work/, output/ | Temporary PCM audio during use and finished local exports |

The renderer seeks the timeline at frame index divided by 30, captures only the canvas in headless Chromium and pipes the pictures into FFmpeg in order. It adds fine grain at encoding. The preview simulates the grain. It meters loudness and applies constant gain toward −14 LUFS with a −2 dB true peak ceiling. It preserves the dynamics when peaks limit the gain. It checks both streams, frame count, clocks, decoding and encoded peak. Visual timing still benefits from listening in the preview.

Share only the MP4 privately. It already has burned-in captions and sound. The MOV is an alternative container. Keep your original files, work folder and any private path settings out of public repositories. Posting copyrighted music publicly can get a video muted or blocked. For public posts, use the platform's licensed music library where available and line up the audio with the same cut.
