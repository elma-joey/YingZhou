import {JSDOM,VirtualConsole} from 'jsdom'
import {readFileSync} from 'node:fs'
import {webcrypto} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {indexedDB,IDBKeyRange} from 'fake-indexeddb'
import {createCanvas} from '@napi-rs/canvas'
const lines=[],errors=[]
const log=new VirtualConsole()
log.on('jsdomError',err=>errors.push(err.message.slice(0,100)))
const dom=new JSDOM('<html><head></head><body></body></html>',{
  url:'https://115.com/web/lixian/master/#/library',
  pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:log
})
const w=dom.window
w.HTMLCanvasElement.prototype.getContext=function(name){
  return name==='2d'?createCanvas(this.width||1,this.height||1).getContext('2d'):null
}
w.indexedDB=indexedDB
w.IDBKeyRange=IDBKeyRange
w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
w.HTMLDialogElement.prototype.close=function(){this.open=false}
const deny=()=>Promise.reject(new Error('offline'))
// No resources loaded. Replace network APIs before evaluating the pinned local bundle.
Object.assign(w,{fetch:deny,XMLHttpRequest:class{open(){throw Error('offline')}},
  ResizeObserver:class{observe(){} disconnect(){} unobserve(){}},
  IntersectionObserver:class{observe(){} disconnect(){} unobserve(){}},
  BroadcastChannel:class{postMessage(){} close(){} addEventListener(){} removeEventListener(){}},
  matchMedia:()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}}),
  structuredClone,TextEncoder,TextDecoder,Headers,Request,Response,ReadableStream,TransformStream,WritableStream,Blob,AbortSignal,AbortController,
  CSS:{supports:()=>false,escape:x=>x}})
Object.defineProperty(w,'crypto',{value:webcrypto})
const debug=(...data)=>{for(const item of data)if(typeof item==='string'&&item.startsWith('YZ:'))lines.push(item)}
w.console.info=debug
w.console.error=(...args)=>{errors.push(args.map(i=>String(i).slice(0,110)).join(' ').slice(0,190))}
process.on('unhandledRejection',error=>errors.push(String(error).slice(0,110)))
const raw=readFileSync('entry/src/main/resources/rawfile/master.js','utf8')
w.eval(raw.replace("catch(error){document.getElementById('master-boot-mask')","catch(error){console.error(error.stack);document.getElementById('master-boot-mask')"))
await wait(1400)
console.log(lines,errors.slice(0,5))
console.log('Vue root:',!!w.document.querySelector('#my-app[data-v-app]'))
console.log('Body:',w.document.body.textContent.trim().slice(0,130))
dom.window.close()
assert.ok(lines.includes('YZ:ran'))
process.exit(lines.includes('YZ:mounted')?0:2)
