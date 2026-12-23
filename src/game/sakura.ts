import type {PhysicsWorld} from "./physics";
import type {Ball, Pin, Pocket, Windmill, HitEvent} from "./types";

// All dimensions, velocities and contact points are in the artwork's own
// coordinates. There is no warp, separate guide path or scripted capture.
export const PLATE_W=1344, PLATE_H=1170, FIELD_W=800;
export const RADIUS=FIELD_W*.035/2;
const G=2100, CELL=56, STRIDE=24;
const R=RADIUS;
type Surface="rim"|"rail"|"wheel"|"pin"|"frame"|"jaw"|"lid"|"trim";
export type Fixture={
  x:number;y:number;dx:number;dy:number;inv:number;r:number;
  kind:Surface; wheel?:Windmill; gate?:"tulip"|"attacker";
};
export type Inlet=Pocket & {half:number;lip:number;bottom:number};
export interface Sakura {
  grid:Fixture[][];
  fixtures:Fixture[];
  mouths:Inlet[];
  thru:Pocket;
}

export function enabled(f:Fixture,w:PhysicsWorld){
  if(!f.gate)return true;
  const open=f.gate==="attacker"?w.attackerOpen:w.tulipOpen&&!w.attackerOpen;
  return f.kind==="lid"?!open:open;
}

export function installSakura(w:PhysicsWorld) {
  const thru:Pocket={id:"thru",kind:"thru",x:776.5,y:568,r:24,payout:0};
  const board:Sakura={grid:Array.from({length:STRIDE*22},()=>[]),fixtures:[],mouths:[],thru};
  w.sakura=board;
  w.pins=[];w.walls=[];w.windmills=[];w.pockets=[];
  function part(kind:Surface,x:number,y:number,r:number,x2=x,y2=y,wheel?:Windmill,gate?:Fixture["gate"]){
    const dx=x2-x,dy=y2-y;
    const f:Fixture={x,y,r,dx,dy,inv:dx||dy?1/(dx*dx+dy*dy):0,kind,wheel,gate};
    board.fixtures.push(f);
    const pad=R+r+2;
    for(let j=Math.floor((Math.min(y,y2)-pad)/CELL);j<=Math.floor((Math.max(y,y2)+pad)/CELL);j++)
      for(let i=Math.floor((Math.min(x,x2)-pad)/CELL);i<=Math.floor((Math.max(x,x2)+pad)/CELL);i++)
        board.grid[i+j*STRIDE].push(f);
  }
  function line(kind:Surface,r:number,...xy:number[]){
    for(let i=2;i<xy.length;i+=2)part(kind,xy[i-2],xy[i-1],r,xy[i],xy[i+1]);
  }
  // Continuous perimeter, with closely sampled bends for the launch rail.
  const outer=[94,559,94,466,97,417,106,370,120,325,140,282,166,242,197,207,
    233,175,272,148,315,125,361,108,409,95,458,87,507,84,555,87,604,95,652,109,
    697,128,741,152,782,181,818,215,850,254,875,296,895,341,909,389,917,435,921,485,920,668];
  line("rim",2,...outer);
  line("rim",2,94,559,94,657,107,738,131,810,168,877,218,935,279,987);
  line("rim",2,920,668,910,739,888,808,850,871,793,937,727,987);
  line("rail",17.2,163,394,153,433,146,481,143,534,143,591,147,630,151,662);
  line("rail",17,881,390,891,432,898,486,902,540,902,601,898,662);
  part("rail",171,482,41.5);part("rail",881,483,41.5);
  for(const [x,y,r] of [[306.5,314,46.5],[742,314,47],[341,552,45.5],[711.5,552,45.5],[211,578,46],[841,578,45.5]]) {
    const wheel:Windmill={x,y,angle:0,speed:0,bladeLen:0,bladeR:r};
    w.windmills.push(wheel);part("wheel",x,y,r,x,y,wheel);
  }
  // Trace the shrine's stepped profile and the solid red light bars.
  line("frame",4,347,395,367,384,374,364,391,347,418,335,449,334,461,307,481,285,
    506,275,527,272,551,276,576,287,596,310,604,334,636,334,662,348,679,366,686,386,703,393,
    697,433,680,455,678,516,665,554,655,579,615,623,588,623,581,619,467,619,461,624,
    436,624,389,580,379,553,370,516,370,456,354,438,347,395);
  line("trim",4,450,297,491,279);line("trim",4,563,281,600,297);
  line("trim",4,332,420,285,437);line("trim",4,718,420,763,437);
  line("frame",17.5,285,451,316,451);line("frame",17.5,732,451,763,451);

  // The uprights, mouth and sensor have one common definition. The bottom
  // of a mouth is recessed. A crossing counts only between its two posts.
  function inlet(id:string,kind:Inlet["kind"],x:number,lip:number,half:number,depth:number,payout:number){
    const gate=kind==="tulip"||kind==="attacker"?kind:undefined;
    const bottom=lip+depth;
    const m:Inlet={id,kind,x,y:lip+depth*.55,r:half,half,lip,bottom,payout};
    w.pockets.push(m);board.mouths.push(m);
    for(const side of [-1,1]){
      const u=x+side*half;
      part("jaw",u,lip,5,u,bottom,undefined,gate);
    }
    part("jaw",x-half,bottom,5,x+half,bottom,undefined,gate);
  }
  inlet("heso","heso",525,698,34,32,3);
  line("frame",5,491,702,469,714,462,730,476,747,498,761,525,767,553,759,577,740,586,730,579,714,559,702);
  inlet("sideL","side",315,798,31,34,6);
  inlet("sideR","side",735,798,31,34,6);
  inlet("tulip","tulip",658,718,34,34,3);
  inlet("attacker","attacker",525,815,124,42,15);
  part("lid",398,819,5,525,806,undefined,"attacker");
  part("lid",525,806,5,652,819,undefined,"attacker");
  for(const sign of [-1,1]){
    const u=(x:number)=>525+sign*x;
    line("frame",5,u(239),815,u(273),768,u(279),721,u(295),692,u(318),686,
      u(345),720,u(350),758,u(337),805,u(302),864,u(239),922);
  }
  // Through gate has no crossbar, and does not consume the ball.
  w.pockets.push(thru);
  w.pockets.push({id:"out",kind:"out",x:525,y:985,r:24,payout:0});

  function peg(x:number,y:number,r=6.35) {
    const p:Pin={x,y,r};w.pins.push(p);part("pin",p.x,p.y,p.r);
  }
  function run(x:number,y:number,dx:number,dy:number,n:number) {
    for(let i=0;i<n;i++)peg(x+i*dx,y+i*dy);
  }
  // Isolated lattice pins have a free gap greater than the diameter.
  // Tighter sloping runs form continuous playable rows.
  for(const s of [-1,1]) {
    const x=(u:number)=>525+s*u;
    for(const [u,y] of [[171,218],[218,240],
      [316,321],[270,392],[193,420],
      [172,703]])peg(x(u),y);
    run(x(75),297,s*12,5.75,6);
    run(x(338),422,-s*12,5.8,4);
    if(s===1)run(883,352,-12.6,6.1,5);
    else run(171,370,12.6,5.6,4);
    run(x(316),516,-s*12,5.8,3);
    if(s===1)run(x(268),615,-s*12.25,5.35,9);
    else run(x(243),617,-s*12.25,4.89,17);
    run(x(347),632.5,-s*11.5,6.25,9);
    run(x(216.4),732,-s*12.4,6,s===1?4:5);
    
  }
  return board;
}

