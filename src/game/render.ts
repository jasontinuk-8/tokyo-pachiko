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

function paintMetalBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spin: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x + 1.6, y + 2.6, r * 0.98, r * 0.52, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.34)";
  ctx.fill();

  const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.08, x, y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.16, "#f7fbff");
  g.addColorStop(0.38, "#c5ced6");
  g.addColorStop(0.62, "#7d868e");
  g.addColorStop(0.84, "#3d444b");
  g.addColorStop(1, "#1a1e22");
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.strokeStyle = "rgba(20,24,28,0.55)";
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(x, y, r - 0.7, spin, spin + 1.35);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x - r * 0.34, y - r * 0.36, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + r * 0.28, y + r * 0.22, r * 0.12, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(180,200,220,0.28)";
  ctx.fill();
  ctx.restore();
}

function paintBrassPin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.ellipse(x + 1.1, y + 1.8, r * 1.25, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(x, y + 0.4, r * 1.15, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#6a4308";
  ctx.fill();

  const g = ctx.createRadialGradient(x - r * 0.45, y - r * 0.5, 0.2, x, y, r * 1.15);
  g.addColorStop(0, "#fff1b8");
  g.addColorStop(0.28, "#f0c14d");
  g.addColorStop(0.62, "#c48912");
  g.addColorStop(1, "#6d4208");
  ctx.beginPath();
  ctx.arc(x, y - 0.3, r * 1.08, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.55, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,230,0.7)";
  ctx.fill();
}

// Cache individual reflective sprites instead of rebuilding gradients for every
// ball and every nail on every frame. Render at 3x for high-DPI screens.
let ballSprite: HTMLCanvasElement | undefined;
let pinSprite: HTMLCanvasElement | undefined;
function sprite(size: number, paint: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = c.height = size * 3;
  const cx = c.getContext("2d")!; cx.scale(3,3); paint(cx); return c;
}
export function metalBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number): void {
  ballSprite ??= sprite(24, c => paintMetalBall(c,12,12,8,0));
  const size = r*3;
  ctx.drawImage(ballSprite,x-size/2,y-size/2,size,size);
  ctx.strokeStyle="rgba(190,225,255,.38)";ctx.lineWidth=.55;
  ctx.beginPath();ctx.arc(x,y,r*.77,spin,spin+.7);ctx.stroke();
}
function brassPin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  pinSprite ??= sprite(16,c=>paintBrassPin(c,8,8,3.5));
  const size=r*16/3.5;
  ctx.drawImage(pinSprite,x-size/2,y-size/2,size,size);
}
let fieldTexture: HTMLCanvasElement | undefined;
function drawFieldTexture(ctx: CanvasRenderingContext2D): void {
  if (!fieldTexture) {
    fieldTexture=document.createElement("canvas");fieldTexture.width=PLAY_W*2;fieldTexture.height=PLAY_H*2;
    const g=fieldTexture.getContext("2d")!;g.scale(2,2);
    const bg=g.createRadialGradient(200,275,20,200,345,410);
    bg.addColorStop(0,"#293366");bg.addColorStop(.42,"#101b3c");bg.addColorStop(1,"#060a1f");
    g.fillStyle=bg;g.fillRect(0,0,400,720);
    // Original futuristic Tokyo skyline etched into the acrylic backplate.
    g.save();g.globalAlpha=.2;
    for(let i=0;i<20;i++){
      const x=i*23-12, h=50+(i*37%150), y=660-h;
      g.fillStyle=i%2?"#361d64":"#174e80";g.fillRect(x,y,17,h);
      g.strokeStyle="#69c8ff";g.strokeRect(x,y,17,h);
      for(let j=0;j<h-12;j+=10){g.fillStyle=j%3?"#a9dbff":"#f7a8ff";g.fillRect(x+4,y+5+j,3,4);g.fillRect(x+10,y+5+j,3,4);}
    }
    g.restore();
    g.strokeStyle="rgba(67,192,252,.13)";g.lineWidth=1;
    for(let i=0;i<16;i++){g.beginPath();g.arc(200,370,40+i*21,0,Math.PI*2);g.stroke();}
    g.strokeStyle="rgba(234,105,251,.18)";
    for(let i=0;i<9;i++){g.beginPath();g.moveTo(30+i*46,690);g.lineTo(200+(i-4)*8,305);g.stroke();}
    const rail=g.createLinearGradient(0,0,400,0);rail.addColorStop(0,"#111b34");rail.addColorStop(.08,"#6a829a");rail.addColorStop(.12,"#152040");rail.addColorStop(.88,"#151c45");rail.addColorStop(.95,"#c288dc");rail.addColorStop(1,"#10162e");
    g.strokeStyle=rail;g.lineWidth=17;g.beginPath();g.roundRect(6,6,388,708,24);g.stroke();
    g.strokeStyle="#68e5ff";g.lineWidth=1.6;g.beginPath();g.roundRect(14,15,372,690,19);g.stroke();
    g.fillStyle="rgba(65,129,218,.17)";
    for(let i=0;i<9;i++){g.fillRect(19,112+i*63,7,36);g.fillRect(374,112+i*63,7,36);}
    g.font="900 33px sans-serif";g.textAlign="center";g.fillStyle="rgba(141,211,255,.18)";g.fillText("TOKYO",200,460);
    g.font="900 26px sans-serif";g.fillText("NEON",200,492);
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
      fin.addColorStop(0,"#d1faff");fin.addColorStop(.3,open?"#ffcf58":"#4a94d1");fin.addColorStop(.62,open?"#e13ab1":"#314078");fin.addColorStop(1,"#0b1435");
      ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(32+i*15,-28+i*11);ctx.lineTo(37+i*15,-9+i*8);ctx.lineTo(9,13);ctx.closePath();ctx.fillStyle=fin;ctx.fill();ctx.strokeStyle=open?"#ffd781":"#65dcff";ctx.lineWidth=1.2;ctx.stroke();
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
    lens.addColorStop(0,"#ffffff");lens.addColorStop(.2,open?"#fff3a5":"#88edff");lens.addColorStop(.5,open?"#ff5bb7":"#1767a5");lens.addColorStop(1,"#141b39");
    ctx.beginPath();ctx.arc(cx,y,8,0,Math.PI*2);ctx.fillStyle=lens;ctx.fill();ctx.strokeStyle="#bfd7ff";ctx.lineWidth=1.1;ctx.stroke();
  }
  const core=ctx.createRadialGradient(x-5,y-7,0,x,y,21);
  core.addColorStop(0,"#ffffff");core.addColorStop(.2,open?"#ffed9d":"#b3f9ff");core.addColorStop(.55,open?"#ff3d9d":"#4576c1");core.addColorStop(1,"#281e56");
  ctx.beginPath();ctx.moveTo(x,y-18);ctx.lineTo(x+18,y-7);ctx.lineTo(x+14,y+12);ctx.lineTo(x,y+20);ctx.lineTo(x-14,y+12);ctx.lineTo(x-18,y-7);ctx.closePath();
  ctx.fillStyle=core;ctx.fill();ctx.strokeStyle="#e0f4ff";ctx.lineWidth=1.8;ctx.stroke();
  ctx.fillStyle="rgba(255,255,255,.52)";ctx.beginPath();ctx.moveTo(x,y-15);ctx.lineTo(x+15,y-6);ctx.lineTo(x,y+2);ctx.lineTo(x-15,y-6);ctx.closePath();ctx.fill();
  ctx.fillStyle=open?"#fff5cd":"#e1f4ff";ctx.font="900 9px sans-serif";ctx.textAlign="center";ctx.fillText(open?"OPEN":"役物",x,y+7);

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
    const strength=.3+.7*Math.pow((Math.sin(time*3-i*.55)+1)/2,2);
    ctx.fillStyle=special ? `rgba(255,100,191,${strength})` : `rgba(75,225,255,${strength})`;
    ctx.fillRect(19,y,5,25);ctx.fillRect(376,y,5,25);
  }

  ctx.font = "800 11px sans-serif";
  ctx.fillStyle = snap.power < 0.74 ? "#ffe08a" : "rgba(255,224,138,0.4)";
  ctx.fillText("左打ち", 54, 84);
  ctx.fillStyle = "rgba(160, 230, 255, 0.9)";
  ctx.font = "800 8px sans-serif";
  ctx.fillText("ワープ", 96, 184);
  ctx.fillStyle = snap.power >= 0.74 || snap.promptRight ? "#ff6b6b" : "rgba(255,107,107,0.4)";
  ctx.font = "800 11px sans-serif";
  ctx.fillText("右打ち", 330, 84);

  ctx.fillStyle = "rgba(8,16,12,0.62)";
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
  bezel.addColorStop(.17,"#a8b5e6");
  bezel.addColorStop(.30,"#27334d");
  bezel.addColorStop(.45,"#d3e9ff");
  bezel.addColorStop(.65,"#8f59b7");
  bezel.addColorStop(.8,"#ffd3f2");
  bezel.addColorStop(1,"#2f1746");
  roundRect(ctx, bx, by, bw, bh, 16);
  ctx.fillStyle = bezel;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, LCD.x - 4, LCD.y - 4, LCD.w + 8, LCD.h + 8, 10);
  ctx.fillStyle = "#12080a";
  ctx.fill();

  ctx.save();
  ctx.strokeStyle=special?"#ff7bcf":"#62eaff";ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=10;ctx.lineWidth=2.5;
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
  ctx.font = "800 8px sans-serif";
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
    ctx.font = "800 8px sans-serif";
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
  ctx.font = "800 10px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(snap.attackerOpen ? "アタッカー OPEN" : "アタッカー", ATTACKER.x + ATTACKER.w / 2, ATTACKER.y + 16);
  ctx.restore();
  ctx.textAlign = "left";

  ctx.beginPath();
  ctx.ellipse(200, 698, 46, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#050805";
  ctx.fill();
  ctx.fillStyle = "rgba(255,220,150,0.55)";
  ctx.font = "800 9px sans-serif";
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
  ctx.font = "800 9px sans-serif";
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
  ctx.font = "900 12px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(text, 200, 42);
  ctx.restore();
  ctx.textAlign = "left";
}

