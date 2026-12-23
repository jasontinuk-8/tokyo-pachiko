import { describe, expect, it, vi } from "vitest";
import { mulberry32 } from "../src/game/rng";
import { RENT_BALLS, TRAY_RENDER_CAP, TRAY_BALL_R } from "../src/game/constants";
import { DEPTH, FLOOR, LOWER, MOUTH, UPPER, TrayWorld } from "../src/game/tray";

function settle(tray: TrayWorld, seconds: number): void {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) tray.step(dt);
}

describe("physical ball tray", () => {
  it("pours rented balls so they fall and pile in the tray", () => {
    const tray = new TrayWorld();
    tray.pour(RENT_BALLS);
    expect(tray.pendingPour).toBe(RENT_BALLS);
    settle(tray, 0.4);
    expect(tray.balls.length).toBeGreaterThan(10);
    const falling = tray.balls.some((b) => b.y < 40 && b.vy > 0);
    expect(falling || tray.balls.some((b) => b.y > 50)).toBe(true);
    settle(tray, 2.2);
    expect(tray.balls.length).toBeGreaterThan(40);
    expect(tray.pileHeight()).toBeGreaterThan(18);
    expect(tray.balls.every((b) => b.y > 24 && b.y < 130)).toBe(true);
  });

  it("lets balls collide and stay inside the tray walls", () => {
    const tray = new TrayWorld();
    tray.pour(40);
    settle(tray, 2.4);
    expect(tray.balls.length).toBe(40);
    for (const ball of tray.balls) {
      expect(ball.x).toBeGreaterThan(8);
      expect(ball.x).toBeLessThan(392);
      expect(ball.y).toBeGreaterThan(24);
      expect(ball.y).toBeLessThan(126);
    }
  });

  it("caps rendered tray balls and counts overflow as 持ち玉", () => {
    const tray = new TrayWorld();
    tray.pour(TRAY_RENDER_CAP + 40);
    settle(tray, 6);
    expect(tray.balls.length).toBeLessThanOrEqual(TRAY_RENDER_CAP);
    expect(tray.overflow).toBeGreaterThan(0);
  });

  it("consumes a tray ball when a shot is launched", () => {
    const tray = new TrayWorld();
    tray.pour(8);
    settle(tray, 1.6);
    const before = tray.balls.length;
    expect(tray.consume()).toBe(true);
    expect(tray.balls.length).toBe(before - 1);
  });
});

describe("dual tray conservation and cadence", () => {
  it("accounts for balls even if launched before the first physical drop", () => {
    const tray = new TrayWorld();
    tray.pour(125);
    for (let i=0;i<12;i++) expect(tray.consume()).toBe(true);
    expect(tray.total).toBe(113);
    settle(tray,3);
    expect(tray.total).toBe(113);
  });
  it("physically fills the lower tray and conserves excess stock", () => {
    const tray = new TrayWorld();
    tray.pour(500);settle(tray,9);
    expect(tray.lowerBalls.length).toBeGreaterThan(40);
    expect(tray.total).toBe(500);
    expect(tray.balls.length + tray.lowerBalls.length).toBeLessThan(220);
    expect(tray.lowerBalls.every(b=>Number.isFinite(b.x) && b.y>24 && b.y<126)).toBe(true);
    for (let i=0;i<300;i++) { expect(tray.consume()).toBe(true);tray.step(1/60); }
    expect(tray.total).toBe(200);
  });
  it("pours at approximately the same cadence at 30 and 120 fps", () => {
    const a=new TrayWorld(),b=new TrayWorld();a.pour(125);b.pour(125);
    for(let i=0;i<15;i++)a.step(1/30);
    for(let i=0;i<60;i++)b.step(1/120);
    expect(Math.abs(a.pendingPour-b.pendingPour)).toBeLessThanOrEqual(1);
    expect(a.total).toBe(b.total);
  });
});

