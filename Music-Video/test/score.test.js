import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {parseText,plan,detect,storyboard} from '../src/score.js'
import {example} from '../src/demo.js'

// Build a regular grid with a known interval for the tests.
function fixture() {
  const {config,groups}=example()
  const beats=[]
  for(let i=0;i<32;i++)beats.push(i*.75)
  const board=JSON.parse(readFileSync('scenes.json','utf8'))
  return {config,groups,analysis:{bpm:80,beats},board}
}

// Verify the two heading styles, repeated sections and exact character preservation.
function grouping(){
  const data='\uFEFFVerse\r\n0\r\nPre-Chorus\r\n  A  \r\nChorus\r\nB\r\n[Chorus 2]\r\nC\r\n[Outro]\r\nD (E)'
  assert.deepEqual(parseText(data),[['  A  '],['C'],['D (E)']])
  assert.deepEqual(parseText(data,'first')[1],['B'])
  assert.deepEqual(parseText('A\n\nB\n\nC'),[['A'],['B'],['C']])
}

// Test a nonzero phase and multiple accents in a synthetic drum loop.
function tempo(){
  const x=new Float32Array(144000)
  for(let i=1200;i<x.length;i+=9000)for(let j=0;j<600;j++)x[i+j]=Math.exp(-j/90)*Math.sin(.044*j)
  const result=detect(x)
  assert.ok(Math.abs(result.bpm-80)<.2)
  for(const [i,b] of result.beats.entries())assert.ok(Math.abs(b-.1-i*.75)<.015)
}

// Check automatic cuts, manual overrides, cue spacing and clean endpoints.
function cuts(){
  const {config,groups,analysis,board}=fixture()
  config.sections.chorus.lines=[0,null,5.8]
  const film=plan(config,groups,24,analysis)
  storyboard(film,board)
  assert.equal(film.frames,720)
  assert.equal(film.sections[1].captions[1].start,3)
  assert.equal(film.sections[1].captions[2].start,5.8)
  for(const [i,s] of film.scenes.entries()){
    assert.equal(s.start,film.scenes[i-1]?.end??0)
    assert.ok(analysis.beats.includes(s.start))
  }
  assert.equal(film.scenes.at(-1).end,film.seconds)
  board.scenes[1].start=3.24
  storyboard(film,board)
  assert.equal(film.scenes[0].end,3.24)
}

// Reject reversed caption times before opening the encoder.
function invalid(){
  const {config,groups,analysis}=fixture()
  config.sections.chorus.lines=[0,6,2]
  // Build the invalid plan inside the assertion.
  function build(){plan(config,groups,24,analysis)}
  assert.throws(build,/increasing/)
}
test('private text parsing',grouping)
test('tempo and phase',tempo)
test('frame and scene boundaries',cuts)
test('invalid timings',invalid)
