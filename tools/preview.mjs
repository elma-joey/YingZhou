import {readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs'
import {JSDOM,VirtualConsole} from 'jsdom'
import assert from 'node:assert/strict'
const dir='entry/src/main/resources/rawfile/'
const home=dir+'home/'
const licenses=['LICENSE','LUCIDE-LICENSE.txt',...readdirSync('vendor/licenses').map(s=>'licenses/'+s)]
write(dir+'NOTICE.txt',licenses.map(f=>f+'\n'+read('vendor/'+f,'utf8')).join('\n\n'))
const assets={}
for(const file of readdirSync(dir+'icons')){
 assets[file.slice(0,-4)]='data:image/svg+xml;base64,'+read(dir+'icons/'+file).toString('base64')
}
const template=read(home+'index.html','utf8')
const js=read(home+'home.js','utf8').replace("location.protocol==='file:'||window.YZ_PREVIEW===true","window.YZ_PREVIEW===true")
const css=read(home+'home.css','utf8').replace('lake.jpg','data:image/jpeg;base64,'+read(home+'lake.jpg').toString('base64'))
function generate(preview){
  const desktop=preview?'@media(min-width:640px){body{background:#080f11;padding:18px}#main{width:394px;min-height:790px;background:#101719;border:1px solid #2c3d41;border-radius:28px;box-shadow:0 20px 60px #0006} .lake{height:245px}}':''
  return template.replace('<link rel="stylesheet" href="home.css">',()=>'<style>'+css+desktop+'</style>')
    .replace('<script src="home.js"></script>',()=>'<script>window.YZ_PREVIEW='+preview+';window.YZ_ASSETS='+JSON.stringify(assets)+';\n'+js+'</script>')
}
write(dir+'start.html',generate(false))
const {artwork}=await import('./sample-art.mjs')
for(let n=0;n<6;n++)assets['poster'+n]=artwork(n)
const html=generate(true)
write('preview/YingZhou.html',html)
const messages=[]
const vc=new VirtualConsole()
vc.on('info',m=>messages.push(m))
vc.on('jsdomError',e=>{throw e})
for(const isPreview of [true,false]){
  const dom=new JSDOM(isPreview?html:read(dir+'start.html','utf8'),{runScripts:'dangerously',virtualConsole:vc,beforeParse:w=>{w.scrollTo=()=>{}}})
  const {document:d}=dom.window
  assert.ok(d.querySelector('#main .lake'))
  assert.ok(d.querySelector('style').textContent.includes('data:image/jpeg;base64,'))
  const click=name=>d.querySelector('[data-action="'+name+'"]').click()
  assert.match(d.body.textContent,/打开海报墙/)
  click('settings');click('diagnostics');click('back');click('back')
  click('master')
  if(isPreview){
    assert.equal(d.querySelectorAll('article').length,6)
    click('back');click('mobile');click('settings');click('desktop');click('direct');click('back');click('protect');click('enabled')
    assert.match(d.body.textContent,/启用脚本/)
    click('enabled');click('lock');click('back');click('help');click('back')
    assert.equal(messages.length,0)
  }else{
    click('115');click('protect')
    assert.deepEqual(messages,['home:master','home:115','home:protect'])
    dom.window.yzState(false,false,true,'脚本已关闭',false,'')
    assert.match(d.body.textContent,/启用脚本/)
  }
  assert.ok([...d.images].every(i=>i.src.startsWith('data:')))
  dom.window.close()
}
console.log('Home and standalone preview tests passed')
