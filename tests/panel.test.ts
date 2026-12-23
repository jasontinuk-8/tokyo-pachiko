import {describe,it,expect,vi} from "vitest";
import {createWorld,spawnBall,stepWorld,setAttackerOpen,setTulipOpen} from "../src/game/physics";
import {installSakura,enabled,contact,pair,FIELD_W,RADIUS,PLATE_W,PLATE_H} from "../src/game/sakura";
import {TRAY_W,TRAY_BALL_R} from "../src/game/constants";
import {mulberry32} from "../src/game/rng";
import {projectedPosition,WIDTH,HEIGHT} from "../src/skin/display";

function machine(fever=false){
  const w=createWorld(fever);
  installSakura(w);
  return w;
}

describe("Sakura physical panel",()=>{
  it("uses the same diameter on the board and in the glass, and a collider for every rendered stud",()=>{
    const w=machine(),board=w.sakura!;
    const pins=board.fixtures.filter(f=>f.kind==="pin");
    expect(pins.length).toBeGreaterThanOrEqual(100);
    expect(w.pins).toHaveLength(pins.length);
    expect(2*RADIUS/FIELD_W).toBeCloseTo(.035,6);
    expect(2*TRAY_BALL_R/TRAY_W*PLATE_W/FIELD_W).toBeCloseTo(.035,4);
    for(const p of w.pins) {
      expect(pins.filter(f=>p.x===f.x&&p.y===f.y&&f.r===p.r)).toHaveLength(1);
      const {x,y}=projectedPosition(p);
      expect(x*PLATE_W/WIDTH).toBeCloseTo(p.x,8);
      expect(y*PLATE_H/HEIGHT).toBeCloseTo(p.y,8);
      expect(x>80&&x<120&&y>75&&y<109).toBe(false);
      for(const q of w.pins)if(p!==q)expect(Math.hypot(p.x-q.x,p.y-q.y)).toBeGreaterThanOrEqual(p.r+q.r);
    }
  });

  it("resolves normal and tangential hits on every pin, blossom rail, wheel and rim",()=>{
    const w=machine(),b=spawnBall(w,.4)!;
    expect(w.windmills).toHaveLength(6);
    for(const f of w.sakura!.fixtures){
      const length=Math.hypot(f.dx,f.dy);
      const nx=length?f.dy/length:0,ny=length?-f.dx/length:-1;
      const x=f.x+.5*f.dx,y=f.y+.5*f.dy;
      const d=b.r+f.r;
      Object.assign(b,{x:x+nx*(d-.9),y:y+ny*(d-.9),vx:-330*nx-80*ny,vy:-330*ny+80*nx,omega:0});
      contact(b,f,w);
      expect(Math.hypot(b.x-x,b.y-y)).toBeCloseTo(d,6);
      expect(b.vx*nx+b.vy*ny).toBeGreaterThan(0);
      expect(Math.abs(b.omega)).toBeGreaterThan(0);
      if(f.wheel)expect(Math.abs(f.wheel.speed)).toBeGreaterThan(0);
    }
  });

  it("exchanges momentum and spin without allowing two steel spheres to pass through each other",()=>{
    const w=machine(),a=spawnBall(w,.4)!;
    Object.assign(a,{x:430,y:160,vx:450,vy:100});
    const b={...a,id:2,x:a.x+RADIUS*2-.4,vx:-110,vy:0};
    pair(a,b,w);
    expect(a.vx+b.vx).toBeCloseTo(340);
    expect(a.vy+b.vy).toBeCloseTo(100);
    expect(b.vx).toBeGreaterThan(a.vx);
    expect(b.x-a.x).toBeCloseTo(2*RADIUS);
    expect(a.omega).not.toBe(0);
    expect(w.hits[0].kind).toBe("ball");
  });

  it("blocks the closed prize plate and accepts only a centre crossing when open",()=>{
    for(const open of [false,true]){
      const w=machine(),b=spawnBall(w,.9)!;
      setAttackerOpen(w,open);
      Object.assign(b,{x:587,y:772,vx:0,vy:625});
      const kinds:string[]=[];
      for(let i=0;i<40&&b.alive;i++){
        stepWorld(w,1/120);
        kinds.push(...w.captures.map(c=>c.kind));
      }
      expect(kinds.includes("attacker")).toBe(open);
    }
  });

  it.each([[.4,false,"heso"],[.9,true,"attacker"],[.9,false,"tulip"]] as const)(
    "clears continuous shots at %f power with fever=%s and reaches %s", (power,fever,goal)=>{
    const random=vi.spyOn(Math,"random").mockImplementation(mulberry32(71));
    try{
      const w=machine(fever);
      const captures=new Set<string>(),strikes=new Set<string>();
      let maxOverlap=0,paidOrLost=0;
      for(let frame=0;frame<32*32+720;frame++){
        if(frame<32*32&&frame%32===0)spawnBall(w,power);
        stepWorld(w,1/60);
        for(const b of w.balls){
          for(const a of w.balls)if(a!==b)maxOverlap=Math.max(maxOverlap,b.r+a.r-Math.hypot(a.x-b.x,a.y-b.y));
          for(const f of w.sakura!.fixtures){
            if(!enabled(f,w))continue;
            const dx=b.x-f.x,dy=b.y-f.y,u=Math.min(1,Math.max(0,(dx*f.dx+dy*f.dy)*f.inv));
            maxOverlap=Math.max(maxOverlap,b.r+f.r-Math.hypot(dx-u*f.dx,dy-u*f.dy));
          }
        }
        for(const c of w.captures){
          captures.add(c.kind);
          if(c.kind==="thru")setTulipOpen(w,true);
          else paidOrLost++;
        }
        for(const h of w.hits)strikes.add(h.kind);
      }
      expect(maxOverlap).toBeLessThan(.05);
      expect(w.balls).toHaveLength(0);
      expect(paidOrLost).toBe(w.nextId-1);
      expect(captures.has(goal)).toBe(true);
      if(power>.8)expect(captures.has("thru")).toBe(true);
      for(const kind of ["windmill","pin","wall","ball"])expect(strikes.has(kind)).toBe(true);
    }finally{random.mockRestore();}
  },15000);
});
