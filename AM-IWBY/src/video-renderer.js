import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { processAudioSegment } from "./audio-processor.js";
import { startStageServer } from "./preview-server.js";
import { buildStagePayload } from "./stage-payload.js";
import { verifyVideoFile } from "./video-verifier.js";

/**
 * Find an installed Chromium or Chrome executable when Playwright's default binary is absent.
 */
function findFallbackChromePath() {
  const candidates = [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return p;
    }
  }
  const cacheDir = path.join(os.homedir(), ".cache", "ms-playwright");
  if (fs.existsSync(cacheDir)) {
    const dirs = fs.readdirSync(cacheDir).filter((d) => d.startsWith("chromium-"));
    for (const d of dirs) {
      const bin = path.join(cacheDir, d, "chrome-linux64", "chrome");
      if (fs.existsSync(bin)) {
        return bin;
      }
    }
  }
  return null;
}

/**
 * Launch headless Chromium via Playwright with automatic fallback to local Chrome if needed.
 */
async function launchBrowser() {
  const launchOpts = {
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  };
  try {
    return await chromium.launch(launchOpts);
  } catch (err) {
    const fallback = findFallbackChromePath();
    if (!fallback) {
      throw err;
    }
    return await chromium.launch({ ...launchOpts, executablePath: fallback });
  }
}

/**
 * Write a buffer to FFmpeg stdin while honoring stream backpressure.
 */
function writeFrameToFfmpeg(stream, buffer) {
  if (stream.write(buffer)) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onDrain = () => {
      cleanup();
      resolve();
    };
    const onErr = (err) => {
      cleanup();
      reject(err);
    };
    const cleanup = () => {
      stream.off("drain", onDrain);
      stream.off("error", onErr);
    };
    stream.once("drain", onDrain);
    stream.once("error", onErr);
  });
}

/**
 * Render the video frame by frame through Playwright and mux with normalized audio via FFmpeg.
 */
