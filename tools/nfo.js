// Injected next to Wte so 115 requests, cover storage and Vue use the pinned script's instances.
const yzNfoCache = localforage.createInstance({name:'YingZhou',storeName:'nfo_v1'})

async function yzRestoreNfo(map) {
  try {
    await yzNfoCache.iterate((meta,key)=>{
      if (meta?.mediaKey===key && !map.has(key)) map.set(key,meta)
    })
  } catch {}
  return map
}

function yzParseNfo(bytes,entry) {
  const enc = bytes[0]===255 && bytes[1]===254 ? 'utf-16le' :
    bytes[0]===254 && bytes[1]===255 ? 'utf-16be' : 'utf-8'
  let xml
  try { xml = new TextDecoder(enc,{fatal:true}).decode(bytes) }
  catch { xml = new TextDecoder('gb18030',{fatal:true}).decode(bytes) }
  if (/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml)) throw Error('Invalid NFO')
  const doc = new DOMParser().parseFromString(xml.trim(),'application/xml')
  const root = doc.documentElement
  if (doc.querySelector('parsererror') || !['movie','episodedetails','tvshow'].includes(root.localName))
    throw Error('Invalid NFO')
  const text = (el,max=160)=>(el?.textContent||'').replace(/<[^>]*>/g,'').trim().slice(0,max)
  const field = (tag,max)=>text(root.querySelector(':scope > '+tag),max)
  const list = selector=>[...new Set(Array.from(root.querySelectorAll(selector),el=>text(el)).filter(Boolean))].slice(0,80)
  const title = field('title',500)||field('originaltitle',500)
  if (!title) throw Error('Missing title')
  const date = field('premiered')||field('releasedate')||field('aired')
  const year = parseInt(field('year')||date,10)
  const duration = parseInt(field('runtime'),10)
  const rating = parseFloat(field('rating')||text(root.querySelector('ratings > rating > value')))
  const kind = entry.kind==='unknown' ? (field('num')?'jav':'unknown') : entry.kind
  return {
    mediaKey:entry.mediaKey, kind, title, originalTitle:field('originaltitle',500),
    externalId:entry.externalId || (kind==='jav' ? field('num') : '') || '',
    overview:field('plot',8000)||field('outline',2000),
    actors:[...new Set(Array.from(root.querySelectorAll(':scope > actor'),actor=>text(actor.querySelector('name') || actor)).filter(Boolean))].slice(0,80).map(name=>({name})),
    directors:list(':scope > director'), genres:list(':scope > genre, :scope > tag'),
    studio:field('studio'), publisher:field('publisher'),
    releaseDate:/^\d{4}-\d{2}-\d{2}$/.test(date)?date:undefined,
    year:year>1800&&year<2200?year:undefined, duration:duration>0?duration:undefined,
    rating:rating>0&&rating<=10?rating:undefined, source:'NFO', schemaVersion:Td, updatedAt:Date.now()
  }
}

