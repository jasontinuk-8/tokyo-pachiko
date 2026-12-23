import type {GameSnapshot} from "../game/state";
import type {ReserveColor} from "../game/types";

type Context = CanvasRenderingContext2D;
const colors: Record<ReserveColor,string> = {
  white:"#f7f6ff", blue:"#479dff", green:"#44ff9f", red:"#ff325a", gold:"#ffcd38", rainbow:"#e778fc",
};
const masks=[
  [14,17,19,21,25,17,14], [4,12,4,4,4,4,14], [14,17,1,2,4,8,31],
  [30,1,1,14,1,1,30], [2,6,10,18,31,2,2], [31,16,16,30,1,1,30],
  [14,16,16,30,17,17,14], [31,1,2,4,8,8,8], [14,17,17,14,17,17,14],
  [14,17,17,15,1,1,14],
];
const palettes = [
  ["#ff1043","#ff3a53","#fff3e6"],  // ruby
  ["#ff8400","#ffde42","#ffffdd"],  // gold
  ["#1ab9ff","#89ffff","#ffffff"],  // latched
];
const tau=Math.PI*2;
const pitch=22;
const glyphs = new Map<number,HTMLCanvasElement>();

function circle(c:Context,x:number,y:number,r:number,fill:CanvasGradient|string) {
  c.fillStyle=fill;
  c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}

// A separate light well, phosphor and white core for every diode. Cache at
// eight pixels per unit so scrolling never needs a per-dot blur on the GPU.
function glyph(digit:number, color:number) {
  const key=digit+color*10;
  let stamp=glyphs.get(key);
  if (stamp) return stamp;
  stamp=document.createElement("canvas");
  stamp.width=112;stamp.height=pitch*8;
  const c=stamp.getContext("2d")!;
  c.scale(8,8);
  const [a,b,white]=palettes[color];
  for(let row=0;row<7;row++) for(let col=0;col<5;col++){
    const x=7+(col-2)*2.34, y=pitch/2+(row-3)*2.72;
    const lit=masks[digit][row]&(16>>col);
    if(!lit){circle(c,x,y,.9,"#57132976");continue;}
    const aura=c.createRadialGradient(x,y,.25,x,y,3.25);
    aura.addColorStop(0,a+"ef");aura.addColorStop(.45,a+"83");aura.addColorStop(1,a+"00");
    circle(c,x,y,3.25,aura);
  }
  for(let row=0;row<7;row++) for(let col=0;col<5;col++){
    if(!(masks[digit][row]&(16>>col)))continue;
    const x=7+(col-2)*2.34, y=pitch/2+(row-3)*2.72;
    circle(c,x,y,1.115,b);
    circle(c,x-.045,y-.05,.84,white);
    circle(c,x-.23,y-.32,.34,"white");
  }
  glyphs.set(key,stamp);
  return stamp;
}

function bezel(c:Context,won:boolean,reach:boolean,time:number) {
  const line=won?"#ffe06c":reach?"#ff6697":"#c3183e";
  c.beginPath();c.roundRect(79.55,74.8,41.5,33,2.2);
  c.fillStyle="#15000e";c.fill();
  c.lineWidth=.66;c.strokeStyle=line;c.stroke();
  const inside=c.createLinearGradient(0,75,0,102);
  inside.addColorStop(0,"#07020b");inside.addColorStop(.5,won?"#542000":reach?"#55021b":"#370010");
  inside.addColorStop(1,"#09020c");
  c.fillStyle=inside;c.fillRect(80,75.65,40.6,26.4);
  for (const x of [93.53,107.06]) {
    c.fillStyle="#000109";c.fillRect(x-.46,75.5,.92,26.6);
    c.fillStyle=line+"a0";c.fillRect(x-.12,76,.24,25.8);
  }
  if(!won&&!reach)return;
  // Chasing lamps on the gold crest surround. Never wash out the digits.
  for (let i=0;i<16;i++) {
    const x=80.8+2.6*i;
    const u=time===0?.74:.5+.5*Math.sin(time*7-i*.94);
    circle(c,x,75.6,.37+u*.23,u>.60?"#ffffcc":line);
    circle(c,200.6-x,102,.37+u*.23,u>.60?"#ffffcc":line);
  }
}

