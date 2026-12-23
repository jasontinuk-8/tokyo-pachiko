import { TRAY_BALL_R, TRAY_GRAVITY, TRAY_H, TRAY_RENDER_CAP, TRAY_W } from "./constants";
import type { HitEvent, TrayBall } from "./types";

const UPPER_CAP = Math.min(112, TRAY_RENDER_CAP);
const LOWER_CAP = 96;
const STEP = 1 / 240;
const CELL = TRAY_BALL_R * 2.05;
const COLS = Math.ceil(TRAY_W / CELL) + 2;
const ROWS = Math.ceil(TRAY_H / CELL) + 2;

export class TrayWorld {
  balls: TrayBall[] = [];
  lowerBalls: TrayBall[] = [];
  pendingPour = 0;
  lowerPending = 0;
  private stored = 0;
  private accumulator = 0;
  private pourClock = 0;
  private lowerClock = 0;
  nextId = 1;
  hits: HitEvent[] = [];
  spoutX = 200;
  spoutY = 30;
  time = 0;

  get overflow(): number { return this.lowerBalls.length + this.lowerPending + this.stored; }
  get total(): number { return this.balls.length + this.pendingPour + this.overflow; }
  snapshotCount(): number { return this.balls.length; }
  pour(count: number): void { this.pendingPour += Math.max(0, Math.floor(count)); }

  consume(): boolean {
    if (this.total === 0) return false;
    if (this.balls.length) {
      let best = 0;
      for (let i = 1; i < this.balls.length; i++) {
        if (this.balls[i]!.x + this.balls[i]!.y * 2 > this.balls[best]!.x + this.balls[best]!.y * 2) best = i;
      }
      this.balls.splice(best, 1);
      if (this.pendingPour === 0 && this.overflow > 0) {
        this.takeLower();
        this.pendingPour++;
      }
    } else if (this.pendingPour > 0) this.pendingPour--;
    else this.takeLower();
    return true;
  }

  private takeLower(): void {
    if (this.lowerBalls.length) this.lowerBalls.pop();
    else if (this.lowerPending) this.lowerPending--;
    else if (this.stored) this.stored--;
    if (this.stored && this.lowerBalls.length + this.lowerPending < LOWER_CAP) {
      this.stored--; this.lowerPending++;
    }
  }

  reset(): void {
    this.balls = []; this.lowerBalls = [];
    this.pendingPour = this.lowerPending = this.stored = 0;
    this.accumulator = this.pourClock = this.lowerClock = 0;
    this.hits = []; this.time = 0;
  }

  step(dt: number): void {
    this.hits = [];
    const elapsed = Math.min(Math.max(dt, 0), 0.1);
    this.time += elapsed;
    this.accumulator += elapsed;
    while (this.accumulator + 1e-9 >= STEP) {
      this.accumulator -= STEP;
      this.releasePour(STEP);
      this.simulate(this.balls, STEP);
      this.simulate(this.lowerBalls, STEP);
    }
  }

  private releasePour(dt: number): void {
    // Feed cadence is time-based, not dependent on the display refresh rate.
    this.pourClock = this.pendingPour ? this.pourClock + dt : 0;
    while (this.pendingPour && this.pourClock >= 1 / 110) {
      this.pourClock -= 1 / 110;
      this.pendingPour--;
      if (this.balls.length < UPPER_CAP) this.balls.push(this.makeBall(this.spoutX));
      else this.lowerPending++;
    }
    this.lowerClock = this.lowerPending ? this.lowerClock + dt : 0;
    while (this.lowerPending && this.lowerClock >= 1 / 85) {
      this.lowerClock -= 1 / 85;
      this.lowerPending--;
      if (this.lowerBalls.length < LOWER_CAP) this.lowerBalls.push(this.makeBall(90));
      else this.stored++;
    }
  }

