import {launchSakura, stepSakura, muzzle, RADIUS, type Sakura} from "./sakura";
import {
  BALL_R,
  FIRE_INTERVAL,
  GRAVITY,
  LAUNCH,
  LEFT_SHOOT_POWER,
  MAX_BALLS_ON_FIELD,
  PLAY_H,
  PLAY_W,
  RIGHT_POWER_MIN,
  RIGHT_SHOOT_POWER,
  THRU,
} from "./constants";
import {
  ballInLaunchChannel,
  buildPins,
  buildPockets,
  buildWalls,
  buildWindmills,
} from "./playfield";
import type {
  Ball,
  CaptureEvent,
  HitEvent,
  Pin,
  Pocket,
  Wall,
  Windmill,
} from "./types";

export interface PhysicsWorld {
  sakura?: Sakura;
  balls: Ball[];
  pins: Pin[];
  walls: Wall[];
  pockets: Pocket[];
  windmills: Windmill[];
  attackerOpen: boolean;
  tulipOpen: boolean;
  nextId: number;
  time: number;
  fireCooldown: number;
  captures: CaptureEvent[];
  hits: HitEvent[];
  lastLaunchLane: "left" | "right" | "none";
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function createWorld(attackerOpen = false, tulipOpen = false): PhysicsWorld {
  return {
    balls: [],
    pins: buildPins(),
    walls: buildWalls(attackerOpen, tulipOpen),
    pockets: buildPockets(attackerOpen, tulipOpen),
    windmills: buildWindmills(),
    attackerOpen,
    tulipOpen,
    nextId: 1,
    time: 0,
    fireCooldown: 0,
    captures: [],
    hits: [],
    lastLaunchLane: "none",
  };
}

function rebuildGates(world: PhysicsWorld): void {
  if(world.sakura)return;
  world.walls = buildWalls(world.attackerOpen, world.tulipOpen);
  world.pockets = buildPockets(world.attackerOpen, world.tulipOpen);
}

export function setAttackerOpen(world: PhysicsWorld, open: boolean): void {
  if (world.attackerOpen === open) return;
  world.attackerOpen = open;
  rebuildGates(world);
}

export function setTulipOpen(world: PhysicsWorld, open: boolean): void {
  if (world.tulipOpen === open) return;
  world.tulipOpen = open;
  rebuildGates(world);
}

export function launchSpeed(power: number): number {
  const p = clamp(power, 0, 1);
  return 1760 + p * 720;
}

export function classifyPower(power: number): "left" | "right" {
  return power >= RIGHT_POWER_MIN ? "right" : "left";
}

export function spawnBall(world: PhysicsWorld, power: number): Ball | null {
  if (world.balls.length >= MAX_BALLS_ON_FIELD) return null;
  if (world.fireCooldown > 0) return null;
  if(world.sakura && world.balls.some(b=>(b.x-muzzle.x)**2+(b.y-muzzle.y)**2<(RADIUS*2)**2))return null;
  const p = clamp(power, 0.08, 1);
  const speed = launchSpeed(p);
  const ball: Ball = {
    id: world.nextId++,
    x: LAUNCH.x,
    y: LAUNCH.y,
    vx: 8 + p * 6 + (Math.random() - 0.5) * 10,
    vy: -speed * (0.985 + Math.random() * 0.03),
    r: BALL_R,
    spin: 0,
    omega: 0,
    alive: true,
    launched: true,
    stuckTime: 0,
    age: 0,
    enteredLeft: false,
    enteredRight: false,
    leftLaunch: false,
    skyRouted: false,
    power: p,
    stuckX: LAUNCH.x,
    stuckY: LAUNCH.y,
    passedThru: false,
  };
  if(world.sakura)launchSakura(ball);
  world.balls.push(ball);
  world.fireCooldown = FIRE_INTERVAL;
  world.lastLaunchLane = classifyPower(p);
  return ball;
}

function closestPointOnSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { x: number; y: number; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

function collideCircle(
  ball: Ball,
  cx: number,
  cy: number,
  cr: number,
  restitution: number,
  friction: number,
): number {
  let dx = ball.x - cx;
  let dy = ball.y - cy;
  const minDist = ball.r + cr;
  const d2 = dx*dx + dy*dy;
  if (d2 >= minDist*minDist) return 0;
  let dist = Math.sqrt(d2);
  if (dist < 1e-6) {
    dx = 0.01;
    dy = -0.01;
    dist = Math.hypot(dx, dy);
  }
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;
  ball.x += nx * overlap;
  ball.y += ny * overlap;
  const vn = ball.vx * nx + ball.vy * ny;
  let impact = 0;
  if (vn < 0) {
    impact = -vn;
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    const tx = -ny;
    const ty = nx;
    const vt = ball.vx * tx + ball.vy * ty;
    ball.vx -= vt * friction * tx;
    ball.vy -= vt * friction * ty;
    ball.spin += vt * 0.08;
  }
  return impact;
}

function collideWall(ball: Ball, wall: Wall): number {
  const pad = ball.r + .7;
  if (ball.x < Math.min(wall.x1,wall.x2) - pad || ball.x > Math.max(wall.x1,wall.x2) + pad ||
      ball.y < Math.min(wall.y1,wall.y2) - pad || ball.y > Math.max(wall.y1,wall.y2) + pad) return 0;
  const closest = closestPointOnSegment(ball.x, ball.y, wall.x1, wall.y1, wall.x2, wall.y2);
  return collideCircle(ball, closest.x, closest.y, 0.7, wall.restitution, 0.08);
}

function collideWindmill(ball: Ball, mill: Windmill): number {
  let maxImpact = 0;
  for (let i = 0; i < 4; i++) {
    const a = mill.angle + (i * Math.PI) / 2;
    const x2 = mill.x + Math.cos(a) * mill.bladeLen;
    const y2 = mill.y + Math.sin(a) * mill.bladeLen;
    const closest = closestPointOnSegment(ball.x, ball.y, mill.x, mill.y, x2, y2);
    const impact = collideCircle(ball, closest.x, closest.y, mill.bladeR, 0.42, 0.12);
    if (impact > 0) {
      const rx = ball.x - mill.x;
      const ry = ball.y - mill.y;
      ball.vx += -mill.speed * ry * 0.55;
      ball.vy += mill.speed * rx * 0.55;
      mill.speed += (ball.vx * -ry + ball.vy * rx) * 0.0008;
      mill.speed = clamp(mill.speed, -6.5, 6.5);
      maxImpact = Math.max(maxImpact, impact);
    }
  }
  collideCircle(ball, mill.x, mill.y, 4.4, 0.4, 0.1);
  return maxImpact;
}

function collideBalls(a: Ball, b: Ball): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist < 1e-6) return 0;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (minDist - dist) * 0.5;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) return 0;
  const impulse = (-(1 + 0.5) * vn) / 2;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  return -vn;
}

