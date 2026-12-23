export type PocketKind = "heso" | "side" | "attacker" | "tulip" | "thru" | "out";

export type ReserveColor = "white" | "blue" | "green" | "red" | "gold" | "rainbow";

export type OddsMode = "fun" | "amadeji";

export interface Vec2 {
  x: number;
  y: number;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  spin: number;
  omega: number;
  alive: boolean;
  launched: boolean;
  stuckTime: number;
  age: number;
  enteredLeft: boolean;
  enteredRight: boolean;
  leftLaunch: boolean;
  skyRouted: boolean;
  power: number;
  stuckX: number;
  stuckY: number;
  passedThru: boolean;
  guide?: { x:number; y:number; exit:number; t:number };
}

export interface Pin {
  x: number;
  y: number;
  r: number;
}

export interface Wall {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  restitution: number;
  kind?: "launch" | "gate" | "attacker" | "tulip" | "solid";
}

export interface Pocket {
  id: string;
  kind: PocketKind;
  x: number;
  y: number;
  r: number;
  payout: number;
}

export interface Windmill {
  x: number;
  y: number;
  angle: number;
  speed: number;
  bladeLen: number;
  bladeR: number;
}

export interface CaptureEvent {
  ballId: number;
  pocketId: string;
  kind: PocketKind;
  payout: number;
}

export interface HitEvent {
  kind: "pin" | "wall" | "windmill" | "ball" | "tray";
  x: number;
  y: number;
  speed: number;
}

export interface TrayBall {
  z: number;
  vz: number;
  wx: number;
  wy: number;
  wz: number;
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  spin: number;
  settled: boolean;
}

export interface ReserveOrb {
  color: ReserveColor;
  jackpot: boolean;
  reach: boolean;
  superReach: boolean;
  kakuhen: boolean;
  result: [number, number, number];
}
