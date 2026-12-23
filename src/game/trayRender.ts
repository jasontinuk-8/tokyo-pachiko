import { TRAY_H, TRAY_W } from "./constants";
import { metalBall } from "./render";
import { DEPTH, FLOOR, LOWER, UPPER, type Basin, type TrayWorld } from "./tray";
import type { TrayBall } from "./types";

type Context = CanvasRenderingContext2D;
type Fill = string | CanvasGradient;
const bins = [UPPER, LOWER];
const chrome = ["#273455","#f8ffff","#aabbd7","#535f7a","#151c31","#2d4264","#9cb7ce","#f0ffff","#596485","#141b31"];
const outer = ["#e2f3ff","#7e93b6","#324664","#0d1325","#5a718f","#bfdaeb","#162139"];
const tint = (bin:Basin) => bin === UPPER ? "#68efff" : "#ffc16a";
const shade = (bin:Basin) => bin === UPPER ? "#067fd2" : "#ec5425";

function ramp(g:Context,x:number,y:number,dx:number,dy:number,stops:string[]) {
  const f=g.createLinearGradient(x,y,x+dx,y+dy);
  stops.forEach((c,i)=>f.addColorStop(i/(stops.length-1),c)); return f;
}
function box(g:Context,x:number,y:number,w:number,h:number,r:number,c:Fill) {
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill();
}
function poly(g:Context,c:Fill,...xy:number[]) {
  g.beginPath();g.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1]);
  g.closePath();g.fillStyle=c;g.fill();
}
function screw(g:Context,x:number,y:number) {
  g.save();g.translate(x,y);g.rotate(-.72);
  box(g,-2.7,-2.7,5.4,5.4,3,"#060a19");
  box(g,-2.2,-2.2,4.4,4.4,3,ramp(g,0,-2,0,4,outer));
  box(g,-1.65,-.4,3.3,.8,.4,"#152037");g.restore();
}

function interior(g:Context,bin:Basin) {
  const {left:l,right:r,outlet:mid}=bin,w=r-l;
  const hue=tint(bin);
  box(g,l-7,1,w+14,126,12,ramp(g,l-7,0,w+14,0,chrome));
  box(g,l-5.6,2,w+11.2,123.8,10,ramp(g,0,2,0,124,outer));
  box(g,l-4,3.6,w+8,120.2,9,"#060a1c");
  box(g,l-3,4.6,w+6,117.8,8,ramp(g,0,4,0,118,["#64728c","#212b40","#41506b","#a3aec3","#1f3049"]));
  box(g,l-1,6,w+2,112,7,"#030611");
  g.save();g.clip();
  const bg=g.createRadialGradient(mid,86,2,mid,59,w*.59);
  bg.addColorStop(0,"#233c62");bg.addColorStop(.65,"#10182c");bg.addColorStop(1,"#03060d");
  g.fillStyle=bg;g.fillRect(l,7,w,110);
  // Recessed, perforated steel backplate behind the falling balls.
  g.fillStyle="#0308176b";
  for(let j=0;j<16;j++)for(let x=l+8+(j%2)*2.6;x<r-7;x+=5.2){
    g.beginPath();g.arc(x,33+j*4.5,.82,0,Math.PI*2);g.fill();
  }
  const shine=g.createRadialGradient(mid,22,0,mid,22,64);
  shine.addColorStop(0,hue+"5e");shine.addColorStop(1,shade(bin)+"00");
  g.fillStyle=shine;g.fillRect(l,22,w,74);
  const back=FLOOR-DEPTH*.5;
  const inset=w*.048;
  const floor=ramp(g,0,back,0,FLOOR-back,["#080f1e","#617a9b","#3f4e68","#283448","#182138"]);
  poly(g,floor,l+inset,back,r-inset,back,r,FLOOR,l,FLOOR);
  for(let x=l+4;x<r-4;x+=5.6){
    const far=mid+(x-mid)*.907;
    poly(g,"#0b162897",far-.7,back+1,far+.7,back+1,x+1,FLOOR,x-1,FLOOR);
  }
  for(const sign of [-1,1]){
    const x=mid+sign*w*.5,inside=x-sign*inset;
    poly(g,ramp(g,x,0,inside-x,0,["#829bbb","#213250","#10192e","#324761"]),
      x,22,inside,31,inside,back,x,FLOOR);
    const end=inside-sign*4;
    const rail=ramp(g,inside,0,end-inside,0,["#02091a","#6a7a98","#192539","#060a13"]);
    box(g,Math.min(end,inside),31,4,back-31,1,rail);
    for(let i=0;i<9;i++)box(g,Math.min(end,inside)+1.5,38+i*6.5,1.1,3.4,.55,i<6?hue+"ad":hue+"55");
    g.fillStyle="#bedbff6b";
    for(let y=58;y<100;y+=7)g.fillRect(inside-sign*8,y,sign*(y===72?5:3),.6);
  }
  // Counter rail and dark inner lip of the payout chute.
  box(g,l,6,w,21,2,ramp(g,0,6,0,21,["#586b88","#213454","#101a30","#060913"]));
  box(g,l,25,w,2,1,ramp(g,0,25,0,2,["#a9c7df","#0a182d"]));
  box(g,mid-27,6,54,26,6,ramp(g,mid-27,0,54,0,chrome));
  box(g,mid-23.6,12,47.2,18.5,5,"#050713");
  box(g,mid-21.3,20,42.6,10,3,"#000106");
  for(const sign of [-1,1]){
    if(w<170 && sign===1)continue;
    g.save();g.translate(mid+sign*32,16);g.scale(sign,1);
    poly(g,hue+"cc",4,-3,0,0,4,3,6,3,2,0,6,-3);g.restore();
  }
  box(g,r-43,9,40,14,3,"#738198");box(g,r-43,8,40,14,3,"#020712");
  box(g,l+4,9.6,1.7,11.5,1,hue);
  g.textBaseline="middle";g.textAlign="left";
  g.font='900 11.6px "Noto Sans CJK JP","Hiragino Sans","PingFang TC",sans-serif';
  g.fillStyle=hue;g.fillText(bin===UPPER?"上皿":"下皿",l+9,15.8);
  g.restore();
}

