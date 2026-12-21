/**
 * Generate a repeatable pseudo-random value in [0, 1) from an integer seed.
 */
export function seededValue(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Interpolate smoothly between two values over [edge0, edge1].
 */
function smoothStep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Linearly blend two RGB channel arrays [r, g, b] using factor t in [0, 1].
 */
function mixRgbArray(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];
}

/**
 * Format an [r, g, b] channel array as a CSS rgb() color string.
 */
function toRgbCss(rgb) {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

/**
 * Compute a beat impact envelope in [0, 1] from the track's detected beat timestamps.
 */
export function getBeatPulseAtTime(timeSec, clipBeats) {
  if (!clipBeats || clipBeats.length === 0) {
    return 0;
  }
  let closestDist = 999;
  for (let i = 0; i < clipBeats.length; i++) {
    const dist = timeSec - clipBeats[i];
    if (dist >= -0.02 && dist < 0.35 && Math.abs(dist) < Math.abs(closestDist)) {
      closestDist = Math.max(0, dist);
    }
  }
  if (closestDist > 0.35) {
    return 0;
  }
  return Math.exp(-closestDist / 0.13);
}

/**
 * Create a reusable soft radial bokeh orb sprite on an offscreen canvas.
 */
function createBokehSprite(innerRgba, midRgba) {
  const size = 128;
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const ctx = off.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.52, midRgba);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return off;
}

/**
 * Pre-render a small bank of repeatable film grain tile patterns for fast per-frame drawing.
 */
function createGrainTiles(tileCount = 8, size = 192) {
  const tiles = [];
  for (let t = 0; t < tileCount; t++) {
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const ctx = off.getContext("2d");
    const img = ctx.createImageData(size, size);
    const data = img.data;
    let state = ((t + 1) * 1664525 + 1013904223) >>> 0;
    for (let i = 0; i < data.length; i += 4) {
      state = (state * 1664525 + 1013904223) >>> 0;
      const shade = (state >>> 24) & 255;
      data[i] = shade;
      data[i + 1] = shade;
      data[i + 2] = shade;
      data[i + 3] = 20;
    }
    ctx.putImageData(img, 0, 0);
    tiles.push(off);
  }
  return tiles;
}

let warmBokehSprite = null;
let blueBokehSprite = null;
let grainTiles = null;

const BOKEH_ORBS = Array.from({ length: 28 }, (_, i) => ({
  x: seededValue(i * 17 + 1),
  y: 0.12 + seededValue(i * 17 + 2) * 0.76,
  r: 22 + seededValue(i * 17 + 3) * 72,
  speedX: (seededValue(i * 17 + 4) - 0.5) * 0.004,
  speedY: -0.002 - seededValue(i * 17 + 5) * 0.004,
  phase: seededValue(i * 17 + 6) * Math.PI * 2,
  warmth: seededValue(i * 17 + 7)
}));

const STARS = Array.from({ length: 82 }, (_, i) => ({
  x: seededValue(i * 31 + 11),
  y: seededValue(i * 31 + 12) * 0.68,
  r: 0.8 + seededValue(i * 31 + 13) * 1.9,
  phase: seededValue(i * 31 + 14) * Math.PI * 2,
  speed: 1.2 + seededValue(i * 31 + 15) * 2.2
}));

const SKYLINE_BUILDINGS = Array.from({ length: 26 }, (_, i) => ({
  xFrac: i / 26,
  wFrac: 1 / 24 + seededValue(i * 41 + 3) * 0.03,
  hFrac: 0.08 + seededValue(i * 41 + 5) * 0.17,
  windows: Array.from({ length: 6 }, (__, w) => ({
    rx: 0.2 + seededValue(i * 100 + w * 7 + 1) * 0.6,
    ry: 0.12 + seededValue(i * 100 + w * 7 + 2) * 0.72,
    lit: seededValue(i * 100 + w * 7 + 3) > 0.38
  }))
}));

/**
 * Render the late-night sky, city skyline, beat-reactive bokeh, and rain onto the background canvas.
 */
