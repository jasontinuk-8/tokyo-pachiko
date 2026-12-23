import { describe, expect, it } from "vitest";
import { RENT_BALLS, TRAY_RENDER_CAP } from "../src/game/constants";
import { TrayWorld } from "../src/game/tray";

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
