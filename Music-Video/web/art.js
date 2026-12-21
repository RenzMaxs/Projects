import {layer,random as R,clamp,out} from './brush.js'
import {PerspectiveCamera,Vector3,DirectionalLight,Color} from './three.js'
const ink='#0b1429',gold='#ffd28a'
const cache=new Map()

// Light the faces of a paper plane as the two wings fold around the spine.
export function plane(b,x,y,k,roll,fold=1) {
  const {c,path}=b
  c.save();c.translate(x,y);c.rotate(roll);c.scale(k,k)
  camera.position.z=500;camera.updateMatrixWorld()
  const lift=fold*1.04
  for(const sign of [1,-1]) {
    const normal=axis.set(0,sign*Math.sin(lift),Math.cos(lift))
    const intensity=Math.max(0,normal.dot(sun.position))*sun.intensity
    const color=shade.setRGB(.32,.49,.69).lerp(sun.color,intensity)
    const wing=axis.set(-92,sign*98*Math.cos(lift),98*Math.sin(lift)).project(camera)
    const edge='L'+wing.x*250+' '+wing.y*250
    path('M134 0 L-47 0 '+edge+'Z',color.getStyle())
  }
  path('M134 0 L-47 0 L-62 40Z','#9fbad3')
  path('M134 0 L-47 0','#fffff0',1.8)
  c.restore()
}
const camera=new PerspectiveCamera(53.13,1,1,1000),axis=new Vector3(),shade=new Color()
const sun=new DirectionalLight(0xfff9e9,1)
sun.position.set(.1,.67,.84).normalize()

// Scatter pinpoints, occasional four-point stars and a crescent.
export function stars(b,t,night=true) {
  const {c,dot,path,glow}=b
  c.save()
  for(let i=0;i<330;i++) {
    const x=-750+R(i)*2590,y=R(i+887)*1320
    c.globalAlpha=(night?.65:.27)+.23*Math.sin(i+t*1.5)
    dot(x,y,1+R(i+9)*1.6,'#ffecc2')
    if(i%24===0) {
      c.save();c.translate(x,y);path('M0 -14 Q1 0 10 0 Q1 1 0 14 Q-1 1 -10 0 Q-1 -1 0 -14','#fff0ca');c.restore()
    }
  }
  c.restore()
  glow(695,374,170,'#ffe2b330')
  path('M718 313 A63 63 0 1 0 754 398 A60 60 0 0 1 718 313','#fff4cc')
}

// Draw windows, roof equipment and reflections in three rows along the water.
function skyline(b,night) {
  const {box,dot,glow,wash}=b
  for(let row=0;row<3;row++) {
    const colors=night?['#334f76','#1e395f','#102644']:['#a97577','#605679','#303955']
    for(let i=0,x=-810;x<1930;i++) {
      const seed=i+row*81,w=30+Math.floor(92*R(seed))
      const h=(90+(row===1?310:166)*R(seed+360))*(row===2?.72:1)
      const y=1040-h
      box(x,y,w+1,h+1,colors[row])
      box(x+4,y-8,w*.52,10,colors[row])
      box(x+w*.78,y-32,2,34,colors[row])
      if(i%4===1)dot(x+w*.78,y-32,2.6,'#ff9b65')
      box(x+w*.71,y,w*.29,h,'#09133736')
      for(let u=x+6;u<x+w-9;u+=13) for(let v=y+9;v<1036;v+=17) {
        const z=R(u*43+v)
        if(z<(night?.38:.19)) box(u,v,6,8,z<.08?'#ffd493':z<.22?'#ee9c6d99':'#9fcffc55')
      }
      x+=w
    }
  }
  box(-800,1040,2700,270,wash(1040,270,night?'#28446c':'#976278','#14203c'))
  for(let i=0;i<150;i++) {
    const x=R(i+300)*2700-800
    dot(x,1037,3,'#ffd684');glow(x,1037,24,'#ff862799')
    for(let j=0;j<14;j++)box(x-10+R(i+j)*16,1045+j*R(i*7)*13,R(i*19+j)*19,2.3,'#ffcf845a')
  }
}

