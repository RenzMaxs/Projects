import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { processAudioSegment } from "./audio-processor.js";
import { buildStagePayload } from "./stage-payload.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const GSAP_BUNDLE_PATH = path.resolve(process.cwd(), "node_modules", "gsap", "dist", "gsap.min.js");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg"
};

/**
 * Stream an audio file with HTTP Range header support so browser seeking works accurately.
 */
function serveAudioFile(req, res, audioFilePath) {
  if (!fs.existsSync(audioFilePath)) {
    res.writeHead(404);
    res.end("Audio file not found");
    return;
  }
  const stat = fs.statSync(audioFilePath);
  const ext = path.extname(audioFilePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const range = req.headers.range;

  if (!range) {
    res.writeHead(200, {
      "Content-Length": stat.size,
      "Content-Type": contentType,
      "Accept-Ranges": "bytes"
    });
    fs.createReadStream(audioFilePath).pipe(res);
    return;
  }

  const match = range.match(/bytes=(\d+)-(\d*)/);
  if (!match) {
    res.writeHead(416);
    res.end();
    return;
  }
  const start = Number(match[1]);
  const end = match[2] ? Math.min(stat.size - 1, Number(match[2])) : stat.size - 1;
  if (start >= stat.size || end < start) {
    res.writeHead(416);
    res.end();
    return;
  }

  res.writeHead(206, {
    "Content-Range": `bytes ${start}-${end}/${stat.size}`,
    "Accept-Ranges": "bytes",
    "Content-Length": end - start + 1,
    "Content-Type": contentType
  });
  fs.createReadStream(audioFilePath, { start, end }).pipe(res);
}

/**
 * Start a local HTTP server hosting the stage UI, GSAP bundle, stage JSON, and cut audio.
 */
export async function startStageServer({ timings, audioFilePath = null, port = 4173, aspect = null }) {
  let servedAudio = audioFilePath;
  if (!servedAudio) {
    const previewWav = path.resolve(process.cwd(), ".build", "preview-audio.wav");
    processAudioSegment(timings, previewWav);
    servedAudio = previewWav;
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = url.pathname;

    if (pathname === "/api/stage-data") {
      try {
        const reqAspect = url.searchParams.get("aspect") || aspect;
        const payload = buildStagePayload(timings, reqAspect);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(payload));
      } catch (err) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (pathname === "/api/audio") {
      serveAudioFile(req, res, servedAudio);
      return;
    }

    if (pathname === "/vendor/gsap.min.js") {
      if (!fs.existsSync(GSAP_BUNDLE_PATH)) {
        res.writeHead(404);
        res.end("GSAP bundle missing");
        return;
      }
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      fs.createReadStream(GSAP_BUNDLE_PATH).pipe(res);
      return;
    }

    const relPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const safeTarget = path.normalize(path.join(PUBLIC_DIR, relPath));
    if (!safeTarget.startsWith(PUBLIC_DIR) || !fs.existsSync(safeTarget) || fs.statSync(safeTarget).isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(safeTarget).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(safeTarget).pipe(res);
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve());
  });

  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : port;
  return {
    server,
    port: actualPort,
    url: `http://127.0.0.1:${actualPort}`,
    close: () => new Promise((resolve) => server.close(() => resolve()))
  };
}
