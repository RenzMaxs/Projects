import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { findSectionBlock } from "./lyrics-parser.js";
import { formatSeconds, roundMs } from "./time-utils.js";

const SAMPLE_RATE = 11025;
const FFT_SIZE = 512;
const HOP_SIZE = 128;

/**
 * Decode an audio file into a mono floating-point sample array using FFmpeg.
 */
export function decodeMonoAudio(audioPath, sampleRate = SAMPLE_RATE) {
  if (!audioPath || !fs.existsSync(audioPath)) {
    throw new Error(`Audio file not found: ${audioPath}`);
  }
  const result = spawnSync(
    "ffmpeg",
    ["-v", "error", "-i", audioPath, "-ac", "1", "-ar", String(sampleRate), "-f", "f32le", "pipe:1"],
    { maxBuffer: 128 * 1024 * 1024 }
  );
  if (result.status !== 0) {
    throw new Error(`FFmpeg failed to decode audio: ${result.stderr?.toString() || "unknown error"}`);
  }
  const buf = result.stdout;
  const count = Math.floor(buf.byteLength / 4);
  const samples = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    samples[i] = buf.readFloatLE(i * 4);
  }
  return { samples, sampleRate, durationSec: count / sampleRate };
}

/**
 * Run an in-place iterative radix-2 FFT to obtain frequency magnitudes for onset detection.
 */
function computeSpectrumMagnitudes(frame, hannWindow, real, imag) {
  const n = frame.length;
  for (let i = 0; i < n; i++) {
    real[i] = frame[i] * hannWindow[i];
    imag[i] = 0;
  }

  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wCos = Math.cos(angle);
    const wSin = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let curCos = 1;
      let curSin = 0;
      for (let j = 0; j < half; j++) {
        const evenIdx = i + j;
        const oddIdx = evenIdx + half;
        const tReal = real[oddIdx] * curCos - imag[oddIdx] * curSin;
        const tImag = real[oddIdx] * curSin + imag[oddIdx] * curCos;
        real[oddIdx] = real[evenIdx] - tReal;
        imag[oddIdx] = imag[evenIdx] - tImag;
        real[evenIdx] += tReal;
        imag[evenIdx] += tImag;
        const nextCos = curCos * wCos - curSin * wSin;
        curSin = curCos * wSin + curSin * wCos;
        curCos = nextCos;
      }
    }
  }

  const halfBins = n >> 1;
  const mag = new Float32Array(halfBins);
  for (let k = 0; k < halfBins; k++) {
    mag[k] = Math.hypot(real[k], imag[k]);
  }
  return mag;
}

/**
 * Compute spectral-flux onset strength across the audio track.
 */
export function computeOnsetEnvelope(samples, sampleRate) {
  const hann = new Float32Array(FFT_SIZE);
  for (let i = 0; i < FFT_SIZE; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
  }
  const real = new Float64Array(FFT_SIZE);
  const imag = new Float64Array(FFT_SIZE);
  const frame = new Float32Array(FFT_SIZE);
  const prevMag = new Float32Array(FFT_SIZE >> 1);

  const frameCount = Math.max(0, Math.floor((samples.length - FFT_SIZE) / HOP_SIZE));
  const rawFlux = new Float32Array(frameCount);
  const times = new Float32Array(frameCount);

  for (let f = 0; f < frameCount; f++) {
    const start = f * HOP_SIZE;
    for (let i = 0; i < FFT_SIZE; i++) {
      frame[i] = samples[start + i];
    }
    const mag = computeSpectrumMagnitudes(frame, hann, real, imag);
    let flux = 0;
    for (let k = 2; k < 180; k++) {
      const diff = Math.log1p(12 * mag[k]) - Math.log1p(12 * prevMag[k]);
      if (diff > 0) {
        flux += diff;
      }
      prevMag[k] = mag[k];
    }
    rawFlux[f] = flux;
    times[f] = start / sampleRate;
  }

  const onset = new Float32Array(frameCount);
  const win = 14;
  for (let i = 0; i < frameCount; i++) {
    const lo = Math.max(0, i - win);
    const hi = Math.min(frameCount, i + win + 1);
    let sum = 0;
    for (let j = lo; j < hi; j++) {
      sum += rawFlux[j];
    }
    const mean = sum / (hi - lo);
    onset[i] = Math.max(0, rawFlux[i] - mean);
  }

  return { onset, times, dt: HOP_SIZE / sampleRate };
}

