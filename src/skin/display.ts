import type { PhysicsWorld } from "../game/physics";
import { FEVER_HITS_PER_ROUND, PIN_R } from "../game/constants";
import { brassPin, metalBall } from "../game/render";
import type { GameSnapshot } from "../game/state";
import type { Ball, ReserveColor } from "../game/types";

// The supplied cabinet image is one indivisible backplate. Only live machine
// information is painted above it. Physics remains in Tokyo Pachiko's world.
export const WIDTH = 256;
export const HEIGHT = 223;

const colors: Record<ReserveColor,string> = {
  white:"#f7f6ff", blue:"#479dff", green:"#44ff9f",
  red:"#ff325a", gold:"#ffcd38", rainbow:"#e778fc",
};

const digits = [
  "111101101101111", "010110010010111", "111001111100111",
  "111001111001111", "101101111001001", "111100111001111",
  "111100111101111", "111001010010010", "111101111101111",
  "111101111001111"
];
type Context = CanvasRenderingContext2D;
function number(ctx: Context, value: number, count:number, x:number, y:number, w:number, h:number, color:string, led=false) {
  const s = String(Math.max(0,Math.floor(value))).padStart(count,"0").slice(-count);
  const dx=w/(count*4-1),dy=h/5;
  ctx.fillStyle = color;
  for(let i=0;i<count;i++){
    const bitmap=digits[Number(s[i])]!;
    for(let bit=0;bit<15;bit++){
      if (bitmap[bit] === "0") continue;
      const px=x+(i*4+(bit%3))*dx,py=y+Math.floor(bit/3)*dy;
      if(led){
        ctx.beginPath();ctx.ellipse(px+dx*.5,py+dy*.5,dx*.43,dy*.36,0,0,2*Math.PI);ctx.fill();
      }else ctx.fillRect(px,py,dx+.04,dy+.04);
    }
  }
}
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
    pins.push({x,y,r:PIN_R});
  }
  pins.push({...deflector});
  return pins;
}

const deflector={x:369,y:170,r:PIN_R};
export function drawPins(c:Context) {
  c.clearRect(0,0,WIDTH,HEIGHT);
  for(const p of artwork) brassPin(c,p.x,p.y,1.27);
  const guide=pinCentre(deflector.x,deflector.y);
  brassPin(c,guide.x,guide.y,1.27);
}

type Glint = {x:number;y:number;start:number;energy:number};
const impacts=new WeakMap<PhysicsWorld,{last:number;flashes:Glint[]}>();
function pinLight(c:Context,world:PhysicsWorld) {
  let state=impacts.get(world);
  if(!state) {state={last:-1,flashes:[]};impacts.set(world,state);}
  if(world.time!==state.last){
    state.last=world.time;
    state.flashes=state.flashes.filter(f=>world.time-f.start<.105);
    for(const hit of world.hits)if(hit.kind==="pin"&&hit.speed>55&&state.flashes.length<12) {
      state.flashes.push({...pinCentre(hit.x,hit.y),start:world.time,energy:Math.min(1,hit.speed/270)});
    }
  }
  c.save();c.globalCompositeOperation="lighter";
  for(const f of state.flashes){
    const age=(world.time-f.start)/.105;
    c.globalAlpha=(1-age)*(.55+.45*f.energy);
    const r=(3+f.energy*3)*(1-age*.48);
    const light=c.createRadialGradient(f.x,f.y,0,f.x,f.y,r);
    light.addColorStop(0,"#ffef95");light.addColorStop(.38,"#ff9e307f");light.addColorStop(1,"#ff740000");
    c.fillStyle=light;c.fillRect(f.x-r,f.y-r,r*2,r*2);
    c.fillStyle="#fff5c2";
    c.fillRect(f.x-r,f.y-.17,r*2,.34);c.fillRect(f.x-.17,f.y-r,.34,r*2);
  }
  c.restore();
}

function lamps(c:Context, t:number, hot:boolean){
  for(const sign of [-1,1]){
    for(let i=0;i<3;i++){
      const a=Math.PI*(.316-i*.064);
      const x=96+sign*91*Math.sin(a), y=98-93*Math.cos(a);
      const v=.5+.5*Math.cos(t*(hot?7:3.8)-i*1.7);
      c.globalAlpha=(hot?.92:.48)*v*v;
      const shine=c.createRadialGradient(x,y,0,x,y,hot?10:6);
      shine.addColorStop(0,"#ffffe3");shine.addColorStop(.4,"#ff829c");shine.addColorStop(1,"#ff005400");
      c.fillStyle=shine;c.fillRect(x-10,y-10,20,20);
    }
  }
  c.globalAlpha=1;
}

