import { metalBall } from "../game/render";
import type { Ball, Vec2 } from "../game/types";

type Ctx=CanvasRenderingContext2D;
const TAU=Math.PI*2;
let stud:HTMLCanvasElement|undefined;

// Turn the brass pin's axial profile into a tiny depth-buffered model. Its
// axis points out of the playfield and towards the top-left of the viewer.
// Shading uses the surface normal at the shoulder, shank, bevel and cap.
function lathe() {
  const canvas=document.createElement("canvas");
  canvas.width=144;canvas.height=166;
  const ctx=canvas.getContext("2d")!;
  const cx=56,cy=48,scale=36;
  const shadow=ctx.createRadialGradient(84,102,11,84,102,56);
  shadow.addColorStop(0,"#02030af7");shadow.addColorStop(.6,"#0003149f");shadow.addColorStop(1,"#06031500");
  ctx.fillStyle=shadow;ctx.fillRect(0,0,144,166);
  const pixels=ctx.getImageData(0,0,144,166);
  const zbuf=new Float32Array(144*166).fill(-10);
  const profile=[
    [.76,-2.48],[.86,-2.42],[.86,-2.25],[.70,-2.10],[.54,-2.10],
    [.54,-.46],[.83,-.4],[.99,-.28],[1.02,-.06],[.92,.05],
    [.8,.10],[.75,.035],[.68,.12],[.51,.22],[.24,.28],[0,.30]
  ];
  const sin=.16,cos=Math.sqrt(1-sin*sin);
  for(let i=1;i<profile.length;i++){
    const [radius,base]=profile[i-1],dr=profile[i][0]-radius,dz=profile[i][1]-base;
    const len=Math.hypot(dr,dz),steps=Math.ceil(len*100);
    for(let j=0;j<800;j++){
      const a=j*TAU/800, u=Math.cos(a),v=Math.sin(a);
      const nx=dz/len*(u*.8-v*.6*cos)+dr/len*.6*sin;
      const ny=dz/len*(-u*.6-v*.8*cos)+dr/len*.8*sin;
      const nz=-dz/len*v*sin-dr/len*cos;
      if(nz<=0)continue;
      const sky=Math.max(0,-.42*nx-.69*ny+.575*nz);
      const band=Math.pow(Math.max(0,-.29*nx-.4*ny+.87*nz),22);
      const rim=Math.pow(Math.max(0,.66*nx+.43*ny+.62*nz),14);
      const reflection=Math.pow(Math.max(0,1-Math.abs(nx-.62)),8);
      const direct=sky*.86+rim*.83+reflection*.46;
      const k=i===11?.52:base<-.45?.78:1;
      const red=(66+232*direct+320*band)*k;
      const green=(29+184*direct+284*band)*k;
      const blue=(4+58*direct+280*band+98*rim)*k;
      for(let m=0;m<=steps;m++){
        const r=radius+dr*m/steps,h=base+dz*m/steps;
        const plane=v*r*cos+h*sin;
        const x=Math.round(cx+scale*(.8*u*r-.6*plane));
        const y=Math.round(cy+scale*(-.6*u*r-.8*plane));
        const z=h*cos-v*r*sin;
        const pos=y*144+x;
        if(z<zbuf[pos])continue;
        zbuf[pos]=z;
        const ix=pos*4;
        pixels.data[ix]=red;pixels.data[ix+1]=green;pixels.data[ix+2]=blue;pixels.data[ix+3]=255;
      }
    }
  }
  ctx.putImageData(pixels,0,0);
  return canvas;
}

export function nail(c:Ctx,x:number,y:number,r:number) {
  stud??=lathe();
  const k=r/37;
  c.drawImage(stud,x-56*k,y-48*k,144*k,166*k);
}

