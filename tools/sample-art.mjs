// Original vector prints. No third-party poster requests in the sample library.
export const samples=[
 ['雾岛来信','Letters from the Mist','movie',2025,'悬疑 / 剧情','一封迟到十年的信，让离岛的邮差重回灯塔。潮水退去，旧日的秘密终于浮出海面。'],
 ['赤道以北','NORTH OF ZERO','movie',2024,'公路 / 冒险','穿越荒原的最后一班列车，驶向地图上消失的小镇。'],
 ['蓝色回响','ECHOES','tv',2023,'科幻 / 悬疑','深海勘探队在三千米海底，接收到了来自岸上的旧电台信号。'],
 ['风吹过的夏天','Summer Breeze','anime',2025,'动画 / 青春','暑假的最后一个星期，山上的风车又一次转动起来。'],
 ['夜行电台','MIDNIGHT FM','tv',2024,'都市 / 剧情','午夜十二点，城市里的人们向同一个频率讲述失眠的理由。'],
 ['白昼尽头','LAST LIGHT','movie',2022,'剧情 / 冒险','极昼来临前，两位登山者重走一条曾被大雪覆盖的线路。'],
 ['星尘旅舍','STARDUST','anime',2025,'奇幻 / 动画','银河航线旁，一家只在流星雨期间开门的旅舍。'],
 ['南山手记','Field Notes','clip',2023,'旅途 / 随拍','南山徒步时留下的山林影像。'],
 ['无人港湾','THE HARBOR','movie',2021,'剧情','一个夏日清晨，最后一艘渔船离开了港湾。'],
 ['昼夜之间','BETWEEN','movie',2024,'科幻','记录日食的摄影师拍到了二十年前的自己。'],
 ['山间的雨','Rain in Green','clip',2025,'日常 / 随拍','雨季和朋友们的一次山间旅行。'],
 ['落日航线','AFTERGLOW','tv',2022,'旅行 / 纪实','沿着夕阳的方向，寻找海岸边的人与故事。']
].map(([title,en,kind,year,genres,intro],i)=>({id:'sample'+i,title,en,kind,year,genres,intro,quality:i%3===1?'1080P':'4K',sample:true,source:'示例',i,added:12-i,rating:[8.7,8.4,9.1,8.9,8.6,8.2,8.7,0,7.8,8.5,0,9.2][i]}))
const palettes=[
 ['#212352','#a794db','#ffaba2','#363363','#12152e','#ffe2be'],
 ['#841f29','#e65032','#ffc073','#a63225','#2b171c','#ffe494'],
 ['#041d35','#116988','#80ebdc','#104762','#03162d','#c3fff8'],
 ['#4393ce','#99dcf0','#fff6c4','#74ab7a','#174b43','#fff5de'],
 ['#1a1a54','#723d84','#ff4e82','#39234a','#120f26','#ffb09b'],
 ['#67899c','#d0dadb','#fff6df','#657d8a','#182f43','#ffffff'],
 ['#251446','#683d91','#ea98cb','#3a2157','#19122c','#fce2c6'],
 ['#144246','#5b9380','#d7dfab','#296054','#092a33','#ffdb92'],
 ['#2d4258','#a0a69f','#f2b8a0','#505663','#202336','#ffe3cb'],
 ['#3a1844','#c2474c','#ffbb73','#692942','#29132c','#ffe6b8'],
 ['#0f382c','#568b71','#d2cfb4','#23453a','#112620','#f9df94'],
 ['#814454','#f09064','#ffdd94','#824c51','#3a2434','#fff5cf']
]
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
export function artwork(index,wide=false){
 const i=index%12, [a,b,c,d,e,f]=palettes[i]
 let seed=i+139
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 const w=wide?1500:420,h=wide?430:630,x=wide?1120:224,y=wide?185:275,sea=wide?296:422
 const polygon=(points,color,opacity=1)=>'<polygon points="'+points+'" fill="'+color+'" opacity="'+opacity+'"/>'
 const circle=(cx,cy,r,color,opacity=1)=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+color+'" opacity="'+opacity+'"/>'
 const rect=(x,y,width,height,color,opacity=1)=>'<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" fill="'+color+'" opacity="'+opacity+'"/>'
 const ridge=(base,height,color,opacity)=>polygon('0,'+h+' '+repeat(121,j=>{
   const px=w*j/120
   const v=(.4+.29*Math.cos(j*.113+i)+.18*Math.sin(j*.24)+.09*Math.sin(j*.57)+.10*rnd())
   return px+','+(base-height*v)+' '
 })+w+','+h,color,opacity)
 let art=rect(0,0,w,h,'url(#sky)')+repeat(155,()=>circle(rnd()*w,rnd()*y,rnd()*1.35,f,rnd()*.85))
 if(i===2||i===6||i===9){
   art+=circle(x,y,165,f,.11)+circle(x,y,137,'url(#orb)')+'<ellipse cx="'+x+'" cy="'+y+'" rx="230" ry="27" fill="none" stroke="'+f+'" stroke-width="5" opacity=".65" transform="rotate(-26 '+x+' '+y+')"/>'
 }else{
   art+=circle(x,y,wide?104:94,f,.12)+circle(x,y,wide?86:81,f,.93)
 }
 art+=repeat(42,()=>rect(rnd()*w,y*.55+rnd()*165,30+rnd()*183,1+rnd()*2,f,rnd()*.19))
 art+=ridge(sea-12,134,d,.38)+ridge(sea+5,99,d,.68)+ridge(sea+16,54,d,.95)
 if([0,8,11].includes(i)){
   art+=rect(0,sea,w,h-sea,'url(#water)')+repeat(wide?450:230,()=>rect(rnd()*w,sea+rnd()*(h-sea),2+rnd()*65,1,f,rnd()*.25))
   art+=repeat(115,()=>rect(x+(rnd()-.57)*123,sea+rnd()*(h-sea),rnd()*43,1.4,f,.25+rnd()*.5))
   const lx=x+(wide?110:35),ly=sea-30
   art+='<g transform="translate('+lx+' '+ly+')">'+polygon('-235,63 -115,39 -72,15 -18,8 15,-3 73,18 115,7 202,-14 330,4 350,99 95,63 -13,56 -146,66',e)
   if(i===0)art+=polygon('-13,12 -7,-71 7,-71 14,15',e)+rect(-11,-76,22,5,e)+rect(-7,-91,14,15,e)+rect(-5,-89,9,10,f)+polygon('-12,-91 0,-102 12,-91',e)+rect(-1,-111,2,15,e)+polygon('-6,-88 -355,-107 -330,-52 -6,-80',f,.24)+rect(19,-3,38,20,e)+polygon('15,-3 33,-16 60,-3',e)+rect(24,1,6,7,f)
   art+='</g>'
   art+=repeat(9,()=>{let p=x-130-rnd()*160,q=y-64+rnd()*84;return '<path d="M'+p+' '+q+'q6 0 9 4q3 -6 10 -7" fill="none" stroke="'+e+'" stroke-width="2"/>'})
 }else if(i===4){
   art+=repeat(33,j=>{let px=(j/33)*w,t=120+rnd()*278;return rect(px,t,32,h,e)+rect(px+3,t+8,3,rnd()*169,j%2?c:'#57dffc')+repeat(13,n=>rect(px+11,t+8+n*14,9,4,f,rnd()*.6))})
   art+=rect(x-25,210,50,235,'#ef3363')+'<text transform="translate('+(x-12)+' 255)" fill="white" font-size="28" style="writing-mode:vertical-rl">電 台</text>'
 }else{
   art+=ridge(sea+140,176,e,.95)
   if(i===1||i===9)art+=polygon((x-13)+','+(sea+57)+' '+(x+6)+','+(sea+57)+' '+(x+119)+','+h+' '+(x-194)+','+h,d)+rect(x-30,sea+45,52,20,e)+rect(x-25,sea+52,9,4,f)+rect(x+9,sea+52,9,4,f)
   if(i===5)art+=polygon((x-215)+',455 '+x+',110 '+(x+203)+',461',e)+polygon((x-178)+',395 '+x+',110 '+(x+105)+',292 '+(x+24)+',227 '+x+',267 '+(x-18)+',246',f)
   if([3,7,10].includes(i))art+=repeat(44,()=>{let p=rnd()*w,sz=22+105*rnd(),q=sea+60+rnd()*109;return polygon((p-sz*.24)+','+q+' '+p+','+(q-sz)+' '+(p+sz*.24)+','+q,e)})
   if(i===3)art+='<g transform="translate('+x+' '+(sea-56)+')">'+rect(-3,0,6,138,e)+repeat(3,j=>'<path transform="rotate('+j*120+')" fill="'+f+'" d="M0 0L-5 -20L2 -101L6 -25Z"/>')+'</g>'
 }
 if(!wide&&index<12){
   const s=samples[i]
   art+='<g text-anchor="middle" fill="'+f+'"><text x="210" y="65" font-family="Georgia" letter-spacing="4" font-size="13">'+s.en.toUpperCase()+'</text><text x="210" y="551" font-family="SimSun,serif" font-weight="bold" font-size="39" letter-spacing="6">'+s.title+'</text><text x="210" y="586" font-family="Georgia" letter-spacing="7" font-size="13">— '+s.year+' —</text></g>'
 }
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="'+a+'"/><stop offset=".4" stop-color="'+b+'"/><stop offset=".69" stop-color="'+c+'"/></linearGradient><linearGradient id="orb" x2="0" y2="1"><stop stop-color="'+f+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient><linearGradient id="water" x2="0" y2="1"><stop stop-color="'+b+'"/><stop offset="1" stop-color="'+e+'"/></linearGradient><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="3" stitchTiles="stitch"/></filter></defs>'+art+'<rect width="100%" height="100%" filter="url(#grain)" opacity=".14"/></svg>'
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg).replaceAll("'","%27")
}
