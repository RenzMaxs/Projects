import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { gsap } from 'gsap';

const $ = (selector) => document.querySelector(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = Math.random,
  tau = Math.PI * 2;
const scatter = () => rand() + rand() + rand() - 1.5;
const canvas = $('canvas');
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(34, 1, 0.1, 100);
camera.position.set(0, 0.65, 16);
const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
renderer.info.autoReset = false;
window.__app = { renderer };
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, {
  enablePan: false,
  enableDamping: true,
  dampingFactor: 0.08,
  autoRotate: !reduced,
  autoRotateSpeed: 0.65,
  minDistance: 9,
  maxDistance: 27,
  minPolarAngle: 1.13,
  maxPolarAngle: 1.65,
});
const composer = new EffectComposer(renderer);
const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.46, 0.08, 0.52);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(bloom);
composer.addPass(new OutputPass());

// Bake the distant clouds and pinpricks of light once, outside the render loop.
function sky() {
  const c = document.createElement('canvas'),
    ctx = c.getContext('2d');
  const w = (c.width = 1800),
    h = (c.height = 1200);
  const noise = document.createElement('canvas'),
    n = noise.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  for (let s = 6; s < 1200; s *= 2) {
    noise.width = s * 1.5;
    noise.height = s;
    const img = n.createImageData(noise.width, s);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = rand() * 255;
      img.data[i + 3] = 255;
    }
    n.putImageData(img, 0, 0);
    ctx.globalAlpha = 0.34 * Math.pow(6 / s, 0.56);
    ctx.drawImage(noise, 0, 0, w, h);
  }
  ctx.globalAlpha = 1;
  const pixels = ctx.getImageData(0, 0, w, h),
    data = pixels.data;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        u = x / w,
        v = y / h,
        f = data[i] / 255;
      const d = v - 0.87 + 0.55 * u + 0.11 * Math.sin(u * 7) + 0.32 * (f - 0.5);
      const haze = Math.exp(-d * d * 22) * f * f;
      const blue = Math.exp(-12 * ((u - 0.7) ** 2 + (v - 0.42) ** 2));
      data[i] = 3 + 26 * haze + 5 * blue;
      data[i + 1] = 5 + 44 * haze + 7 * blue;
      data[i + 2] = 17 + 100 * haze + 22 * blue;
    }
  ctx.putImageData(pixels, 0, 0);
  for (let i = 0; i < 3600; i++) {
    const x = rand() * w,
      y = rand() * h,
      r = 0.3 + rand() ** 5 * 1.3;
    ctx.fillStyle = 'rgba(184,210,255,' + (0.09 + rand() * 0.65) + ')';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
    if (i < 52) {
      const size = 4 + rand() * 13;
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      for (let j = 0; j < 4; j++) {
        ctx.rotate(Math.PI / 2);
        ctx.lineTo(0, -size);
        ctx.lineTo(1, -1);
      }
      ctx.fill();
      ctx.restore();
    }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
scene.background = sky();

// Radial falloff stored as one linear channel shared by every point.
const values = new Uint8Array(64 * 64);
for (let i = 0; i < values.length; i++) {
  const d = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32;
  values[i] = 255 * Math.min(1, Math.exp(-d * d * 16) + 0.08 * Math.max(0, 1 - d));
}
const glow = new T.DataTexture(values, 64, 64, T.RedFormat);
glow.minFilter = glow.magFilter = T.LinearFilter;
glow.needsUpdate = true;
const palettes = [
  ['#ff1685', '#ff8dcc', '#ffbd54', '#7731ff'],
  ['#00d677', '#94ffbf', '#ffb831', '#037873'],
  ['#24baff', '#adffff', '#e3faff', '#285bff'],
];
const colors = palettes[0].map((c) => new T.Color(c));
const uniforms = {
  lightMapTex: { value: glow },
  tones: { value: colors },
  time: { value: 0 },
  morph: { value: 0 },
  assembly: { value: 0 },
  scalePx: { value: 1 },
  fit: { value: 1 },
};
const additive = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
const vertexShader = `
uniform vec3 tones[4];
uniform float time,morph,assembly,scalePx,fit;
attribute vec3 spiral;
attribute vec4 style;
varying vec3 tint;
varying float flare;
void main(){
  vec3 p=position;
  float seed=style.w;
  float pulse=.76+.24*sin(seed*199.+time*(1.+2.*seed));
  float size=style.x;
  tint=tones[int(style.y)]*style.z*pulse;
  flare=step(19.,size);
  #ifdef SNOW
    p.y=mod(p.y-time*(.1+.26*seed)+10.,20.)-10.;
    p.x+=.3*sin(time*.5+seed*99.);
    tint=vec3(.63,.8,1.)*style.z*pulse;
  #else
    float reveal=smoothstep(0.,.44,assembly-.54*clamp((p.y+3.)/6.,0.,1.));
    float m=morph;
    float a=spiral.y+time*.22+1.6*(1.-m);
    vec3 gal=vec3(cos(a)*spiral.x,sin(a)*spiral.x*.74+spiral.z,spiral.z-sin(a)*spiral.x*.6)*fit;
    p=mix(p,gal,m);
    float turn=(1.-reveal)*4.+sin(m*3.14159)*(1.+seed*2.);
    p.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xz;
    p.xz*=1.+(1.-reveal)*2.;
    p.y-=1.-reveal;
    tint*=reveal;
    #ifdef FLOOR
      tint*=1.-m;
    #endif
    size*=1.-.25*m;
  #endif
  vec4 mv=modelViewMatrix*vec4(p,1.);
  #ifdef PINE
    float depth=length(cameraPosition)+mv.z;
    tint*=mix(.4+smoothstep(-.5,.45,depth)*.72,1.,morph);
  #endif
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(size*scalePx*16./max(1.,-mv.z),1.,128.);
}`;
const fragmentShader = `
uniform sampler2D lightMapTex;
varying vec3 tint;
varying float flare;
void main(){
  vec2 q=abs(gl_PointCoord*2.-1.);
  float g=texture2D(lightMapTex,gl_PointCoord).r;
  if(flare>.5){
    float rays=pow(max(0.,1.-max(q.x,q.y)),3.)*exp(-min(q.x,q.y)*40.);
    g=g*g*g+1.4*rays;
  }
  gl_FragColor=vec4(tint*g,1.);
}`;
function cloud(kind, build) {
  const positions = [],
    styles = [],
    galaxy = [];
  build((x, y, z, size, tone, power) => {
    positions.push(x, y, z);
    styles.push(size, tone, power, rand());
    const radius = rand() ** 0.8 * 3.75;
    galaxy.push(
      radius,
      radius * 1.65 + (Math.floor(rand() * 4) * tau) / 4 + scatter() * 0.48,
      scatter() * 0.43,
    );
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('style', new T.Float32BufferAttribute(styles, 4));
  geometry.setAttribute('spiral', new T.Float32BufferAttribute(galaxy, 3));
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      ...additive,
      uniforms,
      vertexShader,
      fragmentShader,
      defines: { [kind]: 1 },
    }),
  );
  points.frustumCulled = false;
  scene.add(points);
  return points;
}

