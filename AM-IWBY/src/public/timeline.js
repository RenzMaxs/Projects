/**
 * Return curated polaroid and note target coordinates for either 9:16 vertical or 16:9 widescreen framing.
 */
function getAspectPlacements(aspect) {
  if (aspect === "16:9") {
    return {
      polaroids: [
        { x: -660, y: -235, rot: -9, scale: 0.94 },
        { x: 650, y: -225, rot: 8, scale: 0.92 },
        { x: -635, y: 72, rot: 6, scale: 0.88 },
        { x: 645, y: 78, rot: -7, scale: 0.9 },
        { x: 0, y: -255, rot: -2, scale: 0.98 }
      ],
      scraps: [
        { x: -370, y: -290, rot: -6 },
        { x: 375, y: -275, rot: 5 }
      ],
      outroMotifs: [
        { x: -670, y: -215, rot: -4 },
        { x: 665, y: -205, rot: 6 },
        { x: -665, y: 70, rot: -5 },
        { x: 660, y: 75, rot: 3 }
      ]
    };
  }
  return {
    polaroids: [
      { x: -248, y: -560, rot: -9, scale: 0.88 },
      { x: 248, y: -535, rot: 8, scale: 0.88 },
      { x: -252, y: 120, rot: 6, scale: 0.88 },
      { x: 252, y: 140, rot: -7, scale: 0.88 },
      { x: 0, y: -225, rot: -2, scale: 0.94 }
    ],
    scraps: [
      { x: -235, y: 365, rot: -5 },
      { x: 235, y: 350, rot: 5 }
    ],
    outroMotifs: [
      { x: -255, y: -440, rot: -5 },
      { x: 255, y: -410, rot: 6 },
      { x: -255, y: -85, rot: -4 },
      { x: 255, y: -70, rot: 4 }
    ]
  };
}

/**
 * Find the caption object active at a given clip timestamp in seconds.
 */
export function findCaptionAtTime(captions, timeSec) {
  for (let i = 0; i < captions.length; i++) {
    const cap = captions[i];
    if (timeSec >= cap.startSec - 0.04 && timeSec <= cap.endSec + 0.04) {
      return cap;
    }
  }
  return null;
}

/**
 * Update caption text nodes and styling deterministically for the supplied clip time.
 */
export function syncCaptionDomAtTime(captions, timeSec, els) {
  const active = findCaptionAtTime(captions, timeSec);
  if (!active) {
    if (els.lastId !== null) {
      els.lead.textContent = "";
      els.echo.textContent = "";
      els.lead.classList.remove("is-chorus");
      els.lastId = null;
    }
    return null;
  }

  if (els.lastId !== active.id) {
    els.lead.textContent = active.isEchoOnly ? `(${active.echo})` : active.lead;
    els.echo.textContent = !active.isEchoOnly && active.echo ? `(${active.echo})` : "";
    els.lead.classList.toggle("is-chorus", active.section === "chorus");
    els.lastId = active.id;
  }
  return active;
}

/**
 * Build the complete paused GSAP master timeline synced to audio sections, captions, and detected beats.
 */