/**
 * Pick local onset peaks separated by at least minGapSec.
 */
function pickOnsetPeaks(onset, times, minGapSec = 0.28) {
  let maxVal = 0;
  for (let i = 0; i < onset.length; i++) {
    if (onset[i] > maxVal) {
      maxVal = onset[i];
    }
  }
  const threshold = Math.max(2.0, maxVal * 0.08);
  const peaks = [];
  for (let i = 2; i < onset.length - 2; i++) {
    if (onset[i] > onset[i - 1] && onset[i] >= onset[i + 1] && onset[i] > threshold) {
      const t = times[i];
      if (peaks.length === 0 || t - peaks[peaks.length - 1].time > minGapSec) {
        peaks.push({ time: t, strength: onset[i] });
      } else if (onset[i] > peaks[peaks.length - 1].strength) {
        peaks[peaks.length - 1] = { time: t, strength: onset[i] };
      }
    }
  }
  return peaks;
}

/**
 * Estimate primary musical BPM and build an onset-locked beat and downbeat grid.
 */
export function detectTempoAndBeats(samples, sampleRate, durationSec) {
  const { onset, times } = computeOnsetEnvelope(samples, sampleRate);
  const peaks = pickOnsetPeaks(onset, times, 0.28);

  const iois = [];
  for (let i = 0; i < peaks.length; i++) {
    for (let j = i + 1; j < Math.min(i + 6, peaks.length); j++) {
      const delta = peaks[j].time - peaks[i].time;
      if (delta >= 0.38 && delta <= 1.25) {
        iois.push({ delta, weight: Math.min(peaks[i].strength, peaks[j].strength) });
      }
    }
  }

  let bestScore = -1;
  let bestBpm = 67.5;
  for (let bpmTwentieths = 1120; bpmTwentieths <= 2160; bpmTwentieths += 1) {
    const bpm = bpmTwentieths / 20;
    const beatPeriod = 60 / bpm;
    const halfBeat = beatPeriod / 2;
    let score = 0;
    for (const item of iois) {
      const errBeat = (item.delta - beatPeriod) / 0.022;
      const errHalf = (item.delta - halfBeat) / 0.018;
      score += item.weight * (Math.exp(-errBeat * errBeat) + 0.3 * Math.exp(-errHalf * errHalf));
    }
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }

  const period = 60 / bestBpm;
  let bestPhase = 0;
  let bestPhaseScore = -1;
  const phaseSteps = 80;
  for (let p = 0; p < phaseSteps; p++) {
    const offset = (p / phaseSteps) * period;
    let score = 0;
    for (const peak of peaks) {
      const n = Math.round((peak.time - offset) / period);
      const dist = peak.time - (offset + n * period);
      score += peak.strength * Math.exp(-(dist * dist) / (0.045 * 0.045));
    }
    if (score > bestPhaseScore) {
      bestPhaseScore = score;
      bestPhase = offset;
    }
  }

  // Align bar phase by testing which of the 4 beat positions carries the strongest snare/kick emphasis
  let bestBarPhase = 0;
  let bestBarScore = -1;
  for (let mod = 0; mod < 4; mod++) {
    let score = 0;
    for (const peak of peaks) {
      const idx = Math.round((peak.time - bestPhase) / period);
      if (((idx % 4) + 4) % 4 === mod) {
        const dist = peak.time - (bestPhase + idx * period);
        if (Math.abs(dist) < 0.07) {
          score += peak.strength;
        }
      }
    }
    if (score > bestBarScore) {
      bestBarScore = score;
      bestBarPhase = mod;
    }
  }

  const beats = [];
  const downbeats = [];
  for (let idx = 0; ; idx++) {
    const nominal = bestPhase + idx * period;
    if (nominal > durationSec - 0.1) {
      break;
    }
    let snapped = nominal;
    let maxStrength = 0;
    for (const peak of peaks) {
      if (Math.abs(peak.time - nominal) <= 0.055 && peak.strength > maxStrength) {
        maxStrength = peak.strength;
        snapped = peak.time;
      }
    }
    const beatTime = roundMs(snapped);
    beats.push(beatTime);
    if (((idx % 4) + 4) % 4 === bestBarPhase) {
      downbeats.push(beatTime);
    }
  }

  return {
    bpm: roundMs(bestBpm),
    doubleTimeBpm: roundMs(bestBpm * 2),
    beatOffsetSec: roundMs(bestPhase),
    barDurationSec: roundMs(period * 4),
    beats,
    downbeats
  };
}

