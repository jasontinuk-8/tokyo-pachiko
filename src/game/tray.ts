import { TRAY_BALL_R as R, TRAY_GRAVITY, TRAY_H, TRAY_RENDER_CAP, TRAY_W } from "./constants";
import type { HitEvent, TrayBall } from "./types";

// The camera faces the glass at z = 0. All dimensions include the radius of
// the ball. The renderer uses these very same dimensions for the two shells.
export const DEPTH = 29.5, FLOOR = 115, MOUTH = 25;
export const UPPER = { left: 10, right: 220, outlet: 115, capacity: TRAY_RENDER_CAP };
export const LOWER = { left: 235, right: 390, outlet: 312.5, capacity: 70 };
export type Basin = typeof UPPER;
const STEP = 1 / 180, INTERVAL = 1 / 36;
const CELL = R * 2.1, COLS = Math.ceil(TRAY_W / CELL) + 2;
const ROWS = Math.ceil(TRAY_H / CELL) + 2;
const SLOTS = [0, 5, 1, 3, 2, 4];
const DRAG = Math.exp(-.36 * STEP);

export class TrayWorld {
  balls: TrayBall[] = [];
  lowerBalls: TrayBall[] = [];
  pendingPour = 0;
  lowerPending = 0;
  private stored = 0;
  private accumulator = 0;
  private pourClock = 0;
  private lowerClock = 0;
  // A stream into one pane must never wake the pile in the other.
  private upperRest = 0;
  private lowerRest = 0;
  private readonly head = new Int16Array(COLS * ROWS);
  private readonly next = new Int16Array(Math.max(UPPER.capacity, LOWER.capacity));
  private readonly checkpoints = new Float32Array((UPPER.capacity + LOWER.capacity) * 3);
  private sample = 0;
  nextId = 1;
  hits: HitEvent[] = [];
  time = 0;
  revision = 0;

  get overflow(): number { return this.lowerBalls.length + this.lowerPending + this.stored; }
  get total(): number { return this.balls.length + this.pendingPour + this.overflow; }
  snapshotCount(): number { return this.balls.length; }

  pour(count: number): void {
    if (!Number.isFinite(count) || count < 1) return;
    this.pendingPour += Math.floor(count);
    this.revision++;
  }

