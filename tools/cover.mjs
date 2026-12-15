import { createCanvas, loadImage, GlobalFonts, Path2D } from '@napi-rs/canvas'
import {writeFileSync,readFileSync} from 'node:fs'
const raw='entry/src/main/resources/rawfile/'
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','Yahei')
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyhbd.ttc','Bold')
const frame=createCanvas(788,1530), c=frame.getContext('2d')
c.scale(2,2)
function box(x,y,w,h,r,color){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()
}
function txt(s,x,y,size=15,fill='#f1f6f5',bold=false){
  c.fillStyle=fill;c.font=size+'px '+(bold?'Bold':'Yahei');c.fillText(s,x,y)
}
async function ico(name,x,y,size=20,color='#DCEBE8'){
 const svg=readFileSync(raw+'icons/'+name+'.svg','utf8').replaceAll('#DCEBE8',color).replace('width="24"','width="72"').replace('height="24"','height="72"')
 c.drawImage(await loadImage(Buffer.from(svg)),x,y,size,size)
}
box(0,0,394,765,0,'#101719')
c.save();c.translate(19,21)
for(const [color,d] of [['#78e6c6','M14 2L14 21H3Z'],['#ffe3a7','M17 7L17 21H29Z'],['#fff','M2 23H30L24 29H8Z']]){
 c.fillStyle=color;c.fill(new Path2D(d))
}
c.restore()
txt('映舟',59,45,22,'#fff',true)
for(const [name,x] of [['lock-keyhole',291],['settings-2',337]]){
 box(x,18,38,38,19,'#202a2d');await ico(name,x+9,27)
}
c.drawImage(await loadImage(raw+'home/lake.jpg'),0,89,1200,746,0,77,394,245)
const grad=c.createLinearGradient(63,334,154,76)
grad.addColorStop(0,'#071f29ef');grad.addColorStop(.32,'#072932b8');grad.addColorStop(.76,'#09263300')
box(0,77,394,245,0,grad)
box(23,94,96,25,13,'#102d3d70')
box(33,104,6,6,3,'#a6ffd7');txt('115 MASTER',44,110,10,'white',true)
txt('我的影视库',23,200,12,'#def9f0')
txt('云端放映室',23,239,30,'#fff',true)
box(23,259,135,42,22,'#93edcf');await ico('play',42,272,16,'#152e28');txt('打开海报墙',66,285,14,'#102722',true)
for(const [x,i,l,t,end] of [[19,'cloud','115 网盘','官方网页','arrow-up-right'],[203,'activity','运行诊断','等待打开','chevron-right']]){
 box(x,336,172,76,8,'#1b2528')
 await ico(i,x+14,361,25,'#89e9cc');txt(l,x+49,368,15,'#f1f6f5',true)
 txt(t,x+49,390,12,'#95a8aa');await ico(end,x+144,354,16,'#849799')
}
txt('浏览偏好',22,452,17,'#f1f6f5',true)
box(19,469,356,216,8,'#1b2528')
for(const [y,i,l,t,on] of [[469,'blocks','115master','Fusion+  ·  v2.8.42',true],[541,'monitor','桌面版网页','以桌面布局打开 115',true],[613,'shield-check','离开时锁定','使用系统锁屏密码解锁',false]]){
 await ico(i,36,y+26,20,'#89e9cc')
 txt(l,71,y+30,15,'#f1f6f5',true);txt(t,71,y+52,12,'#95a8aa')
 if(y>469)box(36,y,322,.7,0,'#334040')
 box(315,y+24,43,25,13,on?'#75debd':'#495657');box(on?336:318,y+27,19,19,10,on?'#122f2c':'#fff')
}
await ico('circle-help',147,708,16);txt('使用指南',172,721,13,'#a8bbbe');await ico('chevron-right',231,709,14)
txt('交互预览 · 不连接真实网盘',128,750,11,'#7a9092')
writeFileSync('preview/Home.png',frame.toBuffer('image/png'))
