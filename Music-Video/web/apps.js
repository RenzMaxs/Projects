import {random as R,clamp,out,ease} from './brush.js'
import {plane,landscape} from './art.js'
const ivory='#fff6e7',mint='#91f4bd',red='#ff625b'

// Draw a little animated sleeve from the park panorama.
function cover(b,x,y,w,h,night,t) {
  const {c,box,dot,glow,path}=b
  c.save();c.beginPath();c.roundRect(x,y,w,h,28);c.clip()
  c.drawImage(landscape(night),900+Math.sin(t*.4)*36,440,970,860,x,y,w,h)
  if(night) {
    dot(x+.67*w,y+.35*h,.13*h,'#ffe8b3')
    glow(x+.67*w,y+.35*h,.43*h,'#ffb46d47')
  }
  for(let i=0;i<4;i++){
    c.save();c.translate(x+w*(.21+.07*i)+t*8,y+h*(.32+R(i)*.11));c.scale(w/740,w/740)
    path('M-12 -4 Q-1 -3 0 4 Q3 -4 14 -6','#231929',3);c.restore()
  }
  box(x,y+h*.73,w,h*.27,b.wash(y+h*.73,h*.27,'#00153700','#07102788'))
  c.restore()
}

// Paint a timeline and its current position.
function track(b,x,y,w,r,color) {
  b.box(x,y,w,8,'#ffffff38',4);b.box(x,y,w*r,8,color,4);b.dot(x+w*r,y+4,13,color)
}

// Show a running song clock.
function clock(n) {return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')}

// Place a document tab on the right of the player's action row.
function documentIcon(b,tap) {
  const {c,path,dot}=b
  c.save();c.translate(892,1040);c.scale(1-tap*.13,1-tap*.13)
  dot(0,0,68,'#fff6e7')
  path('M-23 -32 H8 L26 -13 V32 H-23Z M7 -30 V-12 H24 M-11 2 H11 M-11 15 H5','#411522',5)
  if(tap)dot(0,0,70*tap,'#e69f6766')
  c.restore()
}

// Draw a stylized thumb tip and its nail for a swipe or tap.
export function thumb(b,x,y,scale,angle) {
  const {c,path,wash}=b
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale)
  path('M-74 600 L-78 76 C-82 -52 73 -67 83 64 L126 246 L246 600Z',wash(-20,410,'#d89170','#783f4d','#251f38'))
  path('M-45 75 Q-41 -22 40 30 Q56 74 43 107 Q-19 135 -45 93Z','#ffb69c87')
  path('M-50 197 Q-16 216 19 199','#603546',4)
  c.restore()
}

// Move complete timed lines through a single mint highlight.
function music(b,s) {
  const {c,box,dot,path,wash,label,heart}=b
  const {film,t,beat,section,line,age,scene,still}=s
  box(0,0,1080,1920,wash(0,1160,'#144337','#0a191a','#071312'))
  label(scene.text,90,126,57,ivory,'UI','left',530,600)
  label('Now playing',990,126,37,mint,'UI','right')
  cover(b,222,230,636,572,false,t)
  label(film.title,540,904,76,ivory,'UI','center',888,600)
  const at=section.start+s.local
  track(b,103,1014,874,at/film.duration,mint)
  label(clock(at),104,1073,31,'#b0c9bc','UI','left')
  label(clock(film.duration),976,1073,31,'#b0c9bc','UI','right')
  dot(540,1165,68+3*beat,mint)
  box(516,1137,16,56,'#0b221d',5);box(549,1137,16,56,'#0b221d',5)
  for(const side of [-1,1]) {
    c.save();c.translate(540+side*181,1165);c.scale(side,1)
    path('M-22 -24 L14 0 L-22 24Z M16 -24 H23 V24 H16Z',ivory);c.restore()
  }
  heart(929,1165,29+beat*3,mint)
  c.save();c.beginPath();c.rect(60,1282,960,486);c.clip()
  const scroll=still?0:1-out(clamp(age/.34))
  for(const [i,cue] of section.captions.entries()) {
    const delta=i-line+scroll
    if(Math.abs(delta)>1.85)continue
    const y=1512+delta*143
    c.globalAlpha*=1-clamp((Math.abs(delta)-1)*1.2)
    label(cue.text,540,y,i===line?66+2*beat:51,i===line?mint:'#8b9d97','UI','center',902,i===line?600:400)
    c.globalAlpha=1
  }
  c.restore()
  box(368,1844,344,9,'#ffffff9a',6)
}

