import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { gsap, CSSPlugin } from 'gsap';

gsap.registerPlugin(CSSPlugin);
const $ = (selector) => document.querySelector(selector);
const canvas = $('#sky');
const context = canvas.getContext('webgl2', { powerPreference: 'high-performance', alpha: false });
if (!context) window.showStill();
else boot(context);

function boot(context) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let slowFrames = 0;
  let lowPower = false;
  const minimizeMotion = () => reduced.matches || lowPower;
  const life = new AbortController();
  const listen = (el, event, fn) => el.addEventListener(event, fn, { signal: life.signal });
  const random = THREE.MathUtils.seededRandom;
  const tau = 2 * Math.PI;
  const scatter = () => random() + random() + random() - 1.5;
  const clock = new THREE.Timer();
  clock.connect(document);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
  camera.position.set(0, 0.45, 17);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, {
    enableDamping: true,
    dampingFactor: 0.07,
    enablePan: false,
    rotateSpeed: 0.6,
    minPolarAngle: 0.45,
    maxPolarAngle: Math.PI * 0.51,
    minDistance: 7,
    maxDistance: 30,
    autoRotate: !reduced.matches,
    autoRotateSpeed: 0.56,
    zoomSpeed: 0.8,
  });

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  let shaderFailed = false;
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    shaderFailed = true;
    console.error(
      gl.getProgramInfoLog(program),
      gl.getShaderInfoLog(vertex),
      gl.getShaderInfoLog(fragment),
    );
  };
  renderer.info.autoReset = false;
  const composer = new EffectComposer(renderer);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.36, 0.05, 0.52);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  window.__app = { renderer };

  const palettes = {
    neon: ['#00ffca', '#007aff', '#ff168e', '#ffb533', '#5dfaff', '#ff80cd'],
    classic: ['#00e171', '#008553', '#ffad18', '#ff481d', '#81ffc9', '#ffce76'],
    frost: ['#79ecff', '#1458ff', '#c6eeff', '#67abff', '#abfaff', '#83c4ff'],
  };
  const uniform = (value) => ({ value });
  const u = {
    time: uniform(0),
    pixels: uniform(1),
    dpr: uniform(1),
    assembly: uniform(0),
    morph: uniform(0),
    ground: uniform(1),
    tones: uniform(palettes.neon.slice(0, 4).map((hex) => new THREE.Color(hex))),
    galaxyScale: uniform(1),
    burstTime: uniform(2),
  };

  // Channels hold a round light, halo and four-point diffraction spikes.
  function glowTexture() {
    const n = 128,
      data = new Uint8Array(n * n * 4);
    for (let i = 0; i < n * n; i++) {
      const x = Math.abs((((i % n) + 0.5) * 2) / n - 1),
        y = Math.abs(((Math.floor(i / n) + 0.5) * 2) / n - 1);
      const r = Math.hypot(x, y);
      data[4 * i] = 255 * Math.exp(-6 * r * r);
      data[4 * i + 1] = 255 * Math.max(0, 1 - r) ** 3;
      data[4 * i + 2] = 255 * Math.exp(-45 * Math.min(x, y)) * Math.max(0, 1 - r) ** 2;
      data[4 * i + 3] = 255;
    }
    const map = new THREE.DataTexture(data, n, n);
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return map;
  }
  u.glow = uniform(glowTexture());

  function add(Type, geometry, material, parent = scene) {
    const object = new Type(geometry, material);
    parent.add(object);
    return object;
  }
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  function points(position, data, vertexShader, fragmentShader) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geo.setAttribute('info', new THREE.Float32BufferAttribute(data, 4));
    return add(
      THREE.Points,
      geo,
      new THREE.ShaderMaterial({
        uniforms: u,
        ...additive,
        vertexShader,
        fragmentShader,
      }),
    );
  }

  // Bake the cloud field only once. Its color changes with the active palette.
  const quadVertex = `
  varying vec2 vUv;
  void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }
`;
  const clouds = new THREE.WebGLRenderTarget(1024, 768, { depthBuffer: false });
  const sky = add(
    THREE.Mesh,
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthWrite: false,
      vertexShader: quadVertex,
      fragmentShader: `
    varying vec2 vUv;
    float hash(vec2 p) {
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 v){
      vec2 i=floor(v), f=fract(v);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x), f.y);
    }
    float clouds(vec2 p) {
      float n=0., a=.52;
      for(int i=0;i<8;i++){
        n+=a*noise(p);
        p=mat2(1.62,-1.24,1.24,1.62)*p+3.1;
        a*=.52;
      }
      return n;
    }
    void main(){
      vec2 p=vUv*vec2(5.,3.);
      float warp=clouds(p+5.9);
      float cloud=clouds(p*1.7+warp*2.);
      float dust=clouds(p*5.+cloud*3.);
      gl_FragColor=vec4(cloud,dust,warp,1.);
    }
  `,
    }),
  );
  sky.frustumCulled = false;
  renderer.setRenderTarget(clouds);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  sky.material.dispose();
  u.clouds = uniform(clouds.texture);
  sky.material = new THREE.ShaderMaterial({
    uniforms: u,
    depthWrite: false,
    vertexShader: quadVertex,
    fragmentShader: `
    uniform sampler2D clouds;
    uniform vec3 tones[4];
    varying vec2 vUv;
    void main() {
      vec3 n=texture(clouds,vUv).rgb;
      vec2 q=vUv-.5;
      float ridge=q.y-.42*q.x+.095 + .36*(n.b-.5);
      float gas=exp(-abs(6.*ridge))*pow(max(.01,n.r+.36*n.g-.32),3.);
      vec3 mist=mix(tones[1],tones[2],smoothstep(-.2,.32,q.x+n.r*.4-.2)*.65);
      vec3 col=vec3(.0011,.0023,.010)+vec3(.001,.006,.022)*exp(-6.*dot(q,q));
      col+=mist*(.46*gas+.009*n.r*n.r);
      col+=.012*tones[1]*exp(-12.*abs(q.y+.22))*n.g;
      gl_FragColor=vec4(col,1.);
    }
  `,
  });

  // A distant star shell and nearer snow share one draw call.
  {
    const pos = [],
      data = [];
    for (let i = 0; i < 32000; i++) {
      const angle = random() * tau,
        snow = i < 2300;
      const r = snow ? Math.sqrt(random()) * 24 : 60;
      pos.push(r * Math.sin(angle), (random() - 0.5) * (snow ? 23 : 70), r * Math.cos(angle));
      const t = random();
      data.push(random() * tau, snow ? 0.22 + random() * 0.4 : 0, t, random());
    }
    const stars = points(
      pos,
      data,
      `
    uniform float time, dpr;
    attribute vec4 info;
    varying vec3 tint;
    varying float flare;
    void main(){
      vec3 p=position;
      if(info.y>0.){
        p.y=mod(p.y+11.5-time*info.y,23.)-11.5;
        p.x+=.35*sin(time*.6+info.x);
      }
      vec4 v=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*v;
      float t=info.z;
      flare=step(.981,t);
      float size=1.+2.6*t*t+flare*(8.+17.*info.w);
      float light=.04+.52*pow(t,6.);
      if(info.y>0.){
        size=clamp((15.+t*75.)/max(1.,-v.z),1.5,28.);
        light*=smoothstep(1.,9.,-v.z)*.84;
        flare=0.;
      }
      gl_PointSize=size*dpr;
      tint=mix(vec3(.31,.58,1.),vec3(1.,.8,.58),info.w*info.w)
         * light * (.67+.33*sin(info.x+time*(.6+info.w)));
    }
  `,
      `
    varying vec3 tint;
    varying float flare;
    uniform sampler2D glow;
    void main(){
      vec3 g=texture(glow,gl_PointCoord).rgb;
      gl_FragColor=vec4(tint*mix(g.r, g.g*.27+g.b*2.7+pow(g.r,16.),flare),1.);
    }
  `,
    );
    stars.frustumCulled = false;
  }

  // The same points become a four-armed galaxy. Each seed fixes a particle's
  // destination, size, phase and role, so reversal never needs new buffers.
  function makeTree() {
    const pos = [],
      data = [],
      galaxy = [];
    function light(angle, radius, y, kind, size, color, intensity) {
      pos.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      data.push(kind, size, color, intensity);
      const r = 3.95 * Math.pow(random(), 0.87);
      const a = (tau / 4) * Math.floor(random() * 4) + r * 1.64 + scatter() * (kind === 1 ? 0.1 : 0.39);
      galaxy.push(r, a, scatter() * (0.145 + r * 0.108), random());
    }
    // Curved sprays form overlapping tiers, with looser glitter around the tips.
    for (let l = 0; l < 9; l++) {
      const height = (l + 1) / 9,
        branches = 18 + l * 6;
      for (let b = 0; b < branches; b++) {
        const base = (tau * (b + random() * 0.65)) / branches + l * 2.4;
        const length = (0.12 + height * 2.05) * (0.83 + 0.21 * random());
        const y = 2.51 - height * 5.1 + scatter() * 0.15;
        for (let k = 0; k < 152; k++) {
          const s = random() ** 0.64,
            spread = (k % 6 === 0 ? 0.21 : 0.084) * (0.36 + height);
          const radius = length * s + spread * scatter();
          const angle = base + 0.38 * (1 - s) + scatter() * spread;
          const drop = (1 - s) ** 1.5 * (0.94 + height * 0.4) - 0.11 * Math.sin(s * Math.PI);
          const size = 0.018 + 0.055 * random() ** 2;
          light(
            angle,
            radius,
            Math.min(2.5, y + drop + spread * scatter()),
            0,
            size,
            random() * 0.92,
            0.33 + random() ** 3 * 1.36,
          );
        }
        if (random() < 0.47) {
          const pick = random(),
            hue = pick < 0.45 ? 3 : pick < 0.74 ? 2 : pick < 0.88 ? 0 : 4;
          light(
            base,
            length * (0.8 + 0.32 * random()),
            y + scatter() * 0.48,
            2,
            0.24 + 0.28 * random(),
            hue,
            0.56 + random() * 0.94,
          );
        }
      }
    }
    // Several fine, weaving filaments and a wake of dispersed pink light.
    for (let i = 0; i < 23600; i++) {
      const t = Math.sqrt(random()),
        strand = i % 10,
        dust = strand > 4;
      const a = tau * (5.3 * t - 0.23 * t * t) + 0.5;
      const wave = Math.sin(a * 1.42 + strand * 0.78);
      const spread = (0.25 + 0.75 * t) * (dust ? scatter() * 0.23 : wave * 0.068 + scatter() * 0.016);
      const r = 0.065 + 2.45 * t + spread;
      const y = 2.56 - 5.31 * t + spread + 0.07 * Math.sin(2 * a + 0.5) * t;
      light(
        a,
        r,
        y,
        1,
        dust ? 0.018 + random() ** 3 * 0.06 : 0.046,
        strand === 4 ? 4 : 2,
        dust ? 0.3 + random() * 2 : 0.72,
      );
    }
    for (let i = 0; i < 2900; i++) {
      const t = Math.sqrt(random());
      light(
        random() * tau,
        (2.18 * t + 0.08) * (0.85 + 0.75 * random() ** 2),
        2.54 - 5.24 * t + scatter() * 0.42,
        i % 24 ? 0 : 2,
        i % 24 ? 0.018 + 0.04 * random() : 0.24,
        Math.floor(random() * 5),
        0.14 + random() ** 3 * 1.2,
      );
    }
    const tree = points(
      pos,
      data,
      `
    attribute vec4 info, orbit;
    uniform float time, pixels, assembly, morph, galaxyScale;
    uniform vec3 tones[4];
    varying vec3 tint;
    varying float ornament, power;
    mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    void main(){
      float seed=orbit.w, kind=info.x;
      float phase=seed*61.3;
      float rise=clamp((position.y+2.8)/5.5,0.,1.);
      float open=smoothstep(0.,.54,assembly-.34*rise-.12*seed);
      vec3 p=position;
      p.xz=spin((1.-open)*3.1)*p.xz*(1.+(1.-open)*(seed*3.+1.));
      p.y-=(1.-open)*(1.+rise*4.);
      if(morph>0.){
        float a=orbit.y-atan(cameraPosition.x,cameraPosition.z)-time*.27;
        vec3 g=vec3(cos(a)*orbit.x, orbit.z, sin(a)*orbit.x);
        // Keep the disk inclined toward the observer even after a long drag.
        g.yz=spin(-.99+.28*cameraPosition.y/length(cameraPosition))*g.yz;
        g.xy=spin(.33)*g.xy;
        g=transpose(mat3(viewMatrix))*g;
        p=mix(p,g*galaxyScale,morph);
        p.xz=spin(2.2*sin(morph*3.14159)*(1.+seed*.18))*p.xz;
      }
      vec4 v=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*v;
      float front=smoothstep(-.45,.45,dot(position.xz,normalize(cameraPosition.xz)));
      float flicker=.68+.32*sin(phase+time*(1.5+seed*2.5));
      float strength=info.w*open;
      ornament=step(1.5,kind);
      vec3 color=tones[0];
      if(info.z<=1.) color=mix(tones[0],tones[1],pow(info.z,2.));
      else if(info.z==2.) color=tones[2];
      else if(info.z==3.) color=tones[3];
      else color=vec3(1.,.79,.68);
      if(kind==1.){
        strength*=mix(.035,1.,front)*(1.-smoothstep(2.51,2.8,-position.y));
        if(info.z==4.) strength*=.23;
      }else{
        strength*=mix(.29,1.,front)*flicker;
      }
      float size=info.y;
      if(ornament>.5) size*=.72+.38*flicker;
      float arm=.5+.5*sin(orbit.y-orbit.x*1.64+1.);
      vec3 cosmic=mix(mix(tones[1],tones[0],arm),tones[2],smoothstep(.12,.92,seed+.18*(arm-.5)));
      tint=mix(color*strength,cosmic*(.085+flicker*.36)*open,morph);
      power=flicker;
      gl_PointSize=max(1.,size*pixels/(-v.z)*mix(1.,.83,morph));
    }
  `,
      `
    varying vec3 tint;
    varying float ornament, power;
    uniform sampler2D glow;
    void main(){
      vec3 g=texture(glow,gl_PointCoord).rgb;
      vec3 col=tint*g.r;
      if(ornament>.5){
        float hot=pow(g.r,8.);
        col=tint*(hot*1.7+g.g*.19+g.b*power*.92)+vec3(hot*hot*.53*length(tint));
      }
      gl_FragColor=vec4(col,1.);
    }
  `,
    );
    tree.geometry.setAttribute('orbit', new THREE.Float32BufferAttribute(galaxy, 4));
    tree.frustumCulled = false;
  }
  makeTree();

  const topper = new THREE.Group();
  topper.position.y = 2.81;
  scene.add(topper);
  function makeStar() {
    const vertices = [];
    function tip(i) {
      const r = i % 2 ? 0.177 : 0.41,
        a = (i * tau) / 10;
      return [r * Math.sin(a), r * Math.cos(a), 0];
    }
    for (let i = 0; i < 10; i++) {
      vertices.push(0, 0, 0.145, ...tip(i + 1), ...tip(i), 0, 0, -0.145, ...tip(i), ...tip(i + 1));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    const star = add(
      THREE.Mesh,
      geo,
      new THREE.MeshPhongMaterial({
        color: 0xffb22b,
        specular: 0xffd386,
        shininess: 12,
        emissive: 0xff8609,
        emissiveIntensity: 0.55,
      }),
      topper,
    );
    const light = new THREE.DirectionalLight(0xfff6c3, 2.6);
    light.position.set(-4, 6, 3);
    camera.add(light);
    scene.add(camera);
    add(
      THREE.Mesh,
      new THREE.PlaneGeometry(3.6, 3.6),
      new THREE.ShaderMaterial({
        ...additive,
        uniforms: u,
        depthTest: false,
        vertexShader: `
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
        fragmentShader: `
      uniform sampler2D glow;
      uniform float time;
      varying vec2 vUv;
      void main(){
        vec3 g=texture(glow,vUv).rgb;
        float rays=g.b*(.42+.15*sin(time*2.));
        gl_FragColor=vec4(vec3(1.,.51,.105)*(.37*pow(g.g,2.)+rays),1.);
      }
    `,
      }),
      topper,
    );
    return star;
  }
  const star = makeStar();

  const pool = add(
    THREE.Mesh,
    new THREE.PlaneGeometry(28, 28),
    new THREE.ShaderMaterial({
      ...additive,
      uniforms: u,
      vertexShader: `
    varying vec2 xz;
    void main(){xz=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
      fragmentShader: `
    varying vec2 xz;
    uniform float time, ground, assembly;
    uniform vec3 tones[4];
    uniform sampler2D clouds;
    float line(float d,float width){
      float fw=fwidth(d);
      return (1.-smoothstep(0.,width+fw,abs(d)))*width/(width+fw);
    }
    void main(){
      float r=length(xz), a=atan(xz.y,xz.x);
      vec2 view=normalize(cameraPosition.xz);
      float x=dot(xz,view.yx), z=dot(xz,vec2(view.x,-view.y));
      float n=texture(clouds,vec2(x*.05+.5,z*.7+.5)+.01*sin(time)).r;
      float flow=.5+.5*sin(2.*a-time*.65);
      vec3 c=mix(tones[0],tones[2],flow);
      float halo=exp(-abs(r-2.73)*6.);
      float edge=line(r-2.73,.017)+.38*line(r-2.88,.009)+.28*line(r-2.56,.01);
      vec3 col=c*(edge*1.76+halo*.12);
      float mirror=exp(-abs(x)*.92-abs(z)*.41);
      col+=mix(tones[0],tones[2],smoothstep(.1,.86,n)) * mirror*n*n*.67;
      col+=tones[1]*exp(-.4*r)*.085;
      gl_FragColor=vec4(col*ground*assembly,1.);
    }
  `,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -2.96;

  {
    const pos = [],
      data = [];
    for (let i = 0; i < 11500; i++) {
      const r = i < 2300 ? 2.73 + scatter() * 0.22 : 2 + random() ** 1.6 * 10;
      const a = random() * tau;
      pos.push(r * Math.sin(a), -2.95 + random() ** 6 * 0.23, r * Math.cos(a));
      data.push(
        0.012 + 0.058 * random() ** 3,
        random(),
        random() * tau,
        Math.exp(-0.4 * Math.abs(r - 2.75)),
      );
    }
    points(
      pos,
      data,
      `
    uniform float pixels, ground, time, assembly;
    uniform vec3 tones[4];
    attribute vec4 info;
    varying vec3 tint;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=max(1.,info.x*pixels/-p.z);
      vec3 c=info.y<.4?tones[0]:(info.y<.7?tones[2]:vec3(.72,.82,1.));
      tint=c*(.39+.31*sin(time*1.7+info.z))*info.w*ground*assembly;
    }
  `,
      `
    varying vec3 tint;
    uniform sampler2D glow;
    void main(){ gl_FragColor=vec4(tint*texture(glow,gl_PointCoord).r,1.); }
  `,
    );
  }

  const header = $('header'),
    bottom = $('.bottom');
  let resizePending = true;
  function resize() {
    const w = innerWidth,
      h = innerHeight;
    const top = header.getBoundingClientRect().bottom;
    const end = bottom.getBoundingClientRect().top;
    const scale = Math.min(w / 6.85, Math.max(h * 0.23, end - top - h * 0.06) / 6.9);
    const center = (top + end) * 0.5 - 0.19 * scale;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / (34 * scale)));
    camera.setViewOffset(w, h, 0, h * 0.5 - center, w, h);
    u.galaxyScale.value = Math.min(1, w / (scale * 9));
    const dpr = Math.min(devicePixelRatio, 1.75, Math.sqrt(1500000 / (w * h)));
    u.dpr.value = dpr;
    u.pixels.value = 17 * scale * dpr;
    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    resizePending = false;
  }
  const observer = new ResizeObserver(() => (resizePending = true));
  for (const element of [canvas, header, bottom]) observer.observe(element);
  listen(window, 'resize', () => (resizePending = true));
  const reveal = { star: 0 };
  controls.enabled = false;
  const intro = gsap.timeline({
    paused: true,
    defaults: { ease: 'power2.out' },
    onComplete() {
      controls.enabled = true;
      document.documentElement.classList.add('m-enter-done');
    },
  });
  intro
    .fromTo(camera.position, { x: 6, y: 2.9, z: 24 }, { x: 0, y: 0.45, z: 17, duration: 2.35 }, 0)
    .to(u.assembly, { value: 1, duration: 2, ease: 'sine.inOut' }, 0)
    .to(reveal, { star: 1, duration: 0.64, ease: 'back.out(1.6)' }, 1.45)
    .from('h1, header p:not([hidden])', { opacity: 0, y: 10, duration: 0.8, stagger: 0.12 }, 0.22);
  const morph = gsap
    .timeline({ paused: true, defaults: { ease: 'power2.inOut' } })
    .to(u.ground, { value: 0, duration: 0.8 }, 0)
    .to(u.morph, { value: 1, duration: 2.2 }, 0);

  let firstFrame = false,
    dirty = true;
  listen(controls, 'change', () => (dirty = true));
  listen(canvas, 'webglcontextrestored', () => location.reload());
  function animate() {
    if (document.hidden) return;
    clock.update();
    const elapsed = clock.getDelta();
    const dt = Math.min(elapsed, 0.08);
    // On very slow renderers, show the assembled greeting and render on demand.
    // A single shader compilation stall shouldn't switch off the animation.
    if (!minimizeMotion()) {
      slowFrames = elapsed > 0.2 ? slowFrames + 1 : 0;
      if (slowFrames >= 3) {
        lowPower = true;
        controls.enableDamping = false;
        settle();
      }
    }
    if (resizePending) {
      resize();
      dirty = true;
    }
    if (controls.enabled) controls.update(dt);
    else camera.lookAt(controls.target);
    if (!minimizeMotion() || controls.autoRotate) u.time.value += dt;
    else if (!dirty && !burst.visible) return;
    dirty = false;
    topper.quaternion.copy(camera.quaternion);
    topper.scale.setScalar(reveal.star * u.ground.value);
    topper.visible = topper.scale.x > 0.001;
    star.rotation.y = 0.31 * Math.sin(u.time.value * 0.9);
    renderer.info.reset();
    composer.render(dt);
    if (shaderFailed) {
      renderer.setAnimationLoop(null);
      intro.kill();
      window.showStill();
      return;
    }
    if (!firstFrame) {
      document.documentElement.classList.add('live');
      $('#preview').hidden = true;
      firstFrame = true;
    }
    if (controls.enabled) window.__ready = true;
  }
  function start() {
    if (reduced.matches) intro.progress(1);
    else intro.play();
    renderer.setAnimationLoop(animate);
  }

  function toggle(button, active, label) {
    button.setAttribute('aria-pressed', active);
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  const rotate = $('#rotate'),
    transform = $('#morph');
  function spin(active) {
    controls.autoRotate = active;
    toggle(rotate, active, active ? 'Pause auto-rotation' : 'Start auto-rotation');
  }
  spin(controls.autoRotate);
  listen(rotate, 'click', () => spin(!controls.autoRotate));
  let nebula = false;
  listen(transform, 'click', () => {
    dirty = true;
    nebula = !nebula;
    transform.setAttribute('aria-pressed', nebula);
    $('.hint').lastChild.nodeValue = nebula ? ' Tap for tree' : ' Tap for sparkles';
    transform.title = nebula ? 'Return to tree' : 'Transform into a nebula';
    transform.querySelector('span').textContent = nebula ? 'Tree' : 'Nebula';
    if (minimizeMotion()) morph.progress(Number(nebula)).pause();
    else if (nebula) morph.play();
    else morph.reverse();
  });
  function settle() {
    dirty = true;
    intro.progress(1);
    morph.progress(Number(nebula)).pause();
    spin(false);
  }
  listen(reduced, 'change', () => {
    if (reduced.matches) settle();
  });
  const themes = gsap.utils.toArray('[data-theme]');
  function setTheme(button) {
    dirty = true;
    const palette = palettes[button.dataset.theme];
    const duration = minimizeMotion() ? 0 : 1.15;
    u.tones.value.forEach((tone, i) => {
      const { r, g, b } = new THREE.Color(palette[i]);
      gsap.to(tone, { r, g, b, duration, ease: 'sine.inOut', overwrite: true });
    });
    gsap.to(document.documentElement, {
      '--cool': palette[4],
      '--accent': palette[5],
      duration,
      overwrite: true,
    });
    for (const option of themes) option.setAttribute('aria-pressed', option === button);
  }
  for (const button of themes) listen(button, 'click', () => setTheme(button));

  function cleanView(on) {
    document.body.classList.toggle('clean', on);
    toggle($('#clean'), on, on ? 'Show controls' : 'Hide controls');
    for (const node of document.querySelectorAll('.hideable')) node.inert = on;
  }
  listen($('#clean'), 'click', () => cleanView(!document.body.classList.contains('clean')));
  listen(document, 'keydown', (e) => {
    if (e.key === 'Escape' && !dialog.open) cleanView(false);
  });

  const dialog = $('dialog'),
    form = $('form'),
    recipient = $('#recipient'),
    message = $('#message');
  const defaultWish = message.textContent;
  const closeMs = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--modal-close-dur'),
  );
  function showWish(url) {
    const to = (url.searchParams.get('to') || '').trim().slice(0, 36).toWellFormed();
    const msg = (url.searchParams.get('msg') || '').trim().slice(0, 140).toWellFormed();
    recipient.textContent = to ? 'For ' + to : '';
    recipient.hidden = !to;
    message.textContent = msg || defaultWish;
    message.classList.toggle('long', msg.length > 56);
    form.elements.to.value = to;
    form.elements.msg.value = msg;
  }
  function greetingURL() {
    const url = new URL(location.href);
    for (const key of ['to', 'msg']) {
      const value = form.elements[key].value.trim();
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    return url;
  }
  showWish(new URL(location.href));
  function resetCopy() {
    $('output').textContent = '';
    $('#link').hidden = true;
  }
  listen(form, 'input', resetCopy);
  listen($('#edit'), 'click', () => {
    showWish(new URL(location.href));
    resetCopy();
    dialog.showModal();
    requestAnimationFrame(() => dialog.classList.add('is-open'));
  });
  function closeDialog() {
    if (dialog.classList.contains('is-closing')) return;
    dialog.classList.remove('is-open');
    dialog.classList.add('is-closing');
    setTimeout(
      () => {
        dialog.close();
        dialog.classList.remove('is-closing');
      },
      reduced.matches ? 0 : closeMs,
    );
  }
  listen(dialog, 'cancel', (e) => {
    e.preventDefault();
    closeDialog();
  });
  listen(dialog, 'click', (e) => {
    if (e.target === dialog) closeDialog();
  });
  listen($('#close'), 'click', closeDialog);
  listen(form, 'submit', (e) => {
    e.preventDefault();
    const url = greetingURL();
    history.replaceState(null, '', url);
    showWish(url);
    closeDialog();
  });
  listen($('#copy'), 'click', async () => {
    const link = greetingURL().href;
    try {
      await navigator.clipboard.writeText(link);
      $('output').textContent = 'Greeting link copied';
    } catch {
      const field = $('#link');
      field.value = link;
      field.hidden = false;
      field.select();
      $('output').textContent = 'Select and copy your link';
    }
  });
  if (matchMedia('(pointer:coarse)').matches) $('.hint span').textContent = 'Pinch';

  // Pick a low-poly surface instead of reading displaced particle data back from the GPU.
  const proxy = add(
    THREE.Mesh,
    new THREE.CylinderGeometry(0.16, 2.42, 5.48, 20),
    new THREE.MeshBasicMaterial(),
  );
  proxy.position.y = -0.095;
  proxy.visible = false;
  const raycaster = new THREE.Raycaster(),
    pointer = new THREE.Vector2();
  const pickables = [proxy, star];
  const burst = (() => {
    const pos = [],
      data = [];
    for (let i = 0; i < 320; i++) {
      const a = tau * random(),
        z = 2 * random() - 1,
        r = Math.sqrt(1 - z * z);
      pos.push(r * Math.cos(a), r * Math.sin(a), z);
      data.push(0.4 + random() * 1.7, 0.55 + random() * 0.58, random(), random());
    }
    const sparkles = points(
      pos,
      data,
      `
    attribute vec4 info;
    uniform float burstTime,pixels;
    uniform vec3 tones[4];
    varying vec3 tint;
    void main(){
      float age=clamp(burstTime/info.y,0.,1.);
      vec3 p=position*info.x*(1.-exp(-3.*age));
      p.y+=age*(.57-1.18*age);
      vec4 v=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*v;
      gl_PointSize=max(1.,(.08+info.w*.2)*pixels/-v.z*(1.-age));
      tint=(info.z<.4?tones[3]:(info.z<.74?tones[2]:tones[0]))*3.*(1.-age);
    }
  `,
      `
    uniform sampler2D glow;
    varying vec3 tint;
    void main(){
      vec3 g=texture(glow,gl_PointCoord).rgb;
      gl_FragColor=vec4(tint*(pow(g.r,4.)+g.b),1.);
    }
  `,
    );
    sparkles.frustumCulled = false;
    sparkles.visible = false;
    return sparkles;
  })();
  let down = null;
  listen(canvas, 'pointerdown', (e) => {
    down = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
  });
  listen(canvas, 'pointercancel', () => (down = null));
  listen(canvas, 'pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    down = null;
    const box = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - (2 * (e.clientY - box.top)) / box.height);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    if (nebula) {
      transform.click();
      return;
    }
    if (!hit) return;
    burst.position.copy(hit.point);
    burst.visible = true;
    gsap.fromTo(
      u.burstTime,
      { value: minimizeMotion() ? 0.25 : 0 },
      {
        value: 1.14,
        duration: minimizeMotion() ? 0.28 : 1.2,
        overwrite: true,
        ease: 'none',
        onComplete: () => {
          burst.visible = false;
          dirty = true;
        },
      },
    );
  });

  // A music-box arrangement of Silent Night. Schedule against audio time so
  // uneven frame intervals don't affect the rhythm.
  const music = $('#music');
  const score = [
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [74, 2],
    [74, 1],
    [71, 3],
    [72, 2],
    [72, 1],
    [67, 3],
    [69, 2],
    [69, 1],
    [72, 1.5],
    [71, 0.5],
    [69, 1],
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [69, 2],
    [69, 1],
    [72, 1.5],
    [71, 0.5],
    [69, 1],
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [74, 2],
    [74, 1],
    [77, 1.5],
    [74, 0.5],
    [71, 1],
    [72, 3],
    [76, 3],
    [72, 1],
    [67, 1],
    [64, 1],
    [67, 1.5],
    [65, 0.5],
    [62, 1],
    [60, 6],
  ];
  let audio,
    master,
    interval,
    cursor = 0,
    next = 0,
    playing = false;
  function chime(note, at, volume) {
    const frequency = 440 * 2 ** ((note - 69) / 12);
    for (const ratio of [1, 2.01, 3.97]) {
      const osc = audio.createOscillator(),
        env = audio.createGain();
      const end = at + 3.4 / Math.sqrt(ratio);
      osc.frequency.value = frequency * ratio;
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(volume / (ratio * ratio), at + 0.025);
      env.gain.exponentialRampToValueAtTime(0.00001, end);
      osc.connect(env).connect(master);
      osc.start(at);
      osc.stop(end + 0.01);
    }
  }
  function schedule() {
    next = Math.max(next, audio.currentTime + 0.02);
    while (next < audio.currentTime + 0.36) {
      const [pitch, beats] = score[cursor];
      chime(pitch, next, 0.066);
      if (beats >= 2) chime(pitch - 12, next + 0.035, 0.024);
      next += beats * 0.56;
      cursor = (cursor + 1) % score.length;
    }
  }
  async function playback() {
    clearInterval(interval);
    if (!audio) return;
    if (!playing || document.hidden) {
      await audio.suspend();
    } else {
      await audio.resume();
      if (!playing || document.hidden) return;
      schedule();
      interval = setInterval(schedule, 100);
    }
  }
  listen(music, 'click', async () => {
    try {
      if (!audio) {
        audio = new AudioContext();
        master = audio.createGain();
        master.connect(audio.destination);
      }
      playing = !playing;
      toggle(music, playing, playing ? 'Mute music' : 'Play music');
      await playback();
    } catch {
      playing = false;
      toggle(music, false, 'Music unavailable');
    }
  });
  listen(document, 'visibilitychange', playback);

  listen(window, 'pagehide', (event) => {
    if (event.persisted) return;
    life.abort();
    observer.disconnect();
    renderer.setAnimationLoop(null);
    intro.kill();
    morph.kill();
    gsap.killTweensOf([...u.tones.value, u.burstTime, document.documentElement]);
    clearInterval(interval);
    audio?.close();
    controls.dispose();
    clock.dispose();
    scene.traverse((obj) => {
      obj.geometry?.dispose();
      obj.material?.dispose();
      obj.dispose?.();
    });
    u.glow.value.dispose();
    clouds.dispose();
    for (const pass of composer.passes) pass.dispose();
    composer.dispose();
    renderer.dispose();
  });

  start();
}
