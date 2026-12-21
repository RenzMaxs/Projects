export const keys = ['pre-chorus', 'chorus', 'outro']
export const fps = 30

// Group unmodified lines by heading, or accept exactly three blank-separated groups.
export function parseText(source, occurrence = "last") {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const blocks = [[], [], []]
  let index = -1
  let labeled = false
  const seen = new Set()
  for (const line of text.split('\n')) {
    const header = line.trim().match(/^\[([^\]]+)\]$/) ||
      line.trim().match(/^(verse|intro|outro|pre[- ]?chorus|chorus|bridge|instrumental|post[- ]?chorus)(?:\s*\d+)?:?$/i)
    if (header) {
      labeled = true
      const name = header[1].toLowerCase().replace(/^pre[\s-]?chorus/, 'pre-chorus').replace(/\s*\d+$/, '').trim()
      index = keys.indexOf(name)
      if (seen.has(index) && occurrence === "first") index = -1
      if (index >= 0) blocks[index] = []
      if (index >= 0) seen.add(index)
    } else if (index >= 0 && line.trim()) blocks[index].push(line)
  }
  if (!labeled) {
    const parts = text.replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g, '').split(/\n(?:[ \t]*\n)+/)
    if (parts.length === 3) return parts.map(splitLines)
  }
  for (const [i, group] of blocks.entries()) {
    if (!group.length) throw Error('Missing [' + keys[i] + '] in your text file. See README.md for the three headings.')
  }
  return blocks
}

// Keep all characters in each nonempty line.
function splitLines(block) {
  return block.split('\n')
}

// Measure positive changes in bass, midrange and treble every five milliseconds.
function onsets(samples) {
  const env = new Float32Array(Math.floor(samples.length / 60))
  const previous = [0,0,0]
  let bass = 0, high = 0
  for (let i = 0; i < env.length; i++) {
    const power = [0,0,0]
    for (let j = i*60; j < (i+1)*60; j++) {
      const v = samples[j]
      bass += .075 * (v - bass)
      high += .52 * (v - high)
      power[0] += bass*bass
      power[1] += (high-bass)**2
      power[2] += (v-high)**2
    }
    for (let k = 0; k < 3; k++) {
      const level = Math.log1p(150*power[k])
      env[i] += Math.max(0, level - previous[k]) * (k === 0 ? 1.5 : 1)
      previous[k] += .32*(level - previous[k])
    }
  }
  return env
}

// Find the strongest repeating interval and the time of its first beat.
export function detect(samples, bpm, firstBeat) {
  const env = onsets(samples)
  const corr = new Float64Array(640)
  for (let lag=1; lag<corr.length; lag++) {
    for (let i=lag; i<env.length; i++) corr[lag] += env[i]*env[i-lag]
  }
  let best = 0, period = 150
  for (let lag=80; lag<=212; lag++) {
    const score = corr[lag] + .48*corr[2*lag] + .24*corr[3*lag]
    if (score > best) { best=score; period=lag }
  }
  if (!best) throw Error('No audible rhythm detected. Check the audio file.')
  let max = -1, phase = 0, step = period
  // Refine the interval against the entire track to avoid cumulative rounding drift.
  const low = bpm == null ? period-1.5 : 12000/bpm
  const high = bpm == null ? period+1.5 : low
  for (let p=low; p<=high+.00001; p+=.01) {
    const votes = new Float64Array(Math.round(p))
    for (let i=0; i<env.length; i++) votes[Math.round(i%p)%votes.length] += env[i]
    for (let i=0; i<votes.length; i++) {
      let count=0
      for (let j=-6;j<=6;j++) count += (7-Math.abs(j))*votes[(i+j+votes.length)%votes.length]
      if (count>max) {max=count; phase=i; step=p}
    }
  }
  const origin = firstBeat ?? phase/200
  const beats = []
  for (let n=0; ; n++) {
    const at=origin+n*step/200
    if (at >= samples.length/12000) break
    let hit=Math.round(at*200)
    if (firstBeat == null) {
      const center=hit
      for(let j=center-8;j<=center+8;j++) {
        if (env[j]*(1-Math.abs(center-j)/12)>env[hit]) hit=j
      }
    }
    beats.push(firstBeat == null ? hit/200 : at)
  }
  return {bpm:12000/step, beats}
}

// Return the closest beat, leaving an empty grid alone.
function nearest(grid, t) {
  let result=t, distance=Infinity
  for (const b of grid) if (Math.abs(b-t)<distance) { result=b; distance=Math.abs(b-t) }
  return result
}

