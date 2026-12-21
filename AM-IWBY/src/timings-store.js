import fs from "node:fs";
import path from "node:path";
import { formatSeconds, parseTimeToSeconds, resolveUserPath, roundMs } from "./time-utils.js";

export const DEFAULT_TIMINGS_PATH = path.resolve(process.cwd(), "timings.json");

/**
 * Parse and normalize a timings JSON object into both display strings and numeric seconds.
 */
export function normalizeTimings(raw, baseDir = process.cwd()) {
  const audioRangeStart = parseTimeToSeconds(raw.audioRange?.start ?? 0);
  const audioRangeEnd = parseTimeToSeconds(raw.audioRange?.end ?? 60);

  const normalizeSectionWindow = (sec) => ({
    occurrence: Number(sec?.occurrence || 1),
    start: formatSeconds(parseTimeToSeconds(sec?.start ?? audioRangeStart)),
    end: formatSeconds(parseTimeToSeconds(sec?.end ?? audioRangeEnd)),
    startSec: roundMs(parseTimeToSeconds(sec?.start ?? audioRangeStart)),
    endSec: roundMs(parseTimeToSeconds(sec?.end ?? audioRangeEnd))
  });

  const preChorus = normalizeSectionWindow(raw.sections?.preChorus);
  const chorus = normalizeSectionWindow(raw.sections?.chorus);
  const outro = normalizeSectionWindow(raw.sections?.outro);

  const confessionStart = parseTimeToSeconds(
    raw.sections?.chorus?.confessionMomentStart ?? Math.max(chorus.startSec, chorus.endSec - 2.2)
  );
  const confessionEnd = parseTimeToSeconds(
    raw.sections?.chorus?.confessionMomentEnd ?? chorus.endSec
  );
  chorus.confessionMomentStart = formatSeconds(confessionStart);
  chorus.confessionMomentEnd = formatSeconds(confessionEnd);
  chorus.confessionMomentStartSec = roundMs(confessionStart);
  chorus.confessionMomentEndSec = roundMs(confessionEnd);

  const captions = (raw.captions || []).map((cap, idx) => {
    const startSec = parseTimeToSeconds(cap.start);
    const endSec = parseTimeToSeconds(cap.end);
    return {
      id: cap.id || `${cap.section}-${cap.occurrence || 1}-line-${(cap.lineIndex ?? idx) + 1}`,
      section: cap.section,
      occurrence: Number(cap.occurrence || 1),
      lineIndex: Number(cap.lineIndex ?? 0),
      start: formatSeconds(startSec),
      end: formatSeconds(endSec),
      startSec: roundMs(startSec),
      endSec: roundMs(endSec),
      echoOffsetRatio: typeof cap.echoOffsetRatio === "number" ? cap.echoOffsetRatio : 0.46
    };
  });

  return {
    audioPath: resolveUserPath(raw.audioPath || "", baseDir),
    lyricsPath: resolveUserPath(raw.lyricsPath || "", baseDir),
    fps: Number(raw.fps || 30),
    aspect: raw.aspect === "16:9" ? "16:9" : "9:16",
    note:
      raw.note ||
      "Suggested timestamps are auto-detected from tempo and energy. Edit any start/end in mm:ss.ss or seconds.",
    audioAnalysis: {
      bpm: Number(raw.audioAnalysis?.bpm || 67.5),
      doubleTimeBpm: Number(raw.audioAnalysis?.doubleTimeBpm || 135),
      beatOffsetSec: Number(raw.audioAnalysis?.beatOffsetSec || 0),
      trackDurationSec: Number(raw.audioAnalysis?.trackDurationSec || 0),
      beats: Array.isArray(raw.audioAnalysis?.beats) ? raw.audioAnalysis.beats : [],
      downbeats: Array.isArray(raw.audioAnalysis?.downbeats) ? raw.audioAnalysis.downbeats : [],
      candidatePreChorusStarts: Array.isArray(raw.audioAnalysis?.candidatePreChorusStarts)
        ? raw.audioAnalysis.candidatePreChorusStarts
        : []
    },
    audioRange: {
      start: formatSeconds(audioRangeStart),
      end: formatSeconds(audioRangeEnd),
      startSec: roundMs(audioRangeStart),
      endSec: roundMs(audioRangeEnd),
      fadeInSec: Number(raw.audioRange?.fadeInSec ?? 0.6),
      fadeOutSec: Number(raw.audioRange?.fadeOutSec ?? 2.8)
    },
    sections: {
      preChorus,
      chorus,
      outro
    },
    captions
  };
}

/**
 * Strip derived numeric helper fields so timings.json stays clean and easy to hand-edit.
 */
export function serializeTimingsForDisk(timings) {
  return {
    note: timings.note,
    audioPath: timings.audioPath,
    lyricsPath: timings.lyricsPath,
    fps: timings.fps,
    aspect: timings.aspect,
    audioAnalysis: timings.audioAnalysis,
    audioRange: {
      start: timings.audioRange.start,
      end: timings.audioRange.end,
      fadeInSec: timings.audioRange.fadeInSec,
      fadeOutSec: timings.audioRange.fadeOutSec
    },
    sections: {
      preChorus: {
        occurrence: timings.sections.preChorus.occurrence,
        start: timings.sections.preChorus.start,
        end: timings.sections.preChorus.end
      },
      chorus: {
        occurrence: timings.sections.chorus.occurrence,
        start: timings.sections.chorus.start,
        end: timings.sections.chorus.end,
        confessionMomentStart: timings.sections.chorus.confessionMomentStart,
        confessionMomentEnd: timings.sections.chorus.confessionMomentEnd
      },
      outro: {
        occurrence: timings.sections.outro.occurrence,
        start: timings.sections.outro.start,
        end: timings.sections.outro.end
      }
    },
    captions: timings.captions.map((c) => ({
      id: c.id,
      section: c.section,
      occurrence: c.occurrence,
      lineIndex: c.lineIndex,
      start: c.start,
      end: c.end,
      ...(c.section === "outro" ? { echoOffsetRatio: c.echoOffsetRatio } : {})
    }))
  };
}

/**
 * Read timings.json from disk and normalize every timestamp.
 */
export function loadTimings(timingsPath = DEFAULT_TIMINGS_PATH) {
  if (!fs.existsSync(timingsPath)) {
    throw new Error(`Timing file not found: ${timingsPath}. Run "npm run analyze" first.`);
  }
  const raw = JSON.parse(fs.readFileSync(timingsPath, "utf8"));
  return normalizeTimings(raw, path.dirname(timingsPath));
}

/**
 * Save normalized timings cleanly to timings.json with readable formatting.
 */
export function saveTimings(timings, timingsPath = DEFAULT_TIMINGS_PATH) {
  const clean = serializeTimingsForDisk(normalizeTimings(timings, path.dirname(timingsPath)));
  fs.writeFileSync(timingsPath, JSON.stringify(clean, null, 2) + "\n", "utf8");
  return clean;
}
