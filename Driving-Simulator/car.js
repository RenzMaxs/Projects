import * as T from './vendor/three.module.min.js'
export function texture(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h
 paint(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
export function mesh(parent,geometry,material,x=0,y=0,z=0){
 const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m
}
export const flat=color=>new T.MeshBasicMaterial({color})
const cube=new T.BoxGeometry()
export function box(p,m,w,h,d,x,y,z){
 const o=mesh(p,cube,m,x,y,z);o.scale.set(w,h,d);return o
}
const dark=new T.MeshStandardMaterial({color:0x101117,roughness:.44})
const rubber=flat(0x0a090c)
const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(128,256,c=>{
 c.filter='blur(6px)';c.fillStyle='#100916dd';c.fillRect(16,15,96,226)
})})
// Horizontal body sections, with extra vertices on each rounded corner.
function shell(p,m,rows){
 const a=[],idx=[]
 rows.forEach(([y,w,front,rear,r],i)=>{
  for(let k=0;k<24;k++){
   const j=Math.floor(k/6),theta=(j+k%6/5)*Math.PI/2
   const n=a.length/3
   a.push((j===0||j===3?w-r:r-w)+r*Math.cos(theta),y,(j<2?rear-r:front+r)+r*Math.sin(theta))
   if(i){const b=k===23?n-23:n+1;idx.push(n-24,n,b,b,b-24,n-24)}
  }
 })
 const n=a.length/3-24
 for(let j=1;j<23;j++)idx.push(n,n+j+1,n+j)
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(idx);g.computeVertexNormals()
 return mesh(p,g,m)
}
export function vehicle(color,hero=false){
 const root=new T.Group(),p=new T.Group();root.add(p)
 mesh(root,new T.PlaneGeometry(3,5.8),shadow,0,.018,.1).rotation.x=-Math.PI/2
 const paint=new T.MeshPhysicalMaterial({color,roughness:.23,metalness:.11,clearcoat:.7,clearcoatRoughness:.18})
 const glass=new T.MeshStandardMaterial({color:0x162132,roughness:.16,metalness:.62})
 shell(p,dark,[[.14,.88,-2.37,2.31,.22],[.22,.965,-2.45,2.46,.23],[.38,.99,-2.44,2.49,.21]])
 shell(p,paint,[[.31,.97,-2.42,2.46,.18],[.39,1,-2.48,2.51,.19],[.57,1.045,-2.49,2.53,.19],[.64,1.03,-2.48,2.52,.2],[.69,1.015,-2.46,2.47,.15],[.92,1.005,-2.43,2.45,.14],[1,.98,-2.31,2.42,.13],[1.035,.94,-2.25,2.38,.16]])
 shell(p,glass,[[1.01,.89,-1.42,1.86,.22],[1.39,.717,-.68,.85,.16],[1.42,.69,-.58,.72,.16]])
 shell(p,paint,[[1.39,.738,-.68,.86,.15],[1.44,.7,-.62,.75,.14],[1.46,.6,-.52,.65,.11]])
 for(const side of [-1,1]){
  for(const z of [-1.47,1.47]){
   const wheel=mesh(root,new T.CylinderGeometry(.368,.368,.32,32),rubber,.861*side,.37,z)
   wheel.rotation.z=Math.PI/2
   if(hero){
    const rim=mesh(root,new T.CylinderGeometry(.235,.235,.33,20),dark,.866*side,.37,z)
    rim.rotation.z=Math.PI/2
   }
  }
  box(p,dark,.22,.108,.18,side*1.025,1.095,-.86)
  box(p,paint,.21,.058,.18,side*1.025,1.14,-.86)
  const pillar=box(p,paint,.135,.048,1.15,.72*side,1.212,1.34)
  pillar.rotation.order='YXZ';pillar.rotation.y=.13*side;pillar.rotation.x=.364
  if(!hero) box(p,flat(0xff2818),.51,.13,.05,side*.65,.83,2.46)
 }
 if(!hero)return root
 const decal=(map,w,h,y,z)=>mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}),0,y,z)
 const lights=decal(texture(1536,192,(c,w,h)=>{
  c.fillStyle='#0e0c11';c.beginPath();c.roundRect(0,0,w,h,44);c.fill()
  for(const x of [24,922]){
   c.shadowColor='#ff0015';c.shadowBlur=24;c.lineWidth=23;c.strokeStyle='#cc0013'
   c.beginPath();c.roundRect(x,33,590,122,36);c.stroke()
   c.strokeStyle='#ff3b36';c.lineWidth=12;c.stroke();c.strokeStyle='#ff9680';c.lineWidth=4;c.stroke()
   c.shadowBlur=0;c.fillStyle='#280e14';c.fillRect(x+24,64,540,60)
   c.fillStyle='#0c090d';c.fillRect(x+290,14,10,160)
  }
  c.fillStyle='#ddd5cd';c.font='bold 44px sans-serif';c.textAlign='center';c.fillText('D O D G E',768,111)
 }),1.92,.237,.829,2.48)
 root.userData.lights=lights.material
 shell(p,dark,[[1.029,.91,2.17,2.43,.08],[1.091,.96,2.32,2.52,.07],[1.115,.961,2.44,2.53,.04]])
 decal(texture(512,256,(c,w,h)=>{
  c.fillStyle='#151317';c.fillRect(0,0,w,h);c.strokeStyle='#aaa';c.lineWidth=7;c.strokeRect(8,8,496,240)
  c.fillStyle='#ffd589';c.textAlign='center';c.font='bold 36px sans-serif';c.fillText('ARIZONA',256,56)
  c.font='bold 108px sans-serif';c.fillText('DMN 170',256,183,444)
 }),.39,.19,.502,2.548)
 for(const side of [-1,1]){
  const x=.746*side
  box(p,dark,.35,.15,.11,x,.245,2.464)
  box(p,flat(0x999291),.286,.102,.05,x,.24,2.51)
  box(p,rubber,.254,.078,.05,x,.24,2.516)
  box(p,flat(0xa10b07),.214,.029,.03,x,.39,2.51)
  box(p,dark,.022,.114,.14,.42*side,.213,2.41)
 }
 for(const k of [-1,1]){
  box(p,dark,.225,.008,1.25,.132*k,1.46,.063)
  box(p,dark,.225,.006,.39,.132*k,1.036,2.005)
  box(p,dark,.225,.134,.01,.132*k,.984,2.459).rotation.x=-.155
  box(p,dark,.225,.096,.012,.132*k,.662,2.512).rotation.x=-.59
  box(p,dark,.225,.216,.012,.132*k,.502,2.532)
  box(p,rubber,.32,.26,.52,.803*k,.135,1.745)
 }
 const stop=box(p,flat(0x680705),.36,.019,.04,0,1.057,2.512)
 root.userData.stop=stop.material
 decal(texture(1024,512,c=>{
  const g=c.createLinearGradient(0,0,0,512);g.addColorStop(0,'#161826');g.addColorStop(.74,'#414153');g.addColorStop(1,'#1c1b24')
  c.fillStyle=g;c.fillRect(0,0,1024,512);c.fillStyle='#17171999'
  for(let i=0;i<15;i++)c.fillRect(0,30*i+40,1024,2)
 }),1.32,1.053,1.227,1.365).rotation.x=-1.204
 return root
}