export function renderSkyAtTime(canvas, timeSec, config) {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  if (!warmBokehSprite) {
    warmBokehSprite = createBokehSprite("rgba(255, 204, 128, 0.9)", "rgba(242, 145, 72, 0.36)");
    blueBokehSprite = createBokehSprite("rgba(150, 198, 255, 0.85)", "rgba(92, 136, 220, 0.3)");
  }

  const w = canvas.width;
  const h = canvas.height;
  const { sections, clipBeats } = config;

  const chorusBlend = smoothStep(sections.chorusStart - 0.6, sections.chorusStart + 1.4, timeSec);
  const outroBlend = smoothStep(sections.outroStart - 0.5, sections.outroStart + 1.5, timeSec);
  const beatPulse = getBeatPulseAtTime(timeSec, clipBeats);

  // Shift sky palette from nervous navy -> warm twilight amber -> clear starry indigo
  const topPre = [5, 9, 24];
  const topChorus = [22, 30, 68];
  const topOutro = [10, 24, 54];
  const midPre = [14, 24, 52];
  const midChorus = [58, 40, 70];
  const midOutro = [24, 46, 82];
  const botPre = [20, 26, 46];
  const botChorus = [122, 68, 52];
  const botOutro = [36, 52, 74];

  const topArr =
    outroBlend > 0
      ? mixRgbArray(mixRgbArray(topPre, topChorus, chorusBlend), topOutro, outroBlend)
      : mixRgbArray(topPre, topChorus, chorusBlend);
  const midArr =
    outroBlend > 0
      ? mixRgbArray(mixRgbArray(midPre, midChorus, chorusBlend), midOutro, outroBlend)
      : mixRgbArray(midPre, midChorus, chorusBlend);
  const botArr =
    outroBlend > 0
      ? mixRgbArray(mixRgbArray(botPre, botChorus, chorusBlend), botOutro, outroBlend)
      : mixRgbArray(botPre, botChorus, chorusBlend);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, toRgbCss(topArr));
  grad.addColorStop(0.56, toRgbCss(midArr));
  grad.addColorStop(1, toRgbCss(botArr));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Warm ambient glow bloom on the chorus and beats
  const glowStrength = 0.14 + chorusBlend * 0.28 - outroBlend * 0.08 + beatPulse * (0.06 + chorusBlend * 0.15);
  const horizonGlow = ctx.createRadialGradient(w * 0.5, h * 0.62, 10, w * 0.5, h * 0.62, Math.max(w, h) * 0.65);
  horizonGlow.addColorStop(0, `rgba(255, 188, 106, ${Math.max(0.05, glowStrength).toFixed(3)})`);
  horizonGlow.addColorStop(0.55, `rgba(196, 114, 78, ${(glowStrength * 0.36).toFixed(3)})`);
  horizonGlow.addColorStop(1, "rgba(10, 14, 30, 0)");
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 0, w, h);

  // Twinkling stars (brighter in chorus release and clear outro)
  const starAlphaBase = 0.26 + chorusBlend * 0.32 + outroBlend * 0.34;
  for (let i = 0; i < STARS.length; i++) {
    const s = STARS[i];
    const twinkle = 0.55 + 0.45 * Math.sin(timeSec * s.speed + s.phase);
    ctx.fillStyle = `rgba(255, 244, 224, ${(starAlphaBase * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // City bokeh lights drawn via pre-baked sprites and modulated by detected beats
  const bokehBoost = 0.22 + chorusBlend * 0.42 + beatPulse * 0.18;
  for (let i = 0; i < BOKEH_ORBS.length; i++) {
    const orb = BOKEH_ORBS[i];
    const px = (((orb.x + timeSec * orb.speedX) % 1) + 1) % 1 * w;
    const py = (((orb.y + timeSec * orb.speedY) % 1) + 1) % 1 * h;
    const pulseScale = 1 + beatPulse * (0.06 + orb.warmth * 0.1) + Math.sin(timeSec * 0.8 + orb.phase) * 0.04;
    const rad = orb.r * pulseScale * (w > h ? 1.05 : 1);
    const sprite = orb.warmth > 0.32 ? warmBokehSprite : blueBokehSprite;
    ctx.globalAlpha = Math.min(0.45, (0.1 + orb.warmth * 0.16) * bokehBoost);
    ctx.drawImage(sprite, px - rad, py - rad, rad * 2, rad * 2);
  }
  ctx.globalAlpha = 1;

  // Soft distant skyline silhouette along the bottom
  const skyBaseY = h * 0.9;
  for (let i = 0; i < SKYLINE_BUILDINGS.length; i++) {
    const b = SKYLINE_BUILDINGS[i];
    const bx = b.xFrac * w;
    const bw = b.wFrac * w + 2;
    const bh = b.hFrac * h;
    const by = skyBaseY - bh;
    ctx.fillStyle = "rgba(6, 10, 22, 0.72)";
    ctx.fillRect(bx, by, bw, bh + h * 0.12);

    for (let k = 0; k < b.windows.length; k++) {
      const win = b.windows[k];
      if (!win.lit) {
        continue;
      }
      const winAlpha = 0.2 + chorusBlend * 0.32 + beatPulse * 0.1;
      ctx.fillStyle = `rgba(255, 206, 130, ${winAlpha.toFixed(3)})`;
      ctx.fillRect(bx + win.rx * bw, by + win.ry * bh, Math.max(3, bw * 0.11), Math.max(4, bh * 0.045));
    }
  }

  // Fine late-night rain streaks softening as the chorus opens up
  const rainAlpha = Math.max(0.02, 0.16 * (1 - chorusBlend * 0.65));
  ctx.strokeStyle = `rgba(182, 212, 255, ${rainAlpha.toFixed(3)})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 40; i++) {
    const rx = ((seededValue(i * 53 + 1) + timeSec * 0.04) % 1) * w;
    const ry = ((seededValue(i * 53 + 2) + timeSec * (0.48 + seededValue(i * 53 + 3) * 0.22)) % 1) * h;
    const len = 16 + seededValue(i * 53 + 4) * 24;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - len * 0.12, ry + len);
  }
  ctx.stroke();
}

