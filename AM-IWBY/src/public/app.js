import { buildSvgSceneElements, renderGrainAtFrame, renderSkyAtTime } from "./scenes.js";
import { buildMasterTimeline, syncCaptionDomAtTime } from "./timeline.js";

/**
 * Format numeric seconds into "mm:ss.ss" for the preview player readout.
 */
function formatClock(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const m = Math.floor(safe / 60);
  const rem = safe - m * 60;
  const whole = Math.floor(rem);
  const centi = Math.floor((rem - whole) * 100);
  return `${String(m).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${String(centi).padStart(2, "0")}`;
}

/**
 * Apply the selected aspect ratio (9:16 or 16:9) to the DOM and resize background/grain canvases.
 */
function configureStageDimensions(aspect) {
  const isLandscape = aspect === "16:9";
  document.body.classList.toggle("aspect-16-9", isLandscape);
  document.body.classList.toggle("aspect-9-16", !isLandscape);

  const width = isLandscape ? 1920 : 1080;
  const height = isLandscape ? 1080 : 1920;

  const skyCanvas = document.getElementById("sky-canvas");
  skyCanvas.width = width;
  skyCanvas.height = height;

  const grainCanvas = document.getElementById("grain-canvas");
  grainCanvas.width = Math.round(width / 3);
  grainCanvas.height = Math.round(height / 3);

  return { width, height };
}

/**
 * Fit the full-resolution stage smoothly inside the preview window without clipping.
 */
function fitStageToViewport(width, height) {
  if (document.body.classList.contains("mode-render")) {
    return;
  }
  const viewport = document.getElementById("stage-viewport");
  const videoCanvas = document.getElementById("video-canvas");
  const availW = Math.max(200, viewport.clientWidth - 24);
  const availH = Math.max(200, viewport.clientHeight - 24);
  const scale = Math.min(availW / width, availH / height, 1);
  videoCanvas.style.transform = `scale(${scale.toFixed(4)})`;
}

/**
 * Render section badges, beat ticks, and timing summary chips in the live preview UI.
 */
function populatePreviewUi(payload, seekFn) {
  const { bpm, durationSec, sections, clipBeats, captions, audioStartSec } = payload;
  document.getElementById("meta-bpm").textContent = `${bpm} BPM`;
  document.getElementById("time-total").textContent = formatClock(durationSec);

  const aspectBtn = document.getElementById("btn-aspect");
  aspectBtn.textContent =
    payload.aspect === "16:9" ? "Format: 16:9 (1920x1080)" : "Format: 9:16 (1080x1920)";

  const secMarkers = document.getElementById("section-markers");
  secMarkers.innerHTML = "";
  const marks = [
    { label: "Pre-Chorus", t: sections.preChorusStart },
    { label: "Chorus", t: sections.chorusStart },
    { label: "Outro", t: sections.outroStart }
  ];
  marks.forEach((m) => {
    const pct = Math.max(0, Math.min(96, (m.t / durationSec) * 100));
    const tag = document.createElement("span");
    tag.className = "section-tag";
    tag.style.left = `${pct.toFixed(2)}%`;
    tag.textContent = m.label;
    secMarkers.appendChild(tag);
  });

  const beatMarkers = document.getElementById("beat-markers");
  beatMarkers.innerHTML = "";
  clipBeats.forEach((bt, idx) => {
    const pct = (bt / durationSec) * 100;
    if (pct < 0 || pct > 100) {
      return;
    }
    const tick = document.createElement("span");
    tick.className = idx % 4 === 0 ? "beat-tick is-downbeat" : "beat-tick";
    tick.style.left = `${pct.toFixed(2)}%`;
    beatMarkers.appendChild(tick);
  });

  const summary = document.getElementById("timings-summary");
  summary.innerHTML = "";
  captions.forEach((cap) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "timing-chip";
    chip.textContent = `${cap.id}: ${formatClock(cap.startSec + audioStartSec)} -> ${formatClock(cap.endSec + audioStartSec)}`;
    chip.addEventListener("click", () => seekFn(cap.startSec + 0.05));
    summary.appendChild(chip);
  });
}

/**
 * Initialize the stage, GSAP master timeline, and deterministic frame-stepping API.
 */
function initializeStage(payload) {
  const dims = configureStageDimensions(payload.aspect);
  fitStageToViewport(dims.width, dims.height);

  const sceneRefs = buildSvgSceneElements({
    prechorusLayer: document.getElementById("prechorus-layer"),
    polaroidLayer: document.getElementById("polaroid-layer"),
    outroLayer: document.getElementById("outro-layer")
  });

  const masterTl = buildMasterTimeline({ payload, sceneRefs });
  const skyCanvas = document.getElementById("sky-canvas");
  const grainCanvas = document.getElementById("grain-canvas");
  const captionEls = {
    lead: document.getElementById("caption-lead"),
    echo: document.getElementById("caption-echo"),
    lastId: null
  };

  /**
   * Jump deterministically to a specific clip time and frame index without wall-clock drift.
   */
  function applyTimeAndFrame(timeSec, frameIndex) {
    const clamped = Math.max(0, Math.min(payload.durationSec, timeSec));
    syncCaptionDomAtTime(payload.captions, clamped, captionEls);
    masterTl.time(clamped, false);
    renderSkyAtTime(skyCanvas, clamped, payload);
    renderGrainAtFrame(grainCanvas, frameIndex);
    return clamped;
  }

  applyTimeAndFrame(0, 0);

  return {
    dims,
    masterTl,
    applyTimeAndFrame
  };
}

