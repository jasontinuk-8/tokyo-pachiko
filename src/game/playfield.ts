import {
  ATTACKER,
  BALL_R,
  HESO,
  LAUNCH,
  LCD,
  OUT_HOLE,
  PIN_R,
  PLAY_H,
  PLAY_W,
  THRU,
  TULIP,
} from "./constants";
import type { Pin, Pocket, Wall, Windmill } from "./types";

function wall(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  restitution = 0.38,
  kind: Wall["kind"] = "solid",
): Wall {
  return { x1, y1, x2, y2, restitution, kind };
}

function arcWalls(
  cx: number,
  cy: number,
  radius: number,
  a0: number,
  a1: number,
  steps: number,
  restitution = 0.32,
): Wall[] {
  const walls: Wall[] = [];
  for (let i = 0; i < steps; i++) {
    const t0 = a0 + ((a1 - a0) * i) / steps;
    const t1 = a0 + ((a1 - a0) * (i + 1)) / steps;
    walls.push(
      wall(
        cx + Math.cos(t0) * radius,
        cy + Math.sin(t0) * radius,
        cx + Math.cos(t1) * radius,
        cy + Math.sin(t1) * radius,
        restitution,
      ),
    );
  }
  return walls;
}

export function lcdContains(x: number, y: number, pad = 0): boolean {
  return (
    x >= LCD.x - pad &&
    x <= LCD.x + LCD.w + pad &&
    y >= LCD.y - pad &&
    y <= LCD.y + LCD.h + pad
  );
}

function tooClose(pins: Pin[], x: number, y: number, minDist: number): boolean {
  for (const p of pins) {
    const dx = p.x - x;
    const dy = p.y - y;
    if (dx * dx + dy * dy < minDist * minDist) return true;
  }
  return false;
}

function canPlacePin(x: number, y: number): boolean {
  if (x < 50 || x > PLAY_W - 16) return false;
  if (y < 96 || y > PLAY_H - 36) return false;
  if (lcdContains(x, y, 12)) return false;
  if (Math.hypot(x - HESO.x, y - HESO.y) < 22) return false;
  if (Math.hypot(x - THRU.x, y - THRU.y) < 16) return false;
  if (Math.hypot(x - TULIP.x, y - TULIP.y) < 18) return false;
  if (y > ATTACKER.y - 8 && x > ATTACKER.x - 10) return false;
  if (y > OUT_HOLE.y - 28 && Math.abs(x - OUT_HOLE.x) < OUT_HOLE.w * 0.55) return false;
  if (x < LAUNCH.channelRight + 10 && y > 70) return false;
  return true;
}

export function buildPins(): Pin[] {
  const pins: Pin[] = [];
  const add = (x: number, y: number) => {
    if (!canPlacePin(x, y)) return;
    if (tooClose(pins, x, y, 13.2)) return;
    pins.push({ x, y, r: PIN_R });
  };

  for (let row = 0; row < 20; row++) {
    const y = 104 + row * 16.2;
    const offset = row % 2 === 0 ? 0 : 8.1;
    for (let col = 0; col < 4; col++) {
      add(56 + offset + col * 16.2, y);
    }
  }

  for (let row = 0; row < 18; row++) {
    const y = 108 + row * 17.0;
    const offset = row % 2 === 0 ? 0 : 8.2;
    for (let col = 0; col < 4; col++) {
      add(304 + offset + col * 16.8, y);
    }
  }

  const path: Array<[number, number]> = [
    [118, 268],
    [128, 278],
    [138, 288],
    [148, 297],
    [158, 305],
    [168, 312],
    [176, 318],
    [282, 268],
    [272, 278],
    [262, 288],
    [252, 297],
    [242, 305],
    [232, 312],
    [224, 318],
  ];
  for (const [x, y] of path) add(x, y);

  pins.push({ x: HESO.x - 8.2, y: HESO.y - 20.5, r: PIN_R });
  pins.push({ x: HESO.x + 8.2, y: HESO.y - 20.5, r: PIN_R });

  add(HESO.x - 24, HESO.y - 8);
  add(HESO.x + 24, HESO.y - 8);
  add(HESO.x - 30, HESO.y + 10);
  add(HESO.x + 30, HESO.y + 10);

  for (let row = 0; row < 5; row++) {
    const y = 430 + row * 18;
    const offset = row % 2 === 0 ? 0 : 9;
    for (let col = 0; col < 10; col++) {
      add(70 + offset + col * 22, y);
    }
  }

  return pins;
}

