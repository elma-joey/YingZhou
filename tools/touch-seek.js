// XPlayer 2.8.42 only attaches mouse handlers to its timeline. Share its Vue state
// so the player keeps control of the media source, timeline and seek semantics.
function yzTouchSeek(player, vue) {
  if (window.__yzMobile === false || !location.pathname.startsWith('/web/lixian/master')) return
  yzPlayerGestures(player, vue)
  const bar = player.progressBar
  vue.watch(bar.progressBarWrapperRef, (track, _, cleanup) => {
    if (!track) return
    let drag = null
    const controls = player.controls
    function update(touch) {
      const box = track.getBoundingClientRect()
      if (!box.width) return
      const ratio = Math.max(0, Math.min(1, (touch.clientX - box.left) / box.width))
      drag.time = ratio * drag.duration
      bar.dragProgress.value = ratio * 100
      bar.previewProgress.value = ratio * 100
      bar.previewTime.value = drag.time
    }
    function stop() {
      if (!drag) return
      drag = null
      bar.isDragging.value = false
      bar.handleBarWrapperMouseLeave()
      controls.setDragging(false)
      controls.setDisabledHideOnMouseLeave(false)
    }
    function take(event) {
      if (event.cancelable) event.preventDefault()
      event.stopPropagation()
    }
    function start(event) {
      if (event.touches.length !== 1) return stop()
      if (event.target.closest('button,input,[data-marker-id]') || bar.isDragging.value) return
      const core = player.playerCore.value
      const duration = core?.duration
      if (!Number.isFinite(duration) || duration <= 0 || !track.getBoundingClientRect().width) return
      take(event)
      const finger = event.changedTouches[0]
      drag = {id:finger.identifier, core, duration, time:0}
      bar.originalProgress.value = bar.progressValue.value
      controls.setDragging(true)
      controls.setDisabledHideOnMouseLeave(true)
      bar.isDragging.value = true
      bar.handleBarWrapperMouseEnter()
      update(finger)
    }
    function move(event) {
      if (!drag) return
      if (event.touches.length !== 1 || event.touches[0].identifier !== drag.id) return stop()
      take(event)
      update(event.touches[0])
    }
    function end(event) {
      if (!drag) return
      const finger = Array.from(event.changedTouches).find(t=>t.identifier === drag.id)
      if (!finger) return
      take(event)
      update(finger)
      const {core,time} = drag
      stop()
      if (core === player.playerCore.value && track.isConnected) core.seek(time)
    }
    const handlers = {touchstart:start,touchmove:move,touchend:end,touchcancel:stop}
    for (const [type, fn] of Object.entries(handlers)) {
      track.addEventListener(type,fn,{capture:true,passive:false})
    }
    window.addEventListener('blur',stop)
    cleanup(()=>{
      stop()
      window.removeEventListener('blur',stop)
      for (const [type,fn] of Object.entries(handlers)) track.removeEventListener(type,fn,true)
    })
  }, {immediate:true})
}