function senseThru(world: PhysicsWorld, ball: Ball): void {
  if (ball.passedThru) return;
  const dx = ball.x - THRU.x;
  const dy = ball.y - THRU.y;
  if (dx * dx + dy * dy <= (THRU.r + ball.r) * (THRU.r + ball.r)) {
    ball.passedThru = true;
    world.captures.push({
      ballId: ball.id,
      pocketId: "thru",
      kind: "thru",
      payout: 0,
    });
  }
}

function captureBall(world: PhysicsWorld, ball: Ball): boolean {
  senseThru(world, ball);

  for (const pocket of world.pockets) {
    const dx = ball.x - pocket.x;
    const dy = ball.y - pocket.y;
    const reach = pocket.kind === "out" ? pocket.r + 6 : pocket.r;
    if (dx * dx + dy * dy <= reach * reach) {
      ball.alive = false;
      world.captures.push({
        ballId: ball.id,
        pocketId: pocket.id,
        kind: pocket.kind,
        payout: pocket.payout,
      });
      return true;
    }
  }

  if (world.attackerOpen) {
    const ax = 292;
    const ay = 548;
    if (ball.x > ax && ball.x < ax + 82 && ball.y > ay && ball.y < ay + 28) {
      ball.alive = false;
      world.captures.push({
        ballId: ball.id,
        pocketId: "attacker",
        kind: "attacker",
        payout: 15,
      });
      return true;
    }
  }

  if (ball.y > PLAY_H - 8 || ball.x < -10 || ball.x > PLAY_W + 10) {
    ball.alive = false;
    world.captures.push({
      ballId: ball.id,
      pocketId: "out",
      kind: "out",
      payout: 0,
    });
    return true;
  }
  return false;
}

