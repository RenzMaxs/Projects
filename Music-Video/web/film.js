import {brushes,layer,clamp,out,ease,random as R} from './brush.js'
import {park,landscape,stars,plane} from './art.js'
import {apps,thumb} from './apps.js'

// Give each scene its own paused clock, camera movement and beat accents.
function choreograph(scene,film) {
  const length=scene.end-scene.start
  const section=film.sections[scene.index]
  const state={scene,section,film,progress:0,beat:0,heart:0,exit:0,typed:0}
  const tl=gsap.timeline({paused:true,defaults:{ease:'none'}})
  tl.addLabel(scene.id,0).to(state,{duration:length,progress:1},0)
  const duration=Math.min(length*.28,({match:1.35,swipe:.56,flash:.48,fold:1.05,lower:1.45,dissolve:2.1,fade:2.6})[scene.transition]??.4)
  tl.to(state,{duration,exit:1,ease:'power1.inOut'},length-duration)
  const beats=[]
  for (const b of section.beats) {
    const at=section.offset+b-scene.start
    if(at<-.015||at>=length-.02)continue
    beats.push(Math.max(0,at))
  }
  for (const [i,at] of beats.entries()) {
    const gap=(beats[i+1]??length)-at
    tl.fromTo(state,{beat:1},{beat:0,duration:Math.min(gap,.37),ease:'power2.out',immediateRender:false},at)
    if(at>length*.46 || i%2===0) {
      tl.fromTo(state,{heart:1},{heart:0,duration:.18,ease:'power1.out',immediateRender:false},at)
      if(at>length*.68)tl.fromTo(state,{heart:.7},{heart:0,duration:.15,immediateRender:false},at+gap*.5)
    }
  }
  const count=film.message.join(' ').split(' ').length
  const snap=beats.length?gsap.utils.snap(beats):Number
  for(let i=0;i<count;i++)tl.set(state,{typed:i+1},Math.min(.69*length,snap(length*(.04+i*.61/count))))
  // Restore the exact state for one time, including after a backwards seek.
  return function at(time,still) {
    const elapsed=Math.max(0,time-scene.start)
    tl.time(elapsed,true)
    const local=time-section.offset
    let line=-1
    for(const [i,cue] of section.captions.entries())if(local>=cue.start)line=i
    const cue=section.captions[line]
    return {...state,elapsed,local,still,line,cue,age:cue?local-cue.start:0,t:still?0:elapsed,
      beat:still?0:state.beat,heart:still?0:state.heart,exit:still?0:state.exit}
  }
}

// Make fine grain from one reusable tile.
function grain(c) {
  const tile=layer(311,293),data=tile.c.createImageData(311,293)
  for(let i=0;i<data.data.length;i+=4) {
    const shade=R(i)<.5?0:255
    data.data[i]=data.data[i+1]=data.data[i+2]=shade
    data.data[i+3]=Math.round(R(i+1)*8)
  }
  tile.c.putImageData(data,0,0)
  return c.createPattern(tile.c.canvas,'repeat')
}

// Wrap at the space nearest the middle without dropping any words.
function balanced(text) {
  let split=0
  for(let i=0;i<text.length;i++)
    if(text[i]===' '&&Math.abs(text.length/2-i)<Math.abs(text.length/2-split))split=i
  return split?[text.slice(0,split),text.slice(split)]:[text]
}

// Set the sung lines separately from the sender's handwriting.
function caption(b,s,x,y,width) {
  if(!s.cue)return
  const {c,label}=b
  const text=s.cue.text,reply=s.scene.section==='outro'?text.indexOf('('):-1
  const lines=reply>0?[text.slice(0,reply),text.slice(reply)]:text.length>24?balanced(text):[text]
  c.save();c.translate(x,y)
  const size=lines.length===1?83:68
  const rise=s.still?1:out(clamp(s.age/.26))
  c.translate(0,16*(1-rise))
  c.shadowColor='#010914';c.shadowBlur=15;c.shadowOffsetY=4
  for(const [i,str] of lines.entries()){
    c.save()
    const answer=i===1&&reply>0
    const offset=s.section.responses?.[s.line]??Math.min((s.cue.end-s.cue.start)*.47,1.7)
    if(answer)c.globalAlpha*=out(clamp((s.age-offset)*5))
    if(!i&&reply>0&&s.age>offset)c.globalAlpha*=.83
    label(str,0,(i-(lines.length-1)*.5)*91,answer?64:size,answer?'#ffd59d':'#fff8e8','Serif','center',width)
    c.restore()
  }
  c.restore()
}

