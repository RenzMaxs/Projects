import {makeFilm} from './film.js'
const query=new URLSearchParams(location.search)
const wide=query.get('format')==='wide',capture=query.has('capture')
const canvas=document.querySelector('canvas'),audio=document.querySelector('audio')
const play=document.querySelector('#play'),reduce=document.querySelector('#reduce')
const seek=document.querySelector('#seek'),counter=document.querySelector('#time')
const nav=document.querySelector('nav'),meta=document.querySelector('#meta')

// Format seconds for the scene list.
function stamp(t) {return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}

// Load all three local faces before drawing frame zero.
async function start(){
  const film=await (await fetch('/film')).json()
  if(wide){canvas.width=1920;canvas.height=1080;document.body.classList.add('wide')}
  for(const font of ['UI','Ink','Serif'])await document.fonts.load('500 42px '+font)
  const draw=makeFilm(canvas,film,wide,capture)
  draw(0)
  // Export canvas pixels only, with no preview controls.
  window.capture=function captureFrame(index) {
    draw(index/30);return canvas.toDataURL('image/jpeg',.94).split(',')[1]
  }
  window.__ready=true
  if(capture)return
  reduce.checked=matchMedia('(prefers-reduced-motion: reduce)').matches
  seek.max=film.seconds
  audio.src='/sound.wav'
  meta.textContent=(film.demo?'Demo  ·  ':'')+stamp(film.seconds)+'  ·  '+film.bpm.toFixed(1)+' BPM  ·  '+(wide?'16:9':'9:16')+'  ·  30 fps'
  let frame,previous=-1
  // Keep the controls and drawing on the audio clock, including after a seek.
  function update() {
    cancelAnimationFrame(frame)
    const t=audio.currentTime
    const index=draw(t,reduce.checked)
    seek.value=t;counter.value=stamp(t)
    play.dataset.state=audio.paused?'a':'b'
    play.ariaLabel=audio.paused?'Play':'Pause'
    if(index!==previous){
      nav.children[previous]?.removeAttribute('aria-current')
      nav.children[index].setAttribute('aria-current','true')
      previous=index
    }
    if(!audio.paused)frame=requestAnimationFrame(update)
  }
  for(const [i,s] of film.scenes.entries()) {
    const button=document.createElement('button')
    const number=document.createElement('span'),time=document.createElement('time')
    number.textContent=String(i+1).padStart(2,'0')
    time.textContent=stamp(s.start)
    button.append(number,s.setting,time)
    // Jump to the first complete frame of this scene.
    button.onclick=function jump(){audio.currentTime=s.start+.001;update()}
    nav.append(button)
  }
  // Explain how to recover if the local audio server has stopped.
  function playbackError(){
    meta.textContent='Audio unavailable. Restart the preview in your terminal, then reload this page.'
    play.disabled=seek.disabled=true
    for(const button of nav.children)button.disabled=true
  }
  audio.onerror=playbackError
  // Switch between playback and inspection.
  async function toggle(){
    try {if(audio.paused)await audio.play();else audio.pause()}
    catch(error){if(error.name!=='AbortError')playbackError()}
  }
  // Move the audio playhead with the slider.
  function scrub(){audio.currentTime=Number(seek.value);update()}
  play.onclick=toggle;seek.oninput=scrub;reduce.onchange=update
  audio.onplay=audio.onpause=audio.onseeked=audio.onloadedmetadata=update
  // Make space toggle playback without stealing keyboard events from buttons.
  document.onkeydown=function keyboard(e){
    if(e.code==='Space'&&e.target===document.body){e.preventDefault();toggle()}
  }
  if(query.has('scene'))nav.children[Number(query.get('scene'))-1]?.click()
  update()
}
try {await start()}catch(error){window.failure=meta.textContent=error.message;console.error(error)}