// Start from rough musical landmarks, snapping only suggestions to the beat grid.
export function suggest(seconds, beats, occurrence="last") {
  if (occurrence==="last") {
    const a=nearest(beats,.56*seconds), b=nearest(beats,.649*seconds), c=nearest(beats,.794*seconds)
    return [[a,b],[b,c],[c,nearest(beats,seconds*.956)]]
  }
  const pre=nearest(beats,.225*seconds), hook=nearest(beats,.307*seconds)
  return [[pre,hook],[hook,nearest(beats,.397*seconds)],[nearest(beats,.80*seconds),seconds]]
}

// Fill missing cue times between manual anchors and favor beats for automatic lines.
function cues(lines, overrides, length, beats, name) {
  if (!Array.isArray(overrides) || overrides.length>lines.length) throw Error('Check the lines array for '+name)
  const times = [overrides[0] ?? 0]
  let anchor=0
  for(let i=1;i<=lines.length;i++) {
    const end = i===lines.length ? length : overrides[i]
    if (end==null) continue
    const start=times[anchor], gap=(end-start)/(i-anchor)
    if (!Number.isFinite(end)||!Number.isFinite(start)||start<0||gap<1/fps) throw Error('Use increasing line offsets inside '+name)
    for(let j=anchor+1;j<i;j++) {
      const raw=start+gap*(j-anchor), beat=nearest(beats,raw)
      times[j]=Math.abs(beat-raw)<gap*.45 ? beat : raw
    }
    times[i]=end
    anchor=i
  }
  const result=[]
  for (const [i,text] of lines.entries()) result.push({text,start:times[i],end:times[i+1]})
  return result
}

// Build the exact same edit list for the preview, audio and video.
export function plan(config, groups, seconds, analysis) {
  const suggested=suggest(seconds,analysis.beats,config.occurrence)
  const sections=[]
  let frames=0
  for (const [i,name] of keys.entries()) {
    const settings=config.sections[name]
    const start=settings.start ?? suggested[i][0], end=settings.end ?? suggested[i][1]
    if (!Number.isFinite(start)||!Number.isFinite(end)||start<0||end-start<1||end>seconds+.001)
      throw Error('Check '+name+' start/end seconds against the source length of '+seconds.toFixed(3)+' s.')
    const count=Math.round((end-start)*fps), length=count/fps
    const beats=[]
    for (const b of analysis.beats) if (b>=start&&b<start+length) beats.push(b-start)
    const captions=cues(groups[i],settings.lines ?? [],length,beats,name)
    const responses=settings.responses ?? []
    for(const [j,t] of responses.entries()) {
      if(t!=null && (!Number.isFinite(t)||t<0||!captions[j]||t>=captions[j].end-captions[j].start))
        throw Error('Check the response delay for line '+(j+1)+' of '+name)
    }
    sections.push({responses,name,start,end,length,offset:frames/fps,count,beats,captions})
    frames+=count
  }
  return {frames,seconds:frames/fps,sections,bpm:analysis.bpm,suggested}
}

// Resolve automatic cuts against each section's grid and keep exact manual offsets.
export function storyboard(film,board) {
  const scenes=[]
  const valid=new Set(['dusk','music','videos','doc','chat','night','sky'])
  for(const item of board.scenes) {
    if (!valid.delete(item.id)|| !keys.includes(item.section)) throw Error('Check scene ID and section in scenes.json')
  }
  if(valid.size || !board.message.length) throw Error('Keep all seven scenes and a message in scenes.json')
  for(const [index,section] of film.sections.entries()) {
    const items=[]
    for(const item of board.scenes) if(item.section===section.name) items.push(item)
    if(!items.length) throw Error('Each section needs a scene.')
    let start=0
    for(const [i,item] of items.entries()) {
      const next=items[i+1]
      if (item.start!=null && item.start!==start) throw Error('Conflicting scene start for '+item.id)
      let end=item.end ?? next?.start
      if(end==null) {
        let target=section.length*(i+1)/items.length
        if(next?.id==='sky' && section.captions.length>1) target=section.captions.at(-1).start
        end=next ? nearest(section.beats,target) : section.length
      }
      if(!Number.isFinite(end)||end-start<.45||end>section.length+.001||(!next&&Math.abs(end-section.length)>.001))
        throw Error('Check scene bounds for '+item.id+'. Use null for the first start and final end.')
      scenes.push({...item,index,start:section.offset+start,end:section.offset+end})
      start=end
    }
  }
  film.scenes=scenes
  film.message=board.message
}
