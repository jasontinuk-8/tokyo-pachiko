import type { PhysicsWorld } from "../game/physics";
import { FEVER_HITS_PER_ROUND } from "../game/constants";
import { metalBall } from "../game/render";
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
  for(const b of world.balls){
    const p=projectedPosition(b,s.attackerOpen);
    c.beginPath();c.arc(p.x+.4,p.y+.6,2.8,0,Math.PI*2);c.fillStyle="#090715c4";c.fill();
    c.beginPath();c.arc(p.x,p.y,2.22,0,Math.PI*2);c.strokeStyle="#e9fcff";c.lineWidth=.55;c.stroke();
    metalBall(c,p.x,p.y,2.26,b.spin);
  }
}