describe("three-dimensional payout chambers", () => {
  it("turns a sliding sphere into a rolling one before sleeping",()=>{
    const tray=new TrayWorld();
    tray.pour(1);tray.step(.04);
    const b=tray.balls[0];
    Object.assign(b,{x:100,y:FLOOR-b.r,z:DEPTH/2,vx:100,vy:0,vz:0,wx:0,wy:0,wz:0});
    tray.step(.1);
    expect(b.vx).toBeGreaterThan(25);
    expect(b.vx).toBeLessThan(100);
    expect(b.wz*b.r).toBeCloseTo(b.vx,1);
    const before=b.x;
    settle(tray,.25);
    expect(b.x).toBeGreaterThan(before+2);
    settle(tray,3);
    expect(b.vx).toBe(0);
    expect(b.wz).toBe(0);
  });
  it("keeps the same apparent size in stacked and wide trays without changing stock",()=>{
    const tray=new TrayWorld();
    tray.fitDrawer(true);tray.pour(125);settle(tray,4);
    expect(tray.lowerBalls.length).toBeGreaterThan(0);
    for(const b of [...tray.balls,...tray.lowerBalls])expect(b.r/227.5).toBeCloseTo(TRAY_BALL_R/400,7);
    tray.fitDrawer(false);settle(tray,2);
    expect(tray.total).toBe(125);
    for(const b of [...tray.balls,...tray.lowerBalls]){
      expect(b.r).toBe(TRAY_BALL_R);
      expect(b.y).toBeLessThanOrEqual(FLOOR-b.r);
      expect(b.z).toBeGreaterThanOrEqual(b.r);
    }
  });
  it("leaves the upper pile completely still during a new lower-tray pour", () => {
    const random=vi.spyOn(Math,"random").mockImplementation(mulberry32(71));
    try {
      const tray=new TrayWorld();
      tray.pour(UPPER.capacity);
      settle(tray,12);
      const frozen=tray.balls.map(b=>({...b}));
      expect(frozen.length).toBe(UPPER.capacity);
      expect(frozen.every(b=>b.settled && !b.vx && !b.vy && !b.vz)).toBe(true);
      tray.pour(20);
      settle(tray,.42);
      expect(tray.lowerBalls.some(b=>b.vy>50)).toBe(true);
      expect(tray.balls).toEqual(frozen);
      tray.consume();
      settle(tray,.2);
      expect(tray.balls).not.toEqual(frozen);
      expect(tray.total).toBe(UPPER.capacity+19);
    } finally { random.mockRestore(); }
  });

  it("accelerates under gravity, rebounds on the floor and sleeps until disturbed", () => {
    const tray=new TrayWorld();
    tray.pour(1);
    tray.step(1/30);
    const first=tray.balls[0]!;
    const startSpeed=first.vy;
    expect(first.y).toBeGreaterThanOrEqual(MOUTH);
    expect(first.y).toBeLessThan(MOUTH+2);
    tray.step(.1);
    expect(first.vy).toBeGreaterThan(startSpeed+90);
    let bounce=false;
    for(let i=0;i<75;i++) {
      tray.step(1/180);
      if(first.vy<0&&tray.hits.some(h=>h.speed>150))bounce=true;
    }
    expect(bounce).toBe(true);
    settle(tray,3);
    const revision=tray.revision;
    settle(tray,1);
    expect(tray.revision).toBe(revision);
    expect(first.y+first.r).toBeCloseTo(FLOOR);
    tray.pour(2);tray.step(.1);
    expect(tray.revision).toBeGreaterThan(revision);
    expect(tray.total).toBe(3);
  });

  it("permits XY overlap only at distinct depths, and exchanges Z momentum on contact", () => {
    const tray=new TrayWorld();tray.pour(2);tray.step(.1);
    const [a,b]=tray.balls;
    for (const ball of [a,b]) Object.assign(ball,{x:90,y:50,vx:0,vy:0,vz:0});
    a.z=a.r;b.z=DEPTH-b.r;
    tray.step(1/180);
    expect(a.z).toBe(a.r);
    expect(a.x).toBe(b.x);
    a.vz=150;b.vz=-150;
    tray.step(1/60);
    expect(a.vz).toBeLessThan(0);
    expect(b.vz).toBeGreaterThan(0);
    expect(b.z-a.z).toBeGreaterThan(2*a.r-.1);
    expect(tray.hits.length).toBeGreaterThan(0);
  });

  it("keeps the live pool bounded but shows subsequent payouts even when both bins are full", () => {
    const tray=new TrayWorld(), n=UPPER.capacity+LOWER.capacity;
    tray.pour(n);settle(tray,7);
    expect(tray.balls.length).toBe(UPPER.capacity);
    expect(tray.lowerBalls.length).toBe(LOWER.capacity);
    tray.pour(15);tray.step(.1);
    expect(tray.lowerBalls.some(b=>b.y<MOUTH+18&&b.vy>0)).toBe(true);
    settle(tray,1.5);
    expect(tray.total).toBe(n+15);
    expect(tray.nextId).toBe(n+16);
    for(const [bin,balls] of [[UPPER,tray.balls],[LOWER,tray.lowerBalls]] as const){
      expect(balls.length).toBe(bin.capacity);
      expect(balls.every(b=>b.x-b.r>=bin.left-1e-6&&b.x+b.r<=bin.right+1e-6&&
        b.z>=b.r&&b.z+b.r<=DEPTH+1e-6&&b.y>=MOUTH&&b.y+b.r<=FLOOR+1e-6)).toBe(true);
    }
    for(let count=n+15;count>0;count--) {
      expect(tray.consume()).toBe(true);
      tray.step(1/60);
      expect(tray.total).toBe(count-1);
    }
    expect(tray.consume()).toBe(false);
  });
});