// Curved branch sprays. Each tier droops at its tips and has a darker core.
cloud('PINE', (point) => {
  for (let k = 0; k < 12; k++) {
    const t = (k + 1) / 12,
      extent = 2.27 * t ** 0.86;
    for (let j = 0; j < 32 + 45 * t; j++) {
      const azimuth = rand() * tau,
        length = extent * (0.72 + 0.32 * rand());
      const level = 2.88 - 5.64 * t + scatter() * 0.23;
      for (let i = 0; i < 52; i++) {
        const f = rand() ** 0.62,
          a = azimuth + 0.32 * f + scatter() * 0.19;
        const r = f * length;
        const y = level + 0.47 * (1 - f * f) + scatter() * 0.18;
        const tone = rand() < 0.22 ? 3 : rand() < 0.24 ? 1 : 0;
        point(
          Math.cos(a) * r,
          y,
          Math.sin(a) * r,
          2.5 + rand() ** 2 * 6,
          tone,
          (0.2 + rand() ** 3) * (0.35 + f * f) * 1.42,
        );
      }
    }
  }
  for (let i = 0; i < 420; i++) {
    const t = rand() ** 0.6,
      a = rand() * tau,
      r = 2.28 * t ** 0.86 * (0.67 + 0.37 * rand());
    point(
      r * Math.cos(a),
      2.9 - 5.55 * t,
      r * Math.sin(a),
      i % 9 === 0 ? 24 + rand() * 24 : 6 + rand() * 10,
      i % 5 === 0 ? 2 : i % 3 === 1 ? 1 : 0,
      1.1 + rand() * 2.6,
    );
  }
  // Fine strands and scattered gold dust wrap the perimeter.
  for (let i = 0; i < 10500; i++) {
    const t = rand() ** 0.72,
      a = t * tau * 5.15 + 0.5;
    const fuzz = i % 3 === 0 ? 0.15 : 0.014;
    const r = 2.47 * t ** 0.92 + 0.035 + scatter() * fuzz;
    const y = 2.9 - 5.69 * t + scatter() * fuzz + 0.036 * Math.sin(a * 2 + (i % 3) * 2.1);
    point(
      r * Math.cos(a),
      y,
      r * Math.sin(a),
      2 + rand() * 3,
      2,
      (0.64 + rand() * 1.12) * Math.min(1, (1 - t) * 30),
    );
  }
});
cloud('FLOOR', (point) => {
  for (let i = 0; i < 14500; i++) {
    const a = rand() * tau;
    const r =
      i < 5000 ? 2.55 + scatter() * 0.038 : i < 6600 ? 2.78 + scatter() * 0.012 : rand() ** 1.8 * 10;
    point(
      r * Math.cos(a),
      -3.04 + scatter() * 0.022,
      r * Math.sin(a),
      1 + rand() * 4,
      i % 4 === 0 ? 1 : 0,
      i < 5000 ? 0.52 : i < 6600 ? 0.15 : (rand() * 0.45) / (1 + r * 0.38),
    );
  }
});
cloud('SNOW', (point) => {
  for (let i = 0; i < 2200; i++)
    point(
      rand() * 44 - 22,
      rand() * 20 - 10,
      rand() * 30 - 15,
      2 + rand() ** 3 * 9,
      0,
      0.12 + rand() * 0.89,
    );
});

