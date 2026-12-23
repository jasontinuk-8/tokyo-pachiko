import type { PhysicsWorld } from "../game/physics";
import { FEVER_HITS_PER_ROUND } from "../game/constants";
import { PLATE_H, PLATE_W, enabled, type Inlet } from "../game/sakura";
import { nail, sparkBurst, drawTrail, fieldBall, type Spark } from "./metal";
import { readout, reels } from "./reels";
import type { GameEvent, GameSnapshot } from "../game/state";
import type { Vec2 } from "../game/types";

// Both backplates use the registration of the original 256 × 223 cabinet.
export const WIDTH = 256;
export const HEIGHT = 223;

type Context = CanvasRenderingContext2D;
function label(ctx:Context, text:string, x:number, y:number, size:number, max:number, color:string) {
  ctx.font='900 '+size+'px "Noto Sans CJK JP","Hiragino Sans","PingFang TC",Inter,Arial,sans-serif';
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  ctx.fillStyle=color;
  ctx.fillText(text,x,y,max);
}

const sx=WIDTH/PLATE_W,sy=HEIGHT/PLATE_H;
export function projectedPosition(p:Vec2){
  return {x:p.x*sx,y:p.y*sy};
}

export function drawPins(c:Context,w:PhysicsWorld) {
  c.clearRect(0,0,WIDTH,HEIGHT);
  if(!w.sakura)return;
  c.save();c.scale(sx,sy);
  const sorted=w.pins.slice().sort((a,b)=>b.y-a.y);
  for(const p of sorted)nail(c,p.x,p.y,p.r);
  c.restore();
}

function mouth(c:Context,m:Inlet,active:boolean){
  const {x,lip,half,bottom}=m;
  const glass=c.createLinearGradient(0,lip,0,bottom);
  glass.addColorStop(0,"#040412");glass.addColorStop(.56,active?"#082843":"#290517");
  glass.addColorStop(1,active?"#08a29f":"#c10b21");
  c.fillStyle=glass;c.beginPath();c.roundRect(x-half,lip-1,half*2,bottom-lip+3,5);c.fill();
  c.fillStyle=active?"#c5ffff":"#ffdf97";
  for(let i=-1;i<=1;i++){
    const u=x+i*10;
    c.beginPath();c.moveTo(u-3,lip+8);c.lineTo(u+3,lip+8);c.lineTo(u,lip+13);c.fill();
  }
}

