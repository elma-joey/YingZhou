// Scoped to the pinned script. No native objects are exposed to remote documents.
const unsafeWindow = window
const GM_info = {
  script: {name:'115 master fusion+', version:'2.8.42', author:'artgineer, cbingb666, daoran9',
    description:'115 网盘影视库', homepage:'https://github.com/amasun/115master',
    supportURL:'https://github.com/amasun/115master/issues'},
  userAgentData: {brands:navigator.userAgentData?.brands || [], platform:navigator.platform || 'HarmonyOS'},
  scriptHandler:'YingZhou',version:'0.2.11'
}
const prefix='yz.master.'
const readStored=(raw,def)=>{try{return raw===null?def:JSON.parse(raw)}catch{return def}}
const listeners=new Map()
function GM_getValue(key,def){return readStored(localStorage.getItem(prefix+key),def)}
function dispatch(key,old,value,remote){
  for(const l of listeners.values())if(l.key===key)l.fn(key,old,value,remote)
}
function GM_setValue(key,value){
  const old=GM_getValue(key)
  if(value===undefined)return GM_deleteValue(key)
  localStorage.setItem(prefix+key,JSON.stringify(value))
  dispatch(key,old,value,false)
}
function GM_deleteValue(key){
  const old=GM_getValue(key)
  localStorage.removeItem(prefix+key)
  dispatch(key,old,undefined,false)
}
function GM_addValueChangeListener(key,fn){
  const id=listeners.size+1
  listeners.set(id,{key,fn})
  return id
}
window.addEventListener('storage',e=>{
  if(e.key?.startsWith(prefix))dispatch(e.key.slice(prefix.length),readStored(e.oldValue),readStored(e.newValue),true)
})
function GM_addStyle(css){
  const node=document.createElement('style')
  node.textContent=css
  const add=()=>{const parent=document.head||document.documentElement;if(parent){parent.appendChild(node);return true}}
  if(!add()){
    const observer=new MutationObserver(()=>{if(add())observer.disconnect()})
    observer.observe(document,{childList:true,subtree:true})
  }
  return node
}
function GM_notification(input,title){
  const div=document.createElement('div')
  div.setAttribute('data-yz-toast','')
  div.textContent=typeof input==='string'?input:input.text||input.title||title
  div.style.cssText='position:fixed;inset:auto 16px 35px;padding:12px;background:#142827;color:white;z-index:2147483647;border-radius:8px;pointer-events:none'
  document.body?.appendChild(div)
  setTimeout(()=>div.remove(),3500)
}
function GM_openInTab(url){
  const u=new URL(url,location.href)
  if(u.origin!==location.origin)return {closed:true,close(){}}
  location.assign(u.href)
  return {closed:false,close(){history.back()}}
}
function GM_setClipboard(s){return navigator.clipboard?.writeText(String(s))}
function GM_xmlhttpRequest(opt){
  const u=new URL(opt.url,location.href)
  const req=new XMLHttpRequest()
  const allowed=u.protocol==='https:' && !u.username && !u.password && !u.port &&
    allowedHosts.some(h=>h.startsWith('*.')?u.hostname.endsWith(h.slice(1)):u.hostname===h)
  if(!allowed){
    queueMicrotask(()=>opt.onerror?.({status:0,statusText:'Origin denied'}))
    return {abort(){}}
  }
  req.open(opt.method||'GET',u.href,true)
  req.withCredentials=!opt.anonymous && (u.hostname==='115.com'||u.hostname.endsWith('.115.com'))
  req.timeout=Number(opt.timeout)||20000
  if(opt.responseType)req.responseType=opt.responseType
  for(const [key,value] of Object.entries(opt.headers||{})){
    if(!/^(cookie|host|origin|referer|user-agent|content-length|sec-.*)$/i.test(key))req.setRequestHeader(key,String(value))
  }
  for(const name of ['load','error','timeout','abort','progress','readystatechange','loadend']){
    if(!opt['on'+name])continue
    req.addEventListener(name,e=>{
      const result={status:req.status,statusText:req.statusText,readyState:req.readyState,finalUrl:req.responseURL||u.href,
        response:req.response,responseHeaders:req.getAllResponseHeaders(),context:opt.context,
        loaded:e.loaded,total:e.total,lengthComputable:e.lengthComputable}
      if(!req.responseType||req.responseType==='text')result.responseText=req.responseText
      opt['on'+name](result)
    })
  }
  for(const event of ['error','timeout'])req.addEventListener(event,()=>console.info('YZ:network'))
  req.send(opt.data??null)
  return {abort:()=>req.abort()}
}