// Sketch a tiny animated car, vacuum and a pair of mugs as wordless replies.
function doodle(b,s) {
  const {c,path,dot,box,heart}=b
  const k=s.line
  if(k<0)return
  c.save();c.translate(742+Math.sin(s.t*1.3)*20,666-s.beat*6)
  const a=s.still?1:out(clamp(s.age*3));c.scale(a,a);c.rotate(-.12)
  const color='#ffe7b5'
  if(k<2) {
    path('M-82 19 Q-90 -21 -46 -23 H-17 Q9 -22 6 19Z M-13 -18 C21 -92 64 -69 57 15 M40 15 H80 L88 28 H33Z',color,6)
    dot(-57,22,15,color);dot(-9,22,11,color);heart(-41,-43,12,'#ff9975')
  } else if(k<4) {
    path('M-74 14 L-66 -16 L-36 -24 L-16 -50 H21 L43 -22 L73 -12 L75 15 Z M-34 -22 H43 M3 -50 V-22 M-82 -2 H-109',color,6)
    for(const x of [-41,42]){dot(x,17,17,color);dot(x,17,8,'#142547')}
    heart(10,-76,14,'#ff9975')
  } else {
    for(const x of [-46,35]){
      c.save();c.translate(x,0)
      path('M-27 -13 H24 V4 Q24 34 -3 34 Q-27 34 -27 4Z M25 -6 Q56 -10 41 10 L25 14 M-8 -25 C-26 -47 7 -49 -9 -67',color,5)
      c.restore()
    }
    heart(0,-69,16+s.beat*4,'#ff9975')
  }
  c.restore()
}

// Replay the park and match the tiny lit phone to the full app viewport.
function exterior(b,s,screen,pull=0) {
  const {c,label,box,path,glow}=b
  const night=s.scene.id==='night',z=night?pull:s.exit
  const zoom=1+(s.still?0:night?.26*(1-s.progress):.32*s.progress)
  const scale=zoom*(21/zoom)**ease(z)
  c.save();c.translate(540,960);c.scale(scale,scale)
  c.rotate(-.22*z)
  c.translate(-540-148*z,-960-5*z)
  park(b,s.t,night,s.heart,night?out(clamp(s.elapsed/2)) :0,0)
  if(!night&&z<.25){
    c.save();c.globalAlpha=1-clamp(4*z);c.translate(715,633);c.shadowColor='#2b1019';c.shadowBlur=11;c.shadowOffsetY=3;c.rotate(-.085)
    label(s.scene.text,0,0,64,'#fff3d4','Ink','center',389)
    path('M25 47 Q103 80 50 175 M34 152 L50 176 L72 159','#ffeac6',3)
    if(s.still||s.t%1<.55)box(180,-26,3,54,'#ffddad')
    c.restore()
  }
  if(night)doodle(b,s)
  if(z>0&&screen){
    c.save();c.translate(688,965);c.rotate(.22)
    c.globalAlpha=clamp(4*z)
    c.drawImage(screen,-26,-49,52,98);c.restore()
  }
  c.restore()
}

// Rise into the sky and leave the note above a single lit window.
function closing(b,s) {
  const {c,box,glow,path,label,heart}=b
  c.save();c.translate(0,s.still?0:50*s.progress)
  c.drawImage(landscape(true,true),-800,-100)
  stars(b,s.t)
  glow(675,1267,169,'#ffaf4e66')
  box(628,1216,94,106,'#ffe296')
  box(672,1216,6,106,'#573847');box(628,1251,94,5,'#573847')
  glow(673,1268,71,'#fff0a28a')
  c.restore()
  c.save();c.translate(540,790);c.rotate(-.064)
  c.globalAlpha*=s.still?1:out(clamp((s.elapsed+.15)/1.4))
  label(s.scene.text,0,0,131,'#fff0cd','Ink','center',842)
  const write=s.still?1:out(clamp((s.elapsed-.43)/1.25))
  c.beginPath();c.rect(-327,65,714*write,140);c.clip()
  path('M-308 108 Q-39 64 268 98 Q157 91 111 110','#ffbf79',5)
  heart(321,109,32,'#ff987b');c.restore()
}