function mechanics(c:Context,w:PhysicsWorld,img:HTMLImageElement,t:number){
  const board=w.sakura;if(!board)return;
  c.save();c.scale(sx,sy);
  // The enamel hubs rotate in response to tangential contact impulses.
  if(img.complete&&img.naturalWidth&&t>0){
    const kx=img.naturalWidth/PLATE_W,ky=img.naturalHeight/PLATE_H;
    for(const wheel of w.windmills){
      if(!wheel.angle)continue;
      const {x,y}=wheel,r=wheel.bladeR*.60;
      c.save();c.translate(x,y);c.rotate(wheel.angle);
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.clip();
      c.drawImage(img,(x-r)*kx,(y-r)*ky,2*r*kx,2*r*ky,-r,-r,2*r,2*r);
      c.restore();
    }
  }
  for(const m of board.mouths){
    if(m.kind==="attacker"&&!w.attackerOpen)continue;
    if(m.kind==="tulip"&&(!w.tulipOpen||w.attackerOpen))continue;
    mouth(c,m,m.kind==="attacker"||m.kind==="tulip");
  }
  c.lineCap="round";c.lineJoin="round";
  const metal=c.createLinearGradient(0,680,0,856);
  ["#ffe18a","#e1911c","#fffad8","#863c09","#ffeea4","#b26314","#fff9bd"].forEach((v,i)=>metal.addColorStop(i/6,v));
  for(const [width,color] of [[10,"#480f0a"],[8,metal],[2,"#fff6c5"]] as const) {
    c.beginPath();
    for(const f of board.fixtures){
      if((f.kind!=="jaw"&&f.kind!=="lid"&&f.kind!=="trim")||!enabled(f,w))continue;
      c.moveTo(f.x,f.y);c.lineTo(f.x+f.dx,f.y+f.dy);
    }
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  // Optical through sensor (no physical crossbar).
  const gate=board.thru;
  c.fillStyle=w.tulipOpen?"#90ffff":"#42ddff87";
  for(const sign of [-1,1]){
    const x=gate.x+sign*12;
    c.beginPath();c.moveTo(x+sign*5,gate.y-4);c.lineTo(x,gate.y);c.lineTo(x+sign*5,gate.y+4);c.fill();
  }
  c.restore();
}

const impacts=new WeakMap<PhysicsWorld,Spark[]>();
function pinLight(c:Context,world:PhysicsWorld,events:GameEvent[]) {
  const duration=.205;
  const flashes=(impacts.get(world)??[]).filter(f=>world.time-f.start<duration);
  for(const hit of events) {
    if((hit.type!=="pin"&&hit.type!=="windmill"&&hit.type!=="ball")||hit.speed<82)continue;
    const p=projectedPosition(hit);
    if(flashes.some(f=>world.time-f.start<.15&&f.x===p.x&&f.y===p.y)) continue;
    if(flashes.length===12)flashes.shift();
    flashes.push({...p,start:world.time,energy:Math.min(1,hit.speed/570)});
  }
  impacts.set(world,flashes);
  c.save();c.globalCompositeOperation="lighter";
  for(const f of flashes)sparkBurst(c,f,(world.time-f.start)/duration);
  c.restore();
}

const lenses=[[22,47],[31,33],[46,22],[153,24],[167,37],[174,50]];
function lamps(c:Context,t:number,hot:boolean,win:boolean) {
  for(let i=0;i<lenses.length;i++){
    const [x,y]=lenses[i];
    const strength=.5+.5*Math.cos(t*(hot?7.5:3.8)-i*1.57);
    c.globalAlpha=(win?.94:hot?.72:.45)*strength*strength;
    const glow=c.createRadialGradient(x,y,0,x,y,hot?11:7);
    glow.addColorStop(0,"#ffffed");glow.addColorStop(.36,win?"#ffc031":"#ff90b2");glow.addColorStop(1,"#ff005400");
    c.fillStyle=glow;c.fillRect(x-11,y-11,22,22);
  }
  c.globalAlpha=1;
}

function jackpot(c:Context,time:number) {
  // Gold traces around the shrine and a fan of light behind the result.
  c.save();c.translate(100.3,90.5);
  c.globalCompositeOperation="lighter";
  const shine=c.createRadialGradient(0,0,15,0,0,47);
  shine.addColorStop(0,"#ffc01675");shine.addColorStop(.57,"#ff8a001c");shine.addColorStop(1,"#ff920000");
  c.fillStyle=shine;c.fillRect(-47,-47,94,94);
  if(time>0){
    for(let i=0;i<28;i++) {
      const a=i*Math.PI/14+.28*time;
      const r=33+10*(.5+.5*Math.sin(i*41+time*3));
      c.save();c.rotate(a);c.globalAlpha=.3+.3*Math.cos(time*6+i*7);
      c.fillStyle=shine;
      c.beginPath();c.moveTo(18,-.4);c.lineTo(r,-1.3);c.lineTo(20,.8);c.fill();
      c.fillStyle="#fffcd5";c.fillRect(r-.35,-1.85,.7,3.7);c.fillRect(r-1.4,-.3,2.8,.6);
      c.restore();
    }
  }
  c.restore();
}

export function drawLive(c:Context,world:PhysicsWorld,s:GameSnapshot,t:number,elapsed:number,
                         events:GameEvent[],message:string,hd:boolean,played:boolean,img:HTMLImageElement) {
  c.clearRect(0,0,WIDTH,HEIGHT);
  const hot=s.yakumonoOpen||s.mode==="reach"||s.mode==="rush";
  const moving=s.autoFire||s.firing;
  const win=s.mode==="jackpot";
  if((moving||hot)&&t>0) lamps(c,t,hot,win);
  if(win)jackpot(c,t);
  if(!played&&!hd)return;
  c.fillStyle="#1c0906";c.fillRect(208.1,17.55,23.68,16.6);
  readout(c,Math.round(s.power*100),3,209.4,19,21,13.65,"#fff0cd");
  c.fillStyle="#080613";
  if(hd) {
    c.beginPath();c.roundRect(197.77,44.7,45.1,19.6,2.35);c.fill();
    c.fillRect(198.9,79.28,42.7,8.5);
  } else {
    c.fillRect(197,43,45,21.8);c.fillRect(197.5,79.2,45,8.7);
  }
  const dir=s.power>=.74?"右打ち":"左打ち";
  const prompt=s.promptRight&&s.power<.74?"右打ち ▶":s.promptLeft&&s.power>=.74?"◀ 左打ち":dir;
  const stat=s.mode==="fever"?s.feverRound+"/"+s.feverRounds+" R"
    :s.mode==="rush"?"RUSH":win?"FEVER":s.pushReady?"PUSH!"
    :s.mode==="reach"||s.mode==="superReach"?"REACH":moving?"AUTO":played?"STOP":"LUCKY";
  label(c,message||prompt,220.2,49.4,7.2,41,"#ff739a");
  label(c,stat,220.2,59.1,9.05,40,hot?"#fff087":"#ffb927");
  readout(c,s.balls,5,201.4,79.9,37.1,7.35,"#ffb436");
  c.fillStyle="#130811";c.fillRect(102.8,200.75,34.6,11.9);
  readout(c,Math.floor(elapsed/60)%100,2,104.25,202.2,13,8.7,"#ff7084");
  readout(c,Math.floor(elapsed)%60,2,122.5,202.2,13,8.7,"#ff7084");
  c.fillStyle="#ff7084";c.fillRect(119.3,204,1.08,1.32);c.fillRect(119.3,208,1.08,1.32);
  reels(c,s,t,world.time);
  if(win) {
    const gold=c.createLinearGradient(0,152,0,166);
    gold.addColorStop(0,"#fffcae");gold.addColorStop(.6,"#ffc528");gold.addColorStop(1,"#d77e00");
    c.fillStyle=gold;c.beginPath();c.roundRect(76,153,48,13,3);c.fill();
    label(c,"大当たり",100,159.5,9.8,42,"#9c001b");
  }
  mechanics(c,world,img,t);
  if(s.attackerOpen){
    label(c,"OPEN  "+s.feverHits+"/"+FEVER_HITS_PER_ROUND,100,160.8,5.2,39,"#ffea8e");
  }else if(s.mode==="rush"){
    c.fillStyle="#081830";c.fillRect(79,157,42,7.7);
    label(c,s.lcdSub,100,161,5.5,40,"#aeffd5");
  }
  const balls=world.balls.map(b=>({b,p:projectedPosition(b),r:b.r*sx}));
  if(t>0) {
    for(const {b,p,r} of balls)drawTrail(c,b,p,world.time,r);
  }
  for(const {b,p,r} of balls)fieldBall(c,b,p,r);
  if(t>0)pinLight(c,world,events);
}
