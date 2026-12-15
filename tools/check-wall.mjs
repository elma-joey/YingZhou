import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {artwork,samples} from './sample-art.mjs'

// Only this in-memory browser fixture substitutes sample entries and local artwork.
const entries=samples.slice(0,9).map(({title,year,genres},i)=>({
  mediaKey:'demo'+i,kind:'movie',files:[{name:title,fid:i+1}],maxDuration:6011+i*137,
  meta:{title,year,genres:genres.split(' / '),actors:[],coverUrl:artwork(i)}
}))
const bundle=readFileSync('entry/src/main/resources/rawfile/master.js','utf8')
const demo=bundle.replace('f=vue$1.computed(()=>r.filteredEntries),m=vue$1.computed(()=>zT','f=vue$1.computed(()=>window.entries),m=vue$1.computed(()=>zT')
  .replace('async function G(ie=false){if(h==null','async function G(ie=false){u.value=r.entry.meta.coverUrl;return;if(h==null')
  .replace('P=vue$1.computed(()=>r.filter.view==="cinema"?"portrait":r.aspectMode)','P=vue$1.computed(()=>"portrait")')
  .replace('totalVisibleEntryCount:BP,visibleEntryCount:UP,','totalVisibleEntryCount:3810,visibleEntryCount:3810,')
  .replace('bgScrapePendingCount:j2,duplicateGroups:ot','bgScrapePendingCount:2450,duplicateGroups:ot')
  .replace('scrapedCount:o7,starredCount:i7','scrapedCount:243,starredCount:i7')
  .replace('r=Kt(),n=tP(),a=vue$1.shallowRef(null)','r=window.demoLibrary=Kt(),n=tP(),a=vue$1.shallowRef(null)')
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try {
  const page=await browser.newPage({viewport:{width:390,height:840},isMobile:true,hasTouch:true})
  page.setDefaultTimeout(4000)
  const signals=[]
  page.on('console',m=>{if(m.text().startsWith('YZ:'))signals.push(m.text())})
  page.on('pageerror',e=>console.warn(e.message.slice(0,100)))
  await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<html><head></head><body></body></html>'}):r.abort())
  await page.addInitScript({content:'window.entries='+JSON.stringify(entries)+';'+demo})
  await page.goto('https://115.com/web/lixian/master/#/library')
  await page.waitForSelector('.yz-wall article')
  await page.locator('dialog[open] .ui-dialog__title').filter({hasText:'选择初次索引与刮削目录'}).waitFor()
  await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close()})
  await page.getByText(/更新头像数据库失败/).last().waitFor({state:'hidden',timeout:10000})
  await page.waitForTimeout(400)
  const more=page.locator('button[aria-label="更多选项"]')
  const options=page.locator('.yz-options')
  const clear=options.getByText('清空条件',{exact:true})
  const navigate=async key=>page.evaluate(detail=>window.dispatchEvent(new CustomEvent('yz-library-nav',{detail})),key)
  for(const view of ['starred','history','all']){
    await navigate(view)
    await page.waitForFunction(key=>window.demoLibrary.filter.view===key,view)
    assert.ok(signals.includes('YZ:tab-'+view))
  }
  const picker=page.locator('.yz-picker[open]')
  await page.evaluate(()=>window.demoLibrary.enableCinemaLibrary=false)
  await navigate('picker')
  await picker.waitFor()
  await page.screenshot({path:'preview/Library-picker.png'})
  assert.ok(signals.includes('YZ:tab-picker'))
  await picker.getByText('院线影视').tap()
  await page.waitForFunction(()=>window.demoLibrary.filter.view==='cinema' && location.hash.includes('cinema'))
  await navigate('picker')
  assert.equal(await picker.locator('[aria-pressed=true]').textContent(),'院线影视')
  await navigate('dismiss')
  await picker.waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>window.demoLibrary.filter.view),'cinema')
  await navigate('picker')
  await picker.getByText('番号影视').tap()
  await page.waitForFunction(()=>window.demoLibrary.filter.view==='all')
  await navigate('tasks')
  const jobs=page.locator('.yz-jobs[open]')
  await jobs.waitFor()
  await page.screenshot({path:'preview/Tasks.png'})
  const magnet='magnet:?xt=urn:btih:'+'a'.repeat(40)+'&dn=test'
  await page.evaluate(link=>{
    window.reads=0
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText:async value=>{window.copied=value},
      readText:async()=>{
        window.reads++
        if(window.reads===2)throw new Error('denied')
        return window.reads===1?'example '+link+'\n'+link:'unrelated clipboard'
      }
    }})
  },magnet)
  await checkSearch(page,jobs,navigate)
  for(const value of [magnet,'','']){
    const before=await page.evaluate(()=>window.reads)
    await jobs.getByText('离线下载',{exact:true}).tap()
    const input=page.locator('dialog[open] textarea').first()
    await input.waitFor()
    assert.equal(await input.inputValue(),value)
    assert.equal(await page.evaluate(()=>window.reads),before+1)
    if(!value)await input.fill(magnet)
    await page.keyboard.press('Escape')
    await input.waitFor({state:'hidden'})
    await navigate('tasks')
    await jobs.waitFor()
  }
  assert.match(await jobs.textContent(),/243 \/ 3810/)
  assert.match(await jobs.textContent(),/2450/)
  await jobs.getByText('导入 NFO',{exact:true}).tap()
  await jobs.getByText(/没有待导入影片/).waitFor()
  await page.evaluate(()=>window.demoLibrary.bgScrapeState='running')
  await jobs.getByText('暂停刮削').tap()
  await jobs.getByText('继续刮削').waitFor()
  assert.ok(signals.includes('YZ:jobs-busy'))
  assert.ok(signals.includes('YZ:jobs-idle'))
  await page.evaluate(()=>window.demoLibrary.bgScrapeState='running')
  await navigate('starred')
  await jobs.waitFor({state:'hidden'})
  await page.waitForFunction(()=>window.demoLibrary.filter.view==='starred')
  assert.equal(await page.evaluate(()=>window.demoLibrary.bgScrapeState),'running')
  await navigate('tasks')
  await jobs.getByText('暂停刮削').waitFor()
  await page.evaluate(()=>window.demoLibrary.bgScrapeState='idle')
  for(const width of [320,390,430]){
    await page.setViewportSize({width,height:780})
    assert.ok(await jobs.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  }
  await navigate('dismiss')
  await jobs.waitFor({state:'hidden'})
  await navigate('actors')
  await page.waitForFunction(()=>location.hash.includes('actors'))
  await navigate('tags')
  await page.waitForFunction(()=>window.demoLibrary.tagRailOpen===true)
  await navigate('all')
  await page.waitForFunction(()=>!window.demoLibrary.tagRailOpen)
  await page.waitForFunction(()=>!location.hash.includes('tags'))
  await page.locator('dialog[open]').waitFor({state:'hidden'})
  await page.waitForSelector('.yz-wall article')
  const menu=page.locator('[data-ui-mobile-sider-trigger]')
  await page.getByText(/更新头像数据库失败/).last().waitFor({state:'hidden',timeout:10000})
  const grid=page.locator('section > .grid:has(article)').first()
  const count=()=>grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)
  for(const width of [320,360,376,390,430,720]){
    await page.setViewportSize({width,height:840})
    await page.waitForTimeout(100)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    assert.equal(await count(),2)
    await menu.tap({trial:true})
    assert.equal(await options.isVisible(),false)
    const sort=page.locator('.ui-header__end > div:has(select):not([title])').first()
    const select=sort.locator('select')
    const fit=await select.evaluate(el=>{
      const ctx=document.createElement('canvas').getContext('2d')
      const test=()=>{
        const css=getComputedStyle(el)
        ctx.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily
        const available=el.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight)
        return css.appearance==='none' && [...el.options].every(o=>ctx.measureText(o.text.trim()).width<=available+0.5)
          && el.getBoundingClientRect().top<50 && el.getBoundingClientRect().right<=innerWidth
      }
      const normal=test()
      el.style.fontSize='17px'
      const enlarged=test()
      el.style.removeProperty('font-size')
      return normal && enlarged
    })
    assert.ok(fit,'sort text cut off at '+width)
    if(width===376) {
      await select.selectOption('title')
      await page.waitForFunction(()=>window.demoLibrary.filter.sortBy==='title')
      await select.selectOption('mtime')
      await page.waitForFunction(()=>window.demoLibrary.filter.sortBy==='mtime')
      await page.screenshot({path:'preview/Sort-376.png',clip:{x:0,y:0,width,height:110}})
    }
    const original=await sort.boundingBox()
    await more.tap()
    assert.deepEqual(await sort.boundingBox(),original)
    assert.equal(await options.getByText('双列').getAttribute('aria-pressed'),'true')
    assert.equal(await clear.isDisabled(),true)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    await options.getByText('三列').tap()
    assert.equal(await count(),3)
    if(width===390) await page.screenshot({path:'preview/Wall-3.png'})
    await more.tap()
    await options.getByText('双列').tap()
    assert.equal(await count(),2)
    if(width===390) await page.screenshot({path:'preview/Wall-2.png'})
  }
  await page.setViewportSize({width:390,height:840})
  await page.evaluate(()=>{window.demoLibrary.filter.genre='剧情'})
  await page.locator('[data-yz-clear-source]').waitFor({state:'attached'})
  assert.equal(await page.locator('[data-yz-clear-source]').isVisible(),false)
  await more.tap()
  await page.locator('.yz-clear:enabled').waitFor()
  await page.getByText(/更新头像数据库失败/).last().waitFor({state:'hidden',timeout:10000})
  await page.screenshot({path:'preview/Wall-options.png'})
  await clear.tap()
  await page.waitForFunction(()=>!window.demoLibrary.filter.genre)
  assert.equal(await options.isVisible(),false)
  const first=page.locator('article[data-drag-select-key]').first()
  await first.evaluate(el=>{
    window.menus=0
    el.addEventListener('contextmenu',()=>window.menus++)
  })
  const pointer={pointerType:'touch',isPrimary:true,clientX:70,clientY:160,bubbles:true}
  await first.dispatchEvent('pointerdown',pointer)
  await first.dispatchEvent('pointermove',{...pointer,clientY:185})
  await page.waitForTimeout(600)
  assert.equal(await page.evaluate(()=>window.menus),0)
  await first.dispatchEvent('pointerdown',pointer)
  await page.waitForTimeout(600)
  assert.equal(await page.evaluate(()=>window.menus),1)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  await page.locator('.yz-btn[aria-label="更多选项"]').tap()
  await page.getByText('批量操作',{exact:true}).first().waitFor()
  await page.locator('.yz-btn[aria-label="更多选项"]').tap()
  await menu.tap()
  await page.locator('[data-ui-mobile-sider]').waitFor()
  const drawer=page.locator('[data-ui-mobile-sider]')
  const shortcuts=drawer.locator('ul').first()
  assert.equal(await shortcuts.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2)
  for(const name of ['番号影视','演员','星标收藏','有打点','观看历史','标签']){
    const item=shortcuts.locator('li').filter({hasText:name})
    await item.waitFor({state:'visible'})
    const box=await item.boundingBox()
    assert.ok(box.x>=0&&box.x+box.width<=390, name+' clipped')
  }
  assert.equal((await shortcuts.locator('li').count()),6)
  await drawer.locator('ul').nth(1).getByText('院线影视').waitFor({state:'visible'})
  assert.match(await drawer.locator('.yz-scrape:not(.yz-nfo)').textContent(),/后台未启动/)
  assert.match(await drawer.locator('.yz-nfo').textContent(),/NFO 本页命中 0/)
  assert.match(await drawer.textContent(),/2450/)
  assert.match(await drawer.textContent(),/243 \/ 3810/)
  for(const width of [320,360,376,390,430]){
    await page.setViewportSize({width,height:width===376?692:720})
    await page.waitForTimeout(320)
    for(const item of await drawer.locator('ul li button').all()){
      const box=await item.boundingBox()
      assert.ok(box.x>=0 && box.x+box.width<=width && box.y>=0 && box.y+box.height<=690,'shortcut clipped '+width)
      assert.ok(await item.evaluate(el=>{
        const r=el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) &&
          [...el.querySelectorAll('span')].every(s=>s.scrollWidth<=s.clientWidth+1)
      }), 'shortcut obscured '+width+' '+await item.textContent())
    }
    if(width===376)await page.screenshot({path:'preview/Menu-2col.png'})
  }
  await drawer.locator('.yz-import').tap()
  assert.match(await drawer.locator('.yz-nfo').textContent(),/没有待导入影片/)
  for(const [state,pattern] of [['running',/后台运行中/],['paused',/已暂停/],['circuit_open',/自动暂停/]]){
    await page.evaluate(s=>window.demoLibrary.bgScrapeState=s,state)
    await page.waitForTimeout(80)
    assert.match(await drawer.locator('.yz-scrape:not(.yz-nfo)').textContent(),pattern)
  }
  await page.setViewportSize({width:390,height:840})
  await page.evaluate(()=>localStorage.setItem('yz.wall.columns','3'))
  await page.reload()
  await page.waitForSelector('.yz-wall article')
  assert.equal(await count(),3)
  await page.addInitScript(()=>{window.__yzMobile=false})
  await page.reload()
  await page.waitForSelector('.library-spotify-shell article')
  await page.waitForTimeout(600)
  assert.equal(await page.locator('.yz-phone,.yz-btn').count(),0)
  console.log('Offline mobile library checks passed')
} finally {await browser.close()}

