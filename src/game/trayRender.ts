import { TRAY_H, TRAY_W } from "./constants";
import { metalBall } from "./render";
import type { GameSnapshot } from "./state";
import type { TrayWorld } from "./tray";
import type { TrayBall } from "./types";

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
}

function bowl(ctx: CanvasRenderingContext2D, balls: TrayBall[], pending: number, spoutX: number, time: number, hue: string): void {
  const shell = ctx.createLinearGradient(0, 10, 0, 125);
  ["#f8fbff","#788aa4","#151b30","#acb9cb","#232a40","#06091a"].forEach((c,i) => shell.addColorStop([0,.18,.38,.58,.76,1][i]!,c));
  rr(ctx,5,18,390,108,19); ctx.fillStyle = shell; ctx.fill();
  const inner = ctx.createLinearGradient(0,27,0,119);
  inner.addColorStop(0,"#060a18"); inner.addColorStop(.55,"#182b40"); inner.addColorStop(1,"#040611");
  rr(ctx,15,26,370,92,13); ctx.fillStyle = inner; ctx.fill();
  ctx.save(); rr(ctx,15,26,370,92,13); ctx.clip();
  // Perspective ribs and under-lighting make the pile read as a deep metal basin.
  ctx.strokeStyle = "rgba(170,210,255,.12)";
  for(let x=24;x<400;x+=27){ctx.beginPath();ctx.moveTo(200+(x-200)*.8,29);ctx.lineTo(x,120);ctx.stroke();}
  ctx.fillStyle = hue; ctx.globalAlpha=.22; ctx.fillRect(16,27,368,3); ctx.globalAlpha=1;
  for(const b of [...balls].sort((a,b)=>a.y-b.y)) metalBall(ctx,b.x,b.y,b.r,b.spin);
  const shine=ctx.createLinearGradient(0,27,0,118); shine.addColorStop(0,"rgba(212,240,255,.13)");shine.addColorStop(.4,"rgba(255,255,255,0)");shine.addColorStop(1,"rgba(95,172,255,.14)");
  ctx.fillStyle=shine;ctx.fillRect(15,26,370,92);ctx.restore();
  const lip=ctx.createLinearGradient(0,116,0,128);lip.addColorStop(0,"#fff");lip.addColorStop(.17,"#8492ac");lip.addColorStop(.6,"#202740");lip.addColorStop(1,"#080b15");
  rr(ctx,11,116,378,10,5);ctx.fillStyle=lip;ctx.fill();
  rr(ctx,spoutX-20,16,40,21,5);ctx.fillStyle=shell;ctx.fill();
  rr(ctx,spoutX-13,24,26,9,3);ctx.fillStyle="#030611";ctx.fill();
  if(pending){ctx.fillStyle=hue;ctx.globalAlpha=.7+.25*Math.sin(time*7);ctx.fillRect(spoutX-16,17,32,3);ctx.globalAlpha=1;}
}

export function drawTray(ctx: CanvasRenderingContext2D, tray: TrayWorld, snap: GameSnapshot, time: number): void {
  ctx.clearRect(0,0,TRAY_W,TRAY_H);
  const bg=ctx.createLinearGradient(0,0,400,128);bg.addColorStop(0,"#171f36");bg.addColorStop(.5,"#070c1a");bg.addColorStop(1,"#352043");
  ctx.fillStyle=bg;ctx.fillRect(0,0,400,128);
  // Both reservoirs are individually simulated. Draw them at different scales.
  ctx.save();ctx.translate(1,47);ctx.scale(.61,.61);bowl(ctx,tray.balls,tray.pendingPour,tray.spoutX,time,"#53f6ff");ctx.restore();
  ctx.save();ctx.translate(246,75);ctx.scale(.38,.38);bowl(ctx,tray.lowerBalls,tray.lowerPending,90,time,"#ff70c6");ctx.restore();
  ctx.fillStyle="#071224";rr(ctx,8,5,229,21,6);ctx.fill();rr(ctx,252,5,140,21,6);ctx.fill();
  ctx.font="900 12px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";ctx.textAlign="left";ctx.fillStyle="#7ef5ff";ctx.fillText("上皿  ·  UPPER",14,19);
  ctx.fillStyle="#ff99d4";ctx.fillText("下皿",258,19);
  ctx.textAlign="right";ctx.fillStyle="#fff";ctx.fillText(String(tray.balls.length),231,19);ctx.fillText(String(snap.overflow),386,19);
  ctx.font="bold 9px Noto Sans CJK JP, Hiragino Sans, PingFang TC, Inter, Arial, sans-serif";ctx.fillStyle="#a8b8da";ctx.textAlign="left";ctx.fillText(tray.pendingPour ? "払出中  +" + tray.pendingPour : "鋼珠供給",11,38);
  ctx.fillText(tray.lowerPending ? "OVERFLOW ↓" : "持ち玉",257,38);
}