// Folded gold star, lit from above. Its yaw follows the camera for a legible silhouette.
const facets = [];
function tip(i) {
  const r = i % 2 ? 0.185 : 0.43,
    a = (i * Math.PI) / 5;
  return [Math.sin(a) * r, Math.cos(a) * r, 0];
}
for (let i = 0; i < 10; i++) {
  facets.push(0, 0, 0.16, ...tip(i + 1), ...tip(i), 0, 0, -0.16, ...tip(i), ...tip(i + 1));
}
const starGeometry = new T.BufferGeometry();
starGeometry.setAttribute('position', new T.Float32BufferAttribute(facets, 3));
starGeometry.computeVertexNormals();
const star = new T.Mesh(
  starGeometry,
  new T.MeshStandardMaterial({
    color: 0xffde75,
    emissive: 0xff960f,
    emissiveIntensity: 0.83,
    roughness: 0.36,
  }),
);
star.position.y = 3.18;
const light = new T.DirectionalLight(0xfff6dd, 5);
light.position.set(-4, 7, 3);
scene.add(star, light);
const halo = new T.Sprite(new T.SpriteMaterial({ ...additive, opacity: 0.34 }));

// SpriteMaterial samples green for alpha, so use a white radial canvas.
const haloCanvas = document.createElement('canvas');
haloCanvas.width = haloCanvas.height = 128;
const context = haloCanvas.getContext('2d');
const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
gradient.addColorStop(0, 'white');
gradient.addColorStop(0.24, 'rgba(255,255,255,.32)');
gradient.addColorStop(0.5, 'rgba(255,255,255,.09)');
gradient.addColorStop(0.78, 'rgba(255,255,255,.014)');
gradient.addColorStop(1, 'rgba(255,255,255,0)');
context.fillStyle = gradient;
context.fillRect(0, 0, 128, 128);
halo.material.map = new T.CanvasTexture(haloCanvas);
halo.scale.setScalar(2.2);
star.add(halo);

