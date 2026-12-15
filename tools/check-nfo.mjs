import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Substitute only the 115 endpoints and downstream scrapers in the test bundle.
const src=readFileSync('entry/src/main/resources/rawfile/master.js','utf8')
  .replace('const roots=Ho().rootCids','const roots=["0"]')
  .replace('Ct.file.getFilesWithFallback({\n          aid:1,cid,offset:seen.size','window.inventory({\n          aid:1,cid,offset:seen.size')
  .replace('const yzJobs=yzNfoJobs(t,o,l,h,M);','const yzJobs=yzNfoJobs(t,o,l,h,M);window.testNfo={t,auto:m,scan:yzJobs.scan,state:yzJobs.state,restore:yzRestoreNfo,cache:yzNfoCache,ua,parse:yzParseNfo};')
  .replace('Ct.file.getFilesWithFallback({\n        aid:1,cid,offset,limit','window.directory({\n        aid:1,cid,offset,limit')
  .replace('Ct.video.getFileDownloadUrl(item.pc)','window.link(item.pc)')
  .replace('return G_({mediaKey:T.mediaKey,filename:H','return window.scrape({mediaKey:T.mediaKey,filename:H')
  .replace('return qZ(P,L)}function p(T)','return window.scrape({mediaKey:T.mediaKey})}function p(T)')
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try {
  const page=await browser.newPage()
  const transfers=[]
  page.on('console',msg=>{if(msg.text().startsWith('YZ:transfer-'))transfers.push(msg.text())})
  await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<html><head></head><body></body></html>'}):r.abort())
  await page.addInitScript({content:src})
  await page.goto('https://115.com/web/lixian/master/#/library')
  await page.waitForFunction(()=>window.testNfo?.t.libraryIndex.value.entryMap)
  const result=await page.evaluate(async()=>{
    const {auto,restore,ua,state,parse,t,scan}=testNfo
    const calls=[],online=[],downloads=[]
    const entry=(name,cid='1',kind='jav')=>({kind,externalId:name,mediaKey:kind+':'+name,meta:null,files:[{cid,name:name+'.mp4',fid:name}]})
    const movie='<movie><title>远山</title><year>2020</year><genre>风景</genre><tag>旅行</tag><actor><name>小陈</name></actor><runtime>88</runtime></movie>'
    const folders={'1':['A.mp4','B.mp4','movie.nfo','a.NFO','poster.jpg','a-poster.png'],'2':['C.mp4','movie.nfo'],'3':['D.mp4','D.nfo'],'4':['E.mp4','E.nfo'],'5':['F.mp4','F.nfo'],'6':['G.mp4','G.nfo']}
    window.directory=async({cid,offset})=>{
      calls.push([cid,offset])
      const all=folders[cid]
      return {state:true,count:all.length,data:all.slice(offset,offset+3).map(n=>({fid:n,n,pc:n,fc:'1',s:n==='F.nfo'?2000000:500}))}
    }
    window.scrape=async({mediaKey})=>{online.push(mediaKey);return {status:'not_found'}}
    window.link=pc=>({url:{url:'https://dl.115cdn.net/'+pc}})
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=128
    const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(128,128)
    crypto.getRandomValues(pixels.data)
    ctx.putImageData(pixels,0,0)
    const cover=await new Promise(done=>canvas.toBlob(done))
    const original=window.fetch
    window.fetch=async(url,opts)=>{
      if (!String(url).startsWith('https://dl.115cdn.net/')) return original(url,opts)
      const name=url.split('/').pop()
      downloads.push(name)
      if (name==='E.nfo') throw Error('offline')
      return new Response(name.endsWith('.png')?cover:name==='D.nfo'?'<movie><title>broken':movie)
    }
    const [a,b]=await Promise.all([auto(entry('A')),auto(entry('B'))])
    const c=await auto(entry('C','2','movie'))
    for(const [i,key] of ['D','E','F'].entries()) await auto(entry(key,String(i+3)))
    await auto(entry('A'),'manual',{forceRefresh:true})
    const g=entry('G','6','unknown')
    delete g.externalId
    const existing=entry('Z','7')
    existing.meta={title:'原资料'}
    t.libraryIndex.value.entryMap.set(g.mediaKey,g)
    t.libraryIndex.value.entryMap.set(existing.mediaKey,existing)
    t.missedScrapeKeys.value=new Set([g.mediaKey])
    await scan()
    let blocked=0
    for(const xml of ['<!DOCTYPE movie><movie><title>xx</title></movie>','<movie/>','<html>bad</html>']){
      try{parse(new TextEncoder().encode(xml),g)}catch{blocked++}
    }
    return {a,b,c,online,calls,downloads,blocked,cover:(await ua.get('jav:A'))?.value?.size,
      restored:[...(await restore(new Map([['jav:A',{title:'old'}]]))).values()].map(x=>x.title),
      imported:t.metaMap.value.get(g.mediaKey)?.title,missed:t.missedScrapeKeys.value.has(g.mediaKey),stats:{...state}}
  })
  console.log(JSON.stringify(result))
  assert.equal(result.a.meta.title,'远山')
  assert.equal(result.a.meta.actors[0].name,'小陈')
  assert.deepEqual(result.a.meta.genres,['风景','旅行'])
  assert.equal(result.c.meta.kind,'movie')
  assert.ok(result.cover>0)
  assert.deepEqual(result.online,['jav:B','jav:D','jav:E','jav:F','jav:A'])
  assert.deepEqual(result.calls.filter(([id])=>id==='1'),[['1',0],['1',3]])
  assert.deepEqual(result.downloads,['a.NFO','a-poster.png','movie.nfo','D.nfo','E.nfo','G.nfo'])
  assert.equal(result.blocked,3)
  assert.equal(result.imported,'远山')
  assert.equal(result.missed,false)
  assert.deepEqual(result.restored.sort(),['old','远山','远山'].sort())
  assert.equal(result.stats.hits,3)
  assert.equal(result.stats.failed,3)
  const cancelled=await page.evaluate(async()=>{
    const {t,auto,scan,state}=testNfo
    const ctrl=new AbortController()
    const entry={mediaKey:'jav:H',kind:'jav',externalId:'H',meta:null,files:[{cid:'9',name:'H.mp4'}]}
    window.directory=async()=>{ctrl.abort();return {state:true,count:0,data:[]}}
    const response=await auto(entry,undefined,undefined,ctrl.signal)
    t.libraryIndex.value.entryMap.clear()
    t.libraryIndex.value.entryMap.set(entry.mediaKey,entry)
    const job=scan()
    await scan()
    await job
    return [response.status,state.running,state.note,t.scrapingKeys.value.size]
  })
  assert.deepEqual(cancelled,['cancelled',false,'导入已停止',0])
  const bulk=await page.evaluate(async()=>{
    const {t,scan,state,auto}=testNfo
    const entries=t.libraryIndex.value.entryMap
    entries.clear()
    const calls=[]
    let count=0,peak=0
    for(let i=1;i<=100;i++){
      const key='jav:batch'+i
      entries.set(key,{mediaKey:key,kind:'jav',externalId:key,meta:null,files:[{cid:String(i),name:'clip.mp4'}]})
    }
    const absent=entries.get('jav:batch50')
    window.inventory=async({offset})=>{
      calls.push('index')
      return {state:true,count:3,data:(offset?[3]:[1,2]).map(i=>({fid:String(i),cid:String(i),n:'clip.nfo'}))}
    }
    window.directory=async({cid})=>{
      calls.push('dir'+cid)
      peak=Math.max(peak,++count)
      await new Promise(done=>setTimeout(done,450))
      count--
      return {state:true,count:2,data:[{fid:'1',n:'clip.mp4'},{fid:'2',n:'clip.nfo',pc:'G.nfo'}]}
    }
    const job=scan()
    await Promise.resolve()
    window.dispatchEvent(new Event('yz-transfer-ok'))
    const message=state.transfer
    await job
    await auto(absent)
    return {calls,peak,message,done:state.done,phase:state.phase,hit:[...t.metaMap.value.keys()].filter(k=>k.startsWith('jav:batch')).length}
  })
  console.log(bulk)
  assert.deepEqual(bulk.calls,['index','index','dir1','dir2','dir3'])
  assert.equal(bulk.done,100)
  assert.equal(bulk.hit,3)
  assert.ok(bulk.peak>1 && bulk.peak<=3)
  assert.equal(bulk.message,'后台传输已获批')
  assert.deepEqual(transfers.slice(-2),['YZ:transfer-start','YZ:transfer-end'])
  const fallback=await page.evaluate(async()=>{
    const {t,scan,state}=testNfo
    const map=t.libraryIndex.value.entryMap
    map.clear()
    for(let i=1;i<=32;i++){
      map.set('test'+i,{mediaKey:'test'+i,kind:'movie',meta:null,files:[{cid:String(i),name:'clip.mp4'}]})
    }
    window.inventory=async()=>({state:true,count:1,data:[{fid:1,cid:'1',n:'clip.mp4'}]})
    let calls=0
    window.directory=async()=>{calls++;return {state:true,count:0,data:[]}}
    const job=scan()
    await Promise.resolve()
    window.dispatchEvent(new Event('yz-transfer-failed'))
    const message=state.transfer
    await job
    return [state.phase,state.done,calls,message]
  })
  assert.deepEqual(fallback,['逐目录检查',32,32,'系统未批准后台，请保持前台'])
  await page.reload()
  await page.waitForFunction(()=>window.testNfo)
  assert.equal(await page.evaluate(async()=>(await testNfo.restore(new Map())).get('jav:A')?.title),'远山')
  console.log('Offline NFO integration passed')
} finally {await browser.close()}
