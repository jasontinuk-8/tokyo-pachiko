import { ATTACKER, HESO, LCD, PLAY_H, PLAY_W, THRU, TULIP, YAKUMONO } from "./constants";
import type { PhysicsWorld } from "./physics";
import type { GameSnapshot } from "./state";
import type { ReserveColor } from "./types";

const RESERVE_FILL: Record<ReserveColor, [string, string, string]> = {
  white: ["#ffffff", "#d9dde3", "#8b929a"],
  blue: ["#d7f1ff", "#3aa0ff", "#0b4f9a"],
  green: ["#dcffe8", "#2fd36a", "#0d6b32"],
  red: ["#ffd0d0", "#ff3b3b", "#8a1010"],
  gold: ["#fff4c2", "#ffbf3c", "#a86a00"],
  rainbow: ["#ffffff", "#ff6ad5", "#5ad0ff"],
};

// Bake the reflected light boxes, horizon and coloured side rails on a real
// sphere once. Moving balls can share this environment map even on iOS.
function steel(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const r = 48, size = r * 3;
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.translate(size/2, size/2);
  const shadow = g.createRadialGradient(6,10,31,6,10,59);
  shadow.addColorStop(0,"#000310f5"); shadow.addColorStop(.5,"#0101119c"); shadow.addColorStop(1,"#00030a00");
  g.fillStyle = shadow; g.fillRect(-72,-72,size,size);
  const pixels = g.getImageData(0,0,size,size);
  const smooth = (u:number) => Math.min(1, Math.max(0,u));
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i + .5 - size/2)/r, y = (j + .5 - size/2)/r, rr = x*x + y*y;
    if (rr > 1.055) continue;
    const k = (j * size + i)*4;
    const z = Math.sqrt(Math.max(0, 1-rr));
    const rx = 2*x*z, ry = 2*y*z, rz = 2*z*z - 1;
    // Broad silver skylight folded over a dark horizon and a blue lit floor.
    const horizon = ry - .08 + .075*rx;
    const sky = smooth(.5 - horizon*9);
    const light = smooth(.54 - x*.5 - y*.6);
    const env = sky * (105 + 99*light) + (1-sky) * (13 + 113*Math.pow(Math.max(0,ry),3));
    const front = smooth((rz+.06)*6);
    const panel = smooth((.32-Math.abs(rx+.48))*12) * smooth((.17-Math.abs(ry+.55+rx*.12))*18) * front;
    const key = 160 * Math.pow(smooth(-x*.33-y*.53+z*.78),35);
    const rim = 212*Math.pow(1-z,4) + 140*Math.pow(smooth(-rz),9);
    const stripe = 176*smooth((.075-Math.abs(rx-.67))*16)*smooth((.5-Math.abs(ry+.17))*6)*front;
    const dark = smooth((Math.abs(rx)-.74)*4) * .59 + smooth(-rz*2)*.25;
    const under = smooth((.1-Math.abs(ry-.74))*12)*smooth((.48-Math.abs(rx-.2))*4)*front;
    const value = env*(1-dark) + panel*120 + key + stripe + rim + under*69;
    const red = smooth((rx-.88)*10) * smooth(.77-ry);
    const blue = smooth((-rx-.83)*7) * smooth(.64+ry);
    pixels.data[k]   = value*.95 + 136*red;
    pixels.data[k+1] = value*1.04 + 49*blue + 5 + 27*red;
    pixels.data[k+2] = value*1.12 + 84*blue + 19;
    if (rr>1) {pixels.data[k]=4; pixels.data[k+1]=11; pixels.data[k+2]=25;}
    pixels.data[k+3] = 255;
  }
  g.putImageData(pixels,0,0);
  g.beginPath(); g.arc(0,0,r*.97,0,Math.PI*2);
  g.lineWidth = 1.8; g.strokeStyle = "#dcf4ffcd"; g.stroke();
  return c;
}

