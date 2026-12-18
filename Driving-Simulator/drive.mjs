export const dt=1/240, mph=2.236936
export const road=d=>{
 const t=Math.max(0,d-435)
 return 38*(1-Math.cos(t/175))+12*(1-Math.cos(t/93))
}
export const slope=d=>(road(d+1)-road(d-1))/2
export const fresh=()=>({v:0,x:0,side:0,g:0,rpm:850,shift:0,d:0,t:0,hit:0,a:0,sixty:0,quarter:0,
 traffic:Array.from({length:12},(_,i)=>({d:[64,128,295,480][i]??540+(i-4)*107,x:[4,-4,4,0,-4,0][i%6],v:[25,29,23,27][i%4]}))})
const ratios=[4.71,3.14,2.1,1.67,1.29,1,.84,.67]
export function step(s,gas,brake,turn){
 if(!s.t&&(!gas||brake))return
 const off=Math.abs(s.x)>6.3, v=s.v
 const wheel=v*60/(2*Math.PI*.37)*3.09
 s.shift=Math.max(0,s.shift-dt)
 s.hit=Math.max(0,s.hit-dt)
 if(!s.shift){
  if(wheel*ratios[s.g]>(gas?6450:4100)&&s.g<7){s.g++;s.shift=.07}
  else if(s.g&&wheel*ratios[s.g-1]<(gas?5900:3900)){s.g--;s.shift=.09}
 }
 const rpm=Math.max(gas?3300:850,wheel*ratios[s.g])
 s.rpm+=(rpm-s.rpm)*dt*25
 // Torque envelope at the crank, limited by peak power and tire grip.
 const torque=945*1.35582*(1-.10*((rpm-4200)/3000)**2)
 const force=Math.min(torque*ratios[s.g]*3.09/.37,1025*745.7/Math.max(v,1))*.897
 const drag=.17+.00027*v*v
 const thrust=Math.min(19.6,force/1920)*(s.shift?.35:1)
 s.a=(brake?-11:gas?thrust:-.42)-drag
 if(off)s.a=(brake?-7:gas?3:0)-v*.55-drag
 s.v=Math.max(0,Math.min(96,v+s.a*dt))
 const bend=(slope(s.d+1)-slope(s.d-1))*.5*v*v
 const target=turn*Math.min(6,v*.32)
 const limit=off?6:10
 s.side+=Math.max(-limit,Math.min(limit,(target-s.side)*3.6+Math.max(-5,Math.min(5,bend*.82))))*dt-bend*dt
 s.side=Math.max(-7,Math.min(7,s.side,v*.4),-v*.4)
 s.x+=s.side*dt
 if(Math.abs(s.x)>8.1){
  s.x=Math.sign(s.x)*8.1
  if(Math.abs(s.side)>1&&!s.hit){s.v*=.62;s.hit=.45}
  s.side=0
 }
 const dist=(v+s.v)*.5*dt/Math.hypot(1,slope(s.d))
 if(!s.sixty&&s.v*mph>=60)s.sixty=s.t+dt*(60/mph-v)/(s.v-v)
 if(!s.quarter&&s.d+dist>=402.336)s.quarter=s.t+dt*(402.336-s.d)/dist
 s.t+=dt;s.d+=dist
 for(const car of s.traffic){
  car.d+=car.v*dt
  if(car.d<s.d-30)car.d+=1250
  if(car.d>s.d+1300)car.d-=600
  if(car.d<s.d-5 && car.d>s.d-16 && car.v>s.v && Math.abs(car.x-s.x)<2){
   // A slower player must not be overtaken through the chase camera.
   car.d=Math.min(car.d,s.d-12)
  }
  if(Math.abs(car.x-s.x)<1.92&&Math.abs(car.d-s.d)<4.85){
   if(!s.hit && !car.contact){s.v=Math.min(s.v*.5,car.v*.8);s.hit=.65}
   car.contact=true
   s.v=Math.min(s.v,car.v)
   car.d=s.d+4.85
  }else if(Math.abs(car.x-s.x)>2 || car.d-s.d>12)car.contact=false
 }
}