export async function renderVideo({
  timings,
  aspect = null,
  fpsOverride = null,
  outMp4Path = null,
  exportMov = true,
  maxFrames = null,
  saveSampleFrames = true,
  losslessFrames = false,
  workers = 4
}) {
  const payload = buildStagePayload(timings, aspect);
  if (fpsOverride) {
    payload.fps = Number(fpsOverride);
  }

  const width = payload.aspect === "16:9" ? 1920 : 1080;
  const height = payload.aspect === "16:9" ? 1080 : 1920;
  const fps = payload.fps;
  const totalFrames = maxFrames
    ? Math.min(maxFrames, Math.ceil(payload.durationSec * fps))
    : Math.ceil(payload.durationSec * fps);
  const exactDurationSec = totalFrames / fps;

  const outputMp4 = path.resolve(
    process.cwd(),
    outMp4Path || path.join("output", "confession-video.mp4")
  );
  const parsedOut = path.parse(outputMp4);
  const outputMov = path.join(parsedOut.dir, `${parsedOut.name}.mov`);
  fs.mkdirSync(parsedOut.dir, { recursive: true });

  const buildDir = path.resolve(process.cwd(), ".build");
  const processedWavPath = path.join(buildDir, "processed-audio.wav");
  const samplesDir = path.join(buildDir, "samples");
  if (saveSampleFrames) {
    fs.mkdirSync(samplesDir, { recursive: true });
  }

  console.log(`Preparing audio (${timings.audioRange.start} -> ${timings.audioRange.end}) with FFmpeg loudnorm...`);
  const audioStats = processAudioSegment(timings, processedWavPath);
  console.log(
    `Audio ready: ${audioStats.durationSec.toFixed(2)}s | input ${audioStats.inputLoudnessLufs} LUFS -> target ${audioStats.outputLoudnessLufs} LUFS (peak ${audioStats.truePeakDb} dBTP)`
  );

  const server = await startStageServer({
    timings,
    audioFilePath: processedWavPath,
    port: 0,
    aspect: payload.aspect
  });

  const browser = await launchBrowser();

  const sampleIndices = new Map([
    [Math.min(totalFrames - 1, Math.round((payload.sections.preChorusStart + 3) * fps)), "01-prechorus.png"],
    [Math.min(totalFrames - 1, Math.round((payload.sections.chorusStart + 4.5) * fps)), "02-chorus.png"],
    [Math.min(totalFrames - 1, Math.round((payload.sections.confessionMomentStart + 0.8) * fps)), "03-confession.png"],
    [Math.min(totalFrames - 1, Math.round((payload.sections.outroStart + 4.5) * fps)), "04-outro.png"],
    [Math.max(0, totalFrames - Math.round(0.8 * fps)), "05-fadeout.png"]
  ]);

  let ffmpegProc;
  try {
    const workerCount = Math.max(1, Math.min(Number(workers || 4), totalFrames));
    const workerPool = [];
    for (let w = 0; w < workerCount; w++) {
      const ctx = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1
      });
      const page = await ctx.newPage();
      page.on("pageerror", (err) => console.error(`[Browser worker ${w} pageerror]`, err));
      await page.goto(`${server.url}/?mode=render`, { waitUntil: "load" });
      await page.evaluate((data) => window.__VIDEO_API__.init(data), payload);
      const cdp = await ctx.newCDPSession(page);
      workerPool.push({ ctx, page, cdp });
    }

    const frameCodec = losslessFrames ? "png" : "mjpeg";
    const captureFormat = losslessFrames ? "png" : "jpeg";

    const ffmpegArgs = [
      "-y",
      "-f",
      "image2pipe",
      "-vcodec",
      frameCodec,
      "-framerate",
      String(fps),
      "-i",
      "pipe:0",
      "-i",
      processedWavPath,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-vf",
      losslessFrames ? "format=yuv420p" : "scale=in_range=full:out_range=tv,format=yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "21",
      "-pix_fmt",
      "yuv420p",
      "-color_range",
      "tv",
      "-colorspace",
      "bt709",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "bt709",
      "-profile:v",
      "high",
      "-level",
      "4.1",
      "-r",
      String(fps),
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-ar",
      "48000",
      "-t",
      exactDurationSec.toFixed(6),
      "-movflags",
      "+faststart",
      outputMp4
    ];

    ffmpegProc = spawn("ffmpeg", ffmpegArgs, { stdio: ["pipe", "ignore", "pipe"] });
    let ffmpegStderr = "";
    ffmpegProc.stderr.on("data", (chunk) => {
      ffmpegStderr += chunk.toString();
    });

    const ffmpegExit = new Promise((resolve, reject) => {
      ffmpegProc.once("error", reject);
      ffmpegProc.once("close", (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`FFmpeg exited with code ${code}: ${ffmpegStderr.slice(-1200)}`));
        }
      });
    });

    const t0 = Date.now();
    console.log(
      `Rendering ${totalFrames} frames (${captureFormat}, ${workerCount} parallel tabs) at ${width}x${height} @ ${fps}fps (${exactDurationSec.toFixed(2)}s)...`
    );

    let lastLogged = 0;
    for (let base = 0; base < totalFrames; base += workerCount) {
      const batchSize = Math.min(workerCount, totalFrames - base);
      const batchResults = await Promise.all(
        workerPool.slice(0, batchSize).map(async (worker, offset) => {
          const frame = base + offset;
          await worker.page.evaluate((idx) => window.__VIDEO_API__.seekToFrame(idx), frame);
          const { data } = await worker.cdp.send("Page.captureScreenshot", {
            format: captureFormat,
            ...(losslessFrames ? {} : { quality: 96 })
          });
          const frameBuffer = Buffer.from(data, "base64");
          if (saveSampleFrames && sampleIndices.has(frame)) {
            const samplePath = path.join(samplesDir, sampleIndices.get(frame));
            const samplePng = await worker.page.screenshot({ type: "png" });
            fs.writeFileSync(samplePath, samplePng);
          }
          return { frame, frameBuffer };
        })
      );

      for (const item of batchResults) {
        await writeFrameToFfmpeg(ffmpegProc.stdin, item.frameBuffer);
      }

      const done = base + batchSize;
      if (done - lastLogged >= 120 || done === totalFrames) {
        lastLogged = done;
        const elapsed = (Date.now() - t0) / 1000;
        const pct = (done / totalFrames) * 100;
        const rate = done / Math.max(0.1, elapsed);
        const eta = (totalFrames - done) / Math.max(0.1, rate);
        console.log(
          `  Frame ${done}/${totalFrames} (${pct.toFixed(1)}%) | ${rate.toFixed(1)} fps | ETA ${eta.toFixed(0)}s`
        );
      }
    }

    ffmpegProc.stdin.end();
    await ffmpegExit;
  } finally {
    await browser.close().catch(() => {});
    await server.close().catch(() => {});
  }

  let movReport = null;
  if (exportMov) {
    console.log(`Creating QuickTime MOV copy at ${outputMov}...`);
    const movRes = spawnSync(
      "ffmpeg",
      ["-y", "-i", outputMp4, "-c:v", "copy", "-c:a", "copy", "-movflags", "+faststart", outputMov],
      { encoding: "utf8" }
    );
    if (movRes.status !== 0) {
      throw new Error(`FFmpeg MOV copy failed: ${movRes.stderr}`);
    }
    movReport = verifyVideoFile(outputMov, exactDurationSec);
  }

  const mp4Report = verifyVideoFile(outputMp4, exactDurationSec);
  return {
    mp4: mp4Report,
    mov: movReport,
    audioStats,
    samplesDir: saveSampleFrames ? samplesDir : null
  };
}