/**
 * Boot either deterministic headless render mode or interactive live preview mode.
 */
async function boot() {
  const params = new URLSearchParams(window.location.search);
  const isRenderMode = params.get("mode") === "render";

  document.body.classList.toggle("mode-render", isRenderMode);
  document.body.classList.toggle("mode-preview", !isRenderMode);

  if (isRenderMode) {
    // Pause GSAP internal ticker so animation updates happen strictly when seekToFrame is called
    window.gsap?.ticker?.lagSmoothing(0);
    window.gsap?.ticker?.sleep();

    let runtime = null;
    let currentPayload = null;

    window.__VIDEO_API__ = {
      init(payload) {
        currentPayload = payload;
        runtime = initializeStage(payload);
        return {
          width: runtime.dims.width,
          height: runtime.dims.height,
          fps: payload.fps,
          durationSec: payload.durationSec,
          totalFrames: Math.ceil(payload.durationSec * payload.fps)
        };
      },
      async seekToFrame(frameIndex) {
        if (!runtime || !currentPayload) {
          throw new Error("Video API has not been initialized.");
        }
        const t = frameIndex / currentPayload.fps;
        runtime.applyTimeAndFrame(t, frameIndex);
        await new Promise((resolve) => requestAnimationFrame(() => resolve()));
      }
    };
    return;
  }

  const aspectOverride = params.get("aspect");
  const resp = await fetch(`/api/stage-data${aspectOverride ? `?aspect=${encodeURIComponent(aspectOverride)}` : ""}`);
  if (!resp.ok) {
    throw new Error("Failed to load preview stage data.");
  }
  let payload = await resp.json();
  let runtime = initializeStage(payload);

  const audioEl = document.getElementById("preview-audio");
  audioEl.src = "/api/audio";

  const playBtn = document.getElementById("btn-play");
  const scrub = document.getElementById("scrub-slider");
  const timeClipEl = document.getElementById("time-clip");
  const timeOrigEl = document.getElementById("time-orig");
  const sectionLabelEl = document.getElementById("meta-section");
  const drawer = document.getElementById("timings-drawer");

  scrub.max = String(payload.durationSec);

  /**
   * Update the active song section pill shown in the top preview bar.
   */
  function updateSectionLabel(t) {
    if (t < payload.sections.chorusStart) {
      sectionLabelEl.textContent = "Pre-Chorus";
    } else if (t < payload.sections.outroStart) {
      sectionLabelEl.textContent = "Chorus";
    } else {
      sectionLabelEl.textContent = "Outro";
    }
  }

  /**
   * Jump both the preview audio element and visual stage to the requested clip second.
   */
  function seekPreview(clipTimeSec) {
    const clamped = Math.max(0, Math.min(payload.durationSec, clipTimeSec));
    const frameIdx = Math.round(clamped * payload.fps);
    runtime.applyTimeAndFrame(clamped, frameIdx);
    audioEl.currentTime = clamped;
    scrub.value = String(clamped);
    timeClipEl.textContent = formatClock(clamped);
    timeOrigEl.textContent = `(Song ${formatClock(clamped + payload.audioStartSec)})`;
    updateSectionLabel(clamped);
  }

  populatePreviewUi(payload, seekPreview);
  seekPreview(0);

  let rafHandle = 0;
  /**
   * Sync the GSAP visual timeline with the live playing HTML audio element on each animation frame.
   */
  function tickPreview() {
    if (!audioEl.paused) {
      const t = audioEl.currentTime;
      const frameIdx = Math.round(t * payload.fps);
      runtime.applyTimeAndFrame(t, frameIdx);
      scrub.value = String(t);
      timeClipEl.textContent = formatClock(t);
      timeOrigEl.textContent = `(Song ${formatClock(t + payload.audioStartSec)})`;
      updateSectionLabel(t);
      rafHandle = requestAnimationFrame(tickPreview);
    }
  }

  playBtn.addEventListener("click", async () => {
    if (audioEl.paused) {
      await audioEl.play();
      playBtn.textContent = "Pause";
      rafHandle = requestAnimationFrame(tickPreview);
    } else {
      audioEl.pause();
      cancelAnimationFrame(rafHandle);
      playBtn.textContent = "Play";
    }
  });

  audioEl.addEventListener("ended", () => {
    cancelAnimationFrame(rafHandle);
    playBtn.textContent = "Play";
  });

  scrub.addEventListener("input", () => {
    seekPreview(Number(scrub.value));
  });

  document.getElementById("btn-toggle-editor").addEventListener("click", () => {
    drawer.classList.toggle("is-collapsed");
    setTimeout(() => fitStageToViewport(runtime.dims.width, runtime.dims.height), 20);
  });

  document.getElementById("btn-aspect").addEventListener("click", async () => {
    const nextAspect = payload.aspect === "16:9" ? "9:16" : "16:9";
    const wasPlaying = !audioEl.paused;
    const savedTime = audioEl.currentTime;
    audioEl.pause();
    cancelAnimationFrame(rafHandle);

    const r = await fetch(`/api/stage-data?aspect=${encodeURIComponent(nextAspect)}`);
    payload = await r.json();
    runtime = initializeStage(payload);
    populatePreviewUi(payload, seekPreview);
    seekPreview(savedTime);

    if (wasPlaying) {
      await audioEl.play();
      rafHandle = requestAnimationFrame(tickPreview);
    }
  });

  window.addEventListener("resize", () => {
    fitStageToViewport(runtime.dims.width, runtime.dims.height);
  });
}

boot().catch((err) => {
  console.error(err);
});
