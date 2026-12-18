// Draw the stage once at its native pixel resolution. Only the fighters, water
// glints and impact marks change during a bout.
const dockArt = (() => {
  const width = 384, height = 188, floor = 157;
  const backdrop = document.createElement("canvas");
  backdrop.width = width;
  backdrop.height = height;
  const bg = backdrop.getContext("2d");
  function rect(ctx, color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function polygon(ctx, color, pts) {
    ctx.fillStyle = color;
    ctx.beginPath();
    pts.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fill();
  }
  function bar(ctx, color, x1, y1, x2, y2, size) {
    const n = Math.max(Math.abs(x2-x1),Math.abs(y2-y1),1);
    for(let i=0;i<=n;i++) rect(ctx,color,x1+(x2-x1)*i/n,y1+(y2-y1)*i/n,size,size);
  }
  const sky = ["#292042","#403054","#5f3b60","#884963","#b65c69","#d67970","#f59c76"];
  sky.forEach((color,i)=>rect(bg,color,0,i*14,width,15));
  for(let y=-23;y<=23;y++) {
    const r=Math.floor(Math.sqrt(23*23-y*y));
    if(y<8 || y%6!==0) rect(bg,y<0?"#ffe8b1":"#ffd08b",257-r,60+y,2*r,1);
  }
  for(let i=0;i<18;i++) {
    const x=(i*103)%390-12,y=10+((i*13)%56);
    rect(bg,"#9c6277",x,y,12+(i*11)%34,2);
    rect(bg,"#c77d83",x+9,y+2,22,1);
  }
  polygon(bg,"#86566b",[[0,88],[20,73],[33,78],[62,58],[86,73],[101,64],[144,88],[164,72],[183,81],[211,61],[233,72],[263,65],[310,86],[337,69],[384,86],[384,110],[0,110]]);
  for(let i=0;i<41;i++) {
    const x=i*10-4,h=8+((i*47)%22);
    rect(bg,"#61465f",x,109-h,9,h);rect(bg,"#77566b",x,109-h,2,h);
    if(i%3===0) rect(bg,"#e5a481",x+4,113-h,2,2);
  }
  rect(bg,"#5c4d67",0,105,384,33);
  for(let i=0;i<87;i++) rect(bg,i%3?"#7b6377":"#c18b85",(i*103)%384,106+(i*7)%30,3+(i%14),1);
  function crane(x,y) {
    const iron="#3c344b";
    rect(bg,iron,x,y,5,110-y);
    bar(bg,iron,x-22,y+13,x+37,y-16,3);
    bar(bg,iron,x-22,y+13,x+10,y+8,2);
    bar(bg,iron,x+10,y+8,x+37,y-16,2);
    bar(bg,iron,x,y-8,x+36,y-16,1);
    rect(bg,iron,x+33,y-13,1,27);rect(bg,iron,x+32,y+13,4,2);
    rect(bg,"#bb8c85",x+1,y+18,1,14);
    rect(bg,iron,x-5,y+3,12,7);
    rect(bg,"#e0a291",x-3,y+5,4,2);
  }
  crane(35,59);crane(326,71);
  rect(bg,"#332e46",0,126,384,3);
  for(let x=6;x<384;x+=28) rect(bg,"#332e46",x,127,3,11);
  rect(bg,"#615065",0,138,384,18);
  for(let x=-21;x<384;x+=31) bar(bg,"#463b51",x+12,138,x-4,155,1);
  rect(bg,"#b1837f",0,142,384,1);
  rect(bg,"#db9b83",0,156,384,2);
  rect(bg,"#483749",0,158,384,30);
  for(let x=-8;x<384;x+=22) {
    polygon(bg,"#cc8768",[[x,159],[x+11,159],[x+4,165],[x-7,165]]);
    rect(bg,"#79606c",x,170,15,1);rect(bg,"#252638",x,173,14,6);
  }
  rect(bg,"#252333",0,182,384,6);

  function fighter(ctx,f,t) {
    const wake = f.id==="wake";
    const ink="#211e31",skin=wake?"#bf785b":"#e3a278",lit=wake?"#efa57d":"#ffd1a3";
    const coat=wake?"#278b9c":"#b94749",trim=wake?"#92ffdc":"#ffbb67";
    const pants=wake?"#364365":"#56435b",boot="#242338";
    ctx.save();
    ctx.translate(Math.round(f.x),floor-Math.round(f.y));
    ctx.scale(f.face,1);
    const step=f.walking?Math.round(Math.sin(t*15)*4):0;
    const bob=f.y?0:Math.round(Math.sin(t*5+(wake?0:2)));
    ctx.translate(0,bob);
    const action=f.attack?.kind, extended=f.attack && f.attack.age>f.attack.wind && f.attack.age<f.attack.wind+.14;
    const hit=f.stun>0?-3:0, lean=hit+(extended?3:0);
    // Each segment gets a dark outer contour and a narrower lit surface.
    function limb(ax,ay,bx,by,color,thick) {
      bar(ctx,ink,ax,ay,bx,by,thick+2);
      bar(ctx,color,ax+1,ay+1,bx+1,by+1,thick);
    }
    limb(-5,-21,-10-step,-6,pants,5);
    rect(ctx,boot,-11-step,-4,11,4);rect(ctx,trim,-11-step,-1,11,1);
    if(action==="kick" && extended) {
      limb(1,-21,12,-27,pants,6);limb(12,-27,28,-24,pants,5);
      rect(ctx,boot,27,-26,8,7);rect(ctx,trim,33,-26,2,6);
    }else{
      limb(1,-21,9+step,-6,pants,6);
      rect(ctx,boot,8+step,-4,12,4);rect(ctx,trim,8+step,-1,12,1);
    }
    ctx.translate(lean,0);
    limb(-5,-36,-10,-29,coat,5);limb(-10,-29,-5,-33,skin,4);
    polygon(ctx,ink,[[-7,-39],[4,-40],[10,-35],[6,-20],[-6,-19],[-10,-32]]);
    polygon(ctx,coat,[[-6,-37],[2,-38],[8,-34],[4,-22],[-5,-21],[-8,-31]]);
    rect(ctx,trim,-5,-23,11,3);
    if(wake){
      bar(ctx,"#64dcb7",-5,-38,3,-25,2);
      polygon(ctx,trim,[[-5,-39],[-10,-40],[-15,-36],[-9,-36],[-4,-37]]);
    }else{
      rect(ctx,"#e4715d",-6,-36,5,9);rect(ctx,"#823840",1,-33,4,8);
    }
    rect(ctx,ink,-4,-47,12,10);rect(ctx,skin,-3,-46,10,8);
    rect(ctx,lit,3,-44,4,4);rect(ctx,ink,5,-43,2,1);
    rect(ctx,ink,-5,-49,12,4);
    if(wake){rect(ctx,ink,-6,-51,7,6);rect(ctx,trim,-5,-46,12,2);}
    else{rect(ctx,"#ffb477",-2,-53,5,5);rect(ctx,"#d76752",2,-51,4,4);}
    const hand=extended&&action==="punch"?[26,-35]:f.guarding?[7,-44]:[9,-34];
    limb(3,-35,extended?12:6,-29,skin,5);
    limb(extended?12:6,-29,hand[0],hand[1],lit,4);
    rect(ctx,ink,hand[0]-1,hand[1]-1,9,7);rect(ctx,coat,hand[0],hand[1],7,5);
    rect(ctx,trim,hand[0],hand[1],5,2);
    ctx.restore();
  }
  function draw(ctx,actors,sparks,time,reduced) {
    ctx.drawImage(backdrop,0,0);
    if(!reduced) for(let i=0;i<8;i++) rect(ctx,"#cd9b90",195+((i*37+time*3)%110),108+(i*11)%16,4+i,1);
    for(const f of actors){
      const shadowWidth=Math.max(9,27-f.y*.2);
      rect(ctx,"#403447",f.x-shadowWidth/2,floor-1,Math.round(shadowWidth),2);
      fighter(ctx,f,time);
    }
    for(const p of sparks) rect(ctx,p.color,p.x,p.y,2,2);
  }
  return {draw,floor};
})();
