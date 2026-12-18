import {readFileSync,writeFileSync} from 'node:fs'
const read=name=>readFileSync(name,'utf8')
const modules=Object.fromEntries(['vendor/three.core.min.js','vendor/three.module.min.js','drive.mjs','car.js','desert.js','game.js'].map(name=>['./'+name,read(name)]))
// Resolve imports to browser-local URLs in dependency order for file:// play.
const bootstrap=`
const urls=new Map()
for(let [name,source] of Object.entries(${JSON.stringify(modules).replaceAll('<','\\u003c')})){
 source=source.replaceAll('./three.core.min.js','./vendor/three.core.min.js')
 for(const [path,url] of urls)source=source.replaceAll(path,url)
 urls.set(name,URL.createObjectURL(new Blob([source],{type:'text/javascript'})))
}
await import(urls.get('./game.js'))
`
writeFileSync('Demon-170.html',read('index.html')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
 .replace('<script src="vendor/gsap.min.js"></script>',()=>'<script>'+read('vendor/gsap.min.js')+'</script>')
 .replace('<script type="module" src="game.js"></script>',()=>'<script type="module">'+bootstrap+'</script>')
 .replace('</html>','<!--'+read('vendor/three-license.txt')+'--></html>'))
