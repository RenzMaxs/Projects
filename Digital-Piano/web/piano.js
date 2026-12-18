"use strict";
const keys = document.querySelector("#keys");
const volume = document.querySelector("#volume");
const tone = document.querySelector("#tone");
const sustain = document.querySelector("#sustain");
const labels = document.querySelector("#labels");
const notes = document.querySelector("#notes");
const guide = document.querySelector("dialog");
const expand = document.querySelector("#expand");
const tabs = document.querySelectorAll("nav button");
const compact = matchMedia("(max-width:899px)");
const shortcuts = "1234567890-=QWERTYUIOP[]ASDFGHJKL;'ZX";
const names = "C C♯ D D♯ E F F♯ G G♯ A A♯ B".split(" ");
const buttons = [];
const held = new Map();
const ringing = new Map();
const pointers = new Set();
let octave = 1,
  latched = false,
  pedal = false;
const audio = new AudioContext({ latencyHint: "interactive" });
const samples = new Map();
const bus = audio.createGain();
const compressor = audio.createDynamicsCompressor();
compressor.threshold.value = -12;
compressor.knee.value = 9;
compressor.ratio.value = 5;
compressor.attack.value = 0.003;
compressor.release.value = 0.2;
const limiter = audio.createWaveShaper();
const curve = new Float32Array(4097);
for (let i = 0; i < curve.length; i++) {
  curve[i] = 0.98 * Math.tanh(2.1 * (i / 2048 - 1));
}
limiter.curve = curve;
const master = audio.createGain();
bus.connect(compressor).connect(limiter).connect(master);
master.gain.value = 0;
master.connect(audio.destination);
setVolume();
loadSamples();

// Load the middle notes first and keep the synthesizer available for slow connections.
async function loadSamples() {
  if (location.protocol === "file:") return;
  for (const pitch of [12, 15, 18, 21, 24, 9, 6, 3, 0, 27, 30, 33, 36]) {
    try {
      const response = await fetch("sounds/" + pitch + ".wav");
      if (!response.ok) continue;
      const sample = await audio.decodeAudioData(await response.arrayBuffer());
      samples.set(pitch, sample);
    } catch {
      // This group of notes will still work with synthesized sound.
    }
  }
}

// Ask for playback during a real gesture, including after a phone interruption.
async function enableSound() {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== "playback") {
      navigator.audioSession.type = "playback";
    }
  } catch {
    // Some browsers expose the setting but keep control of the output route.
  }
  if (audio.state !== "running") {
    try {
      await audio.resume();
    } catch {
      notes.value = "Tap a key to retry audio";
    }
  }
}

// Create the 37 keys and print the pitch and shortcut on each one.
function buildKeys() {
  for (let n = 0; n < shortcuts.length; n++) {
    const key = document.createElement("button");
    const name = names[n % 12] + (3 + Math.floor(n / 12));
    key.className = name.includes("♯") ? "key black" : "key";
    key.dataset.note = name;
    key.innerHTML = `<span>${name}</span><kbd>${shortcuts[n]}</kbd>`;
    key.setAttribute(
      "aria-label",
      name.replace("♯", " sharp ") + ", key " + shortcuts[n],
    );
    key.addEventListener("click", activate);
    buttons.push(key);
    keys.append(key);
  }
  layout();
}

// Position black keys between the visible white keys.
function layout() {
  let count = 0;
  for (const [n, key] of buttons.entries()) {
    key.hidden = compact.matches && Math.min(2, Math.floor(n / 12)) !== octave;
    if (key.hidden) continue;
    if (key.classList.contains("black")) key.style.setProperty("--pos", count);
    else count++;
  }
  keys.style.setProperty("--count", count);
  for (const [i, tab] of tabs.entries())
    tab.setAttribute("aria-pressed", i === octave);
}

// Change the octave shown on a narrow screen.
function chooseOctave(event) {
  octave = Array.from(tabs).indexOf(event.currentTarget);
  layout();
}

// Smooth changes in loudness and update the volume readout.
function setVolume() {
  const percent = volume.value + "%";
  document.querySelector("#level").value = percent;
  volume.style.setProperty("--fill", percent);
  master.gain.setTargetAtTime(
    volume.value / 100,
    audio.currentTime,
    0.008,
  );
}

