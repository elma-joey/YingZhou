function yzScrapeText(store) {
  const pending = store.bgScrapePendingCount
  const missed = store.missedScrapeCount
  let status
  switch (store.bgScrapeState) {
    case 'running':
      status = store.yzViewportCount ? '后台等待中，优先刮削当前画面' : '后台运行中，每次处理一部'
      status += ' · 本页已处理 ' + store.bgScrapeProcessed
      break
    case 'paused': status = '后台已暂停，点「继续刮削」恢复'; break
    case 'circuit_open': status = store.bgScrapeReason || '来源受限，后台已自动暂停'; break
    case 'done': status = pending ? '本轮结束，仍有条目待匹配' : '本轮已结束'; break
    default: status = pending ? '后台未启动，点「后台刮削」开始' : '暂无后台任务'
  }
  return status + (missed ? ' · 暂未匹配 ' + missed : '')
}

function installWall() {
  if (window.__yzMobile === false || !location.pathname.startsWith('/web/lixian/master')) return
  const app = document.querySelector('#my-app')
  // Vue teleports the player to body, outside the library and its zoom context.
  let playing = false
  const playerState = () => {
    const open = !!document.querySelector('.library-video-overlay')
    if (playing === open) return
    playing = open
    console.info(open ? 'YZ:player-open' : 'YZ:player-close')
  }
  new MutationObserver(playerState).observe(document.body, {childList:true})
  playerState()
  const card = 'article[data-drag-select-key]'
  let three = false
  try { three = localStorage.getItem('yz.wall.columns') === '3' } catch {}
  let active = false
  let frame = 0
  // Some desktop-UA WebViews keep a wide layout viewport even after the site
  // adds width=device-width. Only compensate for an actual phone-width mismatch.
  const fit = () => {
    const w = screen.width
    if (active && w >= 300 && w < 640 && innerWidth > w * 1.5) {
      document.documentElement.style.setProperty('--yz-zoom', String(innerWidth/w))
    } else document.documentElement.style.removeProperty('--yz-zoom')
  }
  window.addEventListener('resize',fit)
  const refresh = () => {
    frame = 0
    const shell = app.querySelector('.library-spotify-shell')
    if (active !== !!shell) {
      active = !!shell
      fit()
      document.documentElement.classList.toggle('yz-narrow', active)
      console.info(active ? 'YZ:phone' : 'YZ:original')
    }
    if (!shell) return
    shell.classList.add('yz-phone')
    shell.classList.toggle('yz-three', three)
    const header = shell.querySelector('.ui-header__content')
    const wall = !!header?.querySelector('.ui-header__end > label input') &&
      !!header.querySelector('.ui-header__end select') && !!shell.querySelector('[data-ui-mobile-sider-trigger]')
    shell.classList.toggle('yz-wall', wall)
    if (!header) return
    if (!wall) {
      header.querySelectorAll('.yz-btn,.yz-break,.yz-options').forEach(el => el.remove())
      header.classList.remove('yz-open')
      return
    }
    const source=header.querySelector('[data-yz-clear-source]')
    const existing=header.querySelector('.yz-clear')
    if (existing) {
      existing.disabled=!source
      return
    }
    function control(title, action) {
      const btn = document.createElement('button')
      btn.className = 'yz-btn'
      btn.type = 'button'
      btn.title = title
      btn.setAttribute('aria-label', title)
      btn.onclick = action
      header.append(btn)
      return btn
    }
    const toggle=open=>{
      header.classList.toggle('yz-open',open)
      more.setAttribute('aria-expanded',String(open))
    }
    const more = control('更多选项', () => toggle(!header.classList.contains('yz-open')))
    toggle(false)
    more.textContent = '•••'
    header.append(Object.assign(document.createElement('div'), {className:'yz-break'}))
    const options=document.createElement('div')
    options.className='yz-options'
    options.innerHTML='<div role="group" aria-label="海报列数"><button type="button">双列</button><button type="button">三列</button></div><button type="button" class="yz-clear">清空条件</button>'
    const [two,threeBtn,clear]=options.querySelectorAll('button')
    const showMode=()=>{
      two.setAttribute('aria-pressed',String(!three))
      threeBtn.setAttribute('aria-pressed',String(three))
    }
    for(const button of [two,threeBtn])button.onclick=()=>{
      three=button===threeBtn
      shell.classList.toggle('yz-three',three)
      showMode()
      try { localStorage.setItem('yz.wall.columns', String(three?3:2)) } catch {}
      toggle(false)
    }
    showMode()
    clear.disabled=!source
    clear.onclick=()=>{
      header.querySelector('[data-yz-clear-source]')?.click()
      toggle(false)
    }
    header.append(options)
  }
  const queue = () => { if (!frame) frame = requestAnimationFrame(refresh) }
  new MutationObserver(queue).observe(app, {childList:true,subtree:true})
  refresh()
  // Never retry a failed remote image behind the user's back.
  for (const event of ['load','error']) {
    app.addEventListener(event, e => {
      const image = e.target
      if (image instanceof HTMLImageElement && image.closest(card)) {
        image.toggleAttribute('data-yz-broken', event === 'error')
      }
    }, true)
  }
  // Use the script's contextmenu handler, including on WebViews without native long press.
  let press, timer, consumed, until = 0
  const cancel = () => { clearTimeout(timer); press = undefined }
  app.addEventListener('pointerdown', e => {
    cancel()
    const target = e.target.closest(card)
    if (!target || !e.isPrimary || e.pointerType !== 'touch' || e.target.closest('a,button,input')) return
    press = e
    timer = setTimeout(() => {
      cancel()
      if (target.isConnected) target.dispatchEvent(new MouseEvent('contextmenu', {
        bubbles:true,cancelable:true,clientX:e.clientX,clientY:e.clientY,button:2
      }))
    }, 550)
  }, true)
  app.addEventListener('pointermove', e => {
    if (press && Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>9) cancel()
  }, true)
  for (const type of ['pointerup','pointercancel','scroll']) window.addEventListener(type,cancel,true)
  app.addEventListener('contextmenu', e => {
    cancel()
    const target = e.target.closest(card)
    if (!target) return
    if (consumed === target && performance.now() < until) {
      e.preventDefault()
      e.stopImmediatePropagation()
      return
    }
    consumed = target
    until = performance.now()+850
  }, true)
  app.addEventListener('click', e => {
    if (consumed?.contains(e.target) && performance.now() < until) {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  }, true)
}
