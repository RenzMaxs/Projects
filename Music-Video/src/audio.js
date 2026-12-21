import {spawnSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {detect,parseText,plan,storyboard} from './score.js'
import {example,instrumental} from './demo.js'

// Run a local program without passing file names through a shell.
export function run(cmd,args,input) {
  const result=spawnSync(cmd,args,{input,windowsHide:true,maxBuffer:256*1024*1024})
  if (result.error) throw result.error
  if (result.status!==0) throw Error(cmd+' failed. '+result.stderr.toString().slice(-1200))
  return result
}

// Measure the integrated loudness and true peak without changing the samples.
export function measure(file) {
  const log=run('ffmpeg',['-hide_banner','-nostats','-i',file,'-vn','-af','loudnorm=I=-14:TP=-2:LRA=11:print_format=json','-f','null','-']).stderr.toString()
  const data=JSON.parse(log.slice(log.lastIndexOf('{'),log.lastIndexOf('}')+1))
  const level=Number(data.input_i), peak=Number(data.input_tp)
  if (!Number.isFinite(level+peak)) throw Error('The selection is silent or too quiet to measure.')
  return {level,peak}
}

// Trim on sample boundaries and round the length of each shot to whole frames.
function edit(source,film,dir) {
  const temp=join(dir,'cuts.wav'), audio=join(dir,'sound.wav')
  const chains=['[0:a:0]aresample=48000,aformat=channel_layouts=stereo,asetpts=N/SR/TB,asplit=3[a0][a1][a2]']
  for(const [i,s] of film.sections.entries()) {
    const fadeIn=i===0?.17:.025, fadeOut=i===2?Math.min(3.8,s.length*.4):.034
    const before=film.sections[i-1], after=film.sections[i+1]
    const inFilter=before?.end===s.start?'':',afade=t=in:d='+fadeIn
    const outFilter=after?.start===s.end?'':',afade=t=out:st='+(s.length-fadeOut)+':d='+fadeOut
    const n=s.count*1600, start=Math.round(s.start*48000)
    chains.push('[a'+i+']atrim=start_sample='+start+':end_sample='+(start+n)+',asetpts=N/SR/TB,apad=whole_len='+n+
      ',atrim=end_sample='+n+inFilter+outFilter+'[p'+i+']')
  }
  chains.push('[p0][p1][p2]concat=n=3:v=0:a=1,apad=whole_len='+film.frames*1600+'[cut]')
  run('ffmpeg',['-v','error','-i',source,'-filter_complex',chains.join(';'),'-map','[cut]','-map_metadata','-1','-c:a','pcm_f32le',temp])
  const {level,peak}=measure(temp)
  const gain=Math.min(-14-level,-2-peak)
  run('ffmpeg',['-v','error','-i',temp,'-af','volume='+gain+'dB','-c:a','pcm_s16le',audio])
  console.log('Mix target '+(level+gain).toFixed(1)+' LUFS, peak '+(peak+gain).toFixed(1)+' dBTP.')
  return audio
}

// Read private inputs at run time and print numbers only for timing adjustments.
export function prepare(dir,demo,analyzeOnly) {
  let config, groups
  if (demo) {
    ;({config,groups}=example())
    config.audio=join(dir,'original.wav')
    run('ffmpeg',['-v','error','-f','f32le','-ar','48000','-ac','2','-i','pipe:0',config.audio],instrumental())
  } else {
    config=JSON.parse(readFileSync(existsSync('timing.local.json')?'timing.local.json':'timing.json','utf8').replace(/^\uFEFF/,''))
    if (!existsSync(config.audio)) throw Error('Add your audio at '+config.audio+' or edit timing.json. Use --demo for the separate example.')
    if (!existsSync(config.lyrics)) throw Error('Add your private text at '+config.lyrics+' or edit timing.json.')
    groups=parseText(readFileSync(config.lyrics,'utf8'),config.occurrence)
  }
  const raw=run('ffmpeg',['-v','error','-i',config.audio,'-map','0:a:0','-ar','12000','-ac','1','-f','f32le','pipe:1']).stdout
  const samples=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
  const duration=samples.length/12000
  if (config.bpm!=null && !(Number.isFinite(config.bpm)&&config.bpm>=40&&config.bpm<=220)) throw Error('Use a BPM from 40 to 220.')
  if (config.firstBeat!=null&&!(Number.isFinite(config.firstBeat)&&config.firstBeat>=0&&config.firstBeat<duration)) throw Error('Check firstBeat in seconds.')
  const analysis=detect(samples,config.bpm,config.firstBeat)
  const film=plan(config,groups,duration,analysis)
  film.demo=demo
  storyboard(film,JSON.parse(readFileSync('scenes.json','utf8').replace(/^\uFEFF/,'')))
  film.duration=duration
  film.title=demo?'Park lights':groups[0].at(-1).trim().split(/\s+/).slice(-4).join(' ').replace(/\b[a-z]/g,capitalize)
  film.quiet=Math.round((config.quiet ?? 2.5)*30)/30
  if(!Number.isFinite(film.quiet)||film.quiet<0||film.quiet>15) throw Error('Use 0 to 15 seconds of quiet.')
  film.frames+=Math.round(film.quiet*30)
  film.seconds=film.frames/30
  const report={sourceSeconds:duration,bpm:analysis.bpm,sourceBeats:analysis.beats,scenes:film.scenes.map(sceneTimes),estimates:film.suggested,sections:{}}
  for(const s of film.sections) {
    const lines=[]
    for (const c of s.captions) lines.push(Number(c.start.toFixed(3)))
    report.sections[s.name]={start:s.start,end:s.end,lines}
  }
  console.log(demo?'Original demo':'Local edit',analysis.bpm.toFixed(2)+' BPM, '+film.seconds.toFixed(3)+' s')
  console.table(report.sections)
  writeFileSync('output/'+(demo?'demo-':'')+'analysis.json',JSON.stringify(report,null,2))
  if (!analyzeOnly) return {film,audio:edit(config.audio,film,dir)}
}

// Capitalize the title drawn from the end of the local refrain.
function capitalize(letter) {return letter.toUpperCase()}

// Report only cut identifiers and times.
function sceneTimes({id,start,end}) {return {id,start,end}}