let lowPower = false;
function resize() {
  const w = innerWidth,
    h = innerHeight,
    portrait = w <= h;
  const ratio = Math.min(devicePixelRatio, 2, Math.sqrt((lowPower ? 410000 : 2200000) / (w * h)));
  const top = portrait ? Math.max(0.37, ($('.greeting').offsetHeight + Math.max(72, h * 0.09)) / h) : 0;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(ratio);
  composer.setSize(w, h);
  const available = Math.max(0.23, 1 - top - 109 / h);
  const span = portrait
    ? Math.max(7.55 / available, (6.6 * h) / w)
    : Math.max(9.7, (6.2 * h) / w / 0.52);
  const crop = Math.min(1, w / h / 1.5);
  scene.background.repeat.x = crop;
  scene.background.offset.x = (1 - crop) * 0.5;
  camera.fov = (2 * Math.atan(span / 32) * 180) / Math.PI;
  camera.setViewOffset(
    w,
    h,
    portrait ? 0 : -0.216 * w,
    portrait ? (0.5 - top - available * 0.5) * h : 0.045 * h,
    w,
    h,
  );
  uniforms.scalePx.value = ratio * Math.max(0.53, h / span / 91);
  uniforms.fit.value = Math.min(1, ((span * w) / h) * (portrait ? 0.118 : 0.062));
}
const observer = new ResizeObserver(resize);
observer.observe($('.greeting'));
resize();
addEventListener('resize', resize);
const intro = gsap.timeline({ defaults: { ease: 'power2.out' } });
intro
  .from(camera.position, { z: 24, y: 4, duration: 2.3 }, 0)
  .to(uniforms.assembly, { value: 1, duration: 1.85, ease: 'power1.inOut' }, 0)
  .from('h1,.divider,#wish', { autoAlpha: 0, y: 12, duration: 0.9, stagger: 0.13 }, 0.12);
if (reduced) intro.progress(1);
controls.addEventListener('start', () => intro.progress(1));
const morph = gsap
  .timeline({ paused: true })
  .to(uniforms.morph, { value: 1, duration: 1.9, ease: 'power2.inOut' });