function nail(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d")!;
  g.translate(43,36);
  function disc(x:number,y:number,w:number,h:number,fill:CanvasGradient|string) {
    g.beginPath(); g.ellipse(x,y,w,h,-.05,0,Math.PI*2);
    g.fillStyle=fill;g.fill();
  }
  const shaft = g.createLinearGradient(-11,0,20,0);
  ["#3a1501","#ca701a","#fffba0","#be6205","#4b2407","#e5a530"].forEach((v,i)=>shaft.addColorStop(i/5,v));
  const rim = g.createLinearGradient(-13,-16,12,17);
  ["#fee996","#fffefa","#d8831c","#793207","#ffe264","#883506"].forEach((v,i)=>rim.addColorStop(i/5,v));
  g.shadowColor="#000411e6";g.shadowBlur=7;disc(14,28,21,15,"#03000dc0");g.shadowBlur=0;
  disc(7,19,17,13,"#2d1007");
  for(let i=20;i>=0;i-=2) disc(i*.34,i,13,9,shaft);
  disc(1,4,22,20,"#371603");disc(0,1,21,19,rim);
  disc(0,-1,17,16,"#864010");
  const dome = g.createRadialGradient(-8,-9,1,0,-1,17);
  ["#ffffff","#fffede","#ffe36a","#ffc433","#cb5c04","#853000"].forEach((v,i)=>dome.addColorStop(i/5,v));
  disc(0,-1,16,15,dome);disc(-6,-8,7,4,"#ffffff");
  disc(8,6,4,2,"#ffa54e");
  return c;
}

let ballSprite: HTMLCanvasElement | undefined;
let pinSprite: HTMLCanvasElement | undefined;
export function metalBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number): void {
  ballSprite ??= steel();
  ctx.drawImage(ballSprite,x-r*1.5,y-r*1.5,r*3,r*3);
  ctx.strokeStyle="#d7f5ffa8";ctx.lineWidth=.09*r;
  ctx.beginPath();ctx.arc(x,y,r*.82,spin+.09,spin+.59);ctx.stroke();
  ctx.fillStyle="#ffffffdf";
  ctx.beginPath();
  ctx.arc(x+r*.77*Math.cos(spin),y+r*.77*Math.sin(spin),r*.097,0,Math.PI*2);ctx.fill();
}

