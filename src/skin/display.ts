import type { PhysicsWorld } from "../game/physics";
import { FEVER_HITS_PER_ROUND, PIN_R } from "../game/constants";
import { nail, sparkBurst, drawTrail, fieldBall, type Spark } from "./metal";
import { readout, reels } from "./reels";
import type { GameEvent, GameSnapshot } from "../game/state";
import type { Ball } from "../game/types";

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

function lerp(a:number,b:number,f:number) {
  return a+(b-a)*Math.max(0,Math.min(1,f));
}
// Map the tall physical machine into the illustrated glass. The edges curve in
// at the cap and drain. Keep the two side lanes clear of the live reel window.
export function projectedPosition(ball: Pick<Ball, "x"|"y"|"skyRouted"|"power">, open:boolean){
  const {x,y}=ball;
  const right=x>=200;
  const off=Math.abs(x-200)/190;
  const side=right?1:-1;
  const center=100;
  if(y<86 && (!ball.skyRouted || (ball.power>=.74 && y<48))){
    const t=Math.min(1,Math.max(0,(x-37)/343));
    const a=Math.PI*(1.21+.58*t);
    const radius=78-Math.max(0,y-26)*.07;
    const u=x<48 ? (86-y)/59 : 1;
    return {x:lerp(26,center+radius*Math.cos(a),u),y:lerp(57,101+radius*Math.sin(a),u)};
  }
  let py = y<86?lerp(34,57,(y-26)/60)
    : y<266?lerp(57,114,(y-86)/180)
    : y<322?lerp(114,129,(y-266)/56)
    : y<540?lerp(129,155,(y-322)/218)
    : lerp(155,187,(y-540)/158);
  // Open up the side pin grids and lower rows while retaining the register
  // of the live LCD, chucker and payout opening on the supplied artwork.
  if(y>=86) {
    const sideY=y<266?lerp(57,96,(y-86)/180)
      :y<430?lerp(96,129,(y-266)/164)
      :y<540?lerp(129,154,(y-430)/110)
      :lerp(154,187,(y-540)/158);
    const centreY=y<322?py:y<430?lerp(129,136,(y-322)/108)
      :y<540?lerp(136,155,(y-430)/110):py;
    py=lerp(centreY,sideY,(Math.abs(x-200)-35)/62);
  }
  const width=Math.sqrt(Math.max(.18,1-Math.pow((py-102)/92,2)))*78;
  let px=center+side*width*off;
  if(!ball.skyRouted && x<43){
    px=center-width+1;
    if(y>470) px-=lerp(0,3,(y-470)/210);
  }
  // The open bonus chute leads from the right lane to the illuminated gate.
  if(right && open && y>450 && x>280){
    const t=Math.min(1,(y-450)/96);
    px=lerp(px,100+(x-333)*.29,t*t);
    py=lerp(py,159,t);
  }
  return {x:px,y:py};
}

function pinCentre(x:number,y:number){
  return projectedPosition({x,y,skyRouted:true,power:.4},false);
}

// Pixel locations sampled from the supplied high resolution panel. Using the
// same register for both skins keeps the gold studs off the glass and lamps.
const artwork: { x:number; y:number }[] = [];
function stud(x:number,y:number) { artwork.push({ x:x*WIDTH/1344, y:y*HEIGHT/1170 }); }
function row(y:number,...xs:number[]) { for(const x of xs) stud(x,y); }
function run(x:number,y:number,dx:number,dy:number,n:number){
  for(let i=0;i<n;i++) stud(x+i*dx,y+i*dy);
}
row(207,526,563,598);row(219,319,452,730);row(226,526);
run(264,197,-9,10,3);run(264,218,5.8,11,5);
run(427,218,-8.2,10.6,5);run(636,241,-7,10,2);run(657,240,0,11,3);
run(779,228,-6.3,10.8,4);
row(261,240,343,709,809);row(256,541);row(294,230,821);
row(300,373,415,637,678);row(342,685);
run(201,334,-2,17,2);run(230,332,10.5,10.5,4);run(222,383,41,0,2);
run(301,366,0,17,2);row(366,332,717,751);row(384,752,788,831);
run(823,333,-10.6,10.5,4);row(353,852);
row(415,199,282,315,735,766,851);row(405,348,704);
row(424,348,704);row(461,350,701);
run(240,414,-4.3,11.6,5);run(808,414,5,11.5,5);
run(278,466,10,10.6,5);run(769,467,-9.8,10.2,5);
run(242,502,7.8,10.7,5);run(822,492,-8.6,10.7,6);
row(590,384,667);row(623,413,508,539,634);
row(629,190,222,252,295,422,446,467,581,604,623,750,798,831,861);
row(640,502,545);row(646,220,831);
run(307,605,10.7,10.2,8);run(742,606,-10.3,10.1,8);
row(677,205,236,267,300,330,718,751,784,813,848);
row(699,421,631);run(301,695,-4.4,11,6);run(327,696,5.1,10.6,6);
run(750,696,4.6,10.7,6);run(722,707,-5.5,10.8,5);
run(378,718,10.8,5.3,4);run(673,718,-10.5,5.2,4);
row(749,457,595);row(762,315,735);row(782,421,504,546,630);
row(795,299,330,420,462,504,546,587,629,720,751);