function glazing(g:Context,bin:Basin) {
  const {left:l,right:r,outlet:mid}=bin,w=r-l;
  g.save();box(g,l,26,w,90,5,"#789aed04");g.clip();
  const reflect=ramp(g,l,0,w,0,["#ccffff2e","#e0f4ff08","#fbffff00","#638ecd07","#ffffff1d"]);
  g.fillStyle=reflect;g.fillRect(l,27,w,92);
  poly(g,"#c3efff10",l+40,27,l+56,27,l+15,114,l-1,114);
  poly(g,"#c3efff0a",l+60,27,l+66,27,l+25,114,l+19,114);
  poly(g,"#f0ffff0b",r-10,27,r,27,r,65,r-20,114,r-48,114);
  // One curved sheet of optical glass, with the reflection strongest at
  // the outside edges and a clear centre so it cannot split a falling ball.
  const glass=ramp(g,l,48,w*.13,64,["#b5e8ff00","#d7f8ff09","#407cbe06","#12234337"]);
  box(g,l,28,w,87,4,glass);
  for(const side of [-1,1]){
    const x=mid+side*w*.5;
    const edge=ramp(g,x,0,-side*w*.32,0,["#efffff55","#a7ddff1a","#adceff00"]);
    g.strokeStyle=edge;g.lineWidth=.68;g.beginPath();g.moveTo(x,73);
    g.quadraticCurveTo(x-side*w*.07,70.4,x-side*w*.32,69.8);g.stroke();
  }
  box(g,l+1,32,1.3,80,1,"#e1fffd80");box(g,r-2.3,32,1.3,80,1,"#eafeff7c");
  g.restore();
  // The mouth overlaps the tops of new balls until they clear it.
  box(g,mid-26,5.5,52,16,3,ramp(g,mid-26,0,52,0,chrome));
  box(g,mid-24,6.5,48,14.5,3,ramp(g,0,6,0,15,chrome));
  box(g,mid-22,8,44,10,2.8,ramp(g,0,8,0,10,["#0d1321","#223252","#030812"]));
  box(g,mid-15,10,30,5.8,1.7,"#020613");
  box(g,mid-24,19.8,48,3.8,1.9,ramp(g,0,19.8,0,4,["#e5f7ff","#788da5","#334060","#070c1a"]));
  screw(g,mid-18.5,13);screw(g,mid+18.5,13);
  box(g,l-1.5,113.5,w+3,8.6,4.3,ramp(g,0,113.5,0,9,chrome));
  box(g,l+7,116,w-14,3.7,1.8,"#081125");
  box(g,l+8,117,w-16,1.5,.75,ramp(g,l+8,0,w-16,0,[shade(bin),tint(bin),"#ffffff",tint(bin),shade(bin)]));
  screw(g,l+3,118);screw(g,r-3,118);
}