function yzNfoReader() {
  const folders = new Map()
  const norm = name=>String(name).normalize('NFC').toLowerCase().trim()
  const stem = name=>norm(name).replace(/\.[^.]+$/,'')
  let next = 0
  async function request(fn,api=true) {
    // Space directory/link calls. File bodies are already bounded by the worker pool.
    const wait = api ? Math.max(0,next-Date.now()) : 0
    if (api) next = Date.now()+wait+160
    if (wait) await new Promise(done=>setTimeout(done,wait))
    const ctrl = new AbortController()
    let timer
    try {
      return await Promise.race([fn(ctrl.signal),new Promise((_,reject)=>{
        timer=setTimeout(()=>{ctrl.abort();reject(Error('Timeout'))},10000)
      })])
    } finally { clearTimeout(timer) }
  }

  async function inventory(roots,stopped) {
    const dirs=new Set()
    for (const cid of roots) {
      const seen=new Set()
      let count
      do {
        if (stopped()) return null
        const page=await request(signal=>Ct.file.getFilesWithFallback({
          aid:1,cid,offset:seen.size,limit:500,show_dir:0,cur:0,suffix:'nfo',r_all:1,
          o:'user_ptime',asc:0,custom_order:1,natsort:0,format:'json'
        },signal))
        count ??= Number(page.count)
        if (!page.state || !Number.isSafeInteger(count) || count<=0 || count>50000 ||
            count!==Number(page.count) || !Array.isArray(page.data) || !page.data.length) return null
        for (const row of page.data) {
          const fid=String(row.fid||row.file_id||'')
          const parent=String(row.pid||row.cid||'')
          if (!fid || seen.has(fid) || !parent || !norm(row.n||row.file_name||'').endsWith('.nfo')) return null
          seen.add(fid)
          dirs.add(parent)
        }
      } while (seen.size<count)
      if (seen.size!==count) return null
    }
    return dirs.size?dirs:null
  }

  async function listing(cid) {
    const nfos=new Map(), images=new Map(), videos=[], seen=new Set()
    let offset = 0, name = ''
    const limit = 500
    for (;;) {
      const page = await request(signal=>Ct.file.getFilesWithFallback({
        aid:1,cid,offset,limit,show_dir:1,cur:1,format:'json'
      },signal))
      if (!page.state || !Array.isArray(page.data)) throw Error('Directory unavailable')
      name ||= norm(page.path?.at(-1)?.name||'')
      for (const item of page.data) {
        const id = item.fid||item.file_id
        if (!id || String(item.fc)==='0') continue
        const filename = norm(item.n||item.file_name||'')
        if (!filename || seen.has(String(id))) throw Error('Inconsistent listing')
        seen.add(String(id))
        const file={name:filename,pc:item.pc||item.pick_code,size:Number(item.s??item.file_size)}
        const key=stem(filename)
        if (filename.endsWith('.nfo')) nfos.set(key,nfos.has(key)?null:file)
        else if (/\.(jpe?g|webp|png)$/.test(filename)) images.set(key,file)
        else if (Number(item.iv)||/\.(?:mp4|m4v|mkv|avi|mov|wmv|flv|ts|m2ts|mpg|mpeg|vob|webm|rmvb|rm|iso|asf|3gp|mts|strm|m3u8)$/i.test(filename)) {
          if (videos.length<2) videos.push(filename)
        }
      }
      offset+=page.data.length
      if (Number.isFinite(Number(page.count)) ? offset>=Number(page.count) : page.data.length<limit) break
      if (!page.data.length || offset>=50000) throw Error('Incomplete directory')
    }
    return {nfos,images,name,single:videos.length===1?videos[0]:null}
  }

  function folder(cid) {
    let row = folders.get(cid)
    if (!row || Date.now()>row.expires) {
      row = {expires:Date.now()+900000,promise:listing(cid)}
      folders.set(cid,row)
      row.promise.catch(()=>{row.expires=Date.now()+10000})
      if (folders.size>4096) folders.delete(folders.keys().next().value)
    }
    return row.promise
  }

  async function match(file,grouped) {
    const {nfos,images,name,single:only} = await folder(String(file.cid))
    const base = stem(file.name)
    const single = only===norm(file.name)
    let nfo=nfos.get(base)
    if (nfo===undefined && single) {
      const choices=[...new Set(['movie',name])].filter(k=>k && nfos.has(k))
      if (choices.length===1) nfo=nfos.get(choices[0])
    }
    if (!nfo || (grouped && nfo.name==='tvshow.nfo')) return
    const keys = [base+'-poster',base+'.poster',base]
    if (single) keys.push('poster','folder',stem(nfo.name)+'-poster')
    const poster = keys.map(k=>images.get(k)).find(Boolean)
    return {nfo,poster}
  }

  async function read(item,max) {
    if (!item.pc || item.size>max) throw Error('Missing or oversized file')
    const link = await request(()=>Ct.video.getFileDownloadUrl(item.pc))
    const url = new URL(link.url.url)
    if (!/(^|\.)(115\.com|115cdn\.net)$/.test(url.hostname) || url.username || url.password || url.port ||
        !['https:','http:'].includes(url.protocol)) throw Error('Unexpected link')
    url.protocol='https:'
    return request(async signal=>{
      const res = await fetch(url.href,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
      if (!res.ok || !res.body || Number(res.headers.get('content-length'))>max) {
        await res.body?.cancel()
        throw Error('Download failed')
      }
      const reader=res.body.getReader(), chunks=[]
      let length=0
      while (true) {
        const {done,value}=await reader.read()
        if (done) break
        length+=value.length
        if (length>max) { await reader.cancel(); throw Error('Oversized file') }
        chunks.push(value)
      }
      return new Uint8Array(await new Blob(chunks).arrayBuffer())
    },false)
  }

  async function cover(key,poster) {
    if (!poster || await Jy(key) || (await ua.get(key))?.value) return
    const data=await read(poster,6*1024*1024)
    const type=data[0]===255 && data[1]===216 ? 'jpeg' : data[0]===137 && data[1]===80 ? 'png' :
      String.fromCharCode(...data.slice(8,12))==='WEBP' ? 'webp' : ''
    if (!type || await Jy(key)) return
    await NE(key,new Blob([data],{type:'image/'+type}))
  }

  async function lookup(entry,stopped,dirs) {
    let failed=false
    for (const file of entry.files) {
      if (stopped()) return null
      if (!file.name || !file.cid || (dirs && !dirs.has(String(file.cid)))) continue
      try {
        const sidecar=await match(file,entry.files.length>1)
        if (!sidecar || stopped()) continue
        const meta=yzParseNfo(await read(sidecar.nfo,1024*1024),entry)
        if (!stopped()) await cover(entry.mediaKey,sidecar.poster).catch(()=>{})
        return meta
      } catch { failed=true }
    }
    if (failed) throw Error('NFO unavailable')
    return null
  }
  return {lookup,inventory,clear:()=>folders.clear()}
}

function yzNfoJobs(t,mark,clearMiss,apply,pause) {
  const reader=yzNfoReader()
  const state=vue$1.reactive({hits:0,failed:0,miss:0,unsaved:0,running:false,stop:false,done:0,total:0,note:'',phase:'',transfer:''})
  // Only user-started imports and background scraping need a data-transfer task.
  vue$1.watch(()=>state.running || t.bgScrapeState.value==='running',active=>{
    state.transfer=active?'申请后台中':''
    console.info(active?'YZ:transfer-start':'YZ:transfer-end')
  })
  window.addEventListener('yz-transfer-ok',()=>{state.transfer='后台传输已获批'})
  window.addEventListener('yz-transfer-failed',()=>{state.transfer='系统未批准后台，请保持前台'})
  const recentMisses=new Map()
  const signature=e=>e.files.map(f=>[f.cid,f.fid,f.name].join('/')).join('|')
  function eligible(entry) {
    return entry && !entry.meta && entry.files?.length && entry.kind!=='collection' &&
      !['none','folder_collection'].includes(entry.customScrapeMode) && !t.manualAvBindings.value[entry.mediaKey]
  }
  async function tryNfo(entry,stopped=()=>false,dirs=null,onError=null) {
    if (!eligible(entry)) return null
    const recent=recentMisses.get(entry.mediaKey)
    if (recent && recent.until>Date.now() && recent.id===signature(entry)) return null
    let meta
    try { meta=await reader.lookup(entry,stopped,dirs) } catch { state.failed++; onError?.(); return null }
    if (!meta && stopped()) return null
    if (!meta) {
      recentMisses.set(entry.mediaKey,{id:signature(entry),until:Date.now()+3600000})
      state.miss++
      return null
    }
    try { await yzNfoCache.setItem(entry.mediaKey,meta) } catch { state.unsaved++ }
    state.hits++
    return {status:'ok',meta,fromNfo:true}
  }
  async function scan() {
    if (state.running) { state.stop=true; return }
    pause()
    const entries=[...t.libraryIndex.value.entryMap.values()].filter(eligible)
    reader.clear()
    recentMisses.clear()
    Object.assign(state,{running:true,stop:false,done:0,total:entries.length,note:''})
    let dirty=0, failures=0, cursor=0, dirs=null
    const stopped=()=>state.stop || !!state.note
    const worker=async()=>{
      while (!stopped() && cursor<entries.length) {
        const key=entries[cursor++].mediaKey
        const current=t.libraryIndex.value.entryMap.get(key)
        if (eligible(current) && !t.scrapingKeys.value.has(key)) {
          mark(key,true)
          try {
            let failed=false
            const result=await tryNfo(current,stopped,dirs,()=>{failed=true})
            failures=failed?failures+1:0
            if (result && eligible(t.libraryIndex.value.entryMap.get(key))) {
              clearMiss(key)
              const meta=apply(current,result.meta)
              t.patchEntryMeta?.(key,meta)
              dirty++
            }
          } finally { mark(key,false) }
        }
        state.done++
        if (failures>=5) state.note='连续读取失败，已停止'
        if (state.done%100===0) await new Promise(done=>setTimeout(done,0))
      }
    }
    try {
      const parents=new Set(entries.flatMap(e=>e.files.map(f=>String(f.cid))))
      if (parents.size>=30) {
        state.phase='查找 NFO 目录'
        try {
          const roots=Ho().rootCids
          const found=await reader.inventory(roots.includes('0')?['0']:roots,stopped)
          if (found && [...parents].some(id=>found.has(id))) dirs=found
        } catch {} // Fall back to the same-folder lookup when the listing is inconclusive.
      }
      state.phase=dirs?'批量检查':'逐目录检查'
      await Promise.all(Array.from({length:3},()=>worker().catch(()=>{state.note='导入中断，请重试'})))
      state.note ||= state.stop?'导入已停止':state.total?'检查结束':'没有待导入影片'
    } catch { state.note='导入中断，请重试' }
    finally {
      state.running=false
      if (dirty) t.rebuildEntries({preserveDuplicates:true})
    }
  }
  return {state,tryNfo,scan}
}

function yzNfoText(s) {
  const progress=s.running?s.phase+' '+s.done+' / '+s.total:s.note
  return [progress,s.transfer,'NFO 本页命中 '+s.hits,'未匹配 '+s.miss,'读取失败 '+s.failed,
    s.unsaved?'未缓存 '+s.unsaved:''].filter(Boolean).join(' · ')
}
