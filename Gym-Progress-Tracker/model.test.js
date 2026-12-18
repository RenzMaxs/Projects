import {test} from 'node:test'
import assert from 'node:assert/strict'
import {factor,rounded,progress,stats,week,defaults,exercises} from './public/model.js'

// Create a workout fixture for a given day.
function workout(date,kg,reps) {
  return {date,id:date,items:[{name:'Squat',sets:[{kg,reps}]}]}
}

// Verify the week starts on Monday and crosses the year correctly.
test('Sunday belongs to the previous Monday',()=>{
  const days=week(0,new Date(2027,0,3))
  assert.equal(days[0],'2026-12-28')
  assert.equal(days[6],'2027-01-03')
})

// Check total volume and records after a history correction.
test('records follow edits, ties and deletions',()=>{
  const a=workout('2025-12-01',70,5)
  const b=workout('2025-12-02',70,6)
  assert.equal(stats(b).volume,420)
  assert.equal(progress([b,a]).get('Squat').id,b.id)
  a.items[0].sets.push({kg:85,reps:1})
  assert.equal(progress([b,a]).get('Squat').best,85)
  assert.equal(progress([b]).get('Squat').best,70)
  assert.equal(stats(a).sets,2)
})

// Check that a bodyweight set and unit changes remain meaningful.
test('body weight and pounds',()=>{
  assert.equal(progress([workout('2025-01-01',0,10)]).get('Squat').reps,10)
  assert.equal(rounded(100*factor('lb')),220.46)
  assert.equal(rounded(220.46/factor('lb')),100)
})

// Confirm all quick starts can be rebuilt using the search list.
test('routine names resolve to built-in exercises',()=>{
  for (const r of defaults) for (const name of r.items) assert.ok(Object.values(exercises).flat().includes(name))
})