// Send notes and hearts up from a small video player.
function videos(b,s) {
  const {c,box,dot,path,wash,label,heart}=b
  const {t,beat,scene,film,progress,exit,still}=s
  box(0,0,1080,1920,wash(0,1600,'#491a29','#1a101c','#0c101c'))
  label(scene.text,90,126,57,ivory,'UI','left',580,600)
  for(let i=0;i<3;i++)dot(930+i*22,126,6,red)
  cover(b,74,235,932,540,true,t)
  for(let i=0;i<54;i++){
    const h=9+(1+Math.cos(i*.31+t*3))*11+beat*R(i)*65+R(i+43)*23
    box(113+i*16,698-h,9,h,i%3===0?'#ffb491':red,6)
  }
  track(b,110,734,860,progress,red)
  label(film.title,86,887,68,ivory,'UI','left',901,600)
  heart(140,1040,47+beat*7,red)
  label('Up next',86,1204,41,'#f3a99f','UI','left')
  for(let i=0;i<2;i++) {
    const y=1278+i*152
    cover(b,86,y,187,114,!!i,0)
    label(i?'Streetlights':'Last train',310,y+58,43,ivory,'UI','left')
    path('M910 '+(y+37)+' l28 20 -28 20Z',ivory)
  }
  for(let i=0;i<17;i++) {
    const p=(R(i+5)+t*.22)%1
    c.save();c.translate(137+R(i)*787+Math.sin(t+i)*51,662-443*p);c.rotate(.35*Math.sin(t+i))
    c.globalAlpha=.94*Math.sin(p*Math.PI)
    if(i%2)heart(0,0,16+R(i)*25,red)
    else {dot(-9,11,13,ivory,9,-.3);path('M2 10 V-30 L19 -21',ivory,6)}
    c.restore()
  }
  documentIcon(b,clamp(exit*3))
  if(exit&&!still)thumb(b,892+320*(1-clamp(exit*3)),1040+285*(1-clamp(exit*3)),1,-.68)
}

// Type each phrase on the beat and fold both sides of the page into wings.
function documentPage(b,s) {
  const {c,box,path,wash,label}=b
  const {film,t,scene,typed,exit,progress,still}=s
  const tap=clamp((progress-.73)*14)
  box(0,0,1080,1920,wash(0,1920,'#406ba9','#1c3969','#10223e'))
  label(scene.text,88,126,57,ivory,'UI','left',540,600)
  box(752+tap*5,76+tap*5,242-10*tap,104-10*tap,tap?'#91edc9':'#fafaf3',27)
  label('Send',873,129,44,'#17345b','UI','center',150,600)
  box(54,245,972,86,'#c8dbf4',13)
  for(let i=0;i<49;i++)box(84+i*19,250,2,i%4?17:37,'#325585')
  const k=clamp(exit*1.8)
  if(k<1){
    c.save();c.translate(540,846);c.scale(1-.96*k,1-.88*k);c.rotate(-.32*k)
    box(-468,-490,936,1106,'#07173555',8);box(-468,-504,936,1106,'#fffaf0',8)
    const rows=film.message
    let left=typed
    const gap=Math.min(119,669/rows.length)
    for(const [i,row] of rows.entries()) {
      const words=row.split(' '),y=-260+i*gap+(i===rows.length-1?100:0)
      const shown=words.slice(0,left).join(' ')
      c.font='500 77px Ink'
      const w=Math.min(776,c.measureText(shown).width)
      if(i===rows.length-1 && left>=words.length)box(-389,y-39,(w+38)*out(clamp((progress-.62)*8)),85,'#ffdf8d',6)
      label(shown,-372,y,77,'#182b48','Ink','left',776)
      if((left<words.length||i===rows.length-1)&&(still||t%1<.62)) box(-363+w,y-39,4,77,'#155dc5')
      left-=words.length
      if(left<0)break
    }
    if(k){
      path('M-468 -504 L468 602 L-468 '+(-504+1050*k)+'Z','#d8e3f0')
      path('M468 -504 L-468 602 L468 '+(-504+1050*k)+'Z','#a8bddb')
    }
    c.restore()
  }
  if(tap&&!exit&&!still)thumb(b,877+320*(1-tap),142+380*(1-tap),1,-.44)
  if(k>.44)plane(b,540+810*exit**4,870-590*exit**3,1.4,-.38,k)
}

// Let the plane land and leave the reply unresolved.
function chat(b,s) {
  const {c,box,dot,label,path,wash,glow}=b
  const {film,progress:p,t,scene,still}=s
  box(0,0,1080,1920,wash(0,1760,'#122744','#0e192e','#0b1426'))
  label(scene.text,92,126,57,ivory,'UI','left',602,600)
  for(let i=0;i<3;i++)dot(930+i*22,126,6,'#93b2d3')
  box(0,215,1080,2,'#ffffff19')
  label('Tonight',540,345,38,'#a4b8d3')
  if(!still&&p<.16){
    const u=clamp(p/.16)
    plane(b,-180+u*985,660-300*Math.sin(u*Math.PI),1.35-u,.34-.6*Math.cos(u*Math.PI))
  }
  const scale=still?1:out(clamp((p-.12)*12))
  if(scale) {
    c.save();c.translate(991,788);c.scale(scale,scale)
    box(-845,-300,845,407,'#a1caff',63)
    path('M-64 83 Q-20 114 13 114 L0 0Z','#a1caff')
    for(const [i,line] of film.message.entries())label(line,-779,-204+i*Math.min(90,270/film.message.length),58,'#102644','UI','left',721)
    c.restore()
  }
  if(p>.26)label(p>.45?'Seen':'Delivered',983,963,40,'#b2d9ff','UI','right')
  if(p>.55) {
    box(80,1090,223,130,'#304361',61)
    for(let i=0;i<3;i++)dot(143+i*48,1155-(still?0:13*Math.sin(t*6-1.1*i)),13,ivory)
  }
  box(75,1356,930,135,'#ffffff0e',66)
  label('Message',129,1422,43,'#a0b0c5','UI','left')
  plane(b,921,1420,.31,-.36)
  glow(540,1920,305,'#30517e55')
}
export const apps={music,videos,doc:documentPage,chat}