type Sample={x:number;y:number;time:number};
const tracks=new WeakMap<Ball,Sample[]>();
export function drawTrail(c:Ctx,b:Ball,p:Vec2,time:number,r:number) {
  let trail=tracks.get(b);
  if(!trail) {trail=[];tracks.set(b,trail);}
  const last=trail.at(-1);
  if(last?.time===time)return;
  if(last&&Math.hypot(last.x-p.x,last.y-p.y)>18)trail.length=0;
  while(trail.length && trail[0].time < time-.085)trail.shift();
  trail.push({...p,time});
  if(trail.length<2)return;
  c.save();c.lineCap="round";
  for(let j=1;j<trail.length;j++){
    const start=trail[j-1],end=trail[j];
    const f=1-(time-start.time)/.085;
    c.globalAlpha=.44*f;
    c.lineWidth=r*(.25+f*1.25);c.strokeStyle="#40daff";
    c.beginPath();c.moveTo(start.x,start.y);c.lineTo(end.x,end.y);c.stroke();
    c.lineWidth=f*r*.46;c.strokeStyle="#ebffff";c.stroke();
  }
  c.restore();
}

// The same reflection map as the balls in the tray, with a bright moving
// skylight and two reflected light rails under the curved cabinet glass.
export function fieldBall(c:Ctx,b:Ball,p:Vec2,r:number) {
  const {x,y}=p;
  c.save();c.translate(x,y);c.scale(r,r);
  const shadow=c.createRadialGradient(.22,.51,.55,.22,.51,1.54);
  shadow.addColorStop(0,"#01000cfd");shadow.addColorStop(.5,"#010510c9");shadow.addColorStop(1,"#01041100");
  c.fillStyle=shadow;c.fillRect(-1.5,-1.3,3.4,3.5);
  c.beginPath();c.arc(0,0,.955,0,TAU);
  c.lineWidth=.09;c.strokeStyle="#061322";c.stroke();
  const rim=c.createLinearGradient(0,-1,0,1);
  rim.addColorStop(0,"#fff");rim.addColorStop(.52,"#72daff");rim.addColorStop(1,"#e8fdff");
  c.fillStyle=rim;c.fill();
  metalBall(c,0,0,.921,b.spin);
  const shift=Math.sin(x*.092+y*.042)*.17+.07*Math.sin(b.spin);
  const soft=c.createRadialGradient(-.25+shift,-.45,.04,0,-.26,.82);
  soft.addColorStop(0,"#fffffffb");soft.addColorStop(.41,"#d2f9ff7d");soft.addColorStop(1,"#8ecaff00");
  c.fillStyle=soft;c.beginPath();c.arc(0,0,.97,0,TAU);c.fill();
  c.beginPath();c.ellipse(-.27+shift,-.49,.34,.17,-.45+shift,0,TAU);c.fillStyle="#fff";c.fill();
  c.lineCap="round";c.lineWidth=.108;c.beginPath();c.arc(0,0,.83,.78+shift,2.02+shift);
  c.strokeStyle="#9eedff";c.stroke();
  c.lineWidth=.13;c.beginPath();c.arc(0,0,.84,4.8+shift,5.37+shift);c.strokeStyle="#ffffffcd";c.stroke();
  c.beginPath();c.arc(.62,.04+shift,.10,0,TAU);c.fillStyle="#fff6de";c.fill();
  c.restore();
}

export type Spark = {x:number;y:number;start:number;energy:number};
export function sparkBurst(c:Ctx,f:Spark,age:number){
  const radius=2.6+f.energy*3.1;
  const intensity=(1-age)**1.5;
  c.globalAlpha=intensity*.4;
  const light=c.createRadialGradient(f.x,f.y,0,f.x,f.y,radius);
  light.addColorStop(0,"#ffffdf");light.addColorStop(.28,"#ffc429d0");light.addColorStop(1,"#ff560000");
  c.fillStyle=light;c.fillRect(f.x-radius,f.y-radius,2*radius,2*radius);
  c.globalAlpha=intensity;
  const seed=f.x*5.67+f.y*37+f.start;
  const count=f.energy>.66?8:5;
  for(let i=0;i<count;i++){
    const a=seed+i*TAU/count;
    const reach=(3+Math.sqrt(age)*radius*1.7)*(.88+Math.sin(seed+i*42)*.26);
    const dy=age*age*4;
    const ux=Math.cos(a),uy=Math.sin(a);
    const tail=Math.max(1.45,reach-(1-age)*radius*.62);
    c.strokeStyle=i%2?"#ffbd52":"#fffce0";c.lineWidth=.56+.3*intensity;
    c.beginPath();c.moveTo(f.x+ux*tail,f.y+uy*tail+dy);
    c.lineTo(f.x+ux*reach,f.y+uy*reach+dy);c.stroke();
  }
}