// Paint a branching tree with fine twigs and clusters of overlapping leaves.
function tree(b,seed,x,y,length,angle,width,depth,night) {
  const {c,path,dot}=b
  const dx=Math.sin(angle)*length,dy=-Math.cos(angle)*length
  c.save();c.translate(x,y)
  path('M0 0 Q'+(dx*.4-11)+' '+dy*.45+' '+dx+' '+dy,'#10172a',width)
  if(depth>0) {
    for(let j=-1;j<=1;j++)tree(b,seed*3+j+1,dx,dy,length*(.54+R(seed+j)*.21),angle+j*.53+.33*(R(seed*4+j)-.5),width*.58,depth-1,night)
  } else {
    for(let i=0;i<26;i++) {
      const a=R(i+seed)*6.28,r=R(seed*2+i)*78
      dot(dx+Math.cos(a)*r,dy+Math.sin(a)*r*.65,7+R(i)*14,night?'#09152cec':i%6?'#17192eeb':'#6c3444ad',4+R(seed+i)*5,a)
    }
  }
  c.restore()
}

// Cache the landscape, with slivers of cloud, metal railings and textured pavement.
export function landscape(night,closing=false) {
  const key=night+'-'+closing
  if(cache.has(key))return cache.get(key)
  const b=layer(2680,2120),{c,box,dot,path,glow,wash}=b
  c.translate(800,100)
  box(-800,-100,2680,2170,night?wash(0,1150,'#050f29','#143464','#335682','#d58a75'):wash(-80,1020,'#101832','#2c4070','#806181','#ee8063','#ffcc84'))
  if(!night) {
    glow(690,828,430,'#ffb25bea');dot(690,825,83,'#ffe2a4')
  }
  for(let i=0;i<56;i++) {
    const x=R(i)*2700-800,y=245+R(i+13)*550
    for(let j=0;j<9;j++)dot(x+j*31,y+R(i*j)*16,36+R(i+j)*110,night?'#ffc8cb07':'#ffd6ba10',3+R(i+j*2)*10,-.035)
  }
  if(closing)c.translate(0,440)
  skyline(b,night)
  if(closing) {
    box(-800,1475,2700,600,'#071329')
    box(495,720,336,900,'#071329');box(540,686,143,40,'#071329')
    box(530,620,5,103,'#071329');box(505,638,79,4,'#071329')
  } else {
    box(-800,1200,2700,880,wash(1200,630,night?'#28324a':'#604153','#141b32','#080f21'))
    for(let i=0;i<2200;i++) box(R(i)*2700-800,1210+R(i+99)*680,2+R(i+1)*42,1+R(i+4)*2,'#ffd2a214')
    for(let x=-800;x<1870;x+=98)box(x,1080,8,124,ink)
    box(-800,1080,2700,12,ink);box(-800,1150,2700,5,ink)
    for(const x of [-590,25,1070,1640]) tree(b,x+602,x,1240,463,x===25?-.18:.12,71,5,night)
    for(let i=0;i<520;i++) {
      const x=R(i)*2700-800
      if(x>128&&x<945)continue
      dot(x,1210-R(i+76)*136,28+R(i+2)*30,night?'#091932':'#222039',41,R(i)*3)
    }
    glow(242,1308,460,'#ffaa524a')
    for(let i=0;i<270;i++) {
      const x=R(i)*1680-300,y=1220+R(4*i)*580
      dot(x,y,5+R(3*i)*15,i%3?'#c4673f81':'#ffa14a85',1+R(7*i)*4,R(i*9)-.5)
    }
  }
  cache.set(key,c.canvas)
  return c.canvas
}