  private makeBall(x: number): TrayBall {
    return {
      id: this.nextId++, x: x + (Math.random() - 0.5) * 28,
      y: this.spoutY + Math.random() * 5,
      vx: (Math.random() - 0.5) * 230,
      vy: 80 + Math.random() * 70, r: TRAY_BALL_R,
      spin: Math.random() * Math.PI * 2, settled: false,
    };
  }

  private simulate(balls: TrayBall[], dt: number): void {
    if (!balls.length) return;
    for (const b of balls) {
      b.vy += TRAY_GRAVITY * dt;
      b.vx *= Math.exp(-1.5 * dt);
      b.vy *= Math.exp(-0.5 * dt);
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.spin += b.vx * dt / b.r;
      this.contain(b);
    }
    // Uniform spatial buckets: only nearby balls can touch.
    const grid: (TrayBall[] | undefined)[] = Array(COLS * ROWS);
    for (const b of balls) {
      const cx = Math.floor(b.x / CELL) + 1, cy = Math.floor(b.y / CELL) + 1;
      for (let y = cy - 1; y <= cy + 1; y++) {
        for (let x = cx - 1; x <= cx + 1; x++) {
          const bucket = grid[y * COLS + x];
          if (bucket) for (const a of bucket) this.collide(a, b);
        }
      }
      (grid[cy * COLS + cx] ??= []).push(b);
    }
    for (const b of balls) {
      this.contain(b);
      b.settled = Math.abs(b.vx) < 18 && Math.abs(b.vy) < 18 && b.y > 45;
    }
  }

  private contain(b: TrayBall): void {
    const floor = TRAY_H - 10;
    const curve = Math.max(0, b.y - 70) * 0.18;
    const left = 16 + curve, right = TRAY_W - 16 - curve;
    if (b.y + b.r > floor) {
      b.y = floor - b.r;
      if (b.vy > 0) {
        if (b.vy > 85) this.hit(b.x, b.y, b.vy);
        b.vy = b.vy > 45 ? -b.vy * 0.34 : 0;
      }
      b.vx *= 0.91;
    }
    if (b.x - b.r < left) { b.x = left + b.r; b.vx = Math.abs(b.vx) * 0.36; }
    if (b.x + b.r > right) { b.x = right - b.r; b.vx = -Math.abs(b.vx) * 0.36; }
    if (b.y - b.r < 27) { b.y = 27 + b.r; if (b.vy < 0) b.vy *= -0.18; }
  }

  private collide(a: TrayBall, b: TrayBall): void {
    const dx = b.x - a.x, dy = b.y - a.y;
    const limit = a.r + b.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= limit * limit) return;
    const d = Math.sqrt(d2);
    const nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0;
    const correction = Math.max(0, limit - d - 0.04) * 0.51;
    a.x -= nx * correction; a.y -= ny * correction;
    b.x += nx * correction; b.y += ny * correction;
    const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return;
    const restitution = -vn > 75 ? 0.42 : -vn > 25 ? 0.12 : 0;
    const impulse = -(1 + restitution) * vn * 0.5;
    const tx = -ny, ty = nx;
    const friction = Math.max(-impulse * 0.22, Math.min(impulse * 0.22, -(rvx * tx + rvy * ty) * 0.5));
    a.vx -= impulse * nx + friction * tx; a.vy -= impulse * ny + friction * ty;
    b.vx += impulse * nx + friction * tx; b.vy += impulse * ny + friction * ty;
    if (-vn > 75) this.hit((a.x + b.x) / 2, (a.y + b.y) / 2, -vn);
  }

  private hit(x: number, y: number, speed: number): void {
    if (this.hits.length < 24) this.hits.push({ kind: "tray", x, y, speed });
  }

  pileHeight(): number { return this.balls.length ? TRAY_H - Math.min(...this.balls.map(b => b.y)) : 0; }
  settledCount(): number { return this.balls.filter(b => b.settled).length; }
}

export function trayFillRatio(world: TrayWorld): number { return world.balls.length / UPPER_CAP; }
