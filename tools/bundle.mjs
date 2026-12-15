import { readFileSync as read,writeFileSync as write } from 'node:fs'
import { createHash } from 'node:crypto'
import { Script } from 'node:vm'
import assert from 'node:assert/strict'
const sha=file=>createHash('sha256').update(read(file)).digest('hex')
const lock=JSON.parse(read('tools/lock.json'))
for(const [f,h] of Object.entries(lock))assert.equal(sha('vendor/'+f),h,f)
const user=read('vendor/115master-fusion.user.js','utf8')
assert.equal(lock['115master-fusion.user.js'],'b7ce4d9f40a61b076ab0f3982b376375a9e7e8fd715299e5c4abc2a4d9513c0b')
const [meta,code]=user.split('// ==/UserScript==')
const values=key=>[...meta.matchAll(new RegExp('^// @'+key+'\\s+(.+)$','gm'))].map(m=>m[1].trim())
assert.equal(values('version')[0],'2.8.42')
const modules=values('require').filter(s=>s.startsWith('https:')).map(url=>{
  const name=url.split('/').at(-1)
  assert.ok(lock[name])
  return read('vendor/'+name,'utf8').replace(/^\/\/# sourceMappingURL=.*$/gm,'')
})
assert.equal(modules.length,10)
// Bind the pinned player's touch controls. Keep the upstream distribution intact.
const playerInit='n.playSettings=A,vue$1.onScopeDispose('
assert.equal(code.split(playerInit).length,2,'Review touch seek integration for this script version')
const withTouch=code.replace(playerInit,'n.playSettings=A,yzTouchSeek(n,vue$1),vue$1.onScopeDispose(')
const summary='vue$1.createElementVNode("div",Fhe,['
const storeFields='scrapingKeys:Ae,scrapingCount:l7,'
for(const key of [summary,storeFields])assert.equal(withTouch.split(key).length,2,'Check scrape status integration')
const withStatus=withTouch
  .replace(storeFields,storeFields+'yzViewportCount:vue$1.computed(()=>Ue.value.size),')
  .replace(summary,summary+'vue$1.createElementVNode("p",{class:"yz-scrape"},yzScrapeText(n),1),')
// Keep all hooks version-checked, including the store and its startup cache loader.
let integrated=withStatus
function patch(anchor,replacement){
  assert.equal(integrated.split(anchor).length,2,'Check NFO hook '+anchor)
  integrated=integrated.replace(anchor,()=>replacement)
}
const ratePopup='vue$1.createVNode(gi,{visible:i.value,"onUpdate:visible":f[0]'
// Mark both title variants and their loading placeholders in MovieInfo only.
const movieTitle='header:{container:"mb-6",title:"text-base-content pr-64 text-xl font-bold break-words break-all"'
patch(movieTitle,movieTitle.replace('mb-6','mb-6 yz-movie-title'))
const movieTabs='tabs:{container:"tabs tabs-border absolute top-0 right-0",item:"tab",active:"tab-active"}'
patch(movieTabs,movieTabs.replace('tabs-border','tabs-border yz-movie-tabs'))
patch(ratePopup,ratePopup.replace('gi,{','gi,{class:"yz-rates",'))
patch('function Wte(t){',read('tools/nfo.js','utf8')+'\nfunction Wte(t){const yzJobs=yzNfoJobs(t,o,l,h,M);')
patch('async function m(T,D,L){var U,F;', 'async function m(T,D,L,signal){var U,F;if(!D && L?.forceRefresh===undefined){const hit=await yzJobs.tryNfo(T,()=>signal?.aborted);if(hit)return hit;if(signal?.aborted)return {status:"cancelled"};}')
patch('N=K?await Bw(O.meta):await m(O);','N=K?await Bw(O.meta):await m(O,undefined,undefined,T.signal);')
patch('function C(){if(t.bgScrapeState.value==="running")return;', 'function C(){if(yzJobs.state.running)yzJobs.state.stop=true;if(t.bgScrapeState.value==="running")return;')
patch('const G=s4+Math.floor(Math.random()*(jte-s4+1));','if(N.fromNfo)continue;const G=s4+Math.floor(Math.random()*(jte-s4+1));')
patch('const N=h(P,K.meta,!0);','await yzNfoCache.removeItem(T).catch(()=>{});const N=h(P,K.meta,!0);')
patch('return M.forEach((I,R)=>{$.set(R,I);}),$}', 'return M.forEach((I,R)=>{$.set(R,I);}),yzRestoreNfo($)}')
patch('return {getManualAvBinding:c,enqueueScrape:p,','return {yzNfo:yzJobs.state,yzImport:yzJobs.scan,getManualAvBinding:c,enqueueScrape:p,')
patch('{getManualAvBinding:u7,enqueueScrape:V2,','{yzNfo,yzImport,getManualAvBinding:u7,enqueueScrape:V2,')
patch(storeFields,storeFields+'yzNfo,yzImport,')
const librarySetup='n4("dark");const e=da(),r=an(),n=Kt(),a=GM(),o=or(),i=vue$1.shallowRef(false),'
patch(librarySetup,librarySetup.slice(0,-1)+';yzLibraryNav(vue$1,e,r,n,a,o);const ')
const clearLabel='onClick:v},vue$1.toDisplayString(vue$1.unref(Pe)("header.clearFilters"))'
patch(clearLabel,'"data-yz-clear-source":"",'+clearLabel)
patch(summary,summary+
  'vue$1.createElementVNode("button",{type:"button",class:"yz-import",onClick:n.yzImport,disabled:n.indexing},n.yzNfo.running?(n.yzNfo.stop?"正在停止…":"停止导入"):"导入已有 NFO",9,["disabled"]),'+
  'vue$1.createElementVNode("p",{class:"yz-scrape yz-nfo"},yzNfoText(n.yzNfo),1),')
// Capture UMD exports locally. Restore preexisting web globals before starting the script.
const out=[
  "(function(){if(location.origin!=='https://115.com'||self!==top||window.__yzOnce)return;",
  "window.__yzOnce=true;console.info('YZ:start');try{",
  'const allowedHosts='+JSON.stringify([...new Set(['115.com',...values('connect')])])+';',
  read('tools/compat.js','utf8'),
  "const exportsList=['localforage','_','md5','dayjs','Hls','m3u8Parser','PhotoSwipe','PhotoSwipeLightbox'];",
  "const old=exportsList.map(k=>Object.getOwnPropertyDescriptor(window,k));",
  "const libs=(function(define,exports,module){", ...modules,
  "return [bigInt,window.md5,window.localforage,window._,Vue,window.PhotoSwipe,window.PhotoSwipeLightbox,window.Hls,window.dayjs,window.m3u8Parser]}).call(window);",
  "exportsList.forEach((k,i)=>{try{if(old[i])Object.defineProperty(window,k,old[i]);else delete window[k]}catch{}});",
  "if(!libs.every(Boolean))throw Error('missing dependency');console.info('YZ:libs');",
  "const [bigInt,md5,localforage,_,Vue,photoswipe,PhotoSwipeLightbox,Hls,dayjs,m3u8Parser]=libs;",
  "GM_addStyle('@media(max-width:700px){#my-app{touch-action:manipulation}#my-app input[type=text],#my-app input[type=search]{font-size:16px!important}#my-app button{touch-action:manipulation}}');",
  read('tools/wall.js','utf8'),
  read('tools/resource-search.js','utf8'),
  read('tools/library-nav.js','utf8'),
  read('tools/player-gestures.js','utf8'),
  read('tools/touch-seek.js','utf8'),
  "if(window.__yzMobile!==false && location.pathname.startsWith('/web/lixian/master'))GM_addStyle("+JSON.stringify(read('tools/wall.css','utf8'))+");",
  "if(window.__yzMobile!==false && location.pathname.startsWith('/web/lixian/master'))GM_addStyle("+JSON.stringify(read('tools/player.css','utf8'))+");",
  "let tries=0;const probe=setInterval(()=>{if(document.querySelector('#my-app[data-v-app]')){console.info('YZ:mounted');clearInterval(probe);installWall()}else if(++tries===80){clearInterval(probe);if(location.pathname.startsWith('/web/lixian/master')){document.getElementById('master-boot-mask')?.remove();console.info('YZ:timeout')}}},250);",
  integrated,
  "console.info('YZ:ran')}catch(error){document.getElementById('master-boot-mask')?.remove();console.info('YZ:error')}}).call(window);"
].join('\n;\n')
new Script(out)
write('entry/src/main/resources/rawfile/master.js',out)
console.log('115master 2.8.42 /',modules.length,'libraries /',Buffer.byteLength(out),'bytes')
