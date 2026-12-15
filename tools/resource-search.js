// Public JSON endpoints only. Keep requests, queries and results scoped to this dialog.
function yzResourceSearch(sheet,submitLink){
  const summary=sheet.querySelector('.yz-overview')
  const panel=document.createElement('div')
  panel.className='yz-search'
  panel.hidden=true
  panel.innerHTML='<header><button aria-label="返回">‹</button><strong>资源搜索</strong><button aria-label="关闭搜索">×</button></header>'+
    '<div class="yz-providers"><button>关键词</button><button>电影名</button></div>'+
    '<form><input type="search" aria-label="搜索关键词" maxlength="100" autocomplete="off" spellcheck="false" enterkeyhint="search" required><button>搜索</button></form>'+
    '<p class="yz-source"></p><p role="status"></p><div class="yz-results"></div>'
  sheet.append(panel)
  const [prev,close,keywords,films]=panel.querySelectorAll('button')
  const form=panel.querySelector('form')
  const input=form.querySelector('input')
  const source=panel.querySelector('.yz-source')
  const status=panel.querySelector('[role=status]')
  const list=panel.querySelector('.yz-results')
  let movie=false, pending, choices
  const seen=new Set()
  const cancel=()=>{
    pending?.abort()
    pending=null
  }
  function clear(){
    cancel()
    choices=null
    seen.clear()
    list.replaceChildren()
    status.textContent=''
  }
  function select(mode){
    clear()
    movie=mode
    keywords.setAttribute('aria-pressed',String(!mode))
    films.setAttribute('aria-pressed',String(mode))
    input.placeholder=mode?'英文电影名或 IMDb 编号':'片名、番号或文件关键词'
    source.textContent=mode?'片名发送给 Cinemeta，编号发送给 Torrentio。':'搜索词将发送给 Torrents.csv。'
  }
  function reset(){
    clear()
    input.value=''
    summary.hidden=false
    panel.hidden=true
    sheet.setAttribute('aria-label','影视库任务')
    sheet.scrollTop=0
  }
  function back(){
    if(panel.hidden)return false
    if(choices){
      cancel()
      renderMovies(choices)
    }else reset()
    return true
  }
  prev.onclick=back
  close.onclick=()=>sheet.close()
  keywords.onclick=()=>select(false)
  films.onclick=()=>select(true)
  input.oninput=clear
  function button(label,click){
    const el=document.createElement('button')
    el.type='button'
    el.textContent=label
    el.onclick=click
    return el
  }
  function renderMovies(items){
    choices=null
    list.replaceChildren()
    status.textContent=items.length?'选择电影查看磁力链接':'没有匹配的电影，可尝试英文名或 IMDb 编号'
    for(const item of items){
      const label=String(item.name||item.id).slice(0,180)+' · '+String(item.releaseInfo||item.id).slice(0,16)
      list.append(button(label,()=>{
        choices=items
        streams(item.id)
      }))
    }
  }
  function size(bytes){
    const gb=Number(bytes)/1073741824
    return gb>0 && Number.isFinite(gb)?gb>=1?gb.toFixed(2)+' GB':(gb*1024).toFixed(1)+' MB':'大小未知'
  }
  function result(hash,title,meta){
    if(typeof hash!=='string'||!/^[0-9a-f]{40}$/i.test(hash)||/^0+$/.test(hash))return
    hash=hash.toLowerCase()
    if(seen.has(hash))return
    seen.add(hash)
    const magnet='magnet:?xt=urn:btih:'+hash
    const row=document.createElement('div')
    const name=document.createElement('strong')
    name.textContent=String(title||hash).slice(0,400)
    const detail=document.createElement('p')
    detail.textContent=meta
    const copy=button('复制磁力',async()=>{
      try {
        await navigator.clipboard.writeText(magnet)
        copy.textContent='已复制'
      }catch{
        const box=document.createElement('input')
        box.readOnly=true
        box.value=magnet
        box.setAttribute('aria-label','长按复制磁力链接')
        row.append(box)
        box.select()
        copy.disabled=true
        copy.textContent='长按复制'
      }
    })
    const add=button('添加到 115',e=>{if(e.isTrusted && !panel.hidden)submitLink(magnet)})
    add.className='yz-download'
    row.append(name,detail,copy,add)
    list.append(row)
  }
  async function request(url,render,retry){
    cancel()
    const controller=pending=new AbortController()
    const timer=setTimeout(()=>controller.abort(),15000)
    status.textContent='正在搜索…'
    try {
      const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
        redirect:'error',signal:controller.signal})
      if(!response.ok)throw Error()
      const data=await response.json()
      if(controller===pending)render(data)
    }catch{
      if(controller!==pending)return
      status.textContent=controller.signal.aborted?'搜索超时':'搜索源暂时不可用，请重试或切换搜索方式'
      list.append(button('重试',e=>{e.currentTarget.remove();retry()}))
    }finally{
      clearTimeout(timer)
      if(controller===pending)pending=null
    }
  }
  function resultsMessage(){
    status.textContent=seen.size?'已找到 '+seen.size+' 条磁力链接':'没有可用的磁力链接，试试其他关键词'
  }
  function streams(id){
    seen.clear()
    list.replaceChildren()
    request('https://torrentio.strem.fun/stream/movie/'+id+'.json',data=>{
      if(!Array.isArray(data.streams))throw Error()
      for(const row of data.streams.slice(0,80)){
        const [title,meta]=String(row?.title||'').split('\n')
        result(row?.infoHash,row?.behaviorHints?.filename||title,('Torrentio · '+(meta||row?.name||id)).slice(0,120))
      }
      resultsMessage()
    },()=>streams(id))
  }
  function torrents(q,after){
    const url=new URL('https://torrents-csv.com/service/search')
    url.searchParams.set('q',q)
    url.searchParams.set('size','20')
    if(after)url.searchParams.set('after',after)
    request(url,data=>{
      if(!Array.isArray(data.torrents))throw Error()
      for(const item of data.torrents.slice(0,20)){
        result(item?.infohash,item?.name,size(item?.size_bytes)+' · 做种 '+(Number.isSafeInteger(item?.seeders)?item.seeders:'未知'))
      }
      resultsMessage()
      if(data.torrents.length===20 && Number.isSafeInteger(data.next) && data.next>0 && after!==data.next){
        list.append(button('加载更多',e=>{e.currentTarget.remove();torrents(q,data.next)}))
      }
    },()=>torrents(q,after))
  }
  form.onsubmit=event=>{
    event.preventDefault()
    clear()
    const q=input.value.trim()
    if(!q || (!movie && new TextEncoder().encode(q).length<3)){
      status.textContent='请填写关键词，英文或数字至少 3 个字符'
      return
    }
    input.blur()
    if(!movie)return torrents(q)
    if(/^tt\d{7,10}$/i.test(q))return streams(q.toLowerCase())
    request('https://v3-cinemeta.strem.io/catalog/movie/top/search='+encodeURIComponent(q)+'.json',data=>{
      if(!Array.isArray(data.metas))throw Error()
      renderMovies(data.metas.filter(v=>/^tt\d{7,10}$/.test(v?.id)).slice(0,40))
    },()=>form.requestSubmit())
  }
  return {reset,back,active:()=>!panel.hidden,show(){
    select(false)
    summary.hidden=true
    panel.hidden=false
    sheet.setAttribute('aria-label','资源搜索')
    sheet.scrollTop=0
    input.focus()
  }}
}
