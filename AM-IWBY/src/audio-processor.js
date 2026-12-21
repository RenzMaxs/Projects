import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/**
 * Parse the JSON measurements block emitted by FFmpeg's loudnorm filter.
 */
function parseLoudnormJson(stderrText) {
  const start = stderrText.lastIndexOf("{");
  const end = stderrText.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Could not parse FFmpeg loudnorm statistics from stderr.");
  }
  return JSON.parse(stderrText.slice(start, end + 1));
}

/**
 * Trim the audio to the configured section window, add smooth fades, and normalize loudness without altering pitch or speed.
 */
export function processAudioSegment(timingsConfig, outWavPath) {
  const { audioPath, audioRange } = timingsConfig;
  if (!audioPath || !fs.existsSync(audioPath)) {
    throw new Error(`Input audio file not found: ${audioPath}`);
  }

  fs.mkdirSync(path.dirname(outWavPath), { recursive: true });

  const startSec = audioRange.startSec;
  const endSec = audioRange.endSec;
  const durationSec = Math.max(1, endSec - startSec);
  const fadeIn = Math.min(audioRange.fadeInSec, durationSec * 0.2);
  const fadeOut = Math.min(audioRange.fadeOutSec, durationSec * 0.3);
  const fadeOutStart = Math.max(0, durationSec - fadeOut);

  const trimAndFadeChain = [
    `atrim=start=${startSec.toFixed(3)}:end=${endSec.toFixed(3)}`,
    "asetpts=PTS-STARTPTS",
    `afade=t=in:st=0:d=${fadeIn.toFixed(3)}:curve=qsin`,
    `afade=t=out:st=${fadeOutStart.toFixed(3)}:d=${fadeOut.toFixed(3)}:curve=hsin`
  ].join(",");

  // Pass 1: measure loudness on the trimmed & faded clip for social-media target (-14 LUFS, -1.5 dBTP)
  const pass1 = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      audioPath,
      "-af",
      `${trimAndFadeChain},loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json`,
      "-f",
      "null",
      "-"
    ],
    { encoding: "utf8" }
  );
  if (pass1.status !== 0) {
    throw new Error(`FFmpeg loudness analysis failed: ${pass1.stderr}`);
  }

  const stats = parseLoudnormJson(pass1.stderr);

  // Pass 2: apply linear loudness normalization with true-peak protection and exact 48kHz stereo output
  const pass2Filter = [
    trimAndFadeChain,
    `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${stats.input_i}:measured_LRA=${stats.input_lra}:measured_TP=${stats.input_tp}:measured_thresh=${stats.input_thresh}:offset=${stats.target_offset}:linear=true`,
    "aresample=48000"
  ].join(",");

  const pass2 = spawnSync(
    "ffmpeg",
    ["-y", "-i", audioPath, "-vn", "-af", pass2Filter, "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2", outWavPath],
    { encoding: "utf8" }
  );
  if (pass2.status !== 0) {
    throw new Error(`FFmpeg audio export failed: ${pass2.stderr}`);
  }

  return {
    wavPath: outWavPath,
    durationSec,
    inputLoudnessLufs: Number(stats.input_i),
    outputLoudnessLufs: Number(stats.output_i ?? -14),
    truePeakDb: Number(stats.output_tp ?? -1.5)
  };
}