function spheres(g:Context,bin:Basin,balls:TrayBall[]) {
  g.save();g.beginPath();g.roundRect(bin.left,18,bin.right-bin.left,98,5);g.clip();
  const mid=bin.outlet;
  // Perspective, floor contact and occlusion from the same rigid-body state.
  const ordered=balls.slice().sort((a,b)=>(b.z-b.y*.35)-(a.z-a.y*.35));
  for(const b of ordered) {
    if(b.y < FLOOR-39)continue;
    const k=1/(1+b.z*.0035);
    const x=mid+(b.x-mid)*k,y=FLOOR-b.z*.49;
    g.fillStyle="rgba(1,4,11,"+Math.max(.04,(b.y-FLOOR+39)*.02)+")";
    g.beginPath();g.ellipse(x,y,b.r*k*1.09,b.r*.35,0,0,2*Math.PI);g.fill();
  }
  for(const b of ordered) {
    const k=1/(1+b.z*.0035);
    const x=mid+(b.x-mid)*k, y=FLOOR-(FLOOR-b.y)*k-b.z*.49;
    metalBall(g,x,y,b.r*k,b.spin);
  }
  g.restore();
}

const sevenSegment=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];
const segments = [[.8,0,4.6,1.25],[5,.7,1.25,4],[5,5.45,1.25,4],[.8,9,4.6,1.25],
  [0,5.45,1.25,4],[0,.7,1.25,4],[.8,4.5,4.6,1.25]];
function meter(g:Context,right:number,count:number,hue:string) {
  const digits=String(count).padStart(4,"0");
  g.save();g.translate(right-39,9.85);g.scale(4/digits.length,1);
  for(const digit of digits){
    const pattern=sevenSegment[+digit];
    for(let i=0;i<7;i++){
      const [x,y,w,h]=segments[i];
      box(g,x,y,w,h,.32,pattern&(1<<i)?hue:hue+"22");
    }
    g.translate(8.5,0);
  }
  g.restore();
}

function instruments(g:Context,bin:Basin,count:number,active:boolean,t:number) {
  const mid=bin.outlet,hue=tint(bin);
  meter(g,bin.right,count,hue);
  for(let i=0;i<7;i++){
    g.globalAlpha=active?.67+.32*Math.sin(i*1.4-t*19):.3;
    box(g,mid-13.3+i*3.9,11.3,3,3.1,.65,hue);
  }
  g.globalAlpha=1;
  if(active) {
    const glow=g.createRadialGradient(mid,26,0,mid,26,27);
    glow.addColorStop(0,hue+"66");glow.addColorStop(1,hue+"00");
    g.fillStyle=glow;g.fillRect(mid-27,17,54,36);
  }
}

type LayerPair = { back:HTMLCanvasElement; front:HTMLCanvasElement; revision:number; world:TrayWorld };
const cache=new WeakMap<Context,LayerPair>();
function layer(ctx:Context,front:boolean) {
  const canvas=document.createElement("canvas");
  canvas.width=ctx.canvas.width;canvas.height=ctx.canvas.height;
  const g=canvas.getContext("2d")!;
  g.scale(canvas.width/TRAY_W,canvas.height/TRAY_H);
  if (!front) {
    g.fillStyle=ramp(g,0,0,400,0,["#071533","#1c3864","#030b1d","#1c3864","#071533"]);
    g.fillRect(0,0,400,128);
  }
  for(const bin of bins)(front?glazing:interior)(g,bin);
  return canvas;
}

export function drawTray(ctx:Context,tray:TrayWorld,time:number,force=false) {
  let frames=cache.get(ctx);
  if(!frames || frames.back.width!==ctx.canvas.width || frames.back.height!==ctx.canvas.height){
    frames={back:layer(ctx,false),front:layer(ctx,true),revision:-1,world:tray};
    cache.set(ctx,frames);
  }
  if (!force && frames.revision===tray.revision && frames.world===tray) return;
  frames.revision=tray.revision;frames.world=tray;
  ctx.drawImage(frames.back,0,0,TRAY_W,TRAY_H);
  spheres(ctx,UPPER,tray.balls);spheres(ctx,LOWER,tray.lowerBalls);
  ctx.drawImage(frames.front,0,0,TRAY_W,TRAY_H);
  instruments(ctx,UPPER,tray.balls.length,tray.pendingPour>0&&tray.balls.length<UPPER.capacity,time);
  instruments(ctx,LOWER,tray.overflow-tray.lowerPending,tray.lowerPending>0,time);
}
