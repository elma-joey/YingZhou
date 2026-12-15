import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

// Expose the library store only in this offline test to mount the real Vue player.
const src=readFileSync('entry/src/main/resources/rawfile/master.js','utf8')
  // Give offline button components sample media, without changing production playback.
  .replace('s=vue$1.computed(()=>e.movieInfos.sourceTabs.value)', 's=vue$1.computed(()=>e.movieInfos.sourceTabs.value.map(t=>({...t,state:{state:{value:{title:"重复影片标题".repeat(40),avNumber:"DEMO-001",actors:[],preview:[]}},isLoading:{value:false},error:{value:null}}})))')
  .replace('u=vue$1.computed(()=>r.list.value),d=vue$1.computed(()=>{var L;return !!((L=r.segmentOnlyMode)', 'u=vue$1.computed(()=>Array.from({length:15},(_,i)=>({id:String(i),time:i,label:"测试片段 "+(i+1)}))),d=vue$1.computed(()=>{var L;return !!((L=r.segmentOnlyMode)')
  .replace('disabled:!((U=vue$1.unref(n))!=null&&U.canplay),title:f.value,onClick:w','disabled:false,title:f.value,onClick:w')
  .replace('disabled:!((m=vue$1.unref(n))!=null&&m.canplay),title:c.value,onClick:u','disabled:false,title:c.value,onClick:u')
  .replace('vue$1.renderList(vue$1.unref(r).list.value,f=>{var m;return vue$1.openBlock(),vue$1.createElementBlock("li",{key:f.quality}', 'vue$1.renderList([{quality:1080},{quality:720}],f=>{var m;return vue$1.openBlock(),vue$1.createElementBlock("li",{key:f.quality}')
  .replace('{subtitles:r,shortcuts:n,logger:a}=ir(),o=vue$1.shallowRef(false),i=vue$1.shallowRef(),s=vue$1.computed', '{shortcuts:n,logger:a}=ir(),r={loading:{value:false},ready:{value:true},list:{value:[{url:"test",label:"本地字幕示例.srt",format:"srt"}]},hasSubtitles:{value:true},current:{value:null},total:{value:1}},o=vue$1.shallowRef(false),i=vue$1.shallowRef(),s=vue$1.computed')
  .replace('{playerCore:r}=ir(),n=vue$1.shallowRef(false),a=vue$1.shallowRef(),o=vue$1.computed(()=>Ple(r.value))','r=vue$1.shallowRef({canplay:true,type:rn.AvPlayer,isSupportStream:()=>true,audioStreams:[{id:1,metadata:{title:"普通话"}},{id:2,metadata:{title:"原声"}}]}),n=vue$1.shallowRef(false),a=vue$1.shallowRef(),o=vue$1.computed(()=>Ple(r.value))')
  .replace('visible:t.visible,surface:"panel"', 'visible:(window.testSettings??=vue$1.ref(false)).value,surface:"panel"')
  .replace('n.playSettings=A,yzTouchSeek(n,vue$1),vue$1.onScopeDispose(',
    'n.playSettings=A,window.demoControls=n.controls,yzTouchSeek({...n,playerCore:{value:window.fixtureCore}},vue$1),vue$1.onScopeDispose(')
  .replace('r=Kt(),n=tP(),a=vue$1.shallowRef(null)','r=window.demoLibrary=Kt(),n=tP(),a=vue$1.shallowRef(null)')
  .replace('((w=d.value)==null?void 0:w.name)||""','((w=d.value)==null?void 0:w.name)||"映舟 · 测试长文件名示例 1080P.mp4"')
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try {
  const page=await browser.newPage({viewport:{width:390,height:800},isMobile:true,hasTouch:true})
  page.setDefaultTimeout(5000)
  const events=[]
  page.on('console',m=>{if(m.text().startsWith('YZ:player-'))events.push(m.text())})
  await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<html><head></head><body></body></html>'}):r.abort())
  await page.addInitScript({content:src})
  const clip=execFileSync('ffmpeg',['-loglevel','error','-f','lavfi','-i','testsrc2=size=96x54:rate=5:duration=20',
    '-vcodec','libx264','-crf','34','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1'])
  await page.goto('https://115.com/web/lixian/master/#/library')
  await page.waitForSelector('.yz-wall')
  await page.locator('dialog[open] .ui-dialog__title').filter({hasText:'选择初次索引与刮削目录'}).waitFor()
  await page.evaluate(async base64=>{
    const video=document.createElement('video')
    video.src='data:video/mp4;base64,'+base64
    await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(Error('video fixture'))})
    window.fixtureCore={video,duration:video.duration,seeks:[],
      get currentTime(){return video.currentTime},
      get paused(){return video.paused},
      get playbackRate(){return video.playbackRate},
      setPlaybackRate(rate){video.playbackRate=rate},
      async togglePlay(){video.paused?await video.play():video.pause()},
      seek(time){
      this.seeks.push(time)
      video.currentTime=time
    }}
    for(const d of document.querySelectorAll('dialog[open]'))d.close()
    window.demoLibrary.playerOverlayPickCode='demo'
  },clip.toString('base64'))
  const player=page.locator('[data-video-player-shell]')
  await player.waitFor()
  await page.waitForTimeout(850)
  await player.evaluate(el=>{
    el.querySelector('[data-canplay]').setAttribute('data-canplay','true')
    el.querySelector('button[title^="画质"] span').textContent='1080P Ultra'
    const time=el.querySelector('div.app-font-time')
    if(time) time.textContent='01:50:25 / 02:51:12'
  })
  const info=page.locator('[data-video-page] > div:nth-child(2)')
  for(const width of [320,390]){
    await page.setViewportSize({width,height:800})
    const header=info.locator('.yz-movie-title')
    await header.waitFor({state:'attached'})
    assert.match(await header.textContent(),/重复影片标题/)
    assert.equal(await header.isVisible(),false)
    await info.getByText('JavBus',{exact:true}).tap()
    const tabs=info.locator('.yz-movie-tabs')
    assert.ok(await tabs.evaluate(el=>el.scrollWidth<=el.clientWidth))
    const tabBox=await tabs.boundingBox()
    const numberBox=await info.getByText('DEMO-001',{exact:true}).boundingBox()
    assert.ok(numberBox.y>=tabBox.y+tabBox.height && numberBox.y<580)
    if(width===390)await info.screenshot({path:'preview/Player-info.png'})
  }
  const check=async(width,height)=>{
    await page.setViewportSize({width,height})
    await page.waitForTimeout(160)
    const clipped=await player.evaluate(el=>{
      const box=el.getBoundingClientRect()
      return [...el.querySelectorAll('button.x-player-btn')].filter(b=>{
        const q=b.getBoundingClientRect()
        return q.width && (q.left<box.left-1 || q.right>box.right+1 || q.bottom>box.bottom+1 || q.top<box.top-1)
      }).map(b=>b.title)
    })
    assert.deepEqual(clipped,[],String(width)+' clipped '+clipped)
    assert.ok((await player.boundingBox()).y<85)
    await player.locator('button[title*="全屏"]').tap({trial:true})
  }
  const popup=player.locator('.x-popup:visible')
  async function inspectPopup(name){
    await popup.waitFor()
    await page.waitForTimeout(220)
    const bounds=await popup.evaluate(el=>{
      const b=el.getBoundingClientRect(),v=window.visualViewport
      return {x:b.left,y:b.top,right:v.width-b.right,bottom:v.height-b.bottom,
        hit:el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)),
        extra:el.scrollWidth-el.clientWidth}
    })
    assert.ok(bounds.hit && Math.min(bounds.x,bounds.y,bounds.right,bounds.bottom)>=4 && bounds.extra<=1,
      name+' clipped '+JSON.stringify(bounds))
  }
  async function panels(width,height,names){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(240)
    for(const name of names){
      await page.evaluate(()=>{window.demoControls.show();window.demoControls.stopAutoHideTimer()})
      if(name==='设置')await page.evaluate(()=>window.testSettings.value=true)
      else {
        const button=player.locator('button[title^="'+name+'"]').first()
        if(['画面变换','视频色彩','音频轨道'].includes(name))await button.evaluate(b=>b.click())
        else await button.tap()
      }
      await inspectPopup(name)
      if(name==='打点'){
        await popup.locator('[data-marker-mark-in]').tap({trial:true})
        await popup.locator('[data-marker-mark-out]').tap({trial:true})
        await popup.locator('[data-marker-segment-toggle]').tap({trial:true})
        const last=popup.locator('[data-marker-delete]').last()
        await last.scrollIntoViewIfNeeded()
        await last.tap({trial:true})
        if(width===390){
          await popup.screenshot({path:'preview/Player-markers.png'})
          await page.setViewportSize({width:740,height:320})
          await inspectPopup('rotated markers')
          await last.tap({trial:true})
          await page.setViewportSize({width,height})
          await inspectPopup('restored markers')
        }
      }
      if(name==='倍速'){
        assert.equal(await popup.locator('li').count(),12)
        await popup.locator('li').last().tap({trial:true})
        if(width===390)await popup.screenshot({path:'preview/Player-speed.png'})
      }
      if(name==='设置')await page.evaluate(()=>window.testSettings.value=false)
      else await page.keyboard.press('Escape')
      await popup.waitFor({state:'hidden'})
    }
    console.log(width+'x'+height, names.join(' '),'passed')
  }
  const allPanels=['打点','倍速','画质','字幕','画面变换','视频色彩','音频轨道','设置']
  await panels(320,680,allPanels)
  await panels(680,320,['打点','倍速','画质','视频色彩'])
  await panels(390,800,['打点','倍速'])
  for(const w of [320,360,376,390,430,640,720])await check(w,810)
  const input=await page.context().newCDPSession(page)
  const seek=async(from,to,cancel=false)=>{
    // Don't race the hold-speed gesture's auto-hide timer while measuring the track.
    await page.evaluate(()=>{window.demoControls.show();window.demoControls.startAutoHideTimer()})
    const track=player.locator('[data-canplay] > div:first-child').first()
    await track.waitFor({state:'visible'})
    await track.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{}))))
    await page.waitForTimeout(200)
    const rect=await track.boundingBox()
    assert.ok(await track.evaluate((t,r)=>{
      const b=t.getBoundingClientRect()
      return t.contains(document.elementFromPoint(b.x+b.width*r,b.y+b.height/2))
    },from),'timeline obstructed')
    assert.ok(rect.height>=43)
    const initial=await page.evaluate(()=>window.fixtureCore.seeks.length)
    const dispatch=(type,ratio)=>input.send('Input.dispatchTouchEvent',{type,
      touchPoints:ratio===undefined?[]:[{x:rect.x+rect.width*ratio,y:rect.y+rect.height/2,id:1}]})
    await dispatch('touchStart',from)
    await page.waitForFunction(()=>document.querySelector('[data-dragging=true]'))
    if(from!==to) {
      await dispatch('touchMove',to)
      await page.waitForFunction(()=>document.querySelector('[data-dragging=true]'))
      assert.equal(await page.evaluate(()=>window.fixtureCore.seeks.length),initial)
    }
    await dispatch(cancel?'touchCancel':'touchEnd')
    // A CDP touchCancel may be queued even when the video is already idle.
    await page.waitForFunction(()=>!document.querySelector('[data-dragging=true]') && !window.fixtureCore.video.seeking)
    const [count,time]=await page.evaluate(()=>[window.fixtureCore.seeks.length,window.fixtureCore.video.currentTime])
    assert.equal(count,initial+(cancel?0:1))
    if(!cancel)assert.ok(Math.abs(time-20*to)<0.15,'unexpected seek '+time)
    console.log(cancel?'cancel':'seek',from,to,'media time',time)
  }
  await check(390,800)
  const touch=async(steps)=>{
    const box=await player.locator('[data-mask] > .flex-1').boundingBox()
    assert.ok(box,'gesture surface missing')
    const dispatch=(type,point)=>{
      const touchPoints=point===null?[]:[{id:3,x:box.x+box.width*point.x,y:box.y+box.height*point.y}]
      return input.send('Input.dispatchTouchEvent',{type,touchPoints})
    }
    for(const step of steps){
      if(step.wait) await page.waitForTimeout(step.wait)
      else await dispatch(step.type,step.point)
    }
  }
  await page.evaluate(()=>{
    window.fixtureCore.seek(10)
    window.fixtureCore.video.muted=true
  })
  await touch([{type:'touchStart',point:{x:.8,y:.5}},{type:'touchMove',point:{x:.55,y:.5}}])
  await page.waitForFunction(()=>document.querySelector('.yz-gesture:not([hidden])')?.textContent.includes('-5 秒'))
  assert.equal(await page.evaluate(()=>window.fixtureCore.seeks.length),1)
  await touch([{type:'touchEnd',point:null}])
  await page.waitForFunction(()=>Math.abs(window.fixtureCore.video.currentTime-5)<0.15)
  const doubleTap=()=>touch([{type:'touchStart',point:{x:.5,y:.5}},{type:'touchEnd',point:null},
    {type:'touchStart',point:{x:.5,y:.5}},{type:'touchEnd',point:null}])
  await doubleTap()
  await page.waitForFunction(()=>!window.fixtureCore.video.paused)
  await doubleTap()
  await page.waitForFunction(()=>window.fixtureCore.video.paused)
  assert.equal(await page.evaluate(()=>!!document.fullscreenElement),false,'double tap must not toggle fullscreen')
  await page.evaluate(async()=>{window.fixtureCore.video.playbackRate=1.5;await window.fixtureCore.video.play()})
  await touch([{type:'touchStart',point:{x:.5,y:.5}},{wait:510}])
  assert.equal(await page.evaluate(()=>window.fixtureCore.video.playbackRate),2,'long press speed')
  assert.match(await page.locator('.yz-gesture').textContent(),/2×/)
  await touch([{type:'touchEnd',point:null}])
  assert.equal(await page.evaluate(()=>window.fixtureCore.video.playbackRate),1.5,'release restores original speed')
  await page.evaluate(()=>window.fixtureCore.video.pause())
  await page.waitForTimeout(650)
  console.log('Swipe seek, double-tap pause and hold-speed checks passed')
  await seek(0.1,0.75)
  await seek(0.75,0.3,true)
  await seek(0.5,0.5)
  await player.locator('button[title^="全屏"]').tap()
  await page.waitForFunction(()=>!!document.fullscreenElement)
  await check(800,390)
  await panels(720,320,allPanels)
  await check(800,390)
  await seek(0.8,0.2)
  const box=await player.boundingBox()
  assert.equal(box.height,390)
  assert.equal(box.width,800)
  await page.evaluate(()=>document.exitFullscreen())
  await check(390,800)
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'})))
  await player.waitFor({state:'detached'})
  assert.deepEqual(events,['YZ:player-open','YZ:player-close'])
  console.log('Player controls, fullscreen, exit and restore checks passed')
} finally {await browser.close()}