// Play the nearest recorded piano note at the exact pitch of the requested key.
function strike(n) {
  enableSound();
  const now = audio.currentTime;
  const damper = audio.createGain();
  damper.connect(bus);
  const pitch = Math.round(n / 3) * 3;
  const sample = samples.get(pitch);
  const strings = [];
  if (sample) {
    const source = audio.createBufferSource();
    source.buffer = sample;
    source.playbackRate.value = 2 ** ((n - pitch) / 12);
    const color = audio.createBiquadFilter();
    color.type = "highshelf";
    color.frequency.value = 1350;
    color.gain.value = [0, -8, 5][tone.selectedIndex];
    source.connect(color).connect(damper);
    source.start(now);
    strings.push(source);
  } else {
    synthesize(n, now, damper, strings);
  }
  ringing.set(n, { damper, strings, start: now });
}

// Fill in missing samples with two slightly detuned strings and fading overtones.
function synthesize(n, now, damper, strings) {
  const frequency = 440 * 2 ** ((n - 21) / 12);
  const length = 7 - n / 12;
  const brightness = [1, 0.42, 1.75][tone.selectedIndex];
  const partials = [1, 0.34, 0.22, 0.11, 0.07, 0.045, 0.022, 0.015];
  for (const [i, strength] of partials.entries()) {
    const string = audio.createOscillator();
    const envelope = audio.createGain();
    const multiple = i === 0 ? 0.999 : i;
    string.frequency.value =
      frequency * multiple * (1 + 0.00009 * multiple ** 2);
    const peak = 0.32 * strength * (i > 1 ? brightness : 1);
    const end = now + length / Math.max(1, i * 0.85);
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(peak, now + 0.004);
    envelope.gain.exponentialRampToValueAtTime(peak * 0.62, now + 0.09);
    envelope.gain.exponentialRampToValueAtTime(0.00001, end);
    string.connect(envelope).connect(damper);
    string.start(now);
    string.stop(end);
    strings.push(string);
  }

}

// Fade a released note without cutting off its attack.
function damp(n) {
  const voice = ringing.get(n);
  if (!voice) return;
  const { damper, strings, start } = voice;
  const releaseAt = Math.max(audio.currentTime, start + 0.14);
  for (const string of strings) string.stop(releaseAt + 0.65);
  damper.gain.setTargetAtTime(0, releaseAt, 0.08);
  ringing.delete(n);
}

// Show held pitches and light the matching keys.
function display() {
  const pitches = new Set(held.values());
  const namesHeld = [];
  for (const [n, key] of buttons.entries()) {
    key.classList.toggle("playing", pitches.has(n));
    if (pitches.has(n)) namesHeld.push(key.dataset.note);
  }
  notes.value = namesHeld.join("  ·  ");
}

// Move one finger, mouse or computer key to a new note.
function play(source, n) {
  if (held.get(source) === n) return;
  release(source);
  if (n < 0) return;
  damp(n);
  strike(n);
  held.set(source, n);
  display();
  pulse(n);
}

// Release one input while respecting other fingers and the pedal.
function release(source) {
  if (!held.has(source)) return;
  const n = held.get(source);
  held.delete(source);
  if (!latched && !pedal && !new Set(held.values()).has(n)) damp(n);
  display();
}

// Apply the combined switch and space bar state.
function updatePedal() {
  sustain.setAttribute("aria-checked", latched || pedal);
  if (latched || pedal) return;
  const active = new Set(held.values());
  for (const n of ringing.keys()) if (!active.has(n)) damp(n);
}

// End all notes if the window loses focus.
function stopAll() {
  held.clear();
  pointers.clear();
  pedal = false;
  for (const n of ringing.keys()) damp(n);
  updatePedal();
  display();
}

// Track a pressed pointer even when it moves outside the keyboard.
function startPointer(event) {
  if (event.button !== 0) return;
  event.preventDefault();
  keys.setPointerCapture(event.pointerId);
  pointers.add(event.pointerId);
  movePointer(event);
}

// Find the key under each finger during a slide.
function movePointer(event) {
  if (!pointers.has(event.pointerId)) return;
  const target = document.elementFromPoint(event.clientX, event.clientY);
  play(event.pointerId, buttons.indexOf(target?.closest(".key")));
}

// Finish a tap, drag or interrupted touch.
function endPointer(event) {
  if (audio.state !== "running") enableSound();
  pointers.delete(event.pointerId);
  release(event.pointerId);
}

// Play a short note for assistive technology and button activation.
function activate(event) {
  if (event.detail) return;
  const source = event.currentTarget;
  play(source, buttons.indexOf(source));
  setTimeout(release, 180, source);
}

