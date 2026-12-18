(() => {
  const canvas = document.getElementById("arena");
  const ctx = canvas.getContext("2d");
  const start = document.getElementById("start");
  const sound = document.getElementById("sound");
  const clock = document.getElementById("clock");
  const status = document.getElementById("status");
  const hp = [document.getElementById("player-hp"), document.getElementById("cpu-hp")];
  const buttons = [...document.querySelectorAll("[data-action]")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const keys = {KeyA:"left",ArrowLeft:"left",KeyD:"right",ArrowRight:"right",KeyW:"jump",ArrowUp:"jump",KeyJ:"punch",KeyK:"kick",KeyL:"guard"};
  const inputs = new Map();
  const attacks = {
    punch: {wind:.09, duration:.32, reach:38, damage:9},
    kick: {wind:.19, duration:.53, reach:46, damage:15},
  };
  let mode="intro", audio, audible=false, player, rival, timeLeft, cpuDelay=0, cpuMove=0, cpuGuard=false;
  let last=0, elapsed=0, frame=0, sparks=[];
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  function makeFighter(id,x,face) {
    return {id,x,face,y:0,vy:0,hp:100,attack:null,stun:0,guarding:false,walking:false};
  }
  function reset() {
    player=makeFighter("wake",115,1);rival=makeFighter("cinder",269,-1);
    sparks=[];timeLeft=60;cpuDelay=.6;cpuMove=0;cpuGuard=false;
    hp[0].value=hp[1].value=100;clock.textContent="60";
  }
  function tone(from,to,length,type="triangle",volume=.12) {
    if(!audible || audio?.state!=="running") return;
    const t=audio.currentTime, osc=audio.createOscillator(), gain=audio.createGain();
    osc.type=type;osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+length);
    gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.001,t+length);
    osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+length);
    osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
  sound.addEventListener("click",async()=>{
    try {
      if(!audible) { audio??=new AudioContext();await audio.resume(); }
      audible=!audible;
      sound.setAttribute("aria-pressed",String(audible));sound.textContent=audible?"Sound on":"Sound off";
      tone(330,550,.1);
    }catch{sound.textContent="Sound unavailable";sound.disabled=true;}
  });
  function hud(){
    hp[0].value=player.hp;hp[1].value=rival.hp;
    const seconds=String(Math.ceil(timeLeft)).padStart(2,"0");
    if(clock.textContent!==seconds)clock.textContent=seconds;
  }
  function attack(f,kind){
    if(f.attack || f.stun>0 || f.guarding)return;
    f.attack={...attacks[kind],kind,age:0,used:false};
    tone(kind==="punch"?175:125,55,.06,"sawtooth",.025);
  }
  function jump(f){
    if(f.y===0 && !f.attack && !f.guarding && f.stun<=0)f.vy=166;
  }
  function markInputs() {
    for(const button of buttons)button.toggleAttribute("data-down",[...inputs.values()].includes(button.dataset.action));
  }
  function press(source,action){
    if(mode!=="fight" || inputs.has(source))return;
    inputs.set(source,action);markInputs();
    if(action==="jump")jump(player);
    if(action in attacks)attack(player,action);
  }
  function release(source){inputs.delete(source);markInputs();}
  function clearInputs(){inputs.clear();markInputs();}
  document.addEventListener("keydown",e=>{
    if(mode!=="fight"||e.altKey||e.metaKey||e.ctrlKey||!keys[e.code])return;
    e.preventDefault();if(!e.repeat)press(e.code,keys[e.code]);
  });
  document.addEventListener("keyup",e=>release(e.code));
  for(const button of buttons){
    button.addEventListener("pointerdown",e=>{
      if(e.button!==0)return;
      button.setPointerCapture(e.pointerId);
      press(e.pointerId,button.dataset.action);
    });
    button.addEventListener("lostpointercapture",e=>release(e.pointerId));
    button.addEventListener("click",e=>{
      if(e.detail!==0)return;
      const action=button.dataset.action;
      press(button,action);setTimeout(()=>release(button),150);
    });
  }
  function pause(){
    clearInputs();
    if(mode!=="fight")return;
    mode="paused";start.hidden=false;start.textContent="Resume fight";status.textContent="Fight suspended.";
    cancelAnimationFrame(frame);frame=0;
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
  window.addEventListener("blur",pause);
  start.addEventListener("click",()=>{
    if(mode!=="paused")reset();
    mode="fight";start.hidden=true;status.textContent="Fight!";
    tone(260,640,.15,"square",.04);last=performance.now();queue();
  });
  function think(dt){
    cpuDelay-=dt;if(cpuDelay>0)return;
    cpuDelay=.15+Math.random()*.17;
    const space=Math.abs(player.x-rival.x);
    cpuGuard=space<47 && !!player.attack && Math.random()<.48;
    cpuMove=space>35?rival.face:Math.random()<.24?-rival.face:0;
    if(space<45 && !cpuGuard && Math.random()<.55)attack(rival,Math.random()<.45?"kick":"punch");
    if(space>48 && space<88 && Math.random()<.09)jump(rival);
  }
  function move(f,enemy,direction,guard,dt){
    if(!f.attack)f.face=enemy.x>=f.x?1:-1;
    f.stun=Math.max(0,f.stun-dt);
    f.guarding=guard&&!f.attack&&f.y===0&&f.stun===0;
    f.walking=!!direction&&!f.attack&&!f.guarding&&f.stun===0;
    if(f.walking)f.x=clamp(f.x+direction*(f===player?78:58)*dt,14,370);
    f.y=Math.max(0,f.y+f.vy*dt);
    f.vy=f.y>0?f.vy-470*dt:0;
    if(f.attack){f.attack.age+=dt;if(f.attack.age>=f.attack.duration)f.attack=null;}
  }
  function contact(attacker,defender){
    const a=attacker.attack;
    if(!a||a.used||a.age<a.wind||a.age>a.wind+.12)return;
    const distance=(defender.x-attacker.x)*attacker.face;
    if(distance<0||distance>a.reach||Math.abs(attacker.y-defender.y)>21)return;
    a.used=true;
    const blocked=defender.guarding&&defender.face===-attacker.face;
    defender.hp=Math.max(0,defender.hp-(blocked?1:a.damage));
    defender.stun=blocked?.045:.13;
    defender.x=clamp(defender.x+attacker.face*(blocked?2:5),14,370);
    const color=blocked?"#8af5e6":"#ffdf88";
    for(let i=0;i<(reduced.matches?1:9);i++){
      const angle=i*Math.PI*2/9;
      sparks.push({x:defender.x,y:dockArt.floor-defender.y-32,vx:Math.cos(angle)*48,vy:Math.sin(angle)*48,ttl:.14,color});
    }
    tone(blocked?370:100,blocked?155:34,blocked?.055:.12,blocked?"square":"sawtooth",.085);
  }
  function finish(){
    mode="over";clearInputs();start.hidden=false;start.textContent="Rematch";
    const result=player.hp===rival.hp?"Draw.":player.hp>rival.hp?"You win.":"Cinder wins.";
    status.textContent=(timeLeft<=0?"Time! ":"Knockout! ")+result;
    tone(player.hp>rival.hp?294:140,player.hp>rival.hp?588:65,.32);
  }
  function tick(dt){
    timeLeft=Math.max(0,timeLeft-dt);think(dt);
    const held=new Set(inputs.values());
    move(player,rival,Number(held.has("right"))-Number(held.has("left")),held.has("guard"),dt);
    move(rival,player,cpuMove,cpuGuard,dt);
    const dx=rival.x-player.x;
    if(Math.abs(dx)<18 && Math.abs(player.y-rival.y)<24){
      const push=(18-Math.abs(dx))*.5*(Math.sign(dx)||player.face);
      rival.x=clamp(rival.x+push,14,370);player.x=clamp(player.x-push,14,370);
    }
    contact(player,rival);contact(rival,player);
    sparks=sparks.filter(p=>p.ttl>0);
    for(const p of sparks){p.ttl-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;}
    hud();if(!player.hp||!rival.hp||timeLeft===0)finish();
  }
  function draw(){dockArt.draw(ctx,[player,rival],sparks,reduced.matches&&mode!=="fight"?0:elapsed,reduced.matches);}
  function loop(now){
    frame=0;
    const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;elapsed+=dt;
    if(mode==="fight")tick(dt);
    draw();if(mode==="fight")queue();
  }
  function queue(){if(!frame)frame=requestAnimationFrame(loop);}
  reset();draw();
})();