export function brassPin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  pinSprite ??= nail();
  const s=r/20;
  ctx.drawImage(pinSprite,x-43*s,y-36*s,96*s,96*s);
}
// Original Matsuri cabinet artwork. All ornaments are engraved into the
// backplate (not colliders); real pins/rails/pockets are drawn on top.
function enamel(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, dark: string): void {
  g.save();
  const chrome=g.createLinearGradient(x-r,y-r,x+r,y+r);
  chrome.addColorStop(0,"#fff9c9");chrome.addColorStop(.22,"#d2a14b");chrome.addColorStop(.47,"#54290b");
  chrome.addColorStop(.68,"#fff0a1");chrome.addColorStop(1,"#7c3b13");
  g.fillStyle=chrome;g.beginPath();g.arc(x,y,r+3,0,Math.PI*2);g.fill();
  const gem=g.createRadialGradient(x-r*.43,y-r*.48,0,x,y,r);
  gem.addColorStop(0,"#fff");gem.addColorStop(.23,color);gem.addColorStop(.62,dark);gem.addColorStop(.83,color);gem.addColorStop(1,"#240b22");
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=gem;g.fill();
  g.strokeStyle="#fff1bd";g.lineWidth=.65;g.stroke();
  g.beginPath();g.ellipse(x-r*.25,y-r*.43,r*.53,r*.23,-.3,0,Math.PI*2);g.fillStyle="#ffffff80";g.fill();
  g.restore();
}
function blossom(g: CanvasRenderingContext2D, x:number,y:number,r:number,c:string,rot:number):void{
  g.save();g.translate(x,y);g.rotate(rot);
  for(let k=0;k<5;k++){g.rotate(Math.PI*2/5);g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-r*.78,-r*.7,-r*.45,-r*1.2,0,-r*.97);g.bezierCurveTo(r*.45,-r*1.2,r*.78,-r*.7,0,0);g.fillStyle=c;g.fill();g.strokeStyle="#ffe19e91";g.lineWidth=.7;g.stroke();}
  g.beginPath();g.arc(0,0,r*.23,0,Math.PI*2);g.fillStyle="#ffdf80";g.fill();g.restore();
}
function gold(g:CanvasRenderingContext2D,x:number,y:number,x1:number,y1:number):CanvasGradient{
 const v=g.createLinearGradient(x,y,x1,y1);v.addColorStop(0,"#ffefb0");v.addColorStop(.15,"#ca8930");v.addColorStop(.36,"#fff4bf");v.addColorStop(.54,"#8c3b12");v.addColorStop(.77,"#edb742");v.addColorStop(1,"#6d2b17");return v;
}
function fan(g:CanvasRenderingContext2D,x:number,y:number,r:number,angle:number):void{
 g.save();g.translate(x,y);g.rotate(angle);
 for(let i=0;i<11;i++){
   const a=-2.76+i*.25,b=a+.25;
   g.beginPath();g.moveTo(0,0);g.arc(0,0,r,a,b);g.closePath();
   const u=g.createLinearGradient(0,0,Math.cos((a+b)/2)*r,Math.sin((a+b)/2)*r);
   u.addColorStop(0,"#261239");u.addColorStop(.75,i%2?"#bc286d":"#4b58ac");u.addColorStop(1,i%2?"#ff84a8":"#a6aaff");
   g.fillStyle=u;g.fill();g.strokeStyle="#f9ce71";g.lineWidth=1;g.stroke();
 }
 g.beginPath();g.arc(0,0,r,-2.76,-.01);g.strokeStyle=gold(g,-r,-r,r,0);g.lineWidth=4;g.stroke();
 enamel(g,0,0,5,"#f9c969","#b85b21");g.restore();
}
let fieldTexture: HTMLCanvasElement | undefined;
function drawFieldTexture(ctx: CanvasRenderingContext2D): void {
  if (!fieldTexture) {
    fieldTexture=document.createElement("canvas");fieldTexture.width=PLAY_W*3;fieldTexture.height=PLAY_H*3;
    const g=fieldTexture.getContext("2d")!;g.scale(3,3);
    const bg=g.createLinearGradient(0,0,400,720);
    bg.addColorStop(0,"#260c55");bg.addColorStop(.22,"#6d226e");bg.addColorStop(.39,"#a33968");bg.addColorStop(.57,"#174b69");bg.addColorStop(.79,"#18524f");bg.addColorStop(1,"#542435");
    g.fillStyle=bg;g.fillRect(0,0,400,720);
    // Fine repeating seigaiha wave pattern, metallic foil flecks and curved flourishes.
    for(let y=14;y<720;y+=24){for(let x=-20;x<430;x+=34){
      const xx=x+(Math.floor(y/24)%2)*17;
      for(let r=7;r<19;r+=5){g.beginPath();g.arc(xx,y,r,Math.PI,2*Math.PI);g.strokeStyle="#fff5b324";g.lineWidth=.65;g.stroke();}
    }}
    // Bright circular festival artwork behind the lower nailing area.
    const sun=g.createRadialGradient(200,403,12,200,423,138);
    sun.addColorStop(0,"#ffdf91");sun.addColorStop(.32,"#d98765");sun.addColorStop(.71,"#752d87");sun.addColorStop(1,"#46257c00");
    g.fillStyle=sun;g.beginPath();g.ellipse(200,443,150,168,0,0,Math.PI*2);g.fill();
    g.save();g.globalAlpha=.36;g.fillStyle="#ffdb8a";
    for(let i=0;i<28;i++){const a=i*Math.PI/14;g.beginPath();g.moveTo(200,420);g.lineTo(200+Math.cos(a)*165,420+Math.sin(a)*178);g.lineTo(200+Math.cos(a+.07)*165,420+Math.sin(a+.07)*178);g.closePath();g.fill();}
    g.restore();
    // Twin golden phoenix-like feather scrolls, a new hand-drawn motif.
    for(const side of [-1,1]){
      g.save();g.translate(200,443);g.scale(side,1);
      for(let j=0;j<9;j++){
        const y=-82+j*21; const rg=g.createLinearGradient(8,y,144,y-45);
        rg.addColorStop(0,"#663085");rg.addColorStop(.37,j%2?"#df657d":"#ef9e31");rg.addColorStop(.74,j%2?"#ffd17b":"#fff5ac");rg.addColorStop(1,"#8d2f46");
        g.beginPath();g.moveTo(7,42);g.bezierCurveTo(52,-12,53,y-24,146,y-46);g.bezierCurveTo(109,y+10,91,y+48,8,61);g.closePath();g.fillStyle=rg;g.fill();g.strokeStyle="#ffdb82";g.lineWidth=1.15;g.stroke();
        g.beginPath();g.moveTo(19,42);g.quadraticCurveTo(70,y+10,137,y-40);g.strokeStyle="#b25836";g.lineWidth=.8;g.stroke();
      }
      g.restore();
    }
    // Seal-shaped ornament in the lower centre, rather than a copied character.
    g.save();g.translate(200,428);
    for(let i=0;i<12;i++){g.rotate(Math.PI/6);g.beginPath();g.ellipse(0,-38,9,21,0,0,Math.PI*2);g.fillStyle=i%2?"#d33c7a":"#ea9b25";g.fill();g.strokeStyle="#ffdfa6";g.lineWidth=1.3;g.stroke();}
    g.restore();enamel(g,200,428,31,"#fb752a","#6c1d61");
    g.font="900 31px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";g.textAlign="center";g.lineWidth=3;g.strokeStyle="#6c231c";g.strokeText("祭",200,440);g.fillStyle="#fff2bd";g.fillText("祭",200,440);
    // Sculptural folding fans and scattered blossoms sit below the transparent glass.
    fan(g,100,647,75,-.28);fan(g,300,647,75,.28);
    for(let i=0;i<39;i++){
      const side=i%2?1:-1;const y=100+(i*71%540);const x=200+side*(55+(i*37%108));
      blossom(g,x,y,6+(i*13%13),i%3===0?"#eacc7ba1":i%2?"#f691cfb2":"#e8358cb7",i*.8);
    }
    // Fluted metal inner oval with gold rims and jewellery-like lamp covers.
    g.save();g.beginPath();g.roundRect(8,8,384,704,[104,104,88,88]);
    g.strokeStyle="#180c30";g.lineWidth=20;g.stroke();
    g.strokeStyle=gold(g,0,30,400,680);g.lineWidth=13;g.stroke();
    g.strokeStyle="#fff0bb";g.lineWidth=1.4;g.stroke();g.restore();
    for(let i=0;i<18;i++){
      const y=88+i*31;const c=["#ff537c","#ffe773","#72d9e9","#bda3ff"][i%4]!;
      enamel(g,37,y,5.8,c,"#6b2451");enamel(g,363,y,5.8,c,"#6b2451");
    }
    for(const side of [-1,1]){
      for(let i=0;i<5;i++){const a=(.18+i*.19)*Math.PI; const x=200+side*Math.cos(a)*155; const y=30+Math.sin(a)*25;
        enamel(g,x,y,6.6,["#ff73a7","#e2bbff","#b4f4f1"][i%3]!,"#6e154b");
      }
    }
    // Silver rectangular cabinet outside rounded glass arch, retaining the real rails.
    const rail=g.createLinearGradient(0,0,400,0);rail.addColorStop(0,"#17172c");rail.addColorStop(.022,"#e3e6ef");rail.addColorStop(.038,"#7b829c");rail.addColorStop(.055,"#f9fbff");rail.addColorStop(.94,"#fcf5e4");rail.addColorStop(.97,"#63677a");rail.addColorStop(.988,"#f4faff");rail.addColorStop(1,"#1c1b2a");
    g.strokeStyle=rail;g.lineWidth=10;g.beginPath();g.roundRect(4,4,392,712,22);g.stroke();
    g.strokeStyle="#fae5a7";g.lineWidth=1;g.beginPath();g.roundRect(10,10,380,700,26);g.stroke();
    // Decorative manufacturer plate on the lower playfield.
    g.fillStyle="#251536";g.beginPath();g.roundRect(123,640,154,29,10);g.fill();g.strokeStyle=gold(g,123,640,277,669);g.lineWidth=4;g.stroke();
    g.font="italic 900 17px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";g.textAlign="center";g.fillStyle="#fff0ae";g.fillText("MATSURI",200,660);
  }
  ctx.drawImage(fieldTexture,0,0,PLAY_W,PLAY_H);
}