// Translate keyboard presses into notes or a temporary pedal.
function keyDown(event) {
  if (guide.open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.code === "Space") {
    if (event.target.matches("button:focus-visible,select")) return;
    event.preventDefault();
    pedal = true;
    updatePedal();
    return;
  }
  if (event.repeat || event.key.length !== 1) return;
  const n = shortcuts.indexOf(event.key.toUpperCase());
  if (n < 0) return;
  event.preventDefault();
  if (buttons[n].hidden) {
    octave = Math.min(2, Math.floor(n / 12));
    layout();
  }
  play(event.code || event.key, n);
}

// Lift a computer key or release the space bar.
function keyUp(event) {
  if (event.code === "Space") {
    pedal = false;
    updatePedal();
  }
  release(event.code || event.key);
}

// Switch persistent sustain on or off.
function toggleSustain() {
  latched = !latched;
  updatePedal();
}

// Hide or show both labels without changing accessible names.
function toggleLabels() {
  labels.setAttribute("aria-checked", !keys.classList.toggle("plain"));
}

// Open the playing guide with no lingering sound.
function showGuide() {
  stopAll();
  guide.showModal();
}

// Enter or exit full screen when the browser allows it.
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    expand.hidden = true;
  }
}

const canvas = document.querySelector("canvas");
const pen = canvas.getContext("2d");

const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Draw a family of amber curves on a transparent background.
function drawWave() {
  const w = canvas.width,
    h = canvas.height;
  if (!w || !h) return;
  pen.clearRect(0, 0, w, h);
  const sweep = pen.createLinearGradient(0, 0, w, 0);
  sweep.addColorStop(0, "#fd912100");
  sweep.addColorStop(0.18, "#f88a2f80");
  sweep.addColorStop(0.47, "#ffc072");
  sweep.addColorStop(0.65, "#ff9e41");
  sweep.addColorStop(0.85, "#ff8f3366");
  sweep.addColorStop(1, "#ffa33a00");
  pen.strokeStyle = sweep;
  pen.lineWidth = Math.max(1, w / 1900);

  for (let line = 0; line < 42; line++) {
    const t = line / 41;
    pen.globalAlpha = 0.24 + 0.47 * t;
    pen.beginPath();
    for (let step = 0; step <= 420; step++) {
      const x = step / 420;
      const u = (x - 0.5) * 12;
      const envelope = Math.exp(-0.104 * u * u);
      const main = Math.sin(2.28 * u + t * 3.8 + 0.7 * Math.sin(u * 1.6));
      const ripple = Math.cos(3.3 * u - t * 2.6);
      const y = (0.19 * main + 0.093 * ripple + 0.1 * (t - 0.5)) * envelope;
      pen.lineTo(x * w, h * (0.48 + y * 0.92));
    }
    pen.stroke();
  }
}

// Match the drawing resolution to the screen.
function resizeWave() {
  const scale = Math.min(2, devicePixelRatio);
  canvas.width = canvas.clientWidth * scale;
  canvas.height = canvas.clientHeight * scale;
  drawWave();
}

// Reuse a short rise and fall without redrawing thousands of points per frame.
const beat = gsap
  .timeline({ paused: true })
  .to(canvas, { scaleY: 1.24, duration: 0.075, ease: "power2.out" })
  .to(canvas, { scaleY: 1, duration: 0.55, ease: "power2.out" });

// Move the crest toward the active octave unless reduced motion is enabled.
function pulse(n) {
  if (reduced.matches || !canvas.width) return;
  beat.restart();
  gsap.fromTo(
    canvas,
    { xPercent: gsap.utils.mapRange(0, 36, -4, 4, n) },
    { xPercent: 0, duration: 0.5, ease: "power2.out", overwrite: "auto" },
  );
}

// Introduce the console once without delaying input.
function enter() {
  gsap
    .timeline({ defaults: { duration: 0.36, ease: "power2.out" } })
    .from("section", { y: 7, opacity: 0.65 })
    .from(canvas, { opacity: 0 }, "<.06");
}

buildKeys();
new ResizeObserver(resizeWave).observe(canvas);
gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", enter);
for (const tab of tabs) tab.onclick = chooseOctave;
compact.onchange = layout;
volume.oninput = setVolume;
document.addEventListener("touchend", enableSound, { passive: true });
document.addEventListener("click", enableSound);
sustain.onclick = toggleSustain;
labels.onclick = toggleLabels;
document.querySelector("#help").onclick = showGuide;
expand.hidden = !document.fullscreenEnabled;
expand.onclick = fullscreen;
keys.onpointerdown = startPointer;
keys.onpointermove = movePointer;
keys.onpointerup =
  keys.onpointercancel =
  keys.onlostpointercapture =
    endPointer;
window.onkeydown = keyDown;
window.onkeyup = keyUp;
window.onblur = stopAll;
