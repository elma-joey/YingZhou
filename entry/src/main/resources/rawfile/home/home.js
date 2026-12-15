(() => {
 const root=document.querySelector('#main')
 const preview=location.protocol==='file:'||window.YZ_PREVIEW===true
 const state={enabled:true,desktop:true,mobile:true,direct:false,protect:false,status:'等待打开',network:false,screen:'home'}
 const assets=window.YZ_ASSETS||{}
 const img=name=>assets[name]||'../icons/'+name+'.svg'
 const icon=(name,size=20)=>`<img src="${img(name)}" width="${size}" height="${size}" alt="">`
 const button=(action,text,css='')=>`<button type="button" data-action="${action}" class="${css}">${text}</button>`
 const toggle=(name,label,note,key)=>button(key,icon(name)+`<span>${label}<small>${note}</small></span><i role="switch" aria-label="${label}" aria-checked="${state[key]}"></i>`,'row')
 const row=(name,label,note,action)=>button(action,icon(name)+`<span>${label}<small>${note}</small></span>`+icon('chevron-right',17),'row')
 const top=(title)=>`<div class="top">${button('back',icon('arrow-left')+'<b>返回</b>','quiet')}<h2>${title}</h2><span></span></div>`
 let timer
 const note=text=>{
   const tip=document.querySelector('#notice')
   tip.textContent=text;tip.classList.add('show')
   clearTimeout(timer);timer=setTimeout(()=>tip.classList.remove('show'),3200)
 }
 function render(){
   const s=state.screen
   let page=''
   if(s==='home'){
     page=`<div class="brand"><div><svg width="30" height="30" viewBox="0 0 32 32"><path d="M14 2L14 21H3Z" fill="#78e6c6"/><path d="M17 7L17 21H29Z" fill="#ffe3a7"/><path d="M2 23H30L24 29H8Z" fill="#fff"/></svg>映舟</div><div>${button('lock',icon('lock-keyhole',19)+'<b>锁定</b>','circle')}${button('settings',icon('settings-2',19)+'<b>设置</b>','circle')}</div></div>
     <section class="lake">
       <div class="flag"><span></span>115 MASTER</div>
       <div class="dock"><p>我的影视库</p><h1>云端放映室</h1>
       ${button(state.enabled?'master':'enabled',icon(state.enabled?'play':'blocks',16)+(state.enabled?'打开海报墙':'启用脚本'),'accent')}</div>
     </section>
     <div class="shortcuts">${button('115',icon('cloud',25)+'<span>115 网盘<small>官方网页</small></span>'+icon('arrow-up-right',16))}${button('diagnostics',icon('activity',25)+'<span>运行诊断<small>'+state.status+'</small></span>'+icon('chevron-right',16))}</div>
     <h3>浏览偏好</h3>
     <div class="list">
       ${toggle('blocks','115master','Fusion+  ·  v2.8.42','enabled')}
       ${toggle('smartphone','手机海报墙',state.mobile?'全宽浏览 · 双列或三列':'原版影视库布局','mobile')}
       ${toggle('shield-check','离开时锁定',state.protect?'已启用设备密码保护':'使用系统锁屏密码解锁','protect')}
     </div>
     ${button('help',icon('circle-help',16)+'使用指南'+icon('chevron-right',14),'help')}
     ${preview?'<footer>交互预览 · 不连接真实网盘</footer>':''}`
   }
   if(s==='settings'){
     page=top('设置')+`<h3>影视库</h3><div class="list">${toggle('smartphone','手机海报墙','关闭后重新打开可恢复原版布局','mobile')}${toggle('clapperboard','启动直达影视库','需启用脚本，锁定时先验证密码','direct')}</div><h3>浏览器</h3><div class="list">${toggle('monitor','桌面版网页','下次打开时生效','desktop')}${toggle('shield','离开时锁定','后台返回时重新验证设备密码','protect')}</div>
     <h3>脚本管理</h3><div class="list">${toggle('blocks','115master','v2.8.42 · 内置版本','enabled')}${row('activity','运行诊断','查看最近一次运行状态','diagnostics')}${row('book-open','使用指南','登录、脚本权限与兼容性','help')}</div>
     <div class="copy"><h4>映舟 0.2.11</h4><p>仅在 115.com 加载内置脚本。脚本与网页共享站点存储，关闭脚本会保留数据。</p></div>`
   }
   if(s==='diagnostics'){
     const lines=[['内置版本','2.8.42'],['随包依赖','10 个'],['脚本开关',state.enabled?'已启用':'已关闭'],['上次运行',state.status],['网页请求',state.network?'检测到请求错误':'未检测到错误'],['网页模式',state.desktop?'桌面版':'手机版']]
     page=top('运行诊断')+`<div class="copy"><h4>115master Fusion+</h4><p>${preview?'这是交互示例，脚本状态以鸿蒙设备上的实际结果为准。':'打开海报墙后，在这里查看脚本是否成功挂载。'}</p></div>
       <div class="list">${lines.map(([k,v])=>`<div class="row stat">${k}<strong>${v}</strong></div>`).join('')}</div>
       <p class="minor">接口遵循网页跨域限制。部分刮削源可能不可用，遇到空白页可关闭脚本后重新打开 115。</p>${button('115',icon('cloud')+'打开 115 网盘','accent')}`
   }
   if(s==='help'){
     page=top('使用指南')+`<div class="copy"><h4>01　先登录网盘</h4><p>打开「115 网盘」，在 115 官方页面完成登录。若登录页显示异常，请关闭脚本或切换网页模式再试。</p>
     <h4>02　进入影视库</h4><p>保持脚本开启，点击「打开海报墙」。首次使用需在 115master 中指定影视目录，并等待索引完成。手机布局下，左上角打开菜单，右上角切换列数或展开更多选项。长按海报打开操作菜单。若刮削长时间没有进展，点底栏最右侧查看网络提示。</p>
     <h4>03　手机播放手势</h4><p>在画面上左右滑动，松手后跳转。双击暂停或继续，播放时长按临时使用 2 倍速，松手恢复原速。单击显示或隐藏控件。</p>
     <h4>04　后台刮削</h4><p>点左上角菜单，找到「后台刮削」后点它开始。数字表示待处理数量。留在影视库，当前画面中的影片会优先处理。后台队列每次处理一部。</p>
     <h4>05　保护浏览记录</h4><p>开启「离开时锁定」后，返回需要验证设备密码。导入或后台刮削期间会保留并遮住影视库页面，其他情况下离开时关闭页面。</p>
     <h4>脚本与权限</h4><p>第三方脚本可操作当前登录页面并请求其他站点。只在信任脚本时启用。删除操作会影响真实网盘文件。</p>
     <p>本版本未提供特权 Cookie 接口、任意跨域请求或通用脚本安装。播放、云端刮削及导入导出依赖系统 Web 组件支持。</p></div>`
   }
   if(preview && s==='master'){
     page=top('海报墙示例')+'<p class="minor">仅展示布局示意，不包含真实影片和网盘数据。</p><div class="grid">'+['雾岛来信','赤道以北','蓝色回响','风吹过的夏天','夜行电台','白昼尽头'].map((title,i)=>`<article><img alt="" src="${assets['poster'+i]}"><span>${title}</span></article>`).join('')+'</div>'
   }
   if(preview && s==='lock'){
     page='<div class="center">'+icon('lock-keyhole',42)+'<h2>映舟已锁定</h2><p class="minor">真机由系统验证设备密码</p>'+button('back','结束锁定预览','accent')+'</div>'
   }
   root.innerHTML=page
   for(const el of root.querySelectorAll('button b'))el.parentElement.title=el.textContent
 }
 const history=[]
 function go(s){
   history.push(state.screen)
   state.screen=s;render();window.scrollTo(0,0)
 }
 root.addEventListener('click',e=>{
   const a=e.target.closest('button')?.dataset.action
   if(!a)return
   if(a==='back'){state.screen=history.pop()||'home';render();window.scrollTo(0,0);return}
   if(['settings','diagnostics','help'].includes(a))return go(a)
   if(preview){
     if(a==='master'||a==='lock')return go(a)
     if(a==='115')return note('预览不会发起登录，请在鸿蒙版中打开网盘')
     if(['enabled','desktop','protect','mobile','direct'].includes(a)){
       state[a]=!state[a];render();note('预览设置已更新，仅本页生效')
     }
   }else console.info('home:'+a)
 })
 window.yzState=(enabled,desktop,protect,status,network,msg,mobile=true,direct=false)=>{
   Object.assign(state,{enabled,desktop,protect,status,network,mobile,direct})
   render()
   if(msg)note(msg)
 }
 render()
})()

