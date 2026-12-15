// Bind to the player's own surface, leaving its menus, subtitles and timeline alone.
function yzPlayerGestures(player, vue) {
  const {controls, playerCore} = player
  const format = seconds => {
    const total = Math.max(0, Math.floor(seconds))
    const two = n => String(n).padStart(2, '0')
    return (total >= 3600 ? Math.floor(total/3600) + ':' : '') + two(Math.floor(total/60)%60) + ':' + two(total%60)
  }
  vue.watch(player.refs.rootRef, (root, _, cleanup) => {
    if (!root) return
    const overlay=root.closest('.library-video-overlay')
    if (overlay) yzFitPopups(overlay,root,cleanup)
    const hud = document.createElement('div')
    hud.className = 'yz-gesture'
    hud.hidden = true
    root.append(hud)
    let press, tap, holdTimer, tapTimer, messageTimer, ignoreUntil = 0
    function notify(text, ms=0) {
      clearTimeout(messageTimer)
      hud.textContent = text
      hud.hidden = !text
      if (ms) messageTimer = setTimeout(()=>{hud.hidden=true},ms)
    }
    function surface(e) {
      return e.target.closest('[data-mask] > .flex-1,video,canvas') &&
        !e.target.closest('button,input,a,select,[role="button"],dialog,[data-canplay]')
    }
    function eat(e) {
      if (e.cancelable) e.preventDefault()
      e.stopPropagation()
    }
    function clearTap() {
      clearTimeout(tapTimer)
      tap = null
    }
    function restore() {
      clearTimeout(holdTimer)
      const last = press
      press = null
      if (!last) return
      if (last.mode === 'fast') {
        try { last.core.setPlaybackRate(last.rate) } catch { /* media was disposed */ }
      }
      if (last.mode === 'seek' || last.mode === 'fast') {
        controls.setDragging(false)
        controls.startAutoHideTimer()
        notify('')
      }
    }
    function cancel() {
      clearTap()
      restore()
    }
    function begin(e) {
      if (e.touches.length !== 1 || press) return cancel()
      const core = playerCore.value
      if (!core || !surface(e) || controls.hasOpenPopup.value) return
      eat(e)
      ignoreUntil = performance.now()+700
      const f = e.touches[0]
      const double = tap && performance.now()-tap.at <= 310 &&
        Math.hypot(f.clientX-tap.x,f.clientY-tap.y) < 48
      clearTap()
      const p = press = {id:f.identifier,x:f.clientX,y:f.clientY,core,double,
        mode:'tap',start:core.currentTime,duration:core.duration,width:root.getBoundingClientRect().width,
        visible:controls.visible.value}
      holdTimer = setTimeout(()=>{
        if (press !== p || p.mode !== 'tap' || p.core !== playerCore.value) return
        p.mode = 'hold'
        if (core.paused) return
        p.rate = Number(core.playbackRate || player.playbackRate.current.value) || 1
        const fast = Math.max(2,p.rate)
        p.mode = 'fast'
        controls.setDragging(true)
        try {
          core.setPlaybackRate(fast)
          notify(fast+'×  倍速播放')
        } catch { restore() }
      },420)
    }
    function move(e) {
      if (!press) return
      eat(e)
      const p = press, f = e.touches[0]
      if (e.touches.length !== 1 || f.identifier !== p.id || p.core !== playerCore.value) return cancel()
      if (p.mode !== 'tap' && p.mode !== 'seek') return
      const dx = f.clientX-p.x, dy = f.clientY-p.y
      if (p.mode === 'tap') {
        if (Math.hypot(dx,dy)<10) return
        clearTimeout(holdTimer)
        if (Math.abs(dx) <= Math.abs(dy) || !Number.isFinite(p.start) ||
          !Number.isFinite(p.duration) || p.duration <= 0 || !p.width) return cancel()
        p.mode = 'seek'
        controls.setDragging(true)
      }
      // A full sweep covers at most two minutes. The timeline retains absolute seeking.
      const delta = dx/p.width * Math.min(120,p.duration)
      p.target = Math.max(0,Math.min(p.duration,p.start+delta))
      const shift = Math.round(p.target-p.start)
      notify((shift>=0?'+':'')+shift+' 秒   '+format(p.target)+' / '+format(p.duration))
    }
    function end(e) {
      const p = press
      if (!p || !Array.from(e.changedTouches).some(f=>f.identifier===p.id)) return
      eat(e)
      ignoreUntil = performance.now()+700
      restore()
      if (p.core !== playerCore.value) return
      if (p.mode === 'seek') {
        Promise.resolve(p.core.seek(p.target)).catch(()=>notify('跳转失败',900))
      } else if (p.mode === 'tap' && p.double) {
        const paused = p.core.paused
        Promise.resolve(p.core.togglePlay()).catch(()=>notify('播放状态切换失败',900))
        notify(paused?'继续播放':'已暂停',580)
      } else if (p.mode === 'tap') {
        tap = {at:performance.now(),x:p.x,y:p.y}
        tapTimer = setTimeout(()=>{
          tap = null
          if (p.visible) controls.hide()
          else { controls.show(); controls.startAutoHideTimer() }
        },310)
      }
    }
    // Some WebViews synthesize click after touchend. Do not also run the desktop action.
    function blockClick(e) {
      if (surface(e) && (press || performance.now()<ignoreUntil)) eat(e)
    }
    // The desktop controller shows the bars on pointerenter, before touchstart.
    function touchEnter(e) {
      if (e.pointerType==='touch' && e.target===root) e.stopImmediatePropagation()
    }
    const handlers={pointerenter:touchEnter,touchstart:begin,touchmove:move,touchend:end,touchcancel:cancel,
      contextmenu:blockClick,click:blockClick,dblclick:blockClick}
    for (const [type,fn] of Object.entries(handlers)) root.addEventListener(type,fn,{capture:true,passive:false})
    window.addEventListener('blur',cancel)
    document.addEventListener('visibilitychange',cancel)
    document.addEventListener('fullscreenchange',cancel)
    const unwatch=vue.watch(()=>playerCore.value,cancel,{flush:'sync'})
    cleanup(()=>{
      cancel()
      unwatch()
      clearTimeout(messageTimer)
      hud.remove()
      for (const [type,fn] of Object.entries(handlers)) root.removeEventListener(type,fn,true)
      window.removeEventListener('blur',cancel)
      document.removeEventListener('visibilitychange',cancel)
      document.removeEventListener('fullscreenchange',cancel)
    })
  },{immediate:true})
}

