import fs from "node:fs";
import path from "node:path";
import { buildSuggestedTimings } from "./audio-analyzer.js";
import { parseLyricsFile } from "./lyrics-parser.js";
import { startStageServer } from "./preview-server.js";
import { resolveUserPath } from "./time-utils.js";
import { DEFAULT_TIMINGS_PATH, loadTimings, saveTimings } from "./timings-store.js";
import { renderVideo } from "./video-renderer.js";
import { verifyVideoFile } from "./video-verifier.js";

/**
 * Parse simple --key value and --flag arguments from process.argv.
 */
function parseCliArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      positional.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      flags[key] = true;
    } else {
      flags[key] = next;
      i++;
    }
  }
  return { command: positional[0] || "help", positional: positional.slice(1), flags };
}

/**
 * Analyze the user's audio and lyrics files and write suggested timestamps to timings.json.
 */
async function handleAnalyze(flags) {
  const timingsPath = resolveUserPath(flags.timings || DEFAULT_TIMINGS_PATH);
  let existing = null;
  if (fs.existsSync(timingsPath)) {
    try {
      existing = loadTimings(timingsPath);
    } catch {
      existing = null;
    }
  }

  const audioPath = resolveUserPath(flags.audio || existing?.audioPath || "");
  const lyricsPath = resolveUserPath(flags.lyrics || existing?.lyricsPath || "");
  if (!audioPath || !lyricsPath) {
    throw new Error('Provide both --audio "<path>" and --lyrics "<path>" on first run.');
  }

  const parsedLyrics = parseLyricsFile(lyricsPath);
  const suggested = buildSuggestedTimings({
    audioPath,
    lyricsPath,
    parsedLyrics,
    aspect: flags.aspect === "16:9" ? "16:9" : existing?.aspect || "9:16",
    fps: Number(flags.fps || existing?.fps || 30)
  });

  const saved = saveTimings(suggested, timingsPath);
  console.log(`Saved suggested timings to ${timingsPath}`);
  console.log(`Detected tempo: ${saved.audioAnalysis.bpm} BPM (${saved.audioAnalysis.beats.length} beats)`);
  console.log(`Suggested audio range: ${saved.audioRange.start} -> ${saved.audioRange.end}`);
  console.log("Suggested section boundaries (suggestions only; fine-tune in timings.json):");
  console.log(`  pre-chorus: ${saved.sections.preChorus.start} -> ${saved.sections.preChorus.end}`);
  console.log(`  chorus:     ${saved.sections.chorus.start} -> ${saved.sections.chorus.end}`);
  console.log(`  outro:      ${saved.sections.outro.start} -> ${saved.sections.outro.end}`);
}

/**
 * Start the live browser preview server so timings and captions can be checked interactively.
 */
async function handlePreview(flags) {
  const timingsPath = resolveUserPath(flags.timings || DEFAULT_TIMINGS_PATH);
  const timings = loadTimings(timingsPath);
  if (flags.audio) {
    timings.audioPath = resolveUserPath(flags.audio);
  }
  if (flags.lyrics) {
    timings.lyricsPath = resolveUserPath(flags.lyrics);
  }

  const port = Number(flags.port || 4173);
  const aspect = flags.aspect === "16:9" || flags.aspect === "9:16" ? flags.aspect : timings.aspect;
  const server = await startStageServer({ timings, port, aspect });
  console.log(`Live preview running at ${server.url}`);
  console.log("Open that link in your browser to inspect audio sync, beats, and captions.");
  console.log("Press Ctrl+C to stop the preview server.");
}

/**
 * Render the final MP4 and MOV videos deterministically from timings, audio, and lyrics.
 */
async function handleRender(flags) {
  const timingsPath = resolveUserPath(flags.timings || DEFAULT_TIMINGS_PATH);
  let timings;

  if (fs.existsSync(timingsPath) && !flags.reanalyze) {
    timings = loadTimings(timingsPath);
    if (flags.audio) {
      timings.audioPath = resolveUserPath(flags.audio);
    }
    if (flags.lyrics) {
      timings.lyricsPath = resolveUserPath(flags.lyrics);
    }
  } else {
    await handleAnalyze(flags);
    timings = loadTimings(timingsPath);
  }

  const result = await renderVideo({
    timings,
    aspect: flags.aspect || null,
    fpsOverride: flags.fps || null,
    outMp4Path: flags.out || null,
    exportMov: !flags["no-mov"],
    maxFrames: flags["max-frames"] ? Number(flags["max-frames"]) : null,
    losslessFrames: Boolean(flags["lossless-frames"]),
    workers: flags.workers ? Number(flags.workers) : 4
  });

  console.log("\nRender complete and verified:");
  console.log(
    `  MP4: ${result.mp4.filePath} (${result.mp4.sizeMb} MB, ${result.mp4.durationSec}s, ${result.mp4.video.width}x${result.mp4.video.height} @ ${result.mp4.video.fps}, sync drift ${result.mp4.avSyncDriftSec}s)`
  );
  if (result.mov) {
    console.log(
      `  MOV: ${result.mov.filePath} (${result.mov.sizeMb} MB, ${result.mov.durationSec}s, ${result.mov.video.width}x${result.mov.video.height}, sync drift ${result.mov.avSyncDriftSec}s)`
    );
  }
}

/**
 * Verify an existing exported MP4 or MOV file with FFprobe and FFmpeg decode checks.
 */
async function handleVerify(positional) {
  const target = resolveUserPath(positional[0] || path.join("output", "confession-video.mp4"));
  const report = verifyVideoFile(target);
  console.log(JSON.stringify(report, null, 2));
}

/**
 * Entry point routing CLI commands to analyze, preview, render, or verify.
 */
async function main() {
  const { command, positional, flags } = parseCliArgs(process.argv.slice(2));
  if (command === "analyze") {
    await handleAnalyze(flags);
  } else if (command === "preview") {
    await handlePreview(flags);
  } else if (command === "render") {
    await handleRender(flags);
  } else if (command === "verify") {
    await handleVerify(positional);
  } else {
    console.log("Commands:");
    console.log('  npm run analyze -- --audio "<song>" --lyrics "<lyrics.txt>"');
    console.log("  npm run preview");
    console.log("  npm run render [-- --aspect 16:9]");
    console.log("  npm run verify -- output/confession-video.mp4");
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