function transform() {
  const active = $('#morph').ariaPressed !== 'true';
  $('#morph').ariaPressed = String(active);
  $('#morph span').textContent = active ? 'Tree' : 'Nebula';
  if (reduced) morph.progress(+active);
  else active ? morph.play() : morph.reverse();
}
$('#morph').onclick = transform;
const hitArea = new T.Mesh(new T.ConeGeometry(2.55, 6.7, 32), new T.MeshBasicMaterial());
const ray = new T.Raycaster();
let start;
canvas.addEventListener('pointerdown', (e) => (start = e.isPrimary ? e : null));
canvas.addEventListener('pointerup', (e) => {
  if (!start || Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 6) return;
  ray.setFromCamera(
    new T.Vector2((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight),
    camera,
  );
  if (ray.intersectObject(hitArea).length || ray.intersectObject(star, false).length) transform();
});
const themes = gsap.utils.toArray('.themes button');
themes.forEach(
  (button, index) =>
    (button.onclick = () => {
      themes.forEach((b) => (b.ariaPressed = String(b === button)));
      const palette = palettes[index];
      const duration = reduced ? 0 : 0.95;
      colors.forEach((color, i) => {
        const { r, g, b } = new T.Color(palette[i]);
        gsap.to(color, { r, g, b, duration, overwrite: true });
      });
      gsap.to(document.documentElement, {
        '--accent': ['#ff86bf', '#65f6b0', '#7eeaff'][index],
        duration,
        overwrite: true,
      });
      for (const [target, hex] of [
        [star.material.emissive, index === 2 ? 0x59bdff : 0xff960f],
        [star.material.color, index === 2 ? 0xb9f5ff : 0xffde75],
      ]) {
        const { r, g, b } = new T.Color(hex);
        gsap.to(target, { r, g, b, duration, overwrite: true });
      }
    }),
);
$('#rotate').ariaPressed = String(controls.autoRotate);
$('#rotate').onclick = () =>
  ($('#rotate').ariaPressed = String((controls.autoRotate = !controls.autoRotate)));

// Retain the larger ornaments and sample every tier of the tree evenly.
// This is a one-time index upload on devices that cannot sustain full detail.
function reduceDetail() {
  scene.traverse((object) => {
    if (!object.isPoints) return;
    const { geometry } = object;
    const style = geometry.getAttribute('style');
    const indices = [];
    for (let i = 0; i < style.count; i++) {
      const size = style.getX(i);
      if (size >= 9 || i % 4 === 0) {
        indices.push(i);
        if (size < 9) style.setX(i, size * 1.75);
      }
    }
    style.needsUpdate = true;
    geometry.setIndex(indices);
  });
}

let slowFrames = 0;
let last = performance.now();
function renderFrame(now) {
  const elapsed = (now - last) / 1000;
  const dt = Math.min(0.08, elapsed);
  // Skip the bloom pyramid only when several frames miss even 10 fps.
  if (!lowPower && !document.hidden) {
    slowFrames = elapsed > 0.1 ? slowFrames + 1 : 0;
    if (slowFrames >= 4) {
      lowPower = true;
      bloom.enabled = false;
      reduceDetail();
      resize();
      intro.progress(1);
    }
  }
  last = now;
  if (document.hidden) return;
  controls.update(dt);
  if (!reduced) uniforms.time.value += dt;
  halo.material.color.copy(colors[2]);
  star.rotation.y = controls.getAzimuthalAngle() + 0.25 * Math.sin(uniforms.time.value);
  star.scale.setScalar(
    T.MathUtils.smoothstep(uniforms.assembly.value, 0.75, 1) * (1 - uniforms.morph.value),
  );
  renderer.info.reset();
  composer.render(dt);
  window.__ready = intro.progress() === 1;
}
renderer.setAnimationLoop(renderFrame);

// Some embedded views suspend frame callbacks after the first WebGL paint.
const introFallback = setTimeout(() => {
  if (!window.__ready && !document.hidden) {
    intro.progress(1);
    renderFrame(performance.now());
  }
}, 3500);

const form = $('form'),
  dialog = $('dialog'),
  wish = $('#wish');
const defaultMessage = wish.textContent;
function displayGreeting() {
  const params = new URLSearchParams(location.search);
  const name = params.get('to')?.slice(0, 30).trim();
  $('#recipient').textContent = name ? 'For ' + name : '';
  wish.textContent = params.get('msg')?.slice(0, 120).trim() || defaultMessage;
  form.elements.to.value = name || '';
  form.elements.msg.value = wish.textContent;
}
displayGreeting();
$('#edit').onclick = () => {
  displayGreeting();
  dialog.showModal();
};
$('#cancel').onclick = () => dialog.close();
form.onsubmit = (e) => {
  e.preventDefault();
  const url = new URL(location.href);
  for (const [field, text] of new FormData(form)) {
    const value = text.trim();
    if (value && value !== defaultMessage) url.searchParams.set(field, value);
    else url.searchParams.delete(field);
  }
  history.replaceState(null, '', url);
  displayGreeting();
  dialog.close();
};
$('#view').onclick = () => {
  const clean = document.body.classList.toggle('clean');
  $('#view').ariaPressed = String(clean);
  $('#view').title = $('#view').ariaLabel = clean ? 'Show controls' : 'Hide controls';
};
addEventListener('keydown', (e) => {
  if (dialog.open || e.repeat) return;
  if (e.key === 'Escape' && document.body.classList.contains('clean')) $('#view').click();
  if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey) $('#view').click();
});