function drum(c:Context,s:GameSnapshot,i:number,clock:number,animated:boolean,won:boolean,reach:boolean) {
  const {spinning,values,offsets,stoppedAt}=s.reels;
  const x=80.03+13.515*i;
  const age=stoppedAt[i]<0?Infinity:clock-stoppedAt[i];
  const lock=animated ? Math.max(0,1-age/.34) : 0;
  const color=won||(!spinning[i]&&reach)?1:lock>.4?2:0;
  const bob=lock>0?Math.sin(age*32)*lock*1.45:0;
  const move=spinning[i]?offsets[i]%1:0;
  c.save();c.beginPath();c.rect(x+.12,76.35,13.26,24.9);c.clip();
  if(lock>0) {
    c.fillStyle="rgba(255,217,97,"+lock*.37+")";c.fillRect(x,76,13.52,25.6);
  }
  for(let n=-1;n<=1;n++) {
    const y=88.8+(n-move)*pitch+bob;
    if(y<65||y>113)continue;
    const k=(values[i]+n+8)%9+1;
    c.drawImage(glyph(k,color),x-.28,y-pitch/2,14,pitch);
  }
  const vignette=c.createLinearGradient(0,76.4,0,101.25);
  vignette.addColorStop(0,"#08000aff");vignette.addColorStop(.14,"#08000a00");
  vignette.addColorStop(.86,"#08000a00");vignette.addColorStop(1,"#08000aff");
  c.fillStyle=vignette;c.fillRect(x,76,13.5,26);
  if (lock>0) {
    c.lineWidth=.85;c.strokeStyle="rgba(255,249,194,"+lock+")";
    c.strokeRect(x+.46,76.7,12.53,24.1);
  }
  c.restore();
}

function push(c:Context,s:GameSnapshot,time:number) {
  const red=c.createLinearGradient(0,78,0,100);
  red.addColorStop(0,"#ff5153");red.addColorStop(.45,"#c0002b");red.addColorStop(1,"#4a001b");
  c.fillStyle="#230110";c.fillRect(80.25,76.4,40,24.7);
  c.beginPath();c.roundRect(80.95,77.5,38.75,22.2,3.2);
  c.fillStyle=red;c.fill();c.lineWidth=.75;c.strokeStyle="#fff192";c.stroke();
  // Keep the button legend legible even in browsers without Latin fonts.
  c.save();c.translate(100.3,86.1);
  const pulse=1+.034*Math.sin(time*6);
  c.scale(pulse,pulse);c.lineCap="round";c.lineJoin="round";c.lineWidth=1.86;
  const letters=new Path2D(
    "M-15.1 3.8V-3.8H-12Q-9.9 -3.8 -9.9 -1.6T-12 .6H-15.1 "+
    "M-6.95 -3.8V1.3Q-6.95 3.8 -4.3 3.8T-1.65 1.3V-3.8 "+
    "M6.5 -3.35C.7 -5.55 -.45 -.85 3.7 -.15C8.7 .6 7.05 5.48 1.4 3.25 "+
    "M9.96 -3.8V3.8M9.96 0H15.1M15.1 -3.8V3.8");
  c.translate(0,.89);c.strokeStyle="#5b0016";c.stroke(letters);
  c.translate(0,-.89);c.strokeStyle="#fff9d5";c.stroke(letters);c.restore();
  const tenths=Math.ceil(s.reachCountdown*10);
  readout(c,Math.floor(tenths/10),1,95.3,92.38,3.95,5.94,"#fff");
  readout(c,tenths%10,1,101.35,92.38,3.95,5.94,"#fff");
  circle(c,100.3,97.78,.54,"#fff");
}

export function reels(c:Context,s:GameSnapshot,time:number,clock:number) {
  const won=s.mode==="jackpot"||s.mode==="fever";
  const reach=s.mode==="reach"||s.mode==="superReach";
  c.save();
  bezel(c,won,reach,time);
  for(let i=0;i<3;i++)drum(c,s,i,clock,time>0,won,reach);
  if(s.pushReady)push(c,s,time);
  for(let i=0;i<4;i++){
    const x=87.55+i*8.5, y=104.82,orb=s.reserveOrbs[i];
    const col=orb?colors[orb.color]:"#381526";
    circle(c,x,y,2.11,orb?"#fff7d3":"#77394c");
    circle(c,x,y,1.8,col);
    circle(c,x-.59,y-.64,.61,orb?"#fff":"#ffafbc59");
    if(orb?.color==="rainbow")circle(c,x+.6,y+.41,.88,"#5affee");
  }
  c.restore();
}

// A shaped seven-segment readout maintains definition at phone sizes.
const segments=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];
const bars=[[1,0,4.1,1.12],[5.05,.65,1.12,4.24],[5.05,5.25,1.12,4.24],[1,9.05,4.1,1.12],
  [0,5.25,1.12,4.24],[0,.65,1.12,4.24],[1,4.54,4.1,1.12]];
export function readout(c:Context,value:number,n:number,x:number,y:number,w:number,h:number,color:string){
  const text=String(Math.max(0,Math.floor(value))).padStart(n,"0").slice(-n);
  c.save();c.translate(x,y);c.scale(w/(7.65*n-1.48),h/10.17);
  for(const digit of text){
    const mask=segments[+digit];
    c.beginPath();
    for(let i=0;i<7;i++){
      const [left,top,width,height]=bars[i];
      if(mask&(1<<i))c.roundRect(left,top,width,height,.37);
    }
    c.fillStyle=color;c.fill();
    c.translate(7.65,0);
  }
  c.restore();
}
