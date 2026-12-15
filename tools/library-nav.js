// Scoped to the mounted mobile library. Only fixed navigation actions cross the WebView boundary.
function yzLibraryNav(vue, route, router, store, offline, toast) {
  if (window.__yzMobile === false) return
  const sheet=document.createElement('dialog')
  sheet.className='yz-jobs'
  sheet.setAttribute('aria-label','影视库任务')
  sheet.innerHTML=`
    <div class="yz-overview">
    <header><strong>影视库任务</strong><button aria-label="关闭任务" type="button">×</button></header>
    <div class="yz-job-info"><span></span><b></b></div>
    <progress max="1" value="0"></progress>
    <p data-transfer></p>
    <section><div><strong>添加链接</strong><p>从剪贴板填入磁力链接</p></div><button type="button" class="yz-download">离线下载</button></section>
    <section><div><strong>查找磁力</strong><p>按关键词或电影名查找</p></div><button type="button">资源搜索</button></section>
    <section><div><strong>NFO 导入</strong><p></p></div><button type="button"></button></section>
    <section><div><strong>后台刮削</strong><p></p></div><button type="button"></button></section>
    <section><div><strong>网盘索引</strong><p></p></div><button type="button">增量同步</button></section></div>`
  const [close,download,searchBtn,importBtn,scrapeBtn,syncBtn]=sheet.querySelectorAll('button')
  const [,,nfo,scrape,index]=sheet.querySelectorAll('section p')
  const transfer=sheet.querySelector('[data-transfer]')
  const progress=sheet.querySelector('progress')
  const title=sheet.querySelector('.yz-job-info span')
  const count=sheet.querySelector('.yz-job-info b')
  let stopWatching
  const opened=vue.ref(false)
  const picking=vue.ref(false)
  const picker=document.createElement('dialog')
  picker.className='yz-jobs yz-picker'
  picker.setAttribute('aria-label','切换片库')
  picker.innerHTML=`<header><strong>切换片库</strong><button aria-label="关闭片库选择">×</button></header>
    <button data-view="all">番号影视</button><button data-view="cinema">院线影视</button>`
  picker.onclick=e=>{
    const view=e.target.dataset.view
    if(view)activate({detail:view})
    else if(e.target.closest('button') || e.clientY<picker.getBoundingClientRect().top)picker.close()
  }
  picker.onclose=()=>{if(!picker.open)picking.value=false}
  const refresh=()=>{
    const s=store.yzNfo
    const bg=store.bgScrapeState
    const running=bg==='running'
    const busy=s.running || running || store.indexing
    const total=s.running?s.total:store.totalVisibleEntryCount
    const done=s.running?s.done:store.scrapedCount
    title.textContent=s.running?s.phase||'导入进度':'已有资料'
    count.textContent=done+' / '+total+' 部'
    progress.max=Math.max(total,1)
    progress.value=done
    transfer.textContent=busy?s.transfer:''
    nfo.textContent=(s.note?s.note+' · ':'')+(s.hits+s.miss+s.failed?
      '命中 '+s.hits+' · 未匹配 '+s.miss+' · 失败 '+s.failed:'优先读取同目录的影片资料')
    importBtn.textContent=s.running?(s.stop?'停止中':'停止导入'):'导入 NFO'
    importBtn.disabled=s.running?s.stop:busy
    scrape.textContent='待处理 '+store.bgScrapePendingCount+' 部'+(running?' · 已处理 '+store.bgScrapeProcessed:
      bg==='circuit_open'?' · '+(store.bgScrapeReason||'来源受限'):bg==='paused'?' · 已暂停':'')
    scrapeBtn.textContent=running?'暂停刮削':bg==='paused'||bg==='circuit_open'?'继续刮削':'开始刮削'
    scrapeBtn.disabled=!running && (busy || !store.bgScrapePendingCount)
    index.textContent=store.indexing?'正在更新…':store.indexError?'同步出错，请重试':'更新网盘中新加入的影片'
    syncBtn.disabled=!!busy
  }
  close.onclick=()=>sheet.close()
  sheet.onclick=e=>{if(e.target===sheet && e.clientY<sheet.getBoundingClientRect().top) sheet.close()}
  const search=yzResourceSearch(sheet,submitLink)
  searchBtn.onclick=()=>search.show()
  sheet.oncancel=e=>{if(search.back())e.preventDefault()}
  sheet.onclose=()=>{if(!sheet.open){search.reset();opened.value=false;stopWatching?.()}}
  download.onclick=async event=>{
    if(!event.isTrusted || !sheet.open || download.disabled)return
    download.disabled=true
    let input=''
    try {
      const text=await navigator.clipboard.readText()
      const links=text.slice(0,65536).match(/magnet:\?[^\s<>"'，。；]+/gi)||[]
      input=[...new Set(links.filter(link=>/[?&]xt=urn:(btih|btmh):[a-z0-9]+(?:&|$)/i.test(link)))].join('\n')
    } catch {} // ArkWeb may require pasting through the system text menu.
    download.disabled=false
    if(search.active())return
    submitLink(input)
  }
  async function submitLink(input){
    if(!sheet.open || !sheet.isConnected)return
    sheet.close()
    try {
      if(await offline.cloudDownload('',[],input)){
        toast.info('离线任务已提交，稍后将自动增量同步')
        store.scheduleOfflineIncrementalSync()
      }
    } catch {toast.info('打开离线下载失败，请重试')}
  }
  importBtn.onclick=()=>store.yzImport()
  scrapeBtn.onclick=()=>store.bgScrapeState==='running'?store.pauseBackgroundScrape():store.startBackgroundScrape()
  syncBtn.onclick=()=>store.syncIndex('incremental')
  const activate=async({detail})=>{
    if(detail==='dismiss'){picker.close();if(!search.back())sheet.close();return}
    if(document.querySelector('.library-video-overlay'))return
    if(picker.open){picker.close();if(detail==='picker')return}
    const dialog=document.querySelector('dialog[open]')
    if(dialog && dialog!==sheet){
      if(dialog.querySelector('[data-ui-mobile-sider]')){
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))
        if(dialog.open)dialog.close()
      } else if(store.tagRailOpen && dialog.hasAttribute('data-ui-drawer-placement')){
        store.setTagRailOpen(false)
        await vue.nextTick()
      } else return
    }
    if(detail==='tasks'){
      if(sheet.open){sheet.close();return}
      if(!sheet.isConnected)document.body.append(sheet)
      stopWatching?.()
      stopWatching=vue.watchEffect(refresh)
      sheet.showModal()
      opened.value=true
      return
    }
    if(!['picker','all','cinema','starred','history','actors','tags'].includes(detail))return
    if(sheet.open)sheet.close()
    if(detail==='picker'){
      if(!picker.isConnected)document.body.append(picker)
      for(const btn of picker.querySelectorAll('[data-view]')){
        btn.setAttribute('aria-pressed',String(route.name==='library' && store.filter.view===btn.dataset.view))
      }
      picker.showModal()
      picking.value=true
      return
    }
    if(detail==='cinema' && !store.enableCinemaLibrary)store.enableCinemaLibrary=true
    if(route.name==='library' && store.filter.view===detail && !store.tagRailOpen && !store.filter.actor && !route.query.tags){
      window.scrollTo({top:0,behavior:'smooth'})
      return
    }
    store.setWallSelectionMode(false)
    store.resetSubFilters()
    store.filter.keyword=''
    store.selectActor(undefined)
    store.scrollTop=0
    router.replace(detail==='actors'?{name:'library-actors'}:{name:'library',
      query:detail==='tags'?{tags:'1'}:detail==='all'?{}:{view:detail}})
  }
  vue.watchEffect(()=>{
    const view=store.filter.view
    const selected=picking.value?'picker':opened.value?'tasks':route.name!=='library' || store.tagRailOpen?'other':
      view==='starred'||view==='history'?view:'all'
    console.info('YZ:tab-'+selected)
  })
  vue.watchEffect(()=>console.info(store.indexing||store.yzNfo.running||store.bgScrapeState==='running'?'YZ:jobs-busy':'YZ:jobs-idle'))
  window.addEventListener('yz-library-nav',activate)
  vue.onUnmounted(()=>{
    window.removeEventListener('yz-library-nav',activate)
    stopWatching?.()
    search.reset()
    picker.remove()
    sheet.remove()
  })
}
