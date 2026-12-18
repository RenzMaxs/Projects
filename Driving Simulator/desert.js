import * as T from './vendor/three.module.min.js'
import {mesh,box,texture,flat} from './car.js'
import {road,slope} from './drive.mjs'
export function desert(scene){
 scene.fog=new T.FogExp2(0xfda379,.00355)
 const sun=new T.DirectionalLight(0xffc48b,3.1)
 sun.position.set(-5,3,-4);scene.add(sun,new T.HemisphereLight(0xfff2ed,0xffaf91,1.95))
 const sky=mesh(scene,new T.SphereGeometry(900,48,24),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 v;
 float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float fbm(vec2 p){return noise(p)*.5+noise(p*2.1)*.25+noise(p*4.6)*.15+noise(p*9.3)*.1;}
 void main(){
 vec3 d=normalize(v);float h=max(d.y,0.);
 float r=length(d-normalize(vec3(-.175,.151,-1.)));
 vec3 col=mix(vec3(1.,.57,.29),vec3(.99,.51,.4),smoothstep(.0,.125,h));
 col=mix(col,vec3(.19,.37,.55),smoothstep(.08,.39,h));
 vec2 p=vec2(d.x*5.,h*43.+d.x*1.8);
 float clouds=fbm(p+fbm(p*2.)*.72);
 col=mix(col,vec3(1.,.71,.54),smoothstep(.52,.77,clouds)*.76);
 col+=vec3(1.,.59,.18)*(.38*exp(-5.*r)+.9*exp(-22.*r));
 col=mix(col,vec3(1.,1.,.91),1.-smoothstep(.031,.033,r));
 for(int j=0;j<3;j++){
 float f=float(j);float ridge=fbm(vec2(d.x*9.+f*33.,f))*(.104-.026*f)-.013;
 if(h<ridge)col=mix(vec3(.92,.54,.4),vec3(.71,.37,.32),f*.34)+vec3(.43,.25,.09)*exp(-5.*r);
 }
 gl_FragColor=vec4(col,1.);}`
 }))
 sky.renderOrder=5
 const env=texture(512,256,c=>{
  const g=c.createLinearGradient(0,0,0,256)
  for(const [k,v] of [[0,'#627fb0'],[.4,'#ffcd96'],[.47,'#fff8ce'],[.49,'#4e323d'],[.6,'#161325'],[1,'#483536']])g.addColorStop(k,v)
  c.fillStyle=g;c.fillRect(0,0,512,256)
 })
 env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;scene.environmentIntensity=.5
 let seed=35
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const asphalt=texture(1536,1024,(c,w,h)=>{
  c.fillStyle='#474351';c.fillRect(0,0,w,h)
  for(let i=0;i<5000;i++){
   c.fillStyle=rand()<.5?'#0e0d1808':'#ffc8a009'
   c.fillRect(rand()*w,rand()*h,rand()*4,rand()*500)
  }
  for(const x of [-6,6,-2,2]){
   c.fillStyle=x===-6?'#ffb32c':'#fff2db';c.fillRect(w/2+x*96-7,0,14,Math.abs(x)===2?355:h)
  }
  const data=c.getImageData(0,0,w,h)
  for(let i=0;i<w*h;i++){
   const n=(rand()-.5)*49+Math.cos(i%w/384*Math.PI*4)*3
   for(let k=0;k<3;k++)data.data[i*4+k]+=n
  }
  c.putImageData(data,0,0)
 })
 asphalt.wrapT=T.RepeatWrapping;asphalt.anisotropy=8
 mesh(scene,new T.PlaneGeometry(1300,900),flat(0xc98455),0,-.025,-360).rotation.x=-Math.PI/2
 const geometry=new T.PlaneGeometry(16,720,1,180).rotateX(-Math.PI/2)
 const highway=mesh(scene,geometry,new T.MeshBasicMaterial({map:asphalt}));highway.frustumCulled=false
 const dummy=new T.Object3D(),clr=new T.Color(),batches=[]
 let origin=-999
 function batch(geo,count,material=new T.MeshLambertMaterial()){
  const o=new T.InstancedMesh(geo,material,count);o.frustumCulled=false;scene.add(o);batches.push(o)
  return (x,y,d,w,h,l,color,angle=0,tilt=0)=>{
   dummy.position.set(x+road(d),y,-(d-origin));dummy.scale.set(w,h,l);dummy.rotation.set(0,angle,tilt);dummy.updateMatrix()
   o.setMatrixAt(o.count,dummy.matrix);o.setColorAt(o.count++,clr.set(color))
  }
 }
 const blocks=batch(new T.BoxGeometry(),2100),stones=batch(new T.IcosahedronGeometry(1),2200)
 const shades=batch(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),2200,flat(0x975443))
 const plant=batch(new T.CylinderGeometry(.85,1,1,7),1000)
 const mesa=new T.CylinderGeometry(1,1,1,48,14,true)
 const pos=mesa.attributes.position,colors=[]
 const profile=[.52,.56,.57,.59,.58,.59,.6,.62,.61,.65,.7,.72,.82,.92,1.12]
 const grooves=Array.from({length:48},()=>rand()*.19)
 for(let i=0;i<pos.count;i++){
  const row=Math.floor(i/49),j=i%49%48
  const f=profile[row]+grooves[j]+rand()*.025
  pos.setXYZ(i,pos.getX(i)*f,pos.getY(i)+grooves[j]*.16,pos.getZ(i)*f)
  colors.push(...clr.set([0xffbf8b,0xca6553,0xac5041,0xbe604d,0xd97952,0xc5694e,0xad534b][row%7]).toArray())
 }
 mesa.setAttribute('color',new T.Float32BufferAttribute(colors,3));mesa.computeVertexNormals()
 const cliff=batch(mesa,80,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}))
 const sign=mesh(scene,new T.PlaneGeometry(3.6,1.85),new T.MeshBasicMaterial({map:texture(768,384,(c,w,h)=>{
  c.fillStyle='#155949';c.fillRect(0,0,w,h);c.lineWidth=10;c.strokeStyle='white';c.strokeRect(10,10,w-20,h-20)
  c.textAlign='center';c.fillStyle='white';c.font='bold 94px sans-serif';c.fillText('Monument',384,125);c.fillText('Valley',384,231);c.font='bold 59px sans-serif';c.fillText('↑   NORTH',384,330)
 })}))
 function build(start){
  origin=start
  const {position,uv}=geometry.attributes
  for(let i=0;i<position.count;i++){
   const d=start-position.getZ(i)+316
   position.setX(i,road(d)+(i%2?8:-8));uv.setY(i,(d+2)/12)
  }
  position.needsUpdate=uv.needsUpdate=true
  for(const b of batches)b.count=0
  for(let n=start/20-2;n<start/20+33;n++){
   seed=(n+500)*7919%2147483647
   const d=n*20
   for(const side of [-1,1]){
    for(let i=0;i<5;i++){
     const z=d+i*4,x=9.3*side,a=-Math.atan(slope(z))
     blocks(x,.34,z,.13,.68,.17,0x493a38)
     blocks(x,.55,z+2,.14,.24,4.06*Math.hypot(1,slope(z)),0x918282,a)
     blocks(x,.67,z+2,.15,.045,4.06*Math.hypot(1,slope(z)),0xffd6a6,a)
     if(i%2===0)blocks(x*.99,.65,z,.08,.12,.08,0xff9d22)
    }
    for(let i=0;i<27;i++){
     const x=(9.7+rand()**2*65)*side,z=d+rand()*20,r=.07+rand()**3*1.65
     shades(x+r*.54,-.015,z-r*.6,2.6*r,1,1.6*r,0xffffff,.44)
     stones(x,.1*r,z,r,.65*r,r*.7,i%3?0x984f37:0x675331,rand())
    }
    if(rand()<.76&&!(n===1&&side===1)){
     const x=(12+rand()*20)*side,z=d+rand()*18,h=2+rand()*3
     shades(x+h*.4,-.012,z-h*.7,h*1.7,1,.42,0xffffff,1.05)
     plant(x,h/2,z,.22,h,.22,0x40452e)
     for(const k of [-1,1]){
      const y=h*(.26+rand()*.31)
      plant(x+k*.33,y,z,.15,.69,.15,0x474831,0,1.57)
      plant(x+k*.61,y+.46,z,.15,1.16,.15,0x474831)
     }
    }
    if(n%3===1||n%5===2){
     const h=12+rand()*42,x=side*(60+rand()*85)
     cliff(x,h*.45,d,18+rand()*40,h,34,0xf5b5a3,rand())
    }
   }
   if(n%2===0){
    blocks(-13,4,d,.2,8,.2,0x3d2929)
    blocks(-13,7.5,d,3.1,.14,.15,0x40292a)
    for(const x of [-14.3,-11.7]){
     blocks(x,7.65,d,.1,.5,.12,0x292329)
     const dx=road(d+40)-road(d)
     blocks(x+road(d)+dx/2-road(d+20),7.87,d+20,.035,.035,40*Math.hypot(1,dx/40),0x281920,-Math.atan(dx/40))
    }
   }
  }
  for(const b of batches)b.instanceMatrix.needsUpdate=b.instanceColor.needsUpdate=true
 }
 const posts=[-1,1].map(()=>box(scene,flat(0x514043),.11,2.8,.11,0,1.4,0))
 return d=>{
  const start=Math.floor(d/20)*20
  if(origin!==start)build(start)
  highway.position.z=d-origin-316
  for(const b of batches)b.position.z=d-origin
  const z=24+Math.floor((d+15)/700)*700
  sign.position.set(road(z)+11.8,3,d-z)
  posts.forEach((p,i)=>p.position.set(sign.position.x+i*2-1,1.4,d-z))
 }
}
