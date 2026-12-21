import {createServer} from 'node:http'
import {readFileSync, mkdirSync, mkdtempSync, rmSync} from 'node:fs'
import {once} from 'node:events'
import {prepare} from './audio.js'
import {render} from './render.js'

const [task,...options]=process.argv.slice(2)
const demo=options.includes('--demo'), wide=options.includes('--wide')
mkdirSync('output',{recursive:true})
mkdirSync('.work',{recursive:true})
const dir=mkdtempSync('.work/session-')

// Remove the temporary audio after the preview closes or the render finishes.
function clean() {
  rmSync(dir,{force:true,recursive:true})
}
process.on('exit',clean)

// Stop the local server when the user presses Ctrl+C.
function stop() {
  process.exit(0)
}
process.on('SIGINT',stop)
process.on('SIGTERM',stop)

// Expose only the film, edited audio and local drawing assets on loopback.
function serve({film,audio}) {
  const routes=new Map()
  // Cache the small, fixed set of files allowed in the browser.
  function file(url,path,type) {
    routes.set('/'+url,[readFileSync(path),type])
  }
  file('','web/index.html','text/html')
  file('style.css','web/style.css','text/css')
  for(const name of ['preview','film','art','apps','brush']) file(name+'.js','web/'+name+'.js','text/javascript')
  file('three.js','node_modules/three/build/three.core.js','text/javascript')
  file('gsap.js','node_modules/gsap/dist/gsap.min.js','text/javascript')
  file('ink.woff2','node_modules/@fontsource/caveat/files/caveat-latin-500-normal.woff2','font/woff2')
  file('serif.woff2','node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-500-italic.woff2','font/woff2')
  file('ui.woff2','node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2','font/woff2')
  file('sound.wav',audio,'audio/wav')
  routes.set('/film',[Buffer.from(JSON.stringify(film)),'application/json'])
  // Support seeking in browsers that read only part of the audio at a time.
  function reply(req,res) {
    const item=routes.get(req.url.split('?')[0])
    if (!item || !/^127\.0\.0\.1:\d+$/.test(req.headers.host)) return res.writeHead(404).end()
    const [data,type]=item
    const headers={'Content-Type':type,'Cache-Control':'no-store','Accept-Ranges':'bytes','Cross-Origin-Resource-Policy':'same-origin'}
    const bytes=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
    if (!bytes) return res.writeHead(200,{...headers,'Content-Length':data.length}).end(data)
    const a=Number(bytes[1]),b=Math.min(Number(bytes[2]||data.length-1),data.length-1)
    if (a>b) return res.writeHead(416).end()
    res.writeHead(206,{...headers,'Content-Length':b-a+1,'Content-Range':'bytes '+a+'-'+b+'/'+data.length}).end(data.subarray(a,b+1))
  }
  return createServer(reply)
}

// Use a temporary port for a render and a stable address for the preview.
async function main() {
  const project=prepare(dir,demo,task==='analyze')
  if (!project) return
  const server=serve(project)
  server.listen(task==='render'?0:4173,'127.0.0.1')
  await once(server,'listening')
  const url='http://127.0.0.1:'+server.address().port+'/?format='+(wide?'wide':'portrait')
  if(task==='preview') {console.log('Preview '+url+'   (Ctrl+C to stop)');return}
  try { await render(project,dir,url,wide) }
  finally { server.close();server.closeAllConnections() }
}
try {await main()} catch(error) {console.error(error.message);process.exitCode=1}
