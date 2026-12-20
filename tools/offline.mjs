// Build the same entry point with lazy chunks folded into one inline module.
// Assets stay local, including the GLBs. The distributable has no server or CDN.
import { readFile, writeFile } from 'node:fs/promises'
import { resolve, posix } from 'node:path'
import assert from 'node:assert/strict'
import { build } from 'vite'

const root = resolve(import.meta.dirname,'..')
const read = (path,encoding) => readFile(resolve(root,path),encoding)
const base64 = source => Buffer.from(source).toString('base64')
const result = await build({
  root, logLevel:'warn', envDir:false,
  build:{
    write:false, copyPublicDir:false, modulePreload:false, assetsInlineLimit:0,
    cssCodeSplit:false, chunkSizeWarningLimit:1400,
    rolldownOptions:{ output:{ codeSplitting:false } },
  },
})
const files = result.output
const chunks = files.filter(f=>f.type==='chunk')
assert.equal(chunks.length,1)
const script = chunks[0].code.replaceAll(/<\/script/gi, '<\\/script')
const style = files.find(f=>f.fileName.endsWith('.css'))
const fonts = new Map(files.filter(f=>f.fileName.endsWith('.woff2')).map(f=>[f.fileName,f.source]))
const css = String(style.source)
  .replace(/,url\([^)]+\.woff\)\s*format\(["']?woff["']?\)/g,'')
  .replace(/url\(["']?([^)]+\.woff2)["']?\)/g,(_,path)=>{
    const font = fonts.get(posix.normalize(posix.join(posix.dirname(style.fileName),path)))
    assert.ok(font,'missing '+path)
    return 'url("data:font/woff2;base64,'+base64(font)+'")'
  })
  .replace(/url\(["']?(?:\.\.\/|\/)images\/(veylune|shrine)\.png["']?\)/g,
    (_,id)=>id==='veylune'?'var(--cover)':'var(--shrine)')
assert.doesNotMatch(css,/url\((?!["']?data:)/,'unexpected external CSS resource')

let assets=''
for (const path of ['images/veylune.png','images/shrine.png','models/heroine/mio.glb','models/heroine/mio-field.glb']) {
  const data = base64(await read('public/'+path))
  const mime = path.endsWith('.png')?'image/png':'model/gltf-binary'
  assets += `<script type="application/octet-stream" id="asset:${path}" data-mime="${mime}">${data}</script>\n`
}
const licenses = await Promise.all(['three','shippori-mincho'].map(id=>read('public/licenses/'+id+'.txt','utf8')))
const icon = base64(await read('public/mark.svg'))
const html = (await read('index.html','utf8'))
  .replace(/<link rel="preload"[^>]*>/,'')
  .replace('./mark.svg','data:image/svg+xml;base64,'+icon)
  .replace('</head>',()=>`<style>${css}</style></head>`)
  .replace(/<script type="module" src="\/src\/main\.ts"><\/script>/,()=>
    assets+'<script type="module">'+script+'</script>\n'+
    '<template id="third-party-notices"><pre>'+licenses.join('\n\n').replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre></template>')
assert.ok(html.includes('id="asset:models/heroine/mio.glb"'))
assert.doesNotMatch(html,/<script[^>]+src=/)
await writeFile(resolve(root,'VEYLUNE.html'),html)
console.log('VEYLUNE.html  '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
