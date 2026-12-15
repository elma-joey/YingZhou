// Offline approximation of the ArkUI bar under real Playwright screenshots.
import {readFileSync,writeFileSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const bar=[['layout-grid','片库'],['star-tab','收藏'],['history','历史'],['tasks-tab','任务'],['more-tab','更多']]
for (const [shot,selected,name] of [['Wall-2',0,'Library'],['Tasks',3,'TaskPanel'],['Library-picker',0,'Picker'],['Search',3,'Search']]){
  const page=await loadImage('preview/'+shot+'.png')
  const w=page.width,h=page.height
  const canvas=createCanvas(w,h+60)
  const ctx=canvas.getContext('2d')
  ctx.drawImage(page,0,0)
  ctx.fillStyle='#101719'
  ctx.fillRect(0,h,w,60)
  ctx.fillStyle='#223034'
  ctx.fillRect(0,h,w,1)
  const width=(w-28)/5
  for(const [i,[icon,label]] of bar.entries()){
    const x=8+i*(width+3)
    const active=selected===i
    if(active){
      ctx.fillStyle='#203532'
      ctx.beginPath()
      ctx.roundRect(x,h+5,width,50,14)
      ctx.fill()
    }
    ctx.globalAlpha=active?1:.78
    const image=await loadImage(readFileSync('entry/src/main/resources/rawfile/icons/'+icon+'.svg'))
    ctx.drawImage(image,x+width/2-10.5,h+11,21,21)
    ctx.globalAlpha=1
    ctx.font=(active?'bold ':'')+'11px "Microsoft YaHei"'
    ctx.fillStyle=active?'#86E6C8':'#B0BFBD'
    ctx.textAlign='center'
    ctx.fillText(label,x+width/2,h+47)
  }
  writeFileSync('preview/'+name+'-nav.png',canvas.toBuffer('image/png'))
}