/**
 * Tile pre-generated film grain onto the grain overlay canvas for the given frame index.
 */
export function renderGrainAtFrame(canvas, frameIndex) {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  if (!grainTiles) {
    grainTiles = createGrainTiles(8, 192);
  }
  const tile = grainTiles[Math.abs(frameIndex) % grainTiles.length];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const pattern = ctx.createPattern(tile, "repeat");
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

/**
 * Return original inline SVG artwork for each of the five illustrated polaroid scenes.
 */
function getPolaroidSvgMarkup(sceneId) {
  const art = {
    city: `
      <svg viewBox="0 0 260 260" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="gCity" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0b1430"/>
            <stop offset="65%" stop-color="#28233d"/>
            <stop offset="100%" stop-color="#4e3133"/>
          </linearGradient>
        </defs>
        <rect width="260" height="260" fill="url(#gCity)"/>
        <circle cx="52" cy="48" r="2" fill="#ffe9be" opacity="0.8"/>
        <circle cx="192" cy="36" r="1.8" fill="#ffe9be" opacity="0.7"/>
        <circle cx="130" cy="60" r="2.2" fill="#fff2d6" opacity="0.9"/>
        <circle cx="96" cy="148" r="26" fill="#ffbe73" opacity="0.22"/>
        <circle cx="182" cy="138" r="32" fill="#ff9d52" opacity="0.18"/>
        <path d="M0 175 L0 105 L28 105 L28 84 L58 84 L58 122 L84 122 L84 68 L118 68 L118 112 L152 112 L152 78 L188 78 L188 128 L218 128 L218 96 L260 96 L260 175 Z" fill="#0d1224"/>
        <rect x="36" y="96" width="6" height="8" fill="#ffd28a" opacity="0.85"/>
        <rect x="46" y="114" width="6" height="8" fill="#ffd28a" opacity="0.65"/>
        <rect x="94" y="82" width="7" height="9" fill="#ffe0a6" opacity="0.9"/>
        <rect x="104" y="102" width="7" height="9" fill="#ffbd6b" opacity="0.7"/>
        <rect x="164" y="92" width="8" height="10" fill="#ffd591" opacity="0.8"/>
        <rect x="174" y="114" width="6" height="8" fill="#ffdfab" opacity="0.65"/>
        <rect x="0" y="175" width="260" height="85" fill="#0b1020"/>
        <ellipse cx="96" cy="212" rx="48" ry="8" fill="#ffbe73" opacity="0.32"/>
        <ellipse cx="176" cy="226" rx="52" ry="7" fill="#ff9c54" opacity="0.26"/>
        <path d="M40 205 L220 205" stroke="#ffcf88" stroke-width="1.4" opacity="0.4"/>
      </svg>`,
    window: `
      <svg viewBox="0 0 260 260" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="gWin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#09132b"/>
            <stop offset="100%" stop-color="#1e2d52"/>
          </linearGradient>
        </defs>
        <rect width="260" height="260" fill="#1b1518"/>
        <rect x="34" y="24" width="192" height="196" rx="4" fill="url(#gWin)"/>
        <path d="M174 52 A22 22 0 1 0 198 78 A18 18 0 1 1 174 52 Z" fill="#ffe6b3"/>
        <circle cx="72" cy="64" r="2" fill="#fff3d6"/>
        <circle cx="116" cy="48" r="1.5" fill="#fff3d6"/>
        <circle cx="144" cy="92" r="1.7" fill="#fff3d6"/>
        <circle cx="88" cy="148" r="14" fill="#ffbf70" opacity="0.35"/>
        <circle cx="156" cy="158" r="18" fill="#ff9e59" opacity="0.28"/>
        <path d="M34 176 L72 152 L106 164 L148 144 L192 162 L226 146 L226 220 L34 220 Z" fill="#0d1427"/>
        <line x1="130" y1="24" x2="130" y2="220" stroke="#2d201c" stroke-width="8"/>
        <line x1="34" y1="126" x2="226" y2="126" stroke="#2d201c" stroke-width="8"/>
        <path d="M34 24 Q64 90 48 220 L34 220 Z" fill="#3a2926" opacity="0.9"/>
        <rect x="20" y="216" width="220" height="16" rx="2" fill="#3c2a24"/>
        <line x1="78" y1="68" x2="76" y2="80" stroke="#b9d6ff" stroke-width="1.5" opacity="0.45"/>
        <line x1="164" y1="98" x2="162" y2="112" stroke="#b9d6ff" stroke-width="1.5" opacity="0.4"/>
      </svg>`,
    stars: `
      <svg viewBox="0 0 260 260" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="gStar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#050b1f"/>
            <stop offset="70%" stop-color="#142852"/>
            <stop offset="100%" stop-color="#1c355e"/>
          </linearGradient>
        </defs>
        <rect width="260" height="260" fill="url(#gStar)"/>
        <polyline points="56,64 98,46 138,74 182,48 212,86" fill="none" stroke="#ffd899" stroke-width="1.2" opacity="0.45" stroke-dasharray="3 3"/>
        <circle cx="56" cy="64" r="3.2" fill="#fff2d4"/>
        <circle cx="98" cy="46" r="2.6" fill="#fff2d4"/>
        <circle cx="138" cy="74" r="3.6" fill="#ffd18c"/>
        <circle cx="182" cy="48" r="2.5" fill="#fff2d4"/>
        <circle cx="212" cy="86" r="3" fill="#fff2d4"/>
        <circle cx="78" cy="112" r="1.8" fill="#ffe8c2" opacity="0.8"/>
        <circle cx="164" cy="108" r="2" fill="#ffe8c2" opacity="0.8"/>
        <circle cx="130" cy="134" r="34" fill="#ffca7a" opacity="0.16"/>
        <path d="M0 184 Q70 166 132 178 T260 174 L260 260 L0 260 Z" fill="#091329"/>
        <path d="M40 206 Q130 198 220 206" fill="none" stroke="#ffd796" stroke-width="1.6" opacity="0.42"/>
        <path d="M74 222 Q130 216 186 222" fill="none" stroke="#ffd796" stroke-width="1.2" opacity="0.3"/>
      </svg>`,
    hands: `
      <svg viewBox="0 0 260 260" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="gHands" cx="50%" cy="46%" r="58%">
            <stop offset="0%" stop-color="#4d322b"/>
            <stop offset="60%" stop-color="#1b1c36"/>
            <stop offset="100%" stop-color="#0b1022"/>
          </radialGradient>
        </defs>
        <rect width="260" height="260" fill="url(#gHands)"/>
        <circle cx="130" cy="126" r="64" fill="#ffb86b" opacity="0.18"/>
        <path d="M0 170 C38 150, 74 134, 108 134 C118 134, 124 142, 114 148 C96 156, 76 168, 52 192 L0 206 Z" fill="#17192b"/>
        <path d="M260 156 C216 138, 182 126, 152 128 C142 129, 138 138, 148 144 C166 152, 188 164, 212 186 L260 196 Z" fill="#1d2036"/>
        <g transform="translate(130 128) rotate(-8)">
          <rect x="-32" y="-22" width="64" height="44" rx="3" fill="#f7eedc" stroke="#c9b496" stroke-width="1.5"/>
          <polyline points="-31,-20 0,4 31,-20" fill="none" stroke="#c9b496" stroke-width="1.5"/>
          <circle cx="0" cy="4" r="6" fill="#be5533"/>
        </g>
        <circle cx="70" cy="64" r="2" fill="#ffe6ba" opacity="0.7"/>
        <circle cx="192" cy="70" r="2.4" fill="#ffe6ba" opacity="0.75"/>
      </svg>`,
    street: `
      <svg viewBox="0 0 260 260" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="gStreet" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#070e24"/>
            <stop offset="65%" stop-color="#152344"/>
            <stop offset="100%" stop-color="#0a0e1d"/>
          </linearGradient>
        </defs>
        <rect width="260" height="260" fill="url(#gStreet)"/>
        <polygon points="82,66 18,224 148,224" fill="#ffbf6b" opacity="0.2"/>
        <path d="M84 236 L84 74 Q84 52 104 52" fill="none" stroke="#0b0d17" stroke-width="5"/>
        <circle cx="84" cy="64" r="10" fill="#ffe1a3"/>
        <circle cx="84" cy="64" r="22" fill="#ffb75e" opacity="0.32"/>
        <ellipse cx="86" cy="212" rx="46" ry="10" fill="#ffc475" opacity="0.36"/>
        <circle cx="186" cy="166" r="6" fill="#ffd99a" opacity="0.7"/>
        <circle cx="206" cy="166" r="6" fill="#ffd99a" opacity="0.7"/>
        <ellipse cx="196" cy="196" rx="28" ry="6" fill="#ffbe70" opacity="0.25"/>
        <line x1="48" y1="40" x2="44" y2="56" stroke="#a9c9ff" stroke-width="1.3" opacity="0.45"/>
        <line x1="158" y1="48" x2="154" y2="66" stroke="#a9c9ff" stroke-width="1.3" opacity="0.4"/>
        <line x1="210" y1="86" x2="206" y2="104" stroke="#a9c9ff" stroke-width="1.3" opacity="0.35"/>
      </svg>`
  };
  return art[sceneId] || art.city;
}

/**
 * Return playful, warm SVG illustrations for the lighter outro section.
 */
function getOutroMotifSvg(kind) {
  if (kind === "headlights") {
    return `
      <svg width="210" height="120" viewBox="0 0 210 120" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="52" cy="70" rx="46" ry="28" fill="#ffc46e" opacity="0.22"/>
        <ellipse cx="158" cy="70" rx="46" ry="28" fill="#ffc46e" opacity="0.22"/>
        <path d="M26 78 L40 48 Q46 38 62 38 L148 38 Q164 38 170 48 L184 78 Q188 92 174 96 L36 96 Q22 92 26 78 Z" fill="#182749" stroke="#9db6e6" stroke-width="2.5"/>
        <path d="M52 46 L158 46 L166 64 L44 64 Z" fill="#2c4477" opacity="0.65"/>
        <circle cx="54" cy="76" r="10" fill="#ffe4ad"/>
        <circle cx="156" cy="76" r="10" fill="#ffe4ad"/>
        <rect x="86" y="73" width="38" height="7" rx="3" fill="#ffcf88" opacity="0.75"/>
      </svg>`;
  }
  if (kind === "mug") {
    return `
      <svg width="160" height="170" viewBox="0 0 160 170" xmlns="http://www.w3.org/2000/svg">
        <path d="M54 48 Q46 34 56 22 Q64 12 58 2" fill="none" stroke="#ffd89c" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
        <path d="M84 46 Q76 32 86 20 Q94 10 88 2" fill="none" stroke="#ffd89c" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
        <rect x="34" y="64" width="76" height="74" rx="14" fill="#f2e6d3" stroke="#d5bd9a" stroke-width="2.5"/>
        <path d="M110 78 Q134 78 134 100 Q134 120 110 120" fill="none" stroke="#f2e6d3" stroke-width="8" stroke-linecap="round"/>
        <path d="M58 98 C58 88, 72 88, 72 98 C72 88, 86 88, 86 98 C86 112, 72 118, 72 118 C72 118, 58 112, 58 98 Z" fill="#d97b4c" opacity="0.85"/>
      </svg>`;
  }
  if (kind === "dial") {
    return `
      <svg width="160" height="160" viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">
        <circle cx="80" cy="80" r="56" fill="#132142" stroke="#ffd38e" stroke-width="3"/>
        <circle cx="80" cy="80" r="44" fill="none" stroke="#7da3e0" stroke-width="1.5" stroke-dasharray="4 6"/>
        <line class="dial-needle" x1="80" y1="80" x2="108" y2="52" stroke="#ffba6b" stroke-width="4" stroke-linecap="round"/>
        <circle cx="80" cy="80" r="7" fill="#ffe6ba"/>
      </svg>`;
  }
  return `
    <svg width="220" height="140" viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
      <path d="M14 84 Q56 62 98 84 T182 84 T214 78" fill="none" stroke="#8cbcff" stroke-width="2.6" opacity="0.7"/>
      <path d="M24 104 Q66 84 108 104 T194 104" fill="none" stroke="#ffd696" stroke-width="2" opacity="0.55"/>
      <circle cx="62" cy="36" r="3" fill="#ffe6ba"/>
      <circle cx="152" cy="28" r="3.6" fill="#ffd28a"/>
      <path d="M110 22 L114 34 L126 38 L114 42 L110 54 L106 42 L94 38 L106 34 Z" fill="#ffe3ad"/>
    </svg>`;
}

/**
 * Populate the stage DOM with original SVG elements for the pre-chorus note, polaroids, and outro motifs.
 */
export function buildSvgSceneElements({ prechorusLayer, polaroidLayer, outroLayer }) {
  const draftCard = prechorusLayer.querySelector("#draft-note-card");
  draftCard.innerHTML = `
    <svg viewBox="0 0 740 310" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;filter:drop-shadow(0 22px 44px rgba(0,0,0,0.55));">
      <rect x="16" y="14" width="708" height="282" rx="10" fill="#f5ede0"/>
      <rect x="16" y="14" width="708" height="282" rx="10" fill="none" stroke="#d9c6ab" stroke-width="2"/>
      <line x1="60" y1="98" x2="680" y2="98" stroke="#d6dfea" stroke-width="1.5"/>
      <line x1="60" y1="158" x2="680" y2="158" stroke="#d6dfea" stroke-width="1.5"/>
      <line x1="60" y1="218" x2="680" y2="218" stroke="#d6dfea" stroke-width="1.5"/>
      <text x="64" y="66" fill="#8b7462" font-family="Georgia, serif" font-style="italic" font-size="22" letter-spacing="1">draft · 01:43 am</text>
      <text id="draft-text-line1" x="64" y="142" fill="#2a221d" font-family="Georgia, serif" font-style="italic" font-size="40" opacity="0">i kept meaning to say...</text>
      <path id="draft-ink-underline" d="M 64 152 Q 210 156 365 150" fill="none" stroke="#b9633e" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="310" stroke-dashoffset="310"/>
      <text id="draft-text-line2" x="64" y="204" fill="#3a2c24" font-family="Georgia, serif" font-style="italic" font-size="34" opacity="0">before i lose my nerve</text>
      <rect id="draft-cursor" x="424" y="174" width="3" height="36" rx="1.5" fill="#c06c43" opacity="0"/>
      <path id="draft-crossout" d="M 62 193 L 408 191" fill="none" stroke="#9e4d36" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="350" stroke-dashoffset="350" opacity="0.72"/>
    </svg>
  `;

  const polaroidSpecs = [
    { id: "city", label: "city lights" },
    { id: "window", label: "midnight glass" },
    { id: "stars", label: "quiet sky" },
    { id: "hands", label: "folded note" },
    { id: "street", label: "rainy corner" }
  ];

  polaroidLayer.innerHTML = "";
  const polaroidEls = [];
  for (const spec of polaroidSpecs) {
    const card = document.createElement("div");
    card.className = "polaroid-card";
    card.dataset.scene = spec.id;
    card.innerHTML = `
      <div class="polaroid-tape"></div>
      <div class="polaroid-art">${getPolaroidSvgMarkup(spec.id)}</div>
      <div class="polaroid-caption">${spec.label}</div>
    `;
    polaroidLayer.appendChild(card);
    polaroidEls.push(card);
  }

  const scrapTexts = ["no rush", "just honest"];
  const scrapEls = [];
  for (const text of scrapTexts) {
    const scrap = document.createElement("div");
    scrap.className = "paper-scrap";
    scrap.textContent = text;
    polaroidLayer.appendChild(scrap);
    scrapEls.push(scrap);
  }

  const motifKinds = ["headlights", "mug", "dial", "waves"];
  outroLayer.innerHTML = "";
  const outroEls = [];
  for (const kind of motifKinds) {
    const el = document.createElement("div");
    el.className = `outro-motif outro-motif-${kind}`;
    el.innerHTML = getOutroMotifSvg(kind);
    outroLayer.appendChild(el);
    outroEls.push(el);
  }

  return {
    draftCard,
    polaroidEls,
    scrapEls,
    outroEls
  };
}