function drawLcd(ctx: CanvasRenderingContext2D, snap: GameSnapshot, time: number): void {
  const { x, y, w, h } = LCD;
  const screen = ctx.createLinearGradient(x, y, x, y + h);
  const hot = snap.mode === "superReach" || snap.mode === "fever" || snap.mode === "jackpot";
  screen.addColorStop(0, hot ? "#6e1649" : "#152953");
  screen.addColorStop(.54, "#080b1f");
  screen.addColorStop(1, hot ? "#541559" : "#281d4b");
  ctx.fillStyle = screen;
  ctx.fillRect(x, y, w, h);

  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = "#000";
  for (let i = 0; i < h; i += 3) ctx.fillRect(x, y + i, w, 1);
  ctx.restore();

  ctx.fillStyle = snap.mode === "fever" || snap.mode === "jackpot" || snap.mode === "rush" ? "#ffd24a" : "#ff8fb3";
  ctx.font = "800 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(snap.lcdBanner, x + w / 2, y + 16);
  ctx.fillStyle = "#f3d7a1";
  ctx.font = "700 10px sans-serif";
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
    reel.addColorStop(0,"#050913");reel.addColorStop(.45,"#28334c");reel.addColorStop(.56,"#131b34");reel.addColorStop(1,"#060711");ctx.fillStyle=reel;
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
  ctx.font = "800 9px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("保留", x + 18, y + h - 14);
  ctx.textAlign = "center";

  if (snap.cutIn) {
    ctx.fillStyle = `rgba(255, 70, 90, ${0.7 + Math.sin(time * 14) * 0.25})`;
    ctx.font = "900 12px sans-serif";
    ctx.fillText(snap.cutIn, x + w / 2, y + h - 34);
  } else if (snap.mode === "reach") {
    ctx.fillStyle = `rgba(255, 80, 80, ${0.55 + Math.sin(time * 12) * 0.35})`;
    ctx.font = "900 13px sans-serif";
    ctx.fillText("リーチ!", x + w / 2, y + h - 32);
  } else if (snap.mode === "superReach") {
    ctx.fillStyle = "#ffe27a";
    ctx.font = "900 12px sans-serif";
    ctx.fillText(`SP ${snap.reachCountdown.toFixed(1)}s`, x + w / 2, y + h - 32);
  } else if (snap.mode === "rush") {
    ctx.fillStyle = "#7dffb3";
    ctx.font = "800 11px sans-serif";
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
  ctx.font = "italic 900 40px sans-serif";
  ctx.textAlign = "center";
  const digit=ctx.createLinearGradient(0,y-32,0,y+5);
  digit.addColorStop(0,"#ffffff"); digit.addColorStop(.38,n===7?"#ffe28e":"#b9e9ff");digit.addColorStop(.55,n===7?"#ff8c22":"#749dff");digit.addColorStop(1,n===7?"#ffcf4a":"#fff");
  ctx.fillStyle=digit;ctx.strokeStyle=n===7?"#842b09":"#152056";ctx.lineWidth=2;
  ctx.strokeText(String(n),x,y);
  if (blur) ctx.globalAlpha = 0.85;
  ctx.fillText(String(n), x, y);
  ctx.globalAlpha = 1;
}