function markLane(ball: Ball): void {
  if (!ball.leftLaunch && !ballInLaunchChannel(ball.x, ball.y) && ball.y < 90) {
    ball.leftLaunch = true;
  }
  if (ball.leftLaunch && ball.y > 96) {
    if (ball.x < 160) ball.enteredLeft = true;
    if (ball.x > 270) ball.enteredRight = true;
  }
}

function integrateBall(world: PhysicsWorld, ball: Ball, dt: number): void {
  // The enclosed centre feed runs down the side of the LCD and turns
  // inward under its sill. Keep the ball visible all the way to the exit.
  if (ball.guide) {
    const path = ball.guide;
    const t = Math.min(1, path.t += dt / .28), u = 1-t;
    const x = u*u*u*path.x + 3*u*u*t*103 + 3*u*t*t*111 + t*t*t*path.exit;
    const y = u*u*u*path.y + 3*u*u*t*257 + 3*u*t*t*279 + t*t*t*286;
    ball.spin += (x-ball.x + y-ball.y)*.1;
    ball.x = x; ball.y = y; ball.age += dt;
    if (t===1) { ball.guide=undefined; ball.vx=40; ball.vy=30; }
    return;
  }
  ball.vy += GRAVITY * dt;
  ball.vx *= 0.999;
  ball.vy *= 0.9995;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 2100) {
    ball.vx *= 2100 / speed;
    ball.vy *= 2100 / speed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += ball.vx * dt * 0.08;
  ball.age += dt;

  if (ballInLaunchChannel(ball.x, ball.y) && ball.vy < 0) {
    ball.x = clamp(ball.x, 16, LAUNCH.channelRight - ball.r - 0.4);
  }
  if (!ball.skyRouted && ball.y < 86 && ball.x > 46 && ball.x < 130 && ball.vy < 400) {
    ball.skyRouted = true;
    if (ball.power >= RIGHT_POWER_MIN) {
      ball.vx = 780;
      ball.vy = -20;
      ball.y = Math.min(ball.y, 36);
    } else {
      ball.x = 72 + Math.random() * 16;
      ball.vx = 18 + Math.random() * 36;
      ball.vy = 230 + Math.random() * 50;
    }
  }
  if (ball.power >= RIGHT_POWER_MIN && ball.skyRouted && ball.y < 64 && ball.x < 350) {
    ball.vx = Math.max(ball.vx, 560);
    if (ball.y > 42) ball.y = 42;
    if (ball.vy > 20) ball.vy = 20;
  }
  if (ball.power < RIGHT_POWER_MIN && ball.skyRouted && ball.x > 112 && ball.y < 100) {
    ball.vx = Math.min(ball.vx, 40);
    ball.vy = Math.max(ball.vy, 180);
  }

  if (
    ball.power < RIGHT_POWER_MIN &&
    ball.x > 98 &&
    ball.x < 114 &&
    ball.y > 194 &&
    ball.y < 210 &&
    ball.vy > 0
  ) {
    ball.guide = { x:ball.x, y:ball.y, exit:168 + (ball.id % 5) * 4, t:0 };
    return;
  }

  for (const wall of world.walls) {
    const impact = collideWall(ball, wall);
    if (impact > 40) {
      world.hits.push({ kind: "wall", x: ball.x, y: ball.y, speed: impact });
    }
  }
  for (const pin of world.pins) {
    const impact = collideCircle(ball, pin.x, pin.y, pin.r, 0.54, 0.06);
    if (impact > 28) {
      world.hits.push({ kind: "pin", x: pin.x, y: pin.y, speed: impact });
    }
  }
  for (const mill of world.windmills) {
    const impact = collideWindmill(ball, mill);
    if (impact > 24) {
      world.hits.push({ kind: "windmill", x: ball.x, y: ball.y, speed: impact });
    }
  }

  if (ball.x > 114 && ball.x < 286 && ball.y > 82 && ball.y < 266) {
    const left = ball.x - 114;
    const right = 286 - ball.x;
    const top = ball.y - 82;
    const bottom = 266 - ball.y;
    const m = Math.min(left, right, top, bottom);
    if (m === left) {
      ball.x = 114 - ball.r;
      ball.vx = -Math.abs(ball.vx) * 0.4;
    } else if (m === right) {
      ball.x = 286 + ball.r;
      ball.vx = Math.abs(ball.vx) * 0.4;
    } else if (m === top) {
      ball.y = 82 - ball.r;
      ball.vy = -Math.abs(ball.vy) * 0.35;
    } else {
      ball.y = 266 + ball.r;
      ball.vy = Math.abs(ball.vy) * 0.25;
    }
  }

  markLane(ball);
}

