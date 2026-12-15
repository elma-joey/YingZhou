import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const values=new Map(), urls=[]
const ctx={window:{addEventListener(){}},navigator:{},location:{href:'https://115.com/'},
  URL,queueMicrotask,allowedHosts:['115.com','*.115cdn.net'],
  localStorage:{setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)??null,removeItem:k=>values.delete(k)},
  XMLHttpRequest: class {open(_,u){urls.push(u)}addEventListener(){}send(){}abort(){}}
}
runInNewContext(readFileSync('tools/compat.js','utf8'),ctx)
const changes=[]
ctx.GM_addValueChangeListener('a',(...args)=>changes.push(args))
ctx.GM_setValue('a',{ok:1})
assert.equal(ctx.GM_getValue('a').ok,1)
ctx.GM_deleteValue('a')
assert.equal(ctx.GM_getValue('a','none'),'none')
assert.equal(changes.length,2)
for(const url of ['https://115.com/x','https://dl.115cdn.net/x','https://115.com.example.org/','https://115.com:8181/','http://115.com/','file:///temp','https://not115cdn.net'])ctx.GM_xmlhttpRequest({url})
assert.deepEqual(urls,['https://115.com/x','https://dl.115cdn.net/x'])
console.log('Storage, listeners and initial URL filtering passed')