/**
 * Measure 0.25-second RMS energy decibels across the whole track for section suggestion.
 */
function computeEnergyCurveDb(samples, sampleRate, stepSec = 0.25) {
  const stepSamples = Math.floor(stepSec * sampleRate);
  const points = [];
  for (let pos = 0; pos < samples.length; pos += stepSamples) {
    const end = Math.min(samples.length, pos + stepSamples);
    let sq = 0;
    for (let i = pos; i < end; i++) {
      sq += samples[i] * samples[i];
    }
    const rms = Math.sqrt(sq / Math.max(1, end - pos));
    points.push({
      time: pos / sampleRate,
      db: 20 * Math.log10(Math.max(rms, 1e-6))
    });
  }
  return points;
}

/**
 * Find the nearest beat or downbeat timestamp to a target time.
 */
function snapToGrid(targetSec, grid) {
  if (!grid || grid.length === 0) {
    return roundMs(targetSec);
  }
  let best = grid[0];
  let bestDist = Math.abs(best - targetSec);
  for (const g of grid) {
    const d = Math.abs(g - targetSec);
    if (d < bestDist) {
      bestDist = d;
      best = g;
    }
  }
  return roundMs(best);
}

/**
 * Detect audio tail fade-out and suggest section boundaries synced to the bar grid and lyrics structure.
 */