function unstick(ball: Ball, dt: number): void {
  const moved = Math.hypot(ball.x - ball.stuckX, ball.y - ball.stuckY);
  if (moved < 7 && ball.age > 0.25) {
    ball.stuckTime += dt;
  } else {
    ball.stuckTime = 0;
    ball.stuckX = ball.x;
    ball.stuckY = ball.y;
  }
  if (ball.stuckTime > 0.28) {
    const towardCenter = ball.x < 200 ? 1 : -1;
    ball.vx += towardCenter * 140 + ((ball.id % 5) - 2) * 16;
    ball.vy += 220;
    ball.y += 1.5;
  }
  if (ball.stuckTime > 0.8 || ball.age > 8.5) {
    ball.alive = false;
  }
}

export function stepWorld(world: PhysicsWorld, dt: number): void {
  world.captures = [];
  world.hits = [];
  world.time += dt;
  world.fireCooldown = Math.max(0, world.fireCooldown - dt);
  if(world.sakura)return stepSakura(world,dt);

  for (const mill of world.windmills) {
    mill.angle += mill.speed * dt;
    mill.speed *= 0.999;
    const cruise = mill.x < 200 ? 2.3 : -2.2;
    mill.speed += (cruise - mill.speed) * 0.4 * dt;
  }

  const maxSpeed = world.balls.reduce((m, b) => Math.max(m, Math.hypot(b.vx, b.vy)), 0);
  const substeps = Math.max(6, Math.min(14, Math.ceil((maxSpeed * dt) / (BALL_R * 0.4))));
  const h = dt / substeps;

  for (let s = 0; s < substeps; s++) {
    for (const ball of world.balls) {
      if (!ball.alive) continue;
      integrateBall(world, ball, h);
    }
    for (let i = 0; i < world.balls.length; i++) {
      const a = world.balls[i]!;
      if (!a.alive || a.guide) continue;
      for (let j = i + 1; j < world.balls.length; j++) {
        const b = world.balls[j]!;
        if (!b.alive || b.guide) continue;
        const impact = collideBalls(a, b);
        if (impact > 50) {
          world.hits.push({ kind: "ball", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, speed: impact });
        }
      }
    }
    for (const ball of world.balls) {
      if (!ball.alive) continue;
      captureBall(world, ball);
    }
  }

  for (const ball of world.balls) {
    if (!ball.alive) continue;
    unstick(ball, dt);
    if (!ball.alive) {
      world.captures.push({
        ballId: ball.id,
        pocketId: "out",
        kind: "out",
        payout: 0,
      });
    }
  }

  world.balls = world.balls.filter((b) => b.alive);
}

export function simulateUntilEmpty(world: PhysicsWorld, maxSeconds = 20, dt = 1 / 120): number {
  let t = 0;
  while (world.balls.length > 0 && t < maxSeconds) {
    stepWorld(world, dt);
    t += dt;
  }
  return t;
}

export function recommendedPowers(): { left: number; right: number } {
  return { left: LEFT_SHOOT_POWER, right: RIGHT_SHOOT_POWER };
}