export function buildMasterTimeline({ payload, sceneRefs }) {
  const gsap = window.gsap;
  if (!gsap) {
    throw new Error("GSAP library failed to load.");
  }

  const { durationSec, aspect, sections, captions, clipBeats } = payload;
  const { draftCard, polaroidEls, scrapEls, outroEls } = sceneRefs;
  const layout = getAspectPlacements(aspect);

  const tl = gsap.timeline({
    paused: true,
    defaults: { ease: "power2.out" }
  });

  // Base resting states at clip t = 0
  tl.set("#camera-rig", { x: 0, y: 0, scale: 1, rotation: 0 }, 0);
  tl.set("#flicker-light", { opacity: 0.14 }, 0);
  tl.set("#draft-note-card", { autoAlpha: 0, y: 34, scale: 0.94, rotation: -3 }, 0);
  tl.set("#confession-moment-card", { autoAlpha: 0, y: 40, scale: 0.88 }, 0);
  tl.set("#outro-fade", { opacity: 0 }, 0);
  tl.set(["#caption-slot", "#caption-lead", "#caption-echo"], { autoAlpha: 0, y: 18, scale: 0.97 }, 0);

  polaroidEls.forEach((el, idx) => {
    const startSide = idx % 2 === 0 ? -1 : 1;
    tl.set(
      el,
      {
        xPercent: -50,
        yPercent: -50,
        x: startSide * 480,
        y: -780,
        rotation: startSide * 22,
        scale: 0.72,
        autoAlpha: 0
      },
      0
    );
  });

  scrapEls.forEach((el, idx) => {
    tl.set(
      el,
      {
        xPercent: -50,
        yPercent: -50,
        x: (idx === 0 ? -1 : 1) * 320,
        y: 340,
        rotation: idx === 0 ? -16 : 14,
        scale: 0.8,
        autoAlpha: 0
      },
      0
    );
  });

  outroEls.forEach((el, idx) => {
    tl.set(
      el,
      {
        xPercent: -50,
        yPercent: -50,
        x: layout.outroMotifs[idx].x,
        y: layout.outroMotifs[idx].y + 42,
        rotation: layout.outroMotifs[idx].rot * 2,
        scale: 0.75,
        autoAlpha: 0
      },
      0
    );
  });

  const preStart = Math.max(0, sections.preChorusStart);
  const chorusStart = sections.chorusStart;
  const outroStart = sections.outroStart;
  const preDur = Math.max(2, chorusStart - preStart);
  const chorusDur = Math.max(2, outroStart - chorusStart);
  const outroDur = Math.max(2, durationSec - outroStart);

  // --- ACT 1: PRE-CHORUS (nervous drift, flickering lamp, half-written note, accelerating heartbeat) ---
  tl.addLabel("preChorus", preStart);

  tl.to(
    "#camera-rig",
    {
      scale: 1.09,
      y: -16,
      duration: preDur,
      ease: "sine.inOut",
      immediateRender: false
    },
    preStart
  );

  // Nervous warm light flicker on off-beats
  const preBeats = clipBeats.filter((b) => b >= preStart && b < chorusStart);
  preBeats.forEach((beatT, idx) => {
    const peak = idx % 2 === 0 ? 0.42 : 0.28;
    tl.to(
      "#flicker-light",
      { opacity: peak, duration: 0.14, ease: "power1.out", immediateRender: false },
      beatT
    ).to(
      "#flicker-light",
      { opacity: 0.11, duration: 0.28, ease: "sine.inOut", immediateRender: false },
      beatT + 0.15
    );
  });

  // Half-written message note rises, writes line 1, hesitates, starts line 2, pauses
  tl.to(
    draftCard,
    { autoAlpha: 0.96, y: 0, scale: 1, rotation: -1.6, duration: 1.2, ease: "power2.out", immediateRender: false },
    preStart + 0.3
  );
  tl.to(
    "#draft-text-line1",
    { opacity: 1, duration: 1.1, ease: "power1.inOut", immediateRender: false },
    preStart + 1.1
  );
  tl.to(
    "#draft-ink-underline",
    { strokeDashoffset: 0, duration: 0.9, ease: "power2.inOut", immediateRender: false },
    preStart + 2.0
  );
  tl.to(
    "#draft-text-line2",
    { opacity: 0.92, duration: 1.0, ease: "power1.out", immediateRender: false },
    preStart + preDur * 0.42
  );
  tl.to(
    "#draft-cursor",
    { opacity: 1, duration: 0.15, repeat: 9, yoyo: true, immediateRender: false },
    preStart + preDur * 0.46
  );
  tl.to(
    "#draft-crossout",
    { strokeDashoffset: 0, duration: 0.65, ease: "power2.in", immediateRender: false },
    Math.max(preStart + 1, chorusStart - 2.6)
  );
  tl.to(
    draftCard,
    { autoAlpha: 0, y: -36, scale: 1.04, duration: 0.7, ease: "power2.in", immediateRender: false },
    Math.max(preStart + 1.5, chorusStart - 0.75)
  );

  // Accelerating heartbeat pulse rings across the pre-chorus
  let hbCursor = preStart + 0.25;
  let hbStep = 0;
  const ringSelectors = [".hb-ring-1", ".hb-ring-2", ".hb-ring-3"];
  while (hbCursor < chorusStart - 0.35) {
    const progress = (hbCursor - preStart) / preDur;
    const interval = Math.max(0.38, 1.25 - progress * 0.85);
    const sel = ringSelectors[hbStep % ringSelectors.length];
    const pulseDur = Math.min(0.95, interval * 1.15);
    tl.fromTo(
      sel,
      { scale: 0.38, opacity: 0.55 + progress * 0.35 },
      { scale: 1.38 + progress * 0.25, opacity: 0, duration: pulseDur, ease: "power2.out", immediateRender: false },
      hbCursor
    );
    hbCursor += interval;
    hbStep++;
  }

  // --- ACT 2: CHORUS (release, bright amber glow, polaroids + notes land on beats, "this is for you" moment) ---
  tl.addLabel("chorus", chorusStart);

  tl.to(
    "#camera-rig",
    { scale: 0.99, y: 0, rotation: 0, duration: 0.85, ease: "power3.out", immediateRender: false },
    chorusStart
  );
  tl.to(
    "#flicker-light",
    { opacity: 0.68, duration: 0.65, ease: "power2.out", immediateRender: false },
    chorusStart
  );

  const chorusBeats = clipBeats.filter((b) => b >= chorusStart && b < outroStart);

  // Polaroids fly cleanly into their gallery anchors on consecutive chorus beats
  polaroidEls.forEach((el, idx) => {
    const target = layout.polaroids[idx];
    const beatTime = chorusBeats[idx * 2] ?? chorusStart + idx * 0.85;
    tl.to(
      el,
      {
        x: target.x,
        y: target.y,
        rotation: target.rot,
        scale: target.scale,
        autoAlpha: 1,
        duration: 0.9,
        ease: "back.out(1.35)",
        immediateRender: false
      },
      beatTime
    );
  });

  // Handwritten paper scraps settle on beats after polaroids arrive
  scrapEls.forEach((el, idx) => {
    const target = layout.scraps[idx];
    const beatTime = chorusBeats[5 + idx * 3] ?? chorusStart + 3.2 + idx * 1.4;
    tl.to(
      el,
      {
        x: target.x,
        y: target.y,
        rotation: target.rot,
        scale: 1,
        autoAlpha: 0.95,
        duration: 0.75,
        ease: "back.out(1.3)",
        immediateRender: false
      },
      beatTime
    );
  });

  // Subtle beat-hit sway on polaroids and camera during the chorus
  chorusBeats.forEach((beatT, idx) => {
    if (beatT >= sections.confessionMomentStart - 0.15) {
      return;
    }
    const card = polaroidEls[idx % polaroidEls.length];
    const baseRot = layout.polaroids[idx % polaroidEls.length].rot;
    tl.to(
      card,
      { rotation: baseRot + (idx % 2 === 0 ? 2.1 : -2.1), scale: layout.polaroids[idx % polaroidEls.length].scale * 1.03, duration: 0.14, ease: "power2.out", immediateRender: false },
      beatT
    ).to(
      card,
      { rotation: baseRot, scale: layout.polaroids[idx % polaroidEls.length].scale, duration: 0.42, ease: "sine.out", immediateRender: false },
      beatT + 0.15
    );
  });

  // End of chorus: clear "this is for you" moment (no names on screen)
  const confStart = Math.max(chorusStart + chorusDur * 0.65, sections.confessionMomentStart);
  const confEnd = Math.min(outroStart - 0.06, sections.confessionMomentEnd);
  const confDur = Math.max(0.8, confEnd - confStart);

  tl.to(
    polaroidEls,
    { autoAlpha: 0.16, scale: 0.78, duration: 0.55, ease: "power2.out", immediateRender: false },
    confStart
  );
  tl.to(
    scrapEls,
    { autoAlpha: 0, duration: 0.35, immediateRender: false },
    confStart
  );
  tl.to(
    "#confession-moment-card",
    { autoAlpha: 1, y: 0, scale: 1, duration: 0.6, ease: "back.out(1.25)", immediateRender: false },
    confStart + 0.05
  );
  tl.to(
    "#confession-moment-card",
    { autoAlpha: 0, y: -24, scale: 0.96, duration: 0.45, ease: "power2.in", immediateRender: false },
    Math.max(confStart + 0.4, confEnd - 0.42)
  );

  // --- ACT 3: OUTRO (lighter cheeky mood, motifs, call-and-response captions, warm fade-out) ---
  tl.addLabel("outro", outroStart);

  tl.to(
    polaroidEls,
    { autoAlpha: 0, y: "-=45", scale: 0.76, duration: 0.85, ease: "power2.inOut", immediateRender: false },
    outroStart
  );
  tl.to(
    "#flicker-light",
    { opacity: 0.36, duration: 0.9, ease: "sine.inOut", immediateRender: false },
    outroStart
  );
  tl.to(
    "#camera-rig",
    { scale: 0.95, y: 10, duration: outroDur, ease: "sine.inOut", immediateRender: false },
    outroStart
  );

  const outroBeats = clipBeats.filter((b) => b >= outroStart && b < durationSec - 2.5);
  outroEls.forEach((el, idx) => {
    const target = layout.outroMotifs[idx];
    const enterT = outroBeats[idx * 2] ?? outroStart + idx * 1.1;
    tl.to(
      el,
      {
        x: target.x,
        y: target.y,
        rotation: target.rot,
        scale: 1,
        autoAlpha: 0.92,
        duration: 0.8,
        ease: "back.out(1.4)",
        immediateRender: false
      },
      enterT
    );
  });

  // Gentle cheeky bounce on outro motifs & spinning dial needle synced to beats
  outroBeats.forEach((beatT, idx) => {
    const el = outroEls[idx % outroEls.length];
    const baseY = layout.outroMotifs[idx % outroEls.length].y;
    tl.to(
      el,
      { y: baseY - 11, duration: 0.16, ease: "power1.out", immediateRender: false },
      beatT
    ).to(
      el,
      { y: baseY, duration: 0.36, ease: "sine.inOut", immediateRender: false },
      beatT + 0.17
    );
  });

  const dialNeedle = document.querySelector(".dial-needle");
  if (dialNeedle) {
    tl.to(
      dialNeedle,
      { rotation: 210, svgOrigin: "80 80", duration: Math.max(4, outroDur * 0.72), ease: "sine.inOut", immediateRender: false },
      outroStart + 0.4
    );
  }

  // --- CAPTIONS CHOREOGRAPHY (clean, beat-synced, call-and-response for outro) ---
  captions.forEach((cap, idx) => {
    const dur = Math.max(0.5, cap.endSec - cap.startSec);
    const isLastOutro = cap.section === "outro" && idx === captions.length - 1;
    const enterDur = cap.section === "chorus" ? 0.24 : 0.38;
    const exitDur = isLastOutro ? 1.8 : 0.24;
    const exitAt = Math.max(cap.startSec + enterDur + 0.1, cap.endSec - exitDur);

    tl.fromTo(
      "#caption-slot",
      { autoAlpha: 0, y: cap.section === "chorus" ? 16 : 22, scale: cap.section === "chorus" ? 0.94 : 0.98 },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: enterDur,
        ease: cap.section === "chorus" ? "back.out(1.4)" : "power2.out",
        immediateRender: false
      },
      cap.startSec
    );

    tl.fromTo(
      "#caption-lead",
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: enterDur, ease: "power2.out", immediateRender: false },
      cap.startSec
    );

    if (!cap.isEchoOnly && cap.echo) {
      const echoAt = cap.startSec + dur * (cap.echoOffsetRatio || 0.46);
      tl.fromTo(
        "#caption-echo",
        { autoAlpha: 0, y: 12, x: 14 },
        { autoAlpha: 1, y: 0, x: 0, duration: 0.3, ease: "back.out(1.3)", immediateRender: false },
        echoAt
      );
    } else {
      tl.set("#caption-echo", { autoAlpha: 0 }, cap.startSec);
    }

    // Chorus beat-hit pop on caption slot when repeated lines strike the downbeat
    if (cap.section === "chorus") {
      tl.to(
        "#caption-slot",
        { scale: 1.045, duration: 0.12, ease: "power2.out", immediateRender: false },
        cap.startSec + 0.02
      ).to(
        "#caption-slot",
        { scale: 1, duration: 0.28, ease: "sine.out", immediateRender: false },
        cap.startSec + 0.15
      );
    }

    tl.to(
      "#caption-slot",
      { autoAlpha: 0, y: isLastOutro ? -6 : -10, duration: exitDur, ease: "power1.inOut", immediateRender: false },
      exitAt
    );
  });

  // Slow warm fade-out on the final outro tail
  const fadeStart = Math.max(outroStart + 2, durationSec - Math.max(3.2, payload.fadeOutSec + 0.6));
  tl.to(
    outroEls,
    { autoAlpha: 0, duration: Math.max(1.5, durationSec - fadeStart - 0.8), ease: "sine.inOut", immediateRender: false },
    fadeStart
  );
  tl.to(
    "#outro-fade",
    { opacity: 1, duration: Math.max(1.8, durationSec - fadeStart), ease: "power1.inOut", immediateRender: false },
    fadeStart
  );

  // Ensure timeline spans the exact clip duration
  tl.set({}, {}, durationSec);
  return tl;
}