function yzFitPopups(overlay,root,cleanup) {
  const view=window.visualViewport
  let frame=0
  const fit=()=>{
    frame=0
    const box=overlay.getBoundingClientRect()
    if(!box.width || !box.height)return
    const scale=box.width/overlay.offsetWidth
    const left=Math.max(box.left,view?.offsetLeft??0)
    const top=Math.max(box.top,view?.offsetTop??0)
    const right=Math.min(box.right,(view?.width??innerWidth)+(view?.offsetLeft??0))
    const bottom=Math.min(box.bottom,(view?.height??innerHeight)+(view?.offsetTop??0))
    const set=(name,px)=>root.style.setProperty('--yz-'+name,px/scale+'px')
    set('visible-w',right-left)
    set('visible-h',bottom-top)
    set('center-x',(left+right)/2-box.left)
    set('center-y',(top+bottom)/2-box.top)
    const edge=root.getBoundingClientRect().bottom
    if(bottom-edge>=180*scale && top<edge) set('drop',edge+10*scale-(top+bottom)/2)
    else root.style.removeProperty('--yz-drop')
  }
  const queue=()=>{if(!frame)frame=requestAnimationFrame(fit)}
  const observer=new ResizeObserver(queue)
  observer.observe(overlay)
  observer.observe(root)
  view?.addEventListener('resize',queue)
  view?.addEventListener('scroll',queue)
  fit()
  cleanup(()=>{
    observer.disconnect()
    cancelAnimationFrame(frame)
    view?.removeEventListener('resize',queue)
    view?.removeEventListener('scroll',queue)
  })
}
