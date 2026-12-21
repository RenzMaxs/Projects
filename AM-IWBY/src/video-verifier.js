import { spawnSync } from "node:child_process";
import fs from "node:fs";

/**
 * Probe and decode-verify an exported video file to confirm streams, duration, sync, and playability.
 */
export function verifyVideoFile(filePath, expectedDurationSec = null) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Video file does not exist: ${filePath}`);
  }

  const stat = fs.statSync(filePath);
  const probe = spawnSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=format_name,duration,size,bit_rate:stream=index,codec_type,codec_name,pix_fmt,width,height,r_frame_rate,avg_frame_rate,sample_rate,channels,start_time,duration,nb_frames",
      "-of",
      "json",
      filePath
    ],
    { encoding: "utf8" }
  );

  if (probe.status !== 0) {
    throw new Error(`ffprobe failed on ${filePath}: ${probe.stderr}`);
  }

  const info = JSON.parse(probe.stdout);
  const videoStream = info.streams?.find((s) => s.codec_type === "video");
  const audioStream = info.streams?.find((s) => s.codec_type === "audio");

  if (!videoStream) {
    throw new Error(`No video stream found in ${filePath}`);
  }
  if (!audioStream) {
    throw new Error(`No audio stream found in ${filePath}`);
  }

  const formatDuration = Number(info.format?.duration || 0);
  const videoDuration = Number(videoStream.duration || formatDuration);
  const audioDuration = Number(audioStream.duration || formatDuration);
  const videoStart = Number(videoStream.start_time || 0);
  const audioStart = Number(audioStream.start_time || 0);
  const avSyncDriftSec = Math.abs(videoDuration - audioDuration);
  const avStartOffsetSec = Math.abs(videoStart - audioStart);

  // Full decode pass to confirm every frame and audio packet decodes with zero errors
  const decodeCheck = spawnSync("ffmpeg", ["-v", "error", "-i", filePath, "-f", "null", "-"], {
    encoding: "utf8"
  });
  if (decodeCheck.status !== 0 || (decodeCheck.stderr && decodeCheck.stderr.trim().length > 0)) {
    throw new Error(`FFmpeg integrity decode check reported errors on ${filePath}: ${decodeCheck.stderr}`);
  }

  const expectedDeltaSec =
    typeof expectedDurationSec === "number" ? Math.abs(formatDuration - expectedDurationSec) : null;

  return {
    filePath,
    sizeBytes: stat.size,
    sizeMb: Math.round((stat.size / (1024 * 1024)) * 100) / 100,
    formatName: info.format?.format_name,
    durationSec: Math.round(formatDuration * 1000) / 1000,
    video: {
      codec: videoStream.codec_name,
      pixFmt: videoStream.pix_fmt,
      width: videoStream.width,
      height: videoStream.height,
      fps: videoStream.r_frame_rate,
      durationSec: Math.round(videoDuration * 1000) / 1000
    },
    audio: {
      codec: audioStream.codec_name,
      sampleRate: Number(audioStream.sample_rate),
      channels: audioStream.channels,
      durationSec: Math.round(audioDuration * 1000) / 1000
    },
    avSyncDriftSec: Math.round(avSyncDriftSec * 1000) / 1000,
    avStartOffsetSec: Math.round(avStartOffsetSec * 1000) / 1000,
    expectedDurationDeltaSec: expectedDeltaSec !== null ? Math.round(expectedDeltaSec * 1000) / 1000 : null,
    decodeClean: true
  };
}