export function buildSuggestedTimings({ audioPath, lyricsPath, parsedLyrics, aspect = "9:16", fps = 30 }) {
  const { samples, sampleRate, durationSec } = decodeMonoAudio(audioPath);
  const tempo = detectTempoAndBeats(samples, sampleRate, durationSec);
  const energy = computeEnergyCurveDb(samples, sampleRate, 0.25);
  const barSec = tempo.barDurationSec;

  // Locate where the track genuinely fades to silence at the end
  let activeEndSec = durationSec;
  for (let i = energy.length - 1; i >= 0; i--) {
    if (energy[i].db > -34) {
      activeEndSec = Math.min(durationSec, energy[i].time + 1.25);
      break;
    }
  }

  // Locate where the final fade-out slope starts (RMS drops >= 3 dB below the chorus/outro plateau)
  const latePoints = energy.filter((p) => p.time > durationSec * 0.55 && p.time < activeEndSec - 4);
  const sortedLate = [...latePoints].map((p) => p.db).sort((a, b) => a - b);
  const plateauDb = sortedLate[Math.floor(sortedLate.length * 0.7)] ?? -12.5;

  let fadeSlopeStartSec = Math.max(durationSec * 0.6, activeEndSec - barSec * 3);
  for (let i = energy.length - 1; i >= 0; i--) {
    if (energy[i].time < durationSec * 0.75) {
      break;
    }
    if (energy[i].db >= plateauDb - 2.2) {
      fadeSlopeStartSec = energy[i].time + 0.5;
      break;
    }
  }

  const preOcc = parsedLyrics.occurrenceCounts["pre-chorus"] || 1;
  const chorusOcc = parsedLyrics.occurrenceCounts["chorus"] || 1;
  const outroOcc = parsedLyrics.occurrenceCounts["outro"] || 1;

  const preBlock = findSectionBlock(parsedLyrics, "pre-chorus", preOcc);
  const chorusBlock = findSectionBlock(parsedLyrics, "chorus", chorusOcc);
  const outroBlock = findSectionBlock(parsedLyrics, "outro", outroOcc);

  const outroVocalBars = Math.max(4, outroBlock.lines.length);
  const chorusBars = Math.max(4, chorusBlock.lines.length);
  const preBars = Math.max(2, preBlock.lines.length);

  // Align outro start backward from the fade-out onset, scanning every beat for the sharpest post-break entry jump
  const roughOutroStart = fadeSlopeStartSec - outroVocalBars * barSec;
  let outroStartSec = snapToGrid(roughOutroStart, tempo.beats);
  let bestBreakDrop = -999;
  for (const beatTime of tempo.beats) {
    if (Math.abs(beatTime - roughOutroStart) <= barSec * 1.6) {
      const before = energy.filter((p) => p.time >= beatTime - 1.3 && p.time < beatTime - 0.1);
      const after = energy.filter((p) => p.time >= beatTime && p.time <= beatTime + 1.1);
      if (before.length && after.length) {
        const beforeAvg = before.reduce((s, p) => s + p.db, 0) / before.length;
        const afterAvg = after.reduce((s, p) => s + p.db, 0) / after.length;
        const jump = afterAvg - beforeAvg;
        if (jump > bestBreakDrop) {
          bestBreakDrop = jump;
          outroStartSec = beatTime;
        }
      }
    }
  }

  // Re-align downbeats cleanly to the bar phase defined by outroStartSec
  const outroBeatIdx = tempo.beats.indexOf(outroStartSec);
  const alignedDownbeats =
    outroBeatIdx >= 0
      ? tempo.beats.filter((_, idx) => (((idx - outroBeatIdx) % 4) + 4) % 4 === 0)
      : tempo.downbeats;

  const chorusStartSec = snapToGrid(outroStartSec - chorusBars * barSec, alignedDownbeats);
  const preChorusStartSec = snapToGrid(chorusStartSec - preBars * barSec, alignedDownbeats);

  const clipLeadInSec = Math.max(0, roundMs(preChorusStartSec - 0.75));
  const clipEndSec = Math.min(roundMs(durationSec), roundMs(Math.max(activeEndSec, fadeSlopeStartSec + 7.5)));

  // Also record any earlier pre-chorus candidate (if song has 2 occurrences) as helpful reference
  const candidateStarts = [
    {
      label: `Continuous late sequence (pre-chorus #${preOcc} -> chorus #${chorusOcc} -> outro)`,
      preChorusStart: formatSeconds(preChorusStartSec),
      chorusStart: formatSeconds(chorusStartSec),
      outroStart: formatSeconds(outroStartSec)
    }
  ];
  if (preOcc > 1) {
    // Search first half for the steepest rise around 20%-55% of track duration
    let earlyBest = durationSec * 0.25;
    let earlyScore = -999;
    for (const dbBeat of tempo.downbeats) {
      if (dbBeat > durationSec * 0.18 && dbBeat < durationSec * 0.4) {
        const pre = energy.filter((p) => p.time >= dbBeat - 2 && p.time < dbBeat);
        const post = energy.filter((p) => p.time >= dbBeat + 4 * barSec && p.time < dbBeat + 6 * barSec);
        if (pre.length && post.length) {
          const score =
            post.reduce((s, p) => s + p.db, 0) / post.length -
            pre.reduce((s, p) => s + p.db, 0) / pre.length;
          if (score > earlyScore) {
            earlyScore = score;
            earlyBest = dbBeat;
          }
        }
      }
    }
    candidateStarts.push({
      label: "Earlier pre-chorus #1 reference (if you ever prefer the shorter first half)",
      preChorusStart: formatSeconds(earlyBest),
      chorusStart: formatSeconds(snapToGrid(earlyBest + 4 * barSec, tempo.downbeats)),
      outroStart: formatSeconds(outroStartSec)
    });
  }

  const captions = [];
  const addSectionCaptions = (sectionName, occurrence, lines, secStart, secEnd) => {
    const count = Math.max(1, lines.length);
    const span = Math.max(1, secEnd - secStart);
    const perLine = span / count;
    for (let i = 0; i < lines.length; i++) {
      const s = secStart + i * perLine;
      const e = i === lines.length - 1 ? secEnd : secStart + (i + 1) * perLine - 0.08;
      captions.push({
        id: `${sectionName}-${occurrence}-line-${i + 1}`,
        section: sectionName,
        occurrence,
        lineIndex: i,
        start: formatSeconds(s),
        end: formatSeconds(Math.max(s + 0.5, e)),
        ...(sectionName === "outro" ? { echoOffsetRatio: 0.46 } : {})
      });
    }
  };

  addSectionCaptions("pre-chorus", preOcc, preBlock.lines, preChorusStartSec, chorusStartSec - 0.12);

  const confessionDur = Math.min(1.85, barSec * 0.52);
  const confessionStart = outroStartSec - confessionDur;
  addSectionCaptions("chorus", chorusOcc, chorusBlock.lines, chorusStartSec, outroStartSec - 0.12);
  // Shorten only the final chorus line slightly so the clear confession moment lands cleanly before the outro
  const lastChorusIdx = captions.length - 1;
  if (lastChorusIdx >= 0 && captions[lastChorusIdx].section === "chorus") {
    const startLast = chorusStartSec + (chorusBlock.lines.length - 1) * ((outroStartSec - chorusStartSec) / Math.max(1, chorusBlock.lines.length));
    captions[lastChorusIdx].end = formatSeconds(Math.max(startLast + 0.8, confessionStart - 0.08));
  }

  const outroLinesEnd = Math.min(clipEndSec - 1.5, outroStartSec + outroVocalBars * barSec);
  addSectionCaptions("outro", outroOcc, outroBlock.lines, outroStartSec, outroLinesEnd);

  // Let the very final outro line linger gently into the warm fade-out
  if (captions.length > 0) {
    captions[captions.length - 1].end = formatSeconds(Math.max(outroLinesEnd, clipEndSec - 0.6));
  }

  return {
    note: "Suggested timestamps from beat and energy analysis. Adjust audioRange, sections, or captions in mm:ss.ss or seconds, then preview before rendering.",
    audioPath,
    lyricsPath,
    fps,
    aspect,
    audioAnalysis: {
      bpm: tempo.bpm,
      doubleTimeBpm: tempo.doubleTimeBpm,
      beatOffsetSec: tempo.beatOffsetSec,
      trackDurationSec: roundMs(durationSec),
      beats: tempo.beats,
      downbeats: alignedDownbeats,
      candidatePreChorusStarts: candidateStarts
    },
    audioRange: {
      start: formatSeconds(clipLeadInSec),
      end: formatSeconds(clipEndSec),
      fadeInSec: 0.6,
      fadeOutSec: 2.8
    },
    sections: {
      preChorus: {
        occurrence: preOcc,
        start: formatSeconds(preChorusStartSec),
        end: formatSeconds(chorusStartSec)
      },
      chorus: {
        occurrence: chorusOcc,
        start: formatSeconds(chorusStartSec),
        end: formatSeconds(outroStartSec),
        confessionMomentStart: formatSeconds(confessionStart),
        confessionMomentEnd: formatSeconds(outroStartSec - 0.08)
      },
      outro: {
        occurrence: outroOcc,
        start: formatSeconds(outroStartSec),
        end: formatSeconds(clipEndSec)
      }
    },
    captions
  };
}