// Invert the same screen projection used for moving balls. Only studs within
// the playable lanes can be struck. Crown trim beyond the launch guide is
// decorative. The central posts leave clearance for the two chucker walls.
export function retroPins(): PhysicsWorld["pins"] {
  const pins: PhysicsWorld["pins"]=[];
  for(const p of artwork) {
    if(p.y<57 || p.y>153)continue;
    const span=Math.sqrt(Math.max(.18,1-((p.y-102)/92)**2))*78;
    const x=200+(p.x-100)*190/span;
    let low=86,high=550;
    for(let i=0;i<15;i++){
      const middle=(low+high)/2;
      if(pinCentre(x,middle).y<p.y)low=middle;else high=middle;
    }
    const y=(low+high)/2;
    if(x<52||x>374 || y<95 || (x>107&&x<293&&y<266))continue;
    if(Math.hypot(x-200,y-322)<22 || Math.hypot(x-338,y-214)<15 || Math.hypot(x-332,y-392)<18)continue;
    // Flush studs along the feed rails and behind the crown cannot
    // intrude into the enclosed guide. Leave its two exit posts exposed.
    if(x>100 && x<285 && y>175 && y<311 && !(x>185 && y>294))continue;
    if(x>352 && y<155)continue;
    if(pins.some(p=>Math.hypot(x-p.x,y-p.y)<8))continue;
    // Set the exit posts just below the tips of the sloping rails. A stud
    // above a tip forms a notch which can trap the same ball repeatedly.
    const post=Math.abs(x-200)<15 && y>294 && y<300;
    pins.push({x,y:post?302.5:y,r:PIN_R});
  }
  pins.push({...deflector});
  return pins;
}

const deflector={x:369,y:170,r:PIN_R};
export function drawPins(c:Context,hd:boolean) {
  c.clearRect(0,0,WIDTH,HEIGHT);
  if(hd) {
    // Render each live collider at its true projected position. The
    // uninterrupted mural behind the crown keeps faces and lamps clear.
    const positions=retroPins().map(p=>pinCentre(p.x,p.y));
    positions.sort((a,b)=>b.y-a.y);
    for(const p of positions){
      const close=positions.some(q=>q!==p && (p.x-q.x)**2+(p.y-q.y)**2<10.9);
      nail(c,p.x,p.y,close?1.30:1.62);
    }
  }else{
    for(const p of artwork)nail(c,p.x,p.y,1.31);
    const guide=pinCentre(deflector.x,deflector.y);
    nail(c,guide.x,guide.y,1.31);
  }
}

const impacts=new WeakMap<PhysicsWorld,Spark[]>();
function pinLight(c:Context,world:PhysicsWorld,events:GameEvent[]) {
  const duration=.205;
  const flashes=(impacts.get(world)??[]).filter(f=>world.time-f.start<duration);
  for(const hit of events) {
    if(hit.type!=="pin"||!hit.stud||hit.speed<54)continue;
    const p=pinCentre(hit.x,hit.y);
    if(flashes.some(f=>world.time-f.start<.15&&f.x===p.x&&f.y===p.y)) continue;
    if(flashes.length===12)flashes.shift();
    flashes.push({...p,start:world.time,energy:Math.min(1,hit.speed/280)});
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
                         events:GameEvent[],message:string,hd:boolean,played:boolean) {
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
  if(s.attackerOpen){
    c.fillStyle="#3e0412";c.fillRect(79,157,42,7.7);
    c.strokeStyle="#ffdf4f";c.lineWidth=.8;c.strokeRect(78.6,156.6,42.8,8.5);
    label(c,"OPEN  "+s.feverHits+"/"+FEVER_HITS_PER_ROUND,100,161,6.5,40,"#ffe87e");
  }
  if(s.tulipOpen&&!s.attackerOpen){
    c.strokeStyle="#94ffc0";c.lineWidth=.9;
    c.beginPath();c.arc(152,137,5,0,Math.PI*2);c.stroke();
  }
  if(s.mode==="rush"){
    c.fillStyle="#081830";c.fillRect(79,157,42,7.7);
    label(c,s.lcdSub,100,161,5.5,40,"#aeffd5");
  }
  const balls=world.balls.map(b=>({b,p:projectedPosition(b,s.attackerOpen),r:b.r*.705}));
  if(t>0) {
    for(const {b,p,r} of balls)drawTrail(c,b,p,world.time,r);
  }
  for(const {b,p,r} of balls)fieldBall(c,b,p,r);
  if(t>0)pinLight(c,world,events);
}
