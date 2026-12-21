import { parseLyricsFile, resolveTimedCaptions } from "./lyrics-parser.js";
import { roundMs } from "./time-utils.js";

/**
 * Assemble the complete clip-relative data object consumed by both the preview page and renderer.
 */
export function buildStagePayload(timings, aspectOverride) {
  const parsedLyrics = parseLyricsFile(timings.lyricsPath);
  const captions = resolveTimedCaptions(parsedLyrics, timings);

  const clipStart = timings.audioRange.startSec;
  const clipEnd = timings.audioRange.endSec;
  const durationSec = roundMs(Math.max(1, clipEnd - clipStart));
  const aspect = aspectOverride === "16:9" || aspectOverride === "9:16" ? aspectOverride : timings.aspect;

  const clipBeats = (timings.audioAnalysis?.beats || [])
    .filter((b) => b >= clipStart - 0.05 && b <= clipEnd + 0.05)
    .map((b) => roundMs(Math.max(0, b - clipStart)));

  return {
    aspect,
    fps: timings.fps || 30,
    bpm: timings.audioAnalysis?.bpm || 67.5,
    audioStartSec: clipStart,
    durationSec,
    fadeInSec: timings.audioRange.fadeInSec,
    fadeOutSec: timings.audioRange.fadeOutSec,
    sections: {
      preChorusStart: roundMs(Math.max(0, timings.sections.preChorus.startSec - clipStart)),
      chorusStart: roundMs(Math.max(0, timings.sections.chorus.startSec - clipStart)),
      confessionMomentStart: roundMs(
        Math.max(0, timings.sections.chorus.confessionMomentStartSec - clipStart)
      ),
      confessionMomentEnd: roundMs(
        Math.max(0, timings.sections.chorus.confessionMomentEndSec - clipStart)
      ),
      outroStart: roundMs(Math.max(0, timings.sections.outro.startSec - clipStart))
    },
    clipBeats,
    captions
  };
}
