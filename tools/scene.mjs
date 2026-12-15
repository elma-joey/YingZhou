import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
const dest='entry/src/main/resources/rawfile/home/'
let seed=316
const random=()=> (seed=seed*16807%2147483647)/2147483647
function scene(palette,suffix){
 const [sky,haze,ocean,deep,sun]=palette
 const canvas=createCanvas(1200,960), c=canvas.getContext('2d')
 c.scale(3,3)
 function gradient(y1,y2,...colors){
   let g=c.createLinearGradient(0,y1,0,y2);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
 }
 function fill(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function path(d,color){const {Path2D}=native;c.fillStyle=color;c.fill(new Path2D(d))}
 function line(x,y,w,color){fill(x,y,w,.35+random()*.48,color)}
 function ball(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 fill(0,0,400,320,gradient(0,185,sky,haze,sun))
 let gx=288,gy=91
 let glow=c.createRadialGradient(gx,gy,28,gx,gy,110)
 glow.addColorStop(0,sun+'99');glow.addColorStop(1,sun+'00')
 fill(0,0,400,215,glow)
 for(let k=0;k<600;k++)line(random()*400,random()*164,random()*63,'#fffbd410')
 ball(gx,gy,35,'#fff5d5')
 for(let k=0;k<55;k++)line(218+random()*100,gy-35+random()*66,random()*48,'#fffdf777')
 const ridge=(arr,paint,fuzz)=>{
  c.beginPath();c.moveTo(0,195)
  let a=0
  for(let x=0;x<=400;x+=.45){
    const k=Math.min(arr.length-2,Math.floor(x/400*(arr.length-1)))
    a=a*.88+(random()-.5)*fuzz
    const y=arr[k]+(arr[k+1]-arr[k])*(x/400*(arr.length-1)-k)
    c.lineTo(x,y+a)
  }
  c.lineTo(400,195);c.closePath();c.fillStyle=paint;c.fill()
 }
 ridge([26,62,84,63,76,90,75,95,70,97,108,122,99,101,72,55],gradient(60,161,ocean+'99',haze+'55'),1.6)
 ridge([53,76,95,72,97,109,91,112,130,116,128,139,120,115,94,102,73],gradient(75,160,ocean,haze+'aa'),1.3)
 ridge([68,100,85,111,126,131,124,138,153,157,148,126,140,113,124,98],gradient(108,177,deep+'c8',ocean+'88'),1.3)
 ridge([107,102,127,124,142,147,163,174,175,179,181,164,157,128,116],gradient(115,184,deep,ocean+'dd'),1.5)
 ridge([116,133,144,158,167,172,183,190,193,193,182,174,170,141],deep+'cc',1)
 fill(0,186,400,135,gradient(186,310,haze,ocean,deep))
 for(let k=0;k<1700;k++){
   const y=186+random()*130
   line(random()*400,y,random()*23,(random()>.5?deep+'35':'#fffada33'))
 }
 for(let k=0;k<400;k++){
   const y=186+random()*108
   line(gx-7+(random()+random()-1)*(y-135)*.55,y,random()*17,sun+'87')
 }
 function pine(x,y,h){
   fill(x-.35,y-h,.7,h,deep)
   for(let i=1;i<18;i++){
     let w=h*.009*i*(.7+random()*.55)
     c.beginPath();c.moveTo(x,y-h+h*i/24-4);c.lineTo(x+w,y-h+h*i/21);c.lineTo(x-w,y-h+h*i/21+.6);c.fillStyle=deep;c.fill()
   }
 }
 path('M340 193L400 179V195L330 195Z',deep)
 for(let j=0;j<64;j++){let x=339+random()*63;pine(x,194-(x-339)*.18,(x-336)*(.1+random()*.55))}
 path('M0 152L85 190 165 211 0 214Z',deep)
 for(let j=0;j<102;j++){let x=random()*158;pine(x,186+x*.16,(159-x)*(.05+random()*.45))}
 for(let j=0;j<12;j++){
   let x=190+random()*181,y=random()*62+18,s=.4+random()*.62
   c.save();c.translate(x,y);c.scale(s,s);c.rotate((random()-.5)*.54)
   path('M-7 -2 Q-4 -3 0 0 Q3 -4 7 -4 Q3 -2 0 2 Q-3 -1 -7 -2',deep);c.restore()
 }
 c.save();c.translate(290,227);c.scale(1.18,1.18)
 for(let j=0;j<112;j++)line(-31+random()*53,random()*12,12,deep+'88')
 path('M-32 -5 L31 -6 21 1 -19 2Z','#162d32')
 fill(2,-80,1.25,76,'#1b3940')
 path('M0 -78 Q-8 -46 -26 -13 L0 -10Z','#fff8e1')
 path('M5 -66 Q24 -37 26 -12 L5 -11Z','#fda967')
 path('M5 -66 Q12 -28 5 -11 L10 -11 Q15 -38 5 -66','#ffcd90')
 path('M-26 -13 L0 -10 -4 -16Z','#d5ded3')
 path('M3 -82 L-10 -79 3 -76Z','#ff6f4c')
 for(let j=0;j<70;j++)line(-19+random()*30,5+random()*35,random()*7,'#ffe9ba50')
 c.restore()
 const bitmap=c.getImageData(0,0,1200,960),data=bitmap.data
 for(let i=0;i<data.length;i+=4){
   let n=(random()+random()-1)*17
   for(let j=0;j<3;j++)data[i+j]+=n
 }
 c.putImageData(bitmap,0,0)
 writeFileSync(dest+suffix+'.jpg',canvas.toBuffer('image/jpeg',91))
}
import * as native from '@napi-rs/canvas'
scene(['#6ba3af','#9bd2c3','#2a7283','#0e343f','#ffe6ae'],'lake')
