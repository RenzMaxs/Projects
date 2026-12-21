# Tools and skill search

I checked the [skills.sh directory](https://skills.sh/), searched with `find-skills` for FFmpeg, audio editing and beat detection, and checked the installed skill folders. Here are the matches relevant to a local edit. Counts are approximate snapshots from the directory and CLI. A listing does not establish quality or compatibility. None of these dedicated media skills was locally installed. No new skills were installed.

| Skill and source | Reported installs | What it covers |
|---|---:|---|
| [remotion-dev/skills · remotion-best-practices](https://skills.sh/remotion-dev/skills/remotion-best-practices) | 1.1M | Composing frame-driven video with React and Remotion |
| [heygen-com/hyperframes · hyperframes-animation](https://skills.sh/heygen-com/hyperframes/hyperframes-animation) | 1M | Animating HTML video compositions on a timeline |
| [sundial-org/awesome-openclaw-skills · ffmpeg-video-editor](https://skills.sh/sundial-org/awesome-openclaw-skills/ffmpeg-video-editor) | 1.9K | Cutting, combining and converting video with FFmpeg |
| [guia-matthieu/clawfu-skills · audio-editing](https://github.com/guia-matthieu/clawfu-skills/blob/HEAD/skills/audio/audio-editing/SKILL.md) | 559 | Audio post-production, gain, compression, EQ and cleanup |
| [iamaanahmad/agents-video-editing-skills · audio-mixing](https://github.com/iamaanahmad/agents-video-editing-skills/blob/HEAD/skills/audio-mixing/SKILL.md) | 478 | Fades, music level, LUFS normalization and ducking |
| [iamaanahmad/agents-video-editing-skills · ffmpeg-essentials](https://github.com/iamaanahmad/agents-video-editing-skills/blob/HEAD/skills/ffmpeg-essentials/SKILL.md) | 450 | Trims, fades, joins, stream inspection and conversion |
| [iamaanahmad/agents-video-editing-skills · remotion-programmatic-video](https://skills.sh/iamaanahmad/agents-video-editing-skills/remotion-programmatic-video) | 358 | Programmatic video with Remotion |
| [iamaanahmad/agents-video-editing-skills · moviepy-python-video](https://skills.sh/iamaanahmad/agents-video-editing-skills/moviepy-python-video) | 347 | Editing video with Python and MoviePy |
| [ecliptic-ai/skills · beat-sync-video-editing](https://github.com/ecliptic-ai/skills/blob/HEAD/plugins/ecliptic/skills/beat-sync-video-editing/SKILL.md) | 1.9K | Building an edit plan and timing FFmpeg cuts to the beat |
| [bbeierle12/skill-mcp-claude · audio-analysis](https://github.com/bbeierle12/skill-mcp-claude/blob/HEAD/skills/audio-analysis/SKILL.md) | 164 | Browser waveform, amplitude, FFT and reactive animation |
| [prateekiiitg56/video-editing-skills · beat-sync](https://github.com/prateekiiitg56/video-editing-skills/blob/HEAD/skills/beat-sync/SKILL.md) | 33 | Beat, onset and downbeat detection, cut placement and verification |
| [gooseworks-ai/goose-skills · beat-sync-reel](https://skills.sh/gooseworks-ai/goose-skills/beat-sync-reel) | 21 | Beat-aligned reel editing, based on the listing only |

The local renderer uses Playwright and FFmpeg directly. The directory's install syntax is `npx skills add owner/repo@skill`. No skill installation is needed here. Remotion would introduce a second renderer. The other tools overlap the existing editor or have limited adoption.

## Installed skills applied

- `design-taste-frontend`, `impeccable` and [`unslop` by Damir Sokolovsky](https://heydamir.design/unslop) informed the player layout, contrast, controls, spacing and review. This is a local player with a single job. Marketing-page templates and their landing-page gates were outside the build.
- `transitions-dev` supplied the play/pause swap and motion settings. `gsap-core`, `gsap-timeline`, `gsap-utils` and `gsap-performance` informed paused reusable timelines, easing, beat snapping and absolute seeks.
- `threejs-fundamentals`, `threejs-lighting` and `threejs-performance` informed the projected paper wings, directional shading and reuse of vectors and layers. Canvas draws every frame without WebGL.
- `site-check` tested the demo preview in Chromium and WebKit. `find-skills` handled discovery. Earlier image-generation experiments were discarded after the illustration brief changed. There are no photographic or generated image assets in the project.

## One-time timing work

To estimate entrances I ran [UVR Vocal FT](https://github.com/TRvlvr/model_repo/releases/tag/all_public_uvr_models) and [Wav2Vec2](https://huggingface.co/Xenova/wav2vec2-base-960h) locally with ONNX Runtime. The isolated voice was used for measurements only. No private audio or text was sent to a service. Only numeric timing suggestions are needed for rerenders. The mix uses the original stereo recording.