// Suspend a row of lamps from a curved wire.
function garland(b,t) {
  const {path,dot,glow,box}=b
  path('M-710 45 Q540 604 1790 45','#060f21',5)
  for(let i=0;i<=26;i++) {
    const a=i/26,x=-710+2500*a,y=45+1118*a*(1-a)
    box(x-4,y,8,22,ink);glow(x,y+28,78,'#ff962875')
    dot(x,y+29,9+Math.sin(i+t)*1.3,'#ffdd91',13)
    dot(x-1,y+27,5,'#fff9cf',8)
  }
}

// Build a Victorian street light with an iron cap and a flickering glass lantern.
function lamp(b,t,pulse) {
  const {c,path,box,dot,glow,wash}=b
  c.save();c.translate(249,569)
  path('M-9 60 L-16 643 L-37 702 H37 L16 643 L9 60Z',ink)
  box(-27,655,54,53,ink,11);box(-40,704,80,11,ink,4)
  for(const y of [108,124,609,635])box(-20,y,40,9,ink,3)
  path('M-68 -75 H68 L43 75 L0 116 L-43 75Z',ink)
  path('M-55 -68 H55 L35 63 H-35Z',wash(-68,131,'#ffe3a1','#fff9cc','#ffb243'))
  path('M-23 -70 L-15 65 M23 -70 L15 65','#643924',5)
  path('M-87 -75 L-30 -121 L0 -142 L30 -121 L87 -75Z',ink);dot(0,-146,10,ink)
  c.globalAlpha=.87+.05*Math.sin(8*t)+pulse*.08
  if(t>0&&Math.sin(3*t)> .96)c.globalAlpha*=.68+.28*Math.sin(t*32)
  glow(0,0,365,'#ff99387a');glow(0,0,149,'#ffb037b0')
  path('M-37 66 L-338 721 H394 L37 66Z',wash(65,655,'#ffbf652b','#ffce6d05'))
  c.restore()
}

