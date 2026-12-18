import * as T from './vendor/three.module.min.js'
import {vehicle} from './car.js'
import {desert} from './desert.js'
import {dt,step,road,slope,fresh,mph} from './drive.mjs'
const $=id=>document.getElementById(id)
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,powerPreference:'high-performance'})
const camera=new T.PerspectiveCamera(52,1,.08,1150),scene=new T.Scene()
const landscape=desert(scene),player=vehicle(0xff6912,true)
scene.add(player)
// A single screen-space pass darkens peripheral vision at speed.
const edge=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 transparent:true,depthWrite:false,depthTest:false,
 uniforms:{power:{value:0},impact:{value:0}},
 vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}',
 fragmentShader:`varying vec2 p;uniform float power,impact;
 void main(){float fade=smoothstep(.45,1.6,dot(p,p));
 gl_FragColor=vec4(mix(vec3(.05,.045,.08),vec3(.84,.19,.04),impact),fade*(power*.29+impact*.5));}`
}))
edge.frustumCulled=false;edge.renderOrder=100;scene.add(edge)
renderer.info.autoReset=false
let state=fresh(),paused=false,muted=false,last=0,acc=0,dirty=true
const traffic=state.traffic.map((_,i)=>{
 const car=vehicle([0x99b4cc,0x9e1918,0x324054,0xeeeeed][i%4])
 scene.add(car);return car
})
window.__app={renderer,get state(){return state}}
function resize(){
 camera.aspect=innerWidth/innerHeight
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,Math.sqrt(2300000/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight,false);dirty=true
}
resize();addEventListener('resize',resize)
let audio,volume,voices
function startSound(){
 if(muted||!window.AudioContext)return
 if(audio){if(audio.state==='suspended')audio.resume();return}
 audio=new AudioContext()
 volume=audio.createGain();volume.gain.value=0;volume.connect(audio.destination)
 const filter=audio.createBiquadFilter();filter.frequency.value=700;filter.connect(volume)
 voices=[1,2,3,4,4.02,8,15.8].map((n,i)=>{
  const osc=audio.createOscillator(),gain=audio.createGain()
  osc.type=i<3?'sawtooth':'sine';gain.gain.value=[.17,.27,.1,.32,.18,.12,.036][i]
  osc.connect(gain);gain.connect(i===6?volume:filter);osc.start()
  return {osc,n}
 })
}
function sound(gas){
 if(!audio)return
 const t=audio.currentTime
 volume.gain.setTargetAtTime(paused||muted?0:gas&&!state.shift?.28:.11,t,.03)
 for(const {osc,n} of voices)osc.frequency.setTargetAtTime(n*state.rpm/60,t,.028)
}
const keys=new Set(),pointers=new Map()
const codes={ArrowLeft:'a',ArrowRight:'d',ArrowUp:'w',ArrowDown:'s',KeyW:'w',KeyS:'s',KeyA:'a',KeyD:'d'}
const dialog=document.querySelector('dialog')
function clear(){
 keys.clear();pointers.clear();document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'))
}
function toggle(id,value,label){
 const b=$(id);b.classList.toggle('active',value);b.title=label;b.setAttribute('aria-label',label)
}
function pause(value){
 paused=value;clear();sound(false);last=0
 toggle('pause',value,value?'Resume':'Pause')
 if(value){
  dialog.showModal()
  if(!reduced.matches)gsap.fromTo(dialog,{opacity:0,scale:.96},{opacity:1,scale:1,duration:.2,overwrite:true})
 }else dialog.close()
}
function reset(){
 pause(false);state=fresh();dirty=true;acc=0;gsap.set('#hint',{autoAlpha:1,overwrite:true})
}
$('sound').onclick=()=>{muted=!muted;toggle('sound',muted,muted?'Unmute':'Mute');if(!muted)startSound();sound(false)}
$('pause').onclick=()=>pause(true)
$('reset').onclick=reset
$('resume').onclick=()=>pause(false)
dialog.oncancel=e=>{e.preventDefault();pause(false)}
addEventListener('blur',()=>{clear();if(state.t&&!paused)pause(true)})
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
 if(e.code==='KeyR')reset()
 if(e.code==='KeyM')$('sound').click()
 if(e.code==='Escape'){e.preventDefault();pause(!paused)}
 if(codes[e.code]&&!paused){e.preventDefault();keys.add(e.code);startSound()}
})
addEventListener('keyup',e=>keys.delete(e.code))
for(const b of document.querySelectorAll('[data-drive]')){
 b.onpointerdown=e=>{
  e.preventDefault();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,b.dataset.drive)
  b.classList.add('down');startSound()
 }
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{pointers.delete(e.pointerId);b.classList.remove('down')}
 b.oncontextmenu=e=>e.preventDefault()
}
function held(k){
 for(const key of keys)if(codes[key]===k)return true
 for(const p of pointers.values())if(p===k)return true
 return false
}
const tach=$('tach')
let ticks=''
for(let i=0;i<=40;i++){
 const a=-130+i*6.5,c=i>=33?'#ff542d':'white'
 ticks+='<g transform="rotate('+a+')"><path stroke="'+c+'" stroke-width="'+(i%5?1:2.5)+'" d="M0 -105V-'+(i%5?99:93)+'"/>'
 if(i%5===0)ticks+='<text y="5" transform="translate(0 -81) rotate('+(-a)+')" text-anchor="middle" fill="'+c+'" font-size="14">'+i/5+'</text>'
 ticks+='</g>'
}
tach.innerHTML=ticks+'<g transform="rotate(140)" fill="none" stroke-width="5"><circle r="111" stroke="#ffffff40" pathLength="360" stroke-dasharray="260 360"/><circle id="rev" r="111" stroke="#ff702c" pathLength="360" stroke-dasharray="260 360"/></g><path id="needle" d="M-3 -114H3L0 -86Z" fill="#ff692b"/>'
const angle=gsap.utils.mapRange(0,8000,0,260)
const hud=gsap.timeline({defaults:{ease:'power3.out',duration:reduced.matches?0:.45}})
hud.from('header,nav',{opacity:0,y:-8}).from('.stats,.dial,#hint',{opacity:0,y:8,stagger:reduced.matches?0:.05},0)
function write(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value}
function draw(s,brake){
 landscape(s.d)
 const x=road(s.d)+s.x,yaw=Math.atan(slope(s.d)),speed=s.v/96
 const motion=reduced.matches?0:1
 const portrait=camera.aspect<.9
 const shake=motion*(s.hit*.075+(Math.abs(s.x)>6.3?.016:0))*Math.sin(s.t*94)
 player.position.set(x,0,0)
 player.rotation.y=-yaw-Math.atan2(s.side,Math.max(25,s.v))
 player.children[0].rotation.set(motion*s.a*.00084,0,-s.side*.004)
 player.userData.stop.color.set(brake?0xff3434:0x680705)
 player.userData.lights.color.setScalar(brake?2:1)
 for(let i=0;i<traffic.length;i++){
  const car=traffic[i],p=s.traffic[i]
  car.visible=p.d-s.d<500
  car.position.set(road(p.d)+p.x,0,s.d-p.d);car.rotation.y=-Math.atan(slope(p.d))
 }
 camera.fov=(portrait?66:47)+motion*speed*13
 const z=portrait?Math.max(7,2.5+2.76/camera.aspect):7.3
 camera.position.set(x-z*Math.sin(yaw)-s.side*.065, (portrait?2.38:1.86)+shake,z*Math.cos(yaw))
 camera.rotation.set((portrait?-.157:-.084)-motion*speed*.035,-yaw,-s.side*.002*motion,'YXZ')
 camera.updateProjectionMatrix()
 edge.visible=!!motion&&(speed>0||s.hit>0)
 edge.material.uniforms.power.value=speed*speed
 edge.material.uniforms.impact.value=s.hit
 renderer.info.reset()
 renderer.render(scene,camera)
 write('speed',String(Math.round(s.v*mph)));write('gear',String(s.g+1))
 write('distance',(s.d/1609.344).toFixed(2))
 for(const id of ['sixty','quarter'])write(id,s.t?(s[id]||s.t).toFixed(2):'--.--')
 $('rev').setAttribute('stroke-dashoffset',260-angle(s.rpm))
 $('needle').setAttribute('transform','rotate('+(angle(s.rpm)-130)+')')
 write('warning',s.hit?'Impact':Math.abs(s.x)>6.3?'Off road':'')
}
renderer.setAnimationLoop(now=>{
 if(paused&&!dirty)return
 const gas=held('w'),brake=held('s'),turn=Number(held('d'))-Number(held('a'))
 if(!paused&&last)acc+=Math.min(.25,(now-last)/1000)
 last=now
 const start=!state.t
 while(acc>=dt){step(state,gas,brake,turn);acc-=dt}
 if(start&&state.t)gsap.to('#hint',{autoAlpha:0,duration:reduced.matches?0:.2,overwrite:true})
 if(dirty||state.t){draw(state,brake);dirty=false;window.__ready=true}
 sound(gas&&!brake)
})