export function buildWalls(attackerOpen: boolean, tulipOpen: boolean): Wall[] {
  const walls: Wall[] = [];

  walls.push(wall(10, 12, 10, 708, 0.28));
  walls.push(wall(10, 12, 390, 12, 0.3));
  walls.push(wall(390, 12, 390, 708, 0.3));

  walls.push(wall(LAUNCH.channelRight, 74, LAUNCH.channelRight, 676, 0.22, "launch"));
  walls.push(wall(12, 700, 48, 688, 0.16, "launch"));
  walls.push(wall(48, 688, 62, 708, 0.16));

  walls.push(...arcWalls(56, 58, 46, Math.PI, Math.PI * 1.5, 12, 0.26));
  walls.push(wall(50, 92, 62, 150, 0.14));

  walls.push(wall(118, 50, 338, 54, 0.1));
  walls.push(wall(338, 54, 366, 108, 0.14));

  walls.push(wall(118, 98, 200, 70, 0.12));
  walls.push(wall(200, 70, 286, 98, 0.12));
  walls.push(wall(112, 86, 112, 262, 0.3));
  walls.push(wall(288, 86, 288, 262, 0.3));
  walls.push(wall(112, 262, 148, 278, 0.28));
  walls.push(wall(288, 262, 252, 278, 0.28));

  walls.push(wall(378, 100, 378, 250, 0.26));
  walls.push(wall(378, 70, 390, 56, 0.24));

  walls.push(wall(148, 278, 176, 292, 0.22));
  walls.push(wall(252, 278, 224, 292, 0.22));
  walls.push(wall(176, 292, 188, 300, 0.2));
  walls.push(wall(224, 292, 212, 300, 0.2));

  walls.push(wall(96, 292, 176, 316, 0.14));
  walls.push(wall(292, 300, 236, 316, 0.16));
  walls.push(wall(118, 248, 150, 268, 0.18));
  walls.push(wall(100, 186, 100, 216, 0.2));
  walls.push(wall(116, 186, 116, 216, 0.2));

  walls.push(wall(50, 468, 66, 492, 0.22));
  walls.push(wall(84, 468, 66, 492, 0.22));
  walls.push(wall(344, 408, 360, 432, 0.22));
  walls.push(wall(378, 408, 360, 432, 0.22));
  walls.push(wall(86, 556, 100, 580, 0.22));
  walls.push(wall(116, 556, 100, 580, 0.22));
  walls.push(wall(232, 568, 248, 592, 0.22));
  walls.push(wall(264, 568, 248, 592, 0.22));

  walls.push(wall(12, 708, 150, 676, 0.14));
  walls.push(wall(388, 708, 250, 676, 0.14));
  walls.push(wall(150, 676, 168, 708, 0.12));
  walls.push(wall(250, 676, 232, 708, 0.12));

  if (!tulipOpen) {
    walls.push(wall(TULIP.x - 12, TULIP.y - 4, TULIP.x - 4, TULIP.y + 8, 0.3, "tulip"));
    walls.push(wall(TULIP.x + 12, TULIP.y - 4, TULIP.x + 4, TULIP.y + 8, 0.3, "tulip"));
  } else {
    walls.push(wall(TULIP.x - 18, TULIP.y - 10, TULIP.x - 10, TULIP.y + 10, 0.24, "tulip"));
    walls.push(wall(TULIP.x + 18, TULIP.y - 10, TULIP.x + 10, TULIP.y + 10, 0.24, "tulip"));
  }

  if (!attackerOpen) {
    walls.push(wall(ATTACKER.x, ATTACKER.y, ATTACKER.x + ATTACKER.w, ATTACKER.y, 0.34, "attacker"));
    walls.push(wall(ATTACKER.x, ATTACKER.y, ATTACKER.x, ATTACKER.y + 16, 0.3, "attacker"));
    walls.push(
      wall(
        ATTACKER.x + ATTACKER.w,
        ATTACKER.y,
        ATTACKER.x + ATTACKER.w,
        ATTACKER.y + 16,
        0.3,
        "attacker",
      ),
    );
  } else {
    walls.push(
      wall(ATTACKER.x - 8, ATTACKER.y - 18, ATTACKER.x, ATTACKER.y + 10, 0.26, "attacker"),
    );
    walls.push(
      wall(
        ATTACKER.x + ATTACKER.w + 8,
        ATTACKER.y - 18,
        ATTACKER.x + ATTACKER.w,
        ATTACKER.y + 10,
        0.26,
        "attacker",
      ),
    );
  }

  return walls;
}

export function buildPockets(attackerOpen: boolean, tulipOpen: boolean): Pocket[] {
  const pockets: Pocket[] = [
    { id: "heso", kind: "heso", x: HESO.x, y: HESO.y, r: HESO.r + 1.5, payout: 3 },
    { id: "sideL", kind: "side", x: 66, y: 490, r: 13, payout: 6 },
    { id: "sideR", kind: "side", x: 360, y: 430, r: 13, payout: 7 },
    { id: "lowL", kind: "side", x: 100, y: 578, r: 12.5, payout: 5 },
    { id: "lowR", kind: "side", x: 248, y: 590, r: 12.5, payout: 8 },
    { id: "out", kind: "out", x: OUT_HOLE.x, y: OUT_HOLE.y, r: 34, payout: 0 },
  ];
  if (tulipOpen) {
    pockets.push({
      id: "tulip",
      kind: "tulip",
      x: TULIP.x,
      y: TULIP.y,
      r: TULIP.r,
      payout: 3,
    });
  }
  if (attackerOpen) {
    pockets.push({
      id: "attacker",
      kind: "attacker",
      x: ATTACKER.x + ATTACKER.w / 2,
      y: ATTACKER.y + 12,
      r: 28,
      payout: 15,
    });
  }
  return pockets;
}

export function buildWindmills(): Windmill[] {
  return [
    { x: 78, y: 176, angle: 0.2, speed: 2.4, bladeLen: 16.2, bladeR: 2.5 },
    { x: 326, y: 188, angle: 1.1, speed: -2.1, bladeLen: 16.2, bladeR: 2.5 },
    { x: 92, y: 368, angle: 0.7, speed: 2.8, bladeLen: 15.2, bladeR: 2.4 },
    { x: 318, y: 318, angle: 0.4, speed: -2.6, bladeLen: 14.4, bladeR: 2.3 },
  ];
}

export function ballInLaunchChannel(x: number, y: number): boolean {
  return x < LAUNCH.channelRight - 1 && y > LAUNCH.exitY;
}

export const PLAYFIELD_META = {
  ballClearance: BALL_R * 2 + 2,
};
