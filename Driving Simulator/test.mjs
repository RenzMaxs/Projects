import {step,fresh,mph,dt} from './drive.mjs'
import assert from 'node:assert/strict'

const s=fresh()
for(let i=0;i<10/dt&&!s.quarter;i++)step(s,true,false,0)
assert.equal(s.sixty.toFixed(2),'1.66')
assert.equal(s.quarter.toFixed(2),'8.91')
console.log('0–60',s.sixty,'quarter',s.quarter,'mph',s.v*mph)
const before=s.v
for(let i=0;i<240;i++)step(s,false,true,0)
assert.ok(s.v<before)
const off=fresh()
for(let i=0;i<3/dt;i++)step(off,true,false,-1)
assert.ok(off.x<=-6.3 && off.v<20)
for(let i=0;i<2/dt;i++)step(off,true,false,1)
assert.ok(off.x>-6.3)
const impact=fresh()
impact.traffic=[{d:6,x:0,v:18}]
impact.v=50
for(let i=0;i<16;i++)step(impact,true,false,0)
assert.ok(impact.hit && impact.v<18)
for(let i=0;i<600;i++)step(impact,true,false,1)
assert.ok(!impact.hit && impact.x>2)
console.log('Brake, shoulder, impact and recovery passed')