// Draw the seated figure in profile, with a lit cheek, cable and a moving smile.
function figure(b,t,smile,pulse) {
  const {c,path,box,dot,wash,glow,heart}=b
  const rim='#efa66c',dark='#090f23'
  for(const x of [342,863]) {
    box(x,1010,20,330,ink,6);box(x-8,1325,36,9,ink)
  }
  for(let i=0;i<4;i++) {
    box(295,1010+i*42,635,35,'#382535',5)
    box(295,1010+i*42,635,4,'#b3694a')
    for(const x of [352,874])dot(x,1026+i*42,4,'#111528')
  }
  box(270,1183,692,30,'#120f23',5);box(270,1182,692,5,'#e29555')
  dot(604,1344,380,'#04091a87',23)
  path('M465 1120 Q521 1065 645 1110 L737 1133 Q760 1138 770 1168 L818 1299 L764 1310 L701 1202 L542 1193Z',dark)
  path('M400 1111 Q471 1128 616 1114 Q709 1102 704 1179 L689 1312 L621 1312 L628 1201 L453 1187 Q398 1187 400 1111',wash(1100,212,'#25304a','#0e172b'))
  path('M628 1200 L658 1185 L636 1216 L624 1298 M704 1169 L683 1308',dark,5)
  for(const [x,y] of [[624,1294],[760,1285]]) {
    c.save();c.translate(x,y)
    path('M0 0 H60 Q71 15 112 21 Q130 28 125 43 H-6Z',dark)
    path('M-4 40 H125 M65 15 L58 23 M76 18 L70 26','#b6ad9c',5);c.restore()
  }
  c.save();c.translate(0,Math.sin(t*2)*2)
  path('M400 1165 Q381 1109 398 996 Q375 936 437 891 L500 858 Q554 861 573 914 L604 1054 L576 1149 Q479 1175 400 1165',wash(910,245,'#294360','#15223d','#101831'))
  path('M401 1143 Q373 1024 411 952 L423 915 Q430 902 455 893',rim,5)
  path('M466 897 Q504 842 484 803 L568 827 L549 926Z','#181629')
  c.save();c.translate(505,824);c.rotate(.18-smile*.18);c.translate(-505,-824)
  path('M467 794 Q475 737 553 739 Q603 746 591 815 L603 829 L591 834 Q589 876 570 876 L501 851Z',wash(763,109,'#151529','#3e2938','#5b3a40'))
  path('M590 803 L590 812 L603 829 L591 834 Q589 876 570 876 L550 869','#ffc38b',3)
  path('M441 846 Q412 837 408 800 L392 803 Q410 792 422 758 L409 755 Q432 730 461 718 Q461 707 450 699 Q474 703 480 716 Q519 686 570 717 Q602 717 618 766 L603 755 Q617 773 596 800 L588 778 Q575 802 545 802 L555 783 L514 820 L501 807 L501 847 L470 869 L473 844 L442 865Z',dark)
  path('M414 791 Q431 710 494 713 Q525 697 558 712 M455 729 Q417 732 405 764',rim,4)
  dot(500,819,15,'#623d43',19);dot(500,819,8,'#ffe5be');box(496,819,7,22,'#ffe5be',3)
  path('M557 808 Q568 816 577 809','#090f20',4)
  path('M565 '+(846-smile*6)+' Q575 '+(846+smile*9)+' 586 846',smile>.3?'#ffd5ac':'#1f1625',3.5)
  c.restore()
  path('M508 889 Q442 854 412 893 Q374 911 364 985 L429 974 L511 926 L576 958 L555 916Z','#182740')
  path('M367 979 Q373 890 443 887 L492 899',rim,5)
  path('M534 1038 Q561 1043 630 1009 L669 982 L684 1001 L639 1053 L555 1093Z','#5b3941')
  path('M455 964 Q486 947 508 972 L559 1041 L624 1010 L646 1053 Q561 1125 528 1105 L439 1016Z','#233551')
  path('M440 1019 L520 1105 Q544 1128 588 1093 M550 1049 L525 1052 M512 1004 L547 1043',dark,6)
  path('M496 838 C485 1000 542 1168 670 1008','#f6d7b0',3)
  glow(680,964,107,'#66eac73f')
  path('M632 1013 Q644 974 665 971 Q673 961 697 980 L681 1009 L646 1037Z','#734750')
  path('M640 1004 Q662 958 680 975','#ffb886',4)
  if(!smile)heart(471,955,10+pulse*6,'#ff9674')
  c.restore()
}

// Paint the moving foreground against the cached park.
export function park(b,t,night,pulse,smile,drop) {
  const {c,box,path,dot,glow}=b
  c.drawImage(landscape(night),-800,-100)
  stars(b,t,night)
  if(night)garland(b,t)
  lamp(b,t,pulse);figure(b,t,smile,pulse)
  for(let i=0;i<38;i++) {
    const q=(R(i+577)+t*(.047+R(i)*.048))%1
    const x=R(i+426)*1800-440+Math.sin(t+i*3)*69+q*300,y=q*1470-85
    c.save();c.translate(x,y);c.rotate(i+2*Math.sin(t+i));c.scale(.4+R(i),Math.cos(i+t*2))
    path('M-18 0 Q-6 -17 18 0 Q-3 15 -18 0',i%2?'#d97044':'#ffc26c');c.restore()
  }
  for(let i=0;i<48;i++) {
    const x=R(i+13)*1900-425+24*Math.sin(t+i),y=R(i+83)*940+295+21*Math.cos(i+t)
    dot(x,y,R(i)*2.8+.8,'#ffda97ac');glow(x,y,17,'#ffab3235')
  }
  c.save();c.translate(688,965+drop);c.rotate(.22)
  box(-30,-53,60,106,ink,9);box(-26,-49,52,98,'#275c5b',6);box(-21,-26,42,25,'#f3d8b2',4);box(-17,-16,24,2,ink);box(-17,-11,15,2,ink);box(-17,20,31,2,'#bdf2ce')
  c.restore()
}