  // The feed draws from the bottom corner first. Taking a supporting ball
  // wakes the column above it so that the stack slides down under gravity.
  private drawFrom(balls: TrayBall[]): void {
    let best = 0, score = -Infinity;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i]!;
      const value = b.y * 3.5 + b.x * .42 + b.z * .6;
      if (value > score) { best = i; score = value; }
    }
    balls.splice(best, 1);
    if (balls === this.balls) this.upperRest = 0;
    else this.lowerRest = 0;
  }

  consume(): boolean {
    if (!this.total) return false;
    this.revision++;
    if (this.balls.length) {
      this.drawFrom(this.balls);
      if (!this.pendingPour && this.overflow) {
        this.takeLower();
        this.pendingPour++;
      }
    } else if (this.pendingPour) this.pendingPour--;
    else this.takeLower();
    return true;
  }

  private takeLower(): void {
    if (this.stored) this.stored--;
    else if (this.lowerBalls.length) this.drawFrom(this.lowerBalls);
    else if (this.lowerPending) this.lowerPending--;
  }

  reset(): void {
    this.balls = []; this.lowerBalls = [];
    this.pendingPour = this.lowerPending = this.stored = 0;
    this.accumulator = this.pourClock = this.lowerClock = this.upperRest = this.lowerRest = 0;
    this.sample = 0; this.hits = []; this.time = 0; this.revision++;
  }

  step(dt: number): void {
    this.hits.length = 0;
    const elapsed = Math.min(Math.max(dt, 0), 0.1);
    this.time += elapsed;
    if (!this.total || (this.upperRest >= 3 && this.lowerRest >= 3 && !this.pendingPour && !this.lowerPending)) return;
    this.accumulator += elapsed;
    while (this.accumulator + 1e-9 >= STEP) {
      this.accumulator -= STEP;
      this.releasePour();
      if (this.upperRest < 3) this.simulate(this.balls, UPPER);
      if (this.lowerRest < 3) this.simulate(this.lowerBalls, LOWER);
      this.revision++;
      if (++this.sample < 18) continue;
      this.sample = 0;
      this.upperRest = this.resting(this.balls, 0, this.upperRest);
      this.lowerRest = this.resting(this.lowerBalls, UPPER.capacity*3, this.lowerRest);
      if (this.upperRest >= 3 && this.lowerRest >= 3 && !this.pendingPour && !this.lowerPending) {
        this.accumulator = 0;
        break;
      }
    }
  }

  private releasePour(): void {
    this.pourClock = this.pendingPour ? this.pourClock + STEP : 0;
    if (this.pourClock + 1e-9 >= INTERVAL) {
      if (this.balls.length === UPPER.capacity) this.lowerPending++;
      else if (!this.dispense(this.balls, UPPER)) return;
      this.pendingPour--;
      this.pourClock = 0;
    }
    this.lowerClock = this.lowerPending ? this.lowerClock + STEP : 0;
    if (this.lowerClock + 1e-9 >= INTERVAL && this.dispense(this.lowerBalls, LOWER)) {
      this.lowerPending--;
      this.lowerClock = 0;
    }
  }

  // Alternate between the six lanes inside each steel chute. A blocked lane
  // cannot eject another ball into the volume occupied by a preceding ball.
  private dispense(balls: TrayBall[], bin: Basin): boolean {
    for (let i = 0; i < SLOTS.length; i++) {
      const slot = SLOTS[(this.nextId + i) % SLOTS.length]!;
      const x = bin.outlet + (slot % 3 - 1) * 14;
      const z = slot < 3 ? 7.5 : DEPTH - 7.5;
      if (balls.some(b => (b.x-x)**2 + (b.y-MOUTH)**2 + (b.z-z)**2 < 4*R*R)) continue;
      if (balls.length === bin.capacity) {
        // The hidden return magazine takes a ball at the bottom, leaving
        // room for every successive payout to fall visibly through the glass.
        this.drawFrom(balls);
        this.stored++;
      }
      if (bin === UPPER) this.upperRest = 0;
      else this.lowerRest = 0;
      balls.push({
        id: this.nextId++, x, y: MOUTH, z, r: R,
        vx: (Math.random() - .5) * 225, vy: 48 + Math.random() * 52,
        vz: (Math.random() - .5) * 135, spin: Math.random() * Math.PI * 2, settled: false,
      });
      return true;
    }
    return false;
  }

  private simulate(balls: TrayBall[], bin: Basin): void {
    if (!balls.length) return;
    for (const b of balls) {
      b.vx *= DRAG; b.vz *= DRAG; b.vy = (b.vy + TRAY_GRAVITY * STEP) * DRAG;
      b.x += b.vx * STEP; b.y += b.vy * STEP; b.z += b.vz * STEP;
      b.spin += (b.vx + b.vz * .4) * STEP / b.r;
      this.contain(b, bin);
    }
    // Shallow bins need only an XY broad phase. Narrow phase and impulses
    // operate on actual 3D spheres, including the front and back panes.
    for (let pass = 0; pass < 2; pass++) {
      this.head.fill(-1);
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i]!;
        const k = (Math.floor(b.y / CELL) + 1) * COLS + Math.floor(b.x / CELL) + 1;
        for (let y = k - COLS; y <= k + COLS; y += COLS) {
          for (let x = y - 1; x <= y + 1; x++) {
            for (let j = this.head[x]!; j >= 0; j = this.next[j]!) this.collide(balls[j]!, b);
          }
        }
        this.next[i] = this.head[k]!;
        this.head[k] = i;
      }
      for (const b of balls) this.contain(b, bin);
    }
  }

  // Sample 100 ms of net motion. Contact pressure in the bottom layer can
  // generate small impulses between solver iterations in a stationary pile.
  private resting(balls: TrayBall[], n:number, rest:number): number {
    if (!balls.length || rest >= 3) return 3;
    let quiet = true;
    for (const b of balls) {
      const dx = b.x-this.checkpoints[n], dy = b.y-this.checkpoints[n+1], dz = b.z-this.checkpoints[n+2];
      this.checkpoints[n++] = b.x;
      this.checkpoints[n++] = b.y;
      this.checkpoints[n++] = b.z;
      b.settled = b.y > MOUTH + 12 && dx*dx+dy*dy+dz*dz < .36;
      if (!b.settled) quiet = false;
    }
    const consecutive = quiet ? rest + 1 : 0;
    if (consecutive === 3) for (const b of balls) b.vx = b.vy = b.vz = 0;
    return consecutive;
  }

  private contain(b: TrayBall, bin: Basin): void {
    if (b.y + R > FLOOR) {
      b.y = FLOOR - R;
      if (b.vy > 80) this.hit(b.x, b.y, b.vy);
      if (b.vy > 0) b.vy = b.vy > 50 ? -b.vy * .45 : 0;
      const grip = b.vx*b.vx+b.vz*b.vz < 32*32 ? .78 : .93;
      b.vx *= grip; b.vz *= grip;
    }
    if (b.y < MOUTH) { b.y = MOUTH; b.vy = Math.abs(b.vy) * .25; }
    if (b.z < R) { b.z = R; b.vz = Math.abs(b.vz) * .54; }
    if (b.z > DEPTH - R) { b.z = DEPTH - R; b.vz = -Math.abs(b.vz) * .54; }
    if (b.x < bin.left + R || b.x > bin.right - R) {
      if (Math.abs(b.vx) > 75) this.hit(b.x, b.y, Math.abs(b.vx));
      const left = b.x < bin.left + R;
      b.x = left ? bin.left + R : bin.right - R;
      b.vx = Math.abs(b.vx) * (left ? .5 : -.5);
    }
  }

  private collide(a: TrayBall, b: TrayBall): void {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const d2 = dx*dx + dy*dy + dz*dz;
    if (d2 >= 4*R*R) return;
    const d = Math.sqrt(d2);
    const nx = d ? dx/d : 1, ny = d ? dy/d : 0, nz = d ? dz/d : 0;
    const correction = Math.max(0, 2*R - d - .014) * .5;
    a.x -= nx * correction; a.y -= ny * correction; a.z -= nz * correction;
    b.x += nx * correction; b.y += ny * correction; b.z += nz * correction;
    const vx = b.vx - a.vx, vy = b.vy - a.vy, vz = b.vz - a.vz;
    const vn = vx*nx + vy*ny + vz*nz;
    if (vn >= 0) return;
    const bounce = vn < -80 ? .53 : vn < -46 ? .14 : 0;
    const impulse = -(1 + bounce) * vn * .5;
    const tx = vx - vn*nx, ty = vy - vn*ny, tz = vz - vn*nz;
    const friction = Math.min(.45, impulse*.21 / Math.sqrt(tx*tx + ty*ty + tz*tz + .001));
    const ix = impulse*nx - friction*tx, iy = impulse*ny - friction*ty, iz = impulse*nz - friction*tz;
    a.vx -= ix; a.vy -= iy; a.vz -= iz;
    b.vx += ix; b.vy += iy; b.vz += iz;
    // Damp only supported, light contacts. Falling spheres and the first
    // steel-on-steel rebound retain their original lateral energy.
    if (vn > -36 && Math.abs(ny) > .42) {
      const top = ny > 0 ? a : b;
      if (top.vx*top.vx + top.vy*top.vy + top.vz*top.vz < 30*30) {
        top.vx *= .92; top.vy *= .84; top.vz *= .92;
      }
    }
    if (-vn > 80) this.hit((a.x + b.x)/2, (a.y + b.y)/2, -vn);
  }

  private hit(x: number, y: number, speed: number): void {
    if (this.hits.length < 24) this.hits.push({ kind: "tray", x, y, speed });
  }
  pileHeight(): number { return this.balls.length ? TRAY_H - Math.min(...this.balls.map(b => b.y)) : 0; }
  settledCount(): number { return this.balls.filter(b => b.settled).length; }
}

export function trayFillRatio(world: TrayWorld): number { return world.balls.length / UPPER.capacity; }