// Silent Night. Schedule short, overlapping bell envelopes on the audio clock.
const tune = [
  [7, 1.5],
  [9, 0.5],
  [7, 1],
  [4, 3],
  [7, 1.5],
  [9, 0.5],
  [7, 1],
  [4, 3],
  [14, 2],
  [14, 1],
  [11, 3],
  [12, 2],
  [12, 1],
  [7, 3],
  [9, 2],
  [9, 1],
  [12, 1.5],
  [11, 0.5],
  [9, 1],
  [7, 1.5],
  [9, 0.5],
  [7, 1],
  [4, 3],
  [9, 2],
  [9, 1],
  [12, 1.5],
  [11, 0.5],
  [9, 1],
  [7, 1.5],
  [9, 0.5],
  [7, 1],
  [4, 3],
  [14, 2],
  [14, 1],
  [17, 1.5],
  [14, 0.5],
  [11, 1],
  [12, 3],
  [16, 3],
  [12, 1],
  [7, 1],
  [4, 1],
  [7, 1.5],
  [5, 0.5],
  [2, 1],
  [0, 6],
];
let audio,
  interval,
  nextNote,
  index = 0;
function schedule() {
  nextNote = Math.max(nextNote, audio.currentTime);
  while (nextNote < audio.currentTime + 0.35) {
    const [note, beats] = tune[index];
    for (const harmonic of [1, 2, 3]) {
      const osc = audio.createOscillator(),
        env = audio.createGain();
      osc.frequency.value = 261.63 * 2 ** (note / 12) * harmonic;
      env.gain.setValueAtTime(0, nextNote);
      env.gain.linearRampToValueAtTime(0.088 / harmonic ** 2, nextNote + 0.032);
      env.gain.exponentialRampToValueAtTime(0.00001, nextNote + 2.6 / harmonic);
      osc.connect(env).connect(audio.destination);
      osc.start(nextNote);
      osc.stop(nextNote + 2.7);
    }
    nextNote += beats * 0.49;
    index = (index + 1) % tune.length;
  }
}
const sound = $('#sound');
sound.onclick = async () => {
  const play = sound.ariaPressed === 'false';
  if (!audio) {
    audio = new AudioContext();
    nextNote = audio.currentTime;
  }
  sound.ariaPressed = String(play);
  sound.ariaLabel = sound.title = play ? 'Mute music' : 'Play music';
  if (play) {
    await audio.resume();
    schedule();
    interval = setInterval(schedule, 150);
  } else {
    clearInterval(interval);
    await audio.suspend();
  }
};
addEventListener('pagehide', (event) => {
  if (event.persisted) return;
  clearTimeout(introFallback);
  renderer.setAnimationLoop(null);
  intro.kill();
  morph.kill();
  gsap.killTweensOf([...colors, star.material.color, star.material.emissive, document.documentElement]);
  controls.dispose();
  observer.disconnect();
  removeEventListener('resize', resize);
  scene.traverse((obj) => {
    obj.geometry?.dispose();
    obj.material?.dispose();
  });
  hitArea.geometry.dispose();
  hitArea.material.dispose();
  scene.background.dispose();
  halo.material.map.dispose();
  glow.dispose();
  composer.passes.forEach((pass) => pass.dispose());
  composer.dispose();
  renderer.dispose();
  clearInterval(interval);
  audio?.close();
});
