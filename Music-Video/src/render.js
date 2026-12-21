import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {statSync,renameSync} from 'node:fs'
import {run,measure} from './audio.js'
import {fps} from './score.js'

// Check every frame and both stream clocks, then decode the file end to end.
function verify(path,film,w,h) {
  const info=JSON.parse(run('ffprobe',['-v','error','-count_frames','-show_streams','-of','json',path]).stdout)
  const [v,a]=info.streams
  if (v?.codec_name!=='h264'||a?.codec_name!=='aac'||v.width!==w||v.height!==h||v.pix_fmt!=='yuv420p'||
      v.avg_frame_rate!==fps+'/1'||Number(v.nb_read_frames)!==film.frames||Number(a.sample_rate)!==48000)
    throw Error('Unexpected frame count, format or missing media stream.')
  for (const stream of [v,a]) {
    if (!(Math.abs(Number(stream.start_time))<.002&&Math.abs(Number(stream.duration)-film.seconds)<1/fps))
      throw Error('Stream timing mismatch.')
  }
  run('ffmpeg',['-xerror','-v','error','-i',path,'-f','null','-'])
  const {level,peak}=measure(path)
  if (peak>=0) throw Error('Encoded audio may clip. Reduce the gain in src/audio.js.')
  console.log(path.split('/').pop(),statSync(path).size+' bytes, '+v.duration+' s, '+film.frames+' frames, '+level+' LUFS, '+peak+' dBTP')
}

// Seek the same paused timeline for each frame and wait for the encoder to accept it.
async function encode(page,project,mp4) {
  const {film,audio}=project
  const ff=spawn('ffmpeg',['-nostdin','-v','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-i',audio,'-map','0:v:0','-map','1:a:0','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,noise=c0s=5:c0f=t+u',
    '-c:v','libx264','-preset','veryfast','-crf','18','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart','-map_metadata','-1',mp4],
    {stdio:['pipe','ignore','inherit'],windowsHide:true})
  const closed=once(ff,'close')
  let issue
  // Surface early encoder failures even while Chromium is working.
  function failed(error) {issue=error}
  ff.stdin.on('error',failed)
  page.on('pageerror',failed)
  try {
    for (let frame=0;frame<film.frames;frame++) {
      if (issue || ff.exitCode!=null) throw issue || Error('Encoder stopped early.')
      const jpeg=await page.evaluate('window.capture('+frame+')')
      if (!ff.stdin.write(Buffer.from(jpeg,'base64'))) await once(ff.stdin,'drain')
      if (frame%90===0) console.log(frame+' / '+film.frames)
    }
    ff.stdin.end()
    if ((await closed)[0]!==0||issue) throw issue || Error('Encoding failed.')
  } finally { if (ff.exitCode===null) ff.kill() }
}

// Produce both containers and publish only after both pass inspection.
export async function render(project,dir,url,wide) {
  const {film}=project, width=wide?1920:1080,height=wide?1080:1920
  const base=(film.demo?'demo-':'')+'confession-video'+(wide?'-wide':'')
  const mp4=dir+'/'+base+'.mp4', mov=dir+'/'+base+'.mov'
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,args:['--disable-gpu']})
  try {
    const page=await browser.newPage({viewport:{width,height}})
    await page.goto(url+'&capture=1',{timeout:120000})
    await page.waitForFunction('window.__ready || window.failure',null,{timeout:120000})
    const failure=await page.evaluate('window.failure')
    if(failure) throw Error(failure)
    await encode(page,project,mp4)
  } finally {await browser.close()}
  run('ffmpeg',['-v','error','-i',mp4,'-c','copy','-movflags','+faststart',mov])
  for (const file of [mp4,mov]) verify(file,film,width,height)
  for (const ext of ['.mp4','.mov']) renameSync(dir+'/'+base+ext,'output/'+base+ext)
  console.log('Ready in output/')
}