async function checkSearch(page,jobs,navigate){
  const search=jobs.locator('.yz-search')
  const query=search.locator('form input')
  const actions=search.locator('.yz-results .yz-download')
  const hash='b'.repeat(40)
  const hits=[]
  await page.route(/^https:\/\/(torrents-csv\.com|torrentio\.strem\.fun|v3-cinemeta\.strem\.io)\//,r=>{
    const url=new URL(r.request().url())
    hits.push(url)
    const q=url.searchParams.get('q')
    if(q==='failed')return r.abort()
    const rows=[
      {name:'Big Buck Bunny · 2008 · 1080p',infohash:hash,size_bytes:1800000000,seeders:32},
      {name:'Big Buck Bunny · Blender Open Movie · 720p',infohash:'c'.repeat(40),size_bytes:620000000,seeders:18},
      {name:'Big Buck Bunny · 4K · 60fps',infohash:'d'.repeat(40),size_bytes:4270000000,seeders:12},
      {name:'duplicate',infohash:hash.toUpperCase()},{name:'invalid',infohash:'invalid'}
    ]
    const json=q?{torrents:q==='empty'?[]:rows}:url.hostname.startsWith('v3')?
      {metas:[{name:'Big Buck Bunny',releaseInfo:'2008',id:'tt1254207'}]}:
      {streams:[{infoHash:hash,title:'A'.repeat(300)},{url:'https://example.test'}]}
    return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json})
  })
  const run=async q=>{
    await query.fill(q)
    await search.locator('form button').tap()
  }
  const open=async()=>jobs.getByRole('button',{name:'资源搜索'}).tap()
  await open()
  assert.equal(hits.length,0)
  await run('Big Buck Bunny')
  await actions.first().waitFor()
  assert.equal(hits[0].searchParams.get('q'),'Big Buck Bunny')
  assert.equal(await actions.count(),3)
  await page.screenshot({path:'preview/Search.png'})
  await search.getByText('复制磁力',{exact:true}).first().tap()
  assert.equal(await page.evaluate(()=>window.copied),'magnet:?xt=urn:btih:'+hash)
  await actions.first().tap()
  const text=page.locator('dialog[open] textarea').first()
  await text.waitFor()
  assert.equal(await text.inputValue(),'magnet:?xt=urn:btih:'+hash)
  assert.equal(await page.evaluate(()=>window.reads),0)
  await page.keyboard.press('Escape')
  await text.waitFor({state:'hidden'})
  await navigate('tasks')
  await open()
  assert.equal(await query.inputValue(),'')
  await run('failed')
  await search.getByText('重试',{exact:true}).waitFor()
  await run('empty')
  await search.getByText(/没有可用的磁力/).waitFor()
  await search.getByText('电影名',{exact:true}).tap()
  await run('Big Buck Bunny')
  await search.getByText('Big Buck Bunny · 2008',{exact:true}).tap()
  await actions.first().waitFor()
  assert.equal(await actions.count(),1)
  assert.equal(hits.at(-1).pathname,'/stream/movie/tt1254207.json')
  for(const [width,height] of [[320,600],[680,320],[390,840]]){
    await page.setViewportSize({width,height})
    assert.ok(await jobs.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    await actions.first().tap({trial:true})
  }
  await navigate('dismiss')
  await search.getByText('Big Buck Bunny · 2008',{exact:true}).waitFor()
  await navigate('dismiss')
  await search.waitFor({state:'hidden'})
}