export const muzzle={x:109,y:548};
export function launchSakura(b:Ball) {
  const speed=1120+b.power*655+(Math.random()-.5)*70;
  b.x=b.stuckX=muzzle.x;b.y=b.stuckY=muzzle.y;b.r=R;
  b.vx=-35+Math.random()*9;b.vy=-speed;
  b.omega=0;b.skyRouted=true;
}

function emit(w:PhysicsWorld, kind:HitEvent["kind"],x:number,y:number,speed:number) {
  if(speed>49 && w.hits.length<32)w.hits.push({kind,x,y,speed});
}

// Closest point on a capsule, including the circular end caps. A stationary
// disc, the metal pin and a wheel all use the same non-penetration constraint.
export function contact(b:Ball,f:Fixture,w:PhysicsWorld) {
  let dx=b.x-f.x,dy=b.y-f.y;
  const t=Math.min(1,Math.max(0,(dx*f.dx+dy*f.dy)*f.inv));
  dx-=t*f.dx;dy-=t*f.dy;
  const d2=dx*dx+dy*dy,sep=b.r+f.r;
  if(d2>=sep*sep)return;
  const d=Math.sqrt(d2),nx=d?dx/d:0,ny=d?dy/d:-1;
  b.x+=nx*(sep-d);b.y+=ny*(sep-d);
  const toward=-(nx*b.vx+ny*b.vy);
  if(toward<=0)return sep-d;
  const rim=f.kind==="rim",wheel=f.wheel;
  const bounce=toward<54?0:rim?.04:wheel?.58:f.kind==="pin"?.56:f.kind==="rail"?.45:.32;
  const j=(1+bounce)*toward;
  const slip=-ny*b.vx+nx*b.vy-b.omega*b.r-(wheel?.speed??0)*f.r;
  // I = 2/5 m r² for a steel sphere. Cap the tangential impulse by μJn.
  const limit=j*(rim?.012:wheel?.24:.16);
  const jt=Math.max(-limit,Math.min(limit,-slip/(wheel?4.05:3.5)));
  b.vx+=j*nx-jt*ny;b.vy+=j*ny+jt*nx;
  b.omega-=2.5*jt/b.r;
  if(wheel)wheel.speed=Math.max(-14,Math.min(14,wheel.speed-.55*jt/f.r));
  if(!rim)emit(w,wheel?"windmill":f.kind==="pin"?"pin":"wall",b.x-nx*b.r,b.y-ny*b.r,toward);
  return sep-d;
}