// Render a scene into the frame, switching to a side-by-side composition in wide mode.
export function makeFilm(canvas,film,wide,capture=false) {
  const b=brushes(canvas),{c,box,glow,wash}=b
  const screen=layer(1080,1920),noise=grain(c),clocks=[]
  for(const scene of film.scenes)clocks.push(choreograph(scene,film))
  const W=canvas.width,H=canvas.height
  // Compose an app inside its own clipping rectangle.
  function app(s,dx=0) {
    screen.c.save();screen.c.translate(dx,0)
    screen.c.beginPath();screen.c.rect(0,0,1080,1920);screen.c.clip()
    apps[s.scene.id](screen,s);screen.c.restore()
  }
  // Fit the drawn park to either camera gate.
  function world(s,pull=0) {
    c.save()
    if(wide){c.translate(960,525);c.scale(.76,.76);c.translate(-540,-960)}
    if(s.scene.id==='sky')closing(b,s)
    else exterior(b,s,screen.c.canvas,pull)
    c.restore()
  }
  // Step the whole composition using seconds from the audio or frame index.
  return function draw(time,still=false) {
    let n=0
    for(const [i,scene] of film.scenes.entries())if(time>=scene.start)n=i
    const s=clocks[n](time,still),{id,transition}=s.scene
    const next=clocks[n+1]?.(s.scene.end,still)
    const p=s.exit
    const isApp=!!apps[id]
    c.save();box(0,0,W,H,'#060e20')
    if(isApp) {
      const swipe=transition==='swipe'&&next&&apps[next.scene.id]?p:0
      app(s,-Math.round(swipe*1080))
      if(swipe){
        app(next,1080-Math.round(swipe*1080))
        thumb(screen,1050-1180*swipe,1290+70*Math.sin(swipe*3.14),1.6,-.62)
      }
      if(transition==='lower'&&p&&next?.scene.id==='night'){
        world(next,1-p)
      } else if(wide){
        world({...s,scene:{id:'sky',text:''},elapsed:0,progress:0})
        box(0,0,W,H,'#071224a1')
      }
      c.save()
      if(transition==='lower'&&p)c.globalAlpha=1-clamp(p*4)
      if(wide)c.drawImage(screen.c.canvas,230,24,580,1032)
      else c.drawImage(screen.c.canvas,0,0)
      c.restore()
    } else {
      if(p&&transition==='match'&&next&&apps[next.scene.id])app(next)
      world(s)
      if(p&&transition==='dissolve'&&next){
        c.save();c.globalAlpha=p;world(next);c.restore()
      }
    }
    if(id!=='music'||wide) {
      const side=wide&&isApp
      const y=wide?(side?510:916):1628
      if(!side)box(0,y-208,W,H-y+208,wash(y-210,345,'#060d2100','#080f22cc','#080e20f5'))
      caption(b,s,side?1340:W/2,y,side?895:wide?1200:900)
    }
    if(s.scene.transition==='flash'&&p>.54&&!still) {
      c.globalAlpha=clamp((p-.54)/.46);box(0,0,W,H,'#fffbed');c.globalAlpha=1
    }
    if(!still&&n&&film.scenes[n-1].transition==='flash'&&s.elapsed<.4) {
      c.globalAlpha=(1-s.elapsed/.4)**2;box(0,0,W,H,'#fffbed');c.globalAlpha=1
    }
    c.save();const frame=still?0:Math.floor(time*15)
    if(!capture){c.translate(-frame*73%311,-frame*67%293);box(0,0,W+312,H+293,noise)}
    c.restore()
    const remaining=film.seconds-film.quiet-time
    const fade=Math.min(3.6,(film.scenes.at(-1).end-film.scenes.at(-1).start)*.58)
    if(remaining<fade) {
      const f=clamp(1-remaining/fade)
      c.globalAlpha=.27*Math.sin(f*Math.PI);box(0,0,W,H,'#ff9a53')
      c.globalAlpha=ease(f);box(0,0,W,H,'#030610')
    }
    c.restore()
    return n
  }
}