function drawWindmill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.ellipse(1.4, 2.2, len * 0.7, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fill();
  ctx.rotate(angle);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    const g = ctx.createLinearGradient(0, -3, len, 3);
    g.addColorStop(0, "#ffe7a0");
    g.addColorStop(0.45, "#d4a017");
    g.addColorStop(1, "#7a4e08");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(2, -2.6);
    ctx.lineTo(len, -1.6);
    ctx.lineTo(len + 1.2, 0);
    ctx.lineTo(len, 1.6);
    ctx.lineTo(2, 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(80,40,0,0.45)";
    ctx.stroke();
  }
  const hub = ctx.createRadialGradient(-1.5, -1.5, 0.4, 0, 0, 5);
  hub.addColorStop(0, "#fff4c8");
  hub.addColorStop(1, "#8a5a10");
  ctx.beginPath();
  ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
  ctx.fillStyle = hub;
  ctx.fill();
  ctx.strokeStyle = "#6b4308";
  ctx.stroke();
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawYakumono(ctx: CanvasRenderingContext2D, snap: GameSnapshot, time: number): void {
  const open = snap.yakumonoOpen ? 1 : 0;
  const drop = open * (10 + Math.sin(time * 8) * 2);
  const x = YAKUMONO.x;
  const y = YAKUMONO.y + drop;
  ctx.save();
  if (open) {
    ctx.shadowColor = "#ffd24a";
    ctx.shadowBlur = 18;
  }
  // Segmented mechanical crown opens symmetrically in SP/Fever.
  for (const side of [-1,1]) {
    ctx.save();ctx.translate(x+side*35,y-2);ctx.scale(side,1);ctx.rotate(open?-.34:0);
    for(let i=0;i<3;i++){
      const fin=ctx.createLinearGradient(0,-25,44,8);
      fin.addColorStop(0,"#d1faff");fin.addColorStop(.3,open?"#ffcf58":"#ffce62");fin.addColorStop(.62,open?"#e13ab1":"#a82e69");fin.addColorStop(1,"#0b1435");
      ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(32+i*15,-28+i*11);ctx.lineTo(37+i*15,-9+i*8);ctx.lineTo(9,13);ctx.closePath();ctx.fillStyle=fin;ctx.fill();ctx.strokeStyle=open?"#ffd781":"#ffdf88";ctx.lineWidth=1.2;ctx.stroke();
    }ctx.restore();
  }
  const body = ctx.createLinearGradient(x - 46, y - 16, x + 46, y + 18);
  body.addColorStop(0,"#ffffff");body.addColorStop(.27,"#677db2");body.addColorStop(.43,"#e4faff");body.addColorStop(.62,"#553780");body.addColorStop(1,"#15122e");
  roundRect(ctx, x - 48, y - 16, 96, 30, 10);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "#ffe9a8";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  for (const side of [-1,1]) {
    const cx=x+side*30;
    const lens=ctx.createRadialGradient(cx-2,y-4,0,cx,y,8);
    lens.addColorStop(0,"#ffffff");lens.addColorStop(.2,open?"#fff3a5":"#fca4c8");lens.addColorStop(.5,open?"#ff5bb7":"#8c246a");lens.addColorStop(1,"#141b39");
    ctx.beginPath();ctx.arc(cx,y,8,0,Math.PI*2);ctx.fillStyle=lens;ctx.fill();ctx.strokeStyle="#bfd7ff";ctx.lineWidth=1.1;ctx.stroke();
  }
  const core=ctx.createRadialGradient(x-5,y-7,0,x,y,21);
  core.addColorStop(0,"#ffffff");core.addColorStop(.2,open?"#ffed9d":"#b3f9ff");core.addColorStop(.55,open?"#ff3d9d":"#4576c1");core.addColorStop(1,"#281e56");
  ctx.beginPath();ctx.moveTo(x,y-18);ctx.lineTo(x+18,y-7);ctx.lineTo(x+14,y+12);ctx.lineTo(x,y+20);ctx.lineTo(x-14,y+12);ctx.lineTo(x-18,y-7);ctx.closePath();
  ctx.fillStyle=core;ctx.fill();ctx.strokeStyle="#e0f4ff";ctx.lineWidth=1.8;ctx.stroke();
  ctx.fillStyle="rgba(255,255,255,.52)";ctx.beginPath();ctx.moveTo(x,y-15);ctx.lineTo(x+15,y-6);ctx.lineTo(x,y+2);ctx.lineTo(x-15,y-6);ctx.closePath();ctx.fill();
  ctx.fillStyle=open?"#fff5cd":"#e1f4ff";ctx.font="900 9px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";ctx.textAlign="center";ctx.fillText(open?"OPEN":"役物",x,y+7);

  if (open) {
    ctx.strokeStyle = `rgba(255, 230, 120, ${0.35 + Math.sin(time * 10) * 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 16);
    ctx.lineTo(x - 70, y + 70);
    ctx.moveTo(x + 30, y + 16);
    ctx.lineTo(x + 70, y + 70);
    ctx.stroke();
  }
  ctx.restore();
  ctx.textAlign = "left";
}

export function drawPlayfield(
  ctx: CanvasRenderingContext2D,
  world: PhysicsWorld,
  snap: GameSnapshot,
  time: number,
): void {
  ctx.clearRect(0, 0, PLAY_W, PLAY_H);

  drawFieldTexture(ctx);
  const special = snap.mode === "fever" || snap.mode === "jackpot" || snap.mode === "rush" || snap.mode === "superReach";
  // Discrete moving lights, without whole-screen flashing.
  for (let i=0;i<13;i++){
    const y=48+i*51;
    const strength=.25+.65*Math.pow((Math.sin(time*2.7-i*.55)+1)/2,2);
    ctx.fillStyle=special ? `rgba(255,218,108,${strength})` : `hsla(${i*27+315},95%,74%,${strength})`;
    ctx.fillRect(17,y,4,20);ctx.fillRect(379,y,4,20);
  }

  ctx.font = "800 11px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.fillStyle = snap.power < 0.74 ? "#ffe08a" : "rgba(255,224,138,0.4)";
  ctx.fillText("左打ち", 54, 84);
  ctx.fillStyle = "rgba(160, 230, 255, 0.9)";
  ctx.font = "800 8px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.fillText("ワープ", 96, 184);
  ctx.fillStyle = snap.power >= 0.74 || snap.promptRight ? "#ff6b6b" : "rgba(255,107,107,0.4)";
  ctx.font = "800 11px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.fillText("右打ち", 330, 84);

  ctx.fillStyle = "rgba(15,9,30,0.74)";
  ctx.fillRect(12, 78, 30, 622);
  ctx.strokeStyle = "rgba(232, 200, 110, 0.55)";
  ctx.strokeRect(12, 78, 30, 622);

  ctx.lineCap = "round";
  for (const wall of world.walls) {
    ctx.beginPath();
    ctx.moveTo(wall.x1, wall.y1);
    ctx.lineTo(wall.x2 + 0.8, wall.y2 + 1.1);
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = wall.kind === "attacker" ? 4 : 2.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wall.x1, wall.y1);
    ctx.lineTo(wall.x2, wall.y2);
    ctx.strokeStyle =
      wall.kind === "attacker" || wall.kind === "tulip"
        ? "#f0c14d"
        : "rgba(236, 214, 150, 0.7)";
    ctx.lineWidth = wall.kind === "attacker" ? 3.2 : 2.1;
    ctx.stroke();
  }

  drawYakumono(ctx, snap, time);

  const bx = LCD.x - 12;
  const by = LCD.y - 12;
  const bw = LCD.w + 24;
  const bh = LCD.h + 24;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  const bezel = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  bezel.addColorStop(0, "#ffffff");
  bezel.addColorStop(.17,"#c99635");
  bezel.addColorStop(.30,"#6c281c");
  bezel.addColorStop(.45,"#fff3aa");
  bezel.addColorStop(.65,"#a44d20");
  bezel.addColorStop(.8,"#fff0b5");
  bezel.addColorStop(1,"#2f1746");
  roundRect(ctx, bx, by, bw, bh, 21);
  ctx.fillStyle = bezel;
  ctx.fill();
  ctx.restore();
  for(const side of [-1,1]) for(let j=0;j<7;j++){enamel(ctx,200+side*(LCD.w/2+7),LCD.y+12+j*25,3.7,special?"#ffec7e":"#ff6d93","#8d144c");}
  roundRect(ctx, LCD.x - 4, LCD.y - 4, LCD.w + 8, LCD.h + 8, 10);
  ctx.fillStyle = "#12080a";
  ctx.fill();

  ctx.save();
  ctx.strokeStyle=special?"#fff1a1":"#ffd36a";ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=10;ctx.lineWidth=2.5;
  roundRect(ctx,LCD.x-7,LCD.y-7,LCD.w+14,LCD.h+14,12);ctx.stroke();ctx.restore();
  drawLcd(ctx, snap, time);

  ctx.beginPath();
  ctx.arc(THRU.x, THRU.y, THRU.r + 2, 0, Math.PI * 2);
  ctx.fillStyle = "#102018";
  ctx.fill();
  ctx.strokeStyle = "#7dffd2";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#d8fff0";
  ctx.font = "800 8px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("スルー", THRU.x, THRU.y + 3);

  ctx.beginPath();
  ctx.arc(TULIP.x, TULIP.y, TULIP.r + 3, 0, Math.PI * 2);
  ctx.fillStyle = snap.tulipOpen ? "#3a2208" : "#1a1008";
  ctx.fill();
  ctx.strokeStyle = snap.tulipOpen ? "#ffe27a" : "#c9a227";
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText(snap.tulipOpen ? "電チュー" : "チューリップ", TULIP.x, TULIP.y + 3);

  for (const pocket of world.pockets) {
    if (pocket.kind === "out" || pocket.kind === "tulip" || pocket.kind === "thru") continue;
    ctx.beginPath();
    ctx.arc(pocket.x, pocket.y, pocket.r + 2.4, 0, Math.PI * 2);
    ctx.fillStyle = pocket.kind === "heso" ? "#3a1208" : "#1a1008";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = pocket.kind === "heso" ? "#ffcf5a" : "#c9a227";
    ctx.stroke();
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "800 8px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
    ctx.fillText(pocket.kind === "heso" ? "ヘソ" : `${pocket.payout}`, pocket.x, pocket.y + 3);
  }
  ctx.textAlign = "left";

  const flash = snap.attackerOpen ? 0.55 + Math.sin(time * 10) * 0.45 : 0.25;
  ctx.save();
  ctx.shadowColor = snap.attackerOpen ? "#ff4d4d" : "#000";
  ctx.shadowBlur = snap.attackerOpen ? 18 : 0;
  roundRect(ctx, ATTACKER.x, ATTACKER.y, ATTACKER.w, ATTACKER.h, 4);
  ctx.fillStyle = snap.attackerOpen ? `rgba(255, 196, 40, ${flash})` : "rgba(40, 24, 8, 0.92)";
  ctx.fill();
  ctx.strokeStyle = snap.attackerOpen ? "#fff1a8" : "#8a6a20";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = snap.attackerOpen ? "#3a1400" : "#d8c48a";
  ctx.font = "800 10px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(snap.attackerOpen ? "アタッカー OPEN" : "アタッカー", ATTACKER.x + ATTACKER.w / 2, ATTACKER.y + 16);
  ctx.restore();
  ctx.textAlign = "left";

  ctx.beginPath();
  ctx.ellipse(200, 698, 46, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#050805";
  ctx.fill();
  ctx.fillStyle = "rgba(255,220,150,0.55)";
  ctx.font = "800 9px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("アウト口", 200, 714);
  ctx.textAlign = "left";

  for (const pin of world.pins) brassPin(ctx, pin.x, pin.y, pin.r);
  for (const mill of world.windmills) drawWindmill(ctx, mill.x, mill.y, mill.angle, mill.bladeLen);
  for (const ball of world.balls) metalBall(ctx, ball.x, ball.y, ball.r, ball.spin);

  const glass = ctx.createLinearGradient(0, 0, PLAY_W * 0.7, PLAY_H);
  glass.addColorStop(0, "rgba(255,255,255,0.10)");
  glass.addColorStop(0.16, "rgba(255,255,255,0.03)");
  glass.addColorStop(0.42, "rgba(255,255,255,0)");
  glass.addColorStop(0.78, "rgba(180,220,255,0.05)");
  glass.addColorStop(1, "rgba(255,255,255,0.08)");
  ctx.fillStyle = glass;
  ctx.fillRect(0, 0, PLAY_W, PLAY_H);

  // Angle of the acrylic catches a long, soft highlight.
  ctx.save();ctx.globalAlpha=.08;ctx.fillStyle="#e2f6ff";
  ctx.beginPath();ctx.moveTo(40,0);ctx.lineTo(80,0);ctx.lineTo(360,720);ctx.lineTo(318,720);ctx.closePath();ctx.fill();ctx.restore();
  for(const hit of world.hits.slice(0,18)){
    if(hit.speed<100)continue;
    ctx.strokeStyle="rgba(223,246,255,.72)";ctx.lineWidth=.9;
    ctx.beginPath();ctx.arc(hit.x,hit.y,5+Math.min(5,hit.speed/100),0,Math.PI*2);ctx.stroke();
  }

  if (snap.promptRight) {
    drawArrowBanner(ctx, time, "右打ち!!  SHOOT RIGHT!", "#8a1010", "#ffe9a0");
  } else if (snap.promptLeft) {
    drawArrowBanner(ctx, time, "左打ちに戻せ  SHOOT LEFT", "#123a28", "#d8ffe8");
  }

  ctx.fillStyle = "rgba(255,230,170,0.75)";
  ctx.font = "800 9px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("スタート", HESO.x, HESO.y + 22);
  ctx.textAlign = "left";
}

function drawArrowBanner(
  ctx: CanvasRenderingContext2D,
  time: number,
  text: string,
  bg: string,
  fg: string,
): void {
  ctx.save();
  ctx.globalAlpha = 0.82 + Math.sin(time * 8) * 0.18;
  roundRect(ctx, 78, 26, 244, 24, 8);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.font = "900 12px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(text, 200, 42);
  ctx.restore();
  ctx.textAlign = "left";
}

function drawLcd(ctx: CanvasRenderingContext2D, snap: GameSnapshot, time: number): void {
  const { x, y, w, h } = LCD;
  const screen = ctx.createLinearGradient(x, y, x, y + h);
  const hot = snap.mode === "superReach" || snap.mode === "fever" || snap.mode === "jackpot";
  screen.addColorStop(0, hot ? "#7f1640" : "#451331");
  screen.addColorStop(.54, "#100718");
  screen.addColorStop(1, hot ? "#611447" : "#4d102c");
  ctx.fillStyle = screen;
  ctx.fillRect(x, y, w, h);

  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = "#000";
  for (let i = 0; i < h; i += 3) ctx.fillRect(x, y + i, w, 1);
  ctx.restore();

  ctx.fillStyle = snap.mode === "fever" || snap.mode === "jackpot" || snap.mode === "rush" ? "#ffd24a" : "#ff8fb3";
  ctx.font = "800 11px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(snap.lcdBanner, x + w / 2, y + 16);
  ctx.fillStyle = "#f3d7a1";
  ctx.font = "700 10px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.fillText(snap.lcdSub, x + w / 2, y + 30);

  const reelW = 42;
  const reelH = 70;
  const gap = 8;
  const total = reelW * 3 + gap * 2;
  const rx0 = x + (w - total) / 2;
  const ry = y + 38;
  for (let i = 0; i < 3; i++) {
    const rx = rx0 + i * (reelW + gap);
    roundRect(ctx, rx, ry, reelW, reelH, 6);
    const reel = ctx.createLinearGradient(0,ry,0,ry+reelH);
    reel.addColorStop(0,"#050913");reel.addColorStop(.45,"#5b2459");reel.addColorStop(.56,"#280b2d");reel.addColorStop(1,"#060711");ctx.fillStyle=reel;
    ctx.fill();
    ctx.strokeStyle = snap.reels.values[i] === 7 ? "#ffd24a" : "#6d5a3a";
    ctx.stroke();

    const val = snap.reels.values[i]!;
    const spinning = snap.reels.spinning[i];
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx + 1, ry + 1, reelW - 2, reelH - 2);
    ctx.clip();
    const frac = spinning ? (snap.reels.offsets[i]! % 1) * 6 - 3 : 0;
    drawReelDigit(ctx, val, rx + reelW / 2, ry + reelH / 2 + 10 + frac, spinning);
    ctx.restore();
  }

  for (let i = 0; i < 4; i++) {
    const ox = x + 58 + i * 22;
    const oy = y + h - 18;
    const orb = snap.reserveOrbs[i];
    ctx.beginPath();
    ctx.arc(ox, oy, 6.8, 0, Math.PI * 2);
    const og = ctx.createRadialGradient(ox - 2, oy - 2, 1, ox, oy, 7);
    if (orb) {
      const [a, b, c] = RESERVE_FILL[orb.color];
      og.addColorStop(0, a);
      og.addColorStop(0.5, b);
      og.addColorStop(1, c);
    } else {
      og.addColorStop(0, "#4a4030");
      og.addColorStop(1, "#1c1810");
    }
    ctx.fillStyle = og;
    ctx.fill();
    if (orb) {
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.stroke();
    }
  }
  ctx.fillStyle = "rgba(255,230,170,0.85)";
  ctx.font = "800 9px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("保留", x + 18, y + h - 14);
  ctx.textAlign = "center";

  if (snap.cutIn) {
    ctx.fillStyle = `rgba(255, 70, 90, ${0.7 + Math.sin(time * 14) * 0.25})`;
    ctx.font = "900 12px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
    ctx.fillText(snap.cutIn, x + w / 2, y + h - 34);
  } else if (snap.mode === "reach") {
    ctx.fillStyle = `rgba(255, 80, 80, ${0.55 + Math.sin(time * 12) * 0.35})`;
    ctx.font = "900 13px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
    ctx.fillText("リーチ!", x + w / 2, y + h - 32);
  } else if (snap.mode === "superReach") {
    ctx.fillStyle = "#ffe27a";
    ctx.font = "900 12px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
    ctx.fillText(`SP ${snap.reachCountdown.toFixed(1)}s`, x + w / 2, y + h - 32);
  } else if (snap.mode === "rush") {
    ctx.fillStyle = "#7dffb3";
    ctx.font = "800 11px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
    ctx.fillText("RUSH / ST", x + w / 2, y + h - 32);
  }
  ctx.textAlign = "left";
}

function drawReelDigit(
  ctx: CanvasRenderingContext2D,
  n: number,
  x: number,
  y: number,
  blur: boolean,
): void {
  ctx.font = "italic 900 40px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";
  ctx.textAlign = "center";
  const digit=ctx.createLinearGradient(0,y-32,0,y+5);
  digit.addColorStop(0,"#ffffff"); digit.addColorStop(.38,n===7?"#ffe28e":"#fff0bb");digit.addColorStop(.55,n===7?"#ff8c22":"#e564a2");digit.addColorStop(1,n===7?"#ffcf4a":"#fff");
  ctx.fillStyle=digit;ctx.strokeStyle=n===7?"#842b09":"#152056";ctx.lineWidth=2;
  ctx.strokeText(String(n),x,y);
  if (blur) ctx.globalAlpha = 0.85;
  ctx.fillText(String(n), x, y);
  ctx.globalAlpha = 1;
}