function reels(c:Context, s:GameSnapshot, time:number){
  c.save();
  c.beginPath(); c.rect(81,76,39,32); c.clip();
  const hot=s.mode==="superReach"||s.mode==="jackpot"||s.mode==="fever";
  c.fillStyle="#25000c";c.fillRect(81,76,39,32);
  for (let i=0;i<3;i++){
    const x=81+i*13;
    c.fillStyle=hot?"#740619":"#470410"; c.fillRect(x+.55,77,11.8,25);
    c.save();c.beginPath();c.rect(x,77,12.6,24.7);c.clip();
    const k=s.reels.values[i]!;
    const move=s.reels.spinning[i]?s.reels.offsets[i]!%1:0;
    const cy=80-move*24;
    c.shadowBlur=hot?7:3;
    c.shadowColor=hot?"#ff9900":"#ff0044";
    number(c,k,1,x+1.15,cy,10.15,18,hot?"#fff068":"#ff607e",true);
    if(move>0) number(c,k%9+1,1,x+1.15,cy+24,10.15,18,"#ff607e",true);
    c.restore();
  }
  for(let i=0;i<4;i++){
    const orb=s.reserveOrbs[i];
    c.beginPath();c.arc(87.5+i*8.5,104.65,1.8,0,Math.PI*2);
    c.fillStyle=orb?colors[orb.color]:"#662432";c.fill();
    c.strokeStyle=orb?"#fff5b3":"#a03646";c.lineWidth=.35;c.stroke();
  }
  if(s.pushReady){
    c.fillStyle="#660623";c.fillRect(81,79,39,20);
    c.fillStyle="#ffe880";c.fillRect(81,79,39,.7);c.fillRect(81,98,39,.7);
    label(c,"PUSH",100.5,88,10+Math.sin(time*5)*.4,36,"#fff6ac");
    label(c,s.reachCountdown.toFixed(1),100.5,95,4.4,24,"#fff");
  }
  c.restore();
}

export function drawLive(c:Context, world:PhysicsWorld, s:GameSnapshot, t:number, elapsed:number, hasSpun:boolean, message:string) {
  c.clearRect(0,0,WIDTH,HEIGHT);
  const hot=s.yakumonoOpen||s.mode==="reach"||s.mode==="rush";
  const moving=s.autoFire||s.firing;
  if((moving||hot)&&t>0) lamps(c,t,hot);
  // Existing small counter windows are used for live values only after play begins.
  c.fillStyle="#160608";c.fillRect(207.6,17,24.4,18.4);
  number(c,Math.round(s.power*100),3,209.5,19.3,20.8,13.7,"#fff1df");
  c.fillStyle="#0a0817";c.fillRect(197,43,45,21.8);c.fillRect(197.5,79.2,45,8.7);
  const dir=s.power>=.74?"右打ち":"左打ち";
  const prompt=s.promptRight&&s.power<.74?"右打ち ▶":s.promptLeft&&s.power>=.74?"◀ 左打ち":dir;
  const stat=s.mode==="fever"?s.feverRound+"/"+s.feverRounds+" R"
    :s.mode==="rush"?"RUSH":s.mode==="jackpot"?"FEVER":s.pushReady?"PUSH!"
    :s.mode==="reach"||s.mode==="superReach"?"REACH":moving?"AUTO":"STOP";
  label(c,message||prompt,219.6,48.6,7.3,43,"#ff6691");
  label(c,stat,219.6,59.1,9.2,42,hot?"#ffeb86":"#ffae14");
  number(c,s.balls,5,201,80,37.2,7,"#ffa815");
  c.fillStyle="#150e1a";c.fillRect(103,201.6,33,10.5);
  number(c,Math.floor(elapsed/60)%100,2,104,202.5,13,8.7,"#ff768a");
  number(c,Math.floor(elapsed)%60,2,122.3,202.5,13,8.7,"#ff768a");
  c.fillRect(119,204,.9,1.4);c.fillRect(119,208,.9,1.4);
  if(hasSpun||s.mode!=="idle") reels(c,s,t);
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
  if(t>0) pinLight(c,world);
  for(const b of world.balls){
    const p=projectedPosition(b,s.attackerOpen);
    const r=b.r*.55;
    c.beginPath();c.arc(p.x+.55,p.y+.76,r*1.1,0,Math.PI*2);c.fillStyle="#010515c7";c.fill();
    c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.strokeStyle="#cbfaff";c.lineWidth=.62;c.stroke();
    metalBall(c,p.x,p.y,r,b.spin);
  }
}