export function pair(a:Ball,b:Ball,w:PhysicsWorld){
  const dx=b.x-a.x,dy=b.y-a.y,sep=a.r+b.r;
  const dd=dx*dx+dy*dy;
  if(dd>=sep*sep)return;
  const d=Math.sqrt(dd),nx=d?dx/d:1,ny=d?dy/d:0;
  const shift=.5*(sep-d);
  a.x-=shift*nx;a.y-=shift*ny;b.x+=shift*nx;b.y+=shift*ny;
  const vx=b.vx-a.vx,vy=b.vy-a.vy;
  const speed=-(vx*nx+vy*ny);
  if(speed<=0)return sep-d;
  const j=speed*(speed>55?.859:.5);
  const slip=vy*nx-vx*ny-a.omega*a.r-b.omega*b.r;
  const jt=Math.min(.12*j,Math.max(-.12*j,-slip/7));
  const ix=j*nx-jt*ny,iy=j*ny+jt*nx;
  a.vx-=ix;a.vy-=iy;b.vx+=ix;b.vy+=iy;
  a.omega-=2.5*jt/a.r;b.omega-=2.5*jt/b.r;
  emit(w,"ball",a.x+nx*a.r,a.y+ny*a.r,speed);
  return sep-d;
}

function capture(w:PhysicsWorld,b:Ball,id:string,kind:Pocket["kind"],payout:number){
  if(kind==="thru")b.passedThru=true;else b.alive=false;
  w.captures.push({ballId:b.id,kind,pocketId:id,payout});
}
function sense(b:Ball,w:PhysicsWorld,board:Sakura){
  const gate=board.thru;
  if(!b.passedThru&&Math.abs(b.x-gate.x)<gate.r&&b.y>=gate.y-5&&b.y<=gate.y+8&&b.vy>0)
    capture(w,b,"thru","thru",0);
  if(b.y<645)return;
  for(const m of board.mouths){
    if(m.kind==="attacker"&&!w.attackerOpen)continue;
    if(m.kind==="tulip"&&(!w.tulipOpen||w.attackerOpen))continue;
    if(b.y>=m.lip+8&&b.y<m.bottom&&Math.abs(b.x-m.x)<=m.half-5-b.r+.05&&b.vy>0){
      capture(w,b,m.id,m.kind,m.payout);return;
    }
  }
  if(b.y>837||(!w.attackerOpen&&b.y>812&&b.x>350&&b.x<700))capture(w,b,"out","out",0);
}

export function stepSakura(w:PhysicsWorld,dt:number){
  const board=w.sakura!;
  // Velocity bound and substeps keep travel below one third of a radius.
  const steps=Math.max(1,Math.ceil(dt*420)),h=dt/steps;
  for(let i=0;i<steps;i++){
    for(const wheel of w.windmills){
      wheel.angle+=wheel.speed*h;
      wheel.speed*=1-h*1.4;
    }
    for(const b of w.balls) {
      if(!b.alive)continue;
      b.age+=h;b.vy+=G*h;
      b.vx*=1-.05*h;b.vy*=1-.05*h;
      const speed2=b.vx*b.vx+b.vy*b.vy;
      if(speed2>1900**2){const q=1900/Math.sqrt(speed2);b.vx*=q;b.vy*=q;}
      b.x+=b.vx*h;b.y+=b.vy*h;
      b.spin+=b.omega*h;b.omega*=1-h*.46;
      if(b.y<305)b.leftLaunch=true;
      if(b.leftLaunch&&b.y>285){if(b.x<380)b.enteredLeft=true;if(b.x>670)b.enteredRight=true;}
    }
    // Stop as soon as contacts converge. Extra passes are needed when
    // dense traffic presses two spheres against the same narrow guide.
    for(let pass=0;pass<16;pass++){
      let depth=0;
      for(let i=0;i<w.balls.length;i++) {
        const b=w.balls[i];if(!b.alive)continue;
        for(let j=i+1;j<w.balls.length;j++)if(w.balls[j].alive)depth=Math.max(depth,pair(b,w.balls[j],w)??0);
        const bucket=board.grid[Math.floor(b.x/CELL)+STRIDE*Math.floor(b.y/CELL)];
        if(bucket)for(const f of bucket)if(enabled(f,w))depth=Math.max(depth,contact(b,f,w)??0);
      }
      if(depth<.0002)break;
    }
    for(const b of w.balls)if(b.alive)sense(b,w,board);
  }
  w.balls=w.balls.filter(b=>b.alive);
}
