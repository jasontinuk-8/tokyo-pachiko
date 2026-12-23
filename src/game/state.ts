import {
  AMADEJI_JACKPOT_RATE,
  AMADEJI_RUSH_RATE,
  FEVER_HIT_PAYOUT,
  FEVER_HITS_PER_ROUND,
  FEVER_ROUNDS_LONG,
  FEVER_ROUNDS_SHORT,
  FUN_JACKPOT_RATE,
  FUN_RUSH_RATE,
  HESO_PAYOUT_MAX,
  HESO_PAYOUT_MIN,
  KAKUHEN_RATE,
  MAX_RESERVE,
  RENT_BALLS,
  RENT_YEN,
  RUSH_SPINS,
  START_BALLS,
  START_IC_YEN,
  TULIP_PAYOUT,
} from "./constants";
import {
  createWorld,
  setAttackerOpen,
  setTulipOpen,
  spawnBall,
  stepWorld,
  type PhysicsWorld,
} from "./physics";
import { mulberry32, pick, randInt, type Rng } from "./rng";
import { TrayWorld } from "./tray";
import type { CaptureEvent, OddsMode, ReserveColor, ReserveOrb } from "./types";

export type GameMode =
  | "idle"
  | "spin"
  | "reach"
  | "superReach"
  | "jackpot"
  | "fever"
  | "rush";

export type GameEvent =
  | { type: "launch" }
  | { type: "pin" | "windmill" | "ball" | "wall"; speed:number; x:number; y:number; pan:number }
  | { type: "heso" }
  | { type: "side" }
  | { type: "thru" }
  | { type: "tulip" }
  | { type: "spinStart" }
  | { type: "reelStop"; index: number }
  | { type: "spinEnd" }
  | { type: "reach" }
  | { type: "superReach" }
  | { type: "pushReady" }
  | { type: "jackpot"; kakuhen: boolean }
  | { type: "feverHit" }
  | { type: "payout"; amount: number }
  | { type: "feverEnd" }
  | { type: "rushStart" }
  | { type: "rushEnd" }
  | { type: "rent"; amount: number }
  | { type: "trayHit"; speed: number; x: number };

export interface ReelState {
  values: [number, number, number];
  offsets: [number, number, number];
  spinning: [boolean, boolean, boolean];
  stoppedAt: [number, number, number];
}

export interface GameSnapshot {
  balls: number;
  icYen: number;
  overflow: number;
  trayBalls: number;
  bonusCount: number;
  feverStreak: number;
  reserved: number;
  reserveOrbs: ReserveOrb[];
  mode: GameMode;
  kakuhen: boolean;
  attackerOpen: boolean;
  tulipOpen: boolean;
  power: number;
  autoFire: boolean;
  muted: boolean;
  firing: boolean;
  reels: ReelState;
  lcdBanner: string;
  lcdSub: string;
  promptRight: boolean;
  promptLeft: boolean;
  feverRound: number;
  feverRounds: number;
  feverHits: number;
  lastPayout: number;
  ballsOnField: number;
  rentCount: number;
  oddsMode: OddsMode;
  pushReady: boolean;
  yakumonoOpen: boolean;
  cutIn: string;
  reachCountdown: number;
}

export interface GameOptions {
  seed?: number;
  balls?: number;
  icYen?: number;
  jackpotRate?: number;
  kakuhenRate?: number;
  oddsMode?: OddsMode;
}

const SYMBOLS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export class PachinkoGame {
  world: PhysicsWorld;
  tray: TrayWorld;
  balls: number;
  icYen: number;
  bonusCount = 0;
  feverStreak = 0;
  reserved = 0;
  reserveOrbs: ReserveOrb[] = [];
  mode: GameMode = "idle";
  kakuhen = false;
  power = 0.4;
  autoFire = false;
  muted = false;
  firing = false;
  rentCount = 0;
  lastPayout = 0;
  lcdBanner = "ICカード挿入済";
  lcdSub = "玉貸しで鋼珠を借りてね";
  promptRight = false;
  promptLeft = false;
  feverRound = 0;
  feverRounds = FEVER_ROUNDS_SHORT;
  feverHits = 0;
  oddsMode: OddsMode = "fun";
  pushReady = false;
  yakumonoOpen = false;
  cutIn = "";
  reachCountdown = 0;
  reels: ReelState = {
    values: [7, 3, 1],
    offsets: [6, 2, 0],
    stoppedAt: [-1, -1, -1],
    spinning: [false, false, false],
  };

  private rng: Rng;
  private jackpotRateOverride?: number;
  private kakuhenRate: number;
  private spinTime = 0;
  private reelStart = [6, 2, 0];
  private spinDuration = 2.1;
  private result: [number, number, number] = [1, 2, 3];
  private pendingJackpot = false;
  private pendingKakuhen = false;
  private pendingSuper = false;
  private reachArmed = false;
  private feverHitsNeeded = FEVER_HITS_PER_ROUND;
  private feverRoundTimer = 0;
  private jackpotHold = 0;
  private rushSpinsLeft = 0;
  private tulipTimer = 0;
  private pushWait = 0;
  private events: GameEvent[] = [];
  private forcedOutcome: "jackpot" | "miss" | null = null;

  constructor(options: GameOptions = {}) {
    this.rng = mulberry32(options.seed ?? (Date.now() % 1_000_000_000));
    this.balls = options.balls ?? START_BALLS;
    this.icYen = options.icYen ?? START_IC_YEN;
    this.oddsMode = options.oddsMode ?? "fun";
    this.jackpotRateOverride = options.jackpotRate;
    this.kakuhenRate = options.kakuhenRate ?? KAKUHEN_RATE;
    this.world = createWorld(false, false);
    this.tray = new TrayWorld();
    if (this.balls > 0) this.tray.pour(this.balls);
  }

  snapshot(): GameSnapshot {
    return {
      balls: this.balls,
      icYen: this.icYen,
      overflow: this.tray.overflow,
      trayBalls: this.tray.balls.length,
      bonusCount: this.bonusCount,
      feverStreak: this.feverStreak,
      reserved: this.reserved,
      reserveOrbs: this.reserveOrbs.map((o) => ({ ...o, result: [...o.result] as [number, number, number] })),
      mode: this.mode,
      kakuhen: this.kakuhen,
      attackerOpen: this.world.attackerOpen,
      tulipOpen: this.world.tulipOpen,
      power: this.power,
      autoFire: this.autoFire,
      muted: this.muted,
      firing: this.firing,
      reels: {
        values: [...this.reels.values] as [number, number, number],
        offsets: [...this.reels.offsets] as [number, number, number],
        spinning: [...this.reels.spinning] as [boolean, boolean, boolean],
        stoppedAt: [...this.reels.stoppedAt] as [number, number, number],
      },
      lcdBanner: this.lcdBanner,
      lcdSub: this.lcdSub,
      promptRight: this.promptRight,
      promptLeft: this.promptLeft,
      feverRound: this.feverRound,
      feverRounds: this.feverRounds,
      feverHits: this.feverHits,
      lastPayout: this.lastPayout,
      ballsOnField: this.world.balls.length,
      rentCount: this.rentCount,
      oddsMode: this.oddsMode,
      pushReady: this.pushReady,
      yakumonoOpen: this.yakumonoOpen,
      cutIn: this.cutIn,
      reachCountdown: this.reachCountdown,
    };
  }

  drainEvents(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  setPower(power: number): void {
    this.power = Math.max(0, Math.min(1, power));
  }

  setFiring(firing: boolean): void {
    this.firing = firing;
  }

  toggleAutoFire(): void {
    this.autoFire = !this.autoFire;
  }

  toggleMute(): void {
    this.muted = !this.muted;
  }

  setOddsMode(mode: OddsMode): void {
    this.oddsMode = mode;
    this.lcdSub = mode === "fun" ? "Fun / Parlor Showcase" : "甘デジ 1/99";
  }

  rentBalls(): boolean {
    if (this.icYen < RENT_YEN) {
      this.lcdSub = "IC残高不足";
      return false;
    }
    this.icYen -= RENT_YEN;
    this.balls += RENT_BALLS;
    this.rentCount += 1;
    this.tray.pour(RENT_BALLS);
    this.events.push({ type: "rent", amount: RENT_BALLS });
    this.lcdBanner = "玉貸し";
    this.lcdSub = `+${RENT_BALLS} 粒 · 残高 ¥${this.icYen}`;
    return true;
  }

  borrow(): void {
    this.rentBalls();
  }

  pressPush(): boolean {
    if (!this.pushReady) return false;
    this.pushReady = false;
    this.pushWait = 0;
    this.cutIn = this.pendingJackpot ? "PUSH成功!!" : "まだだ…";
    this.lcdBanner = this.pendingJackpot ? "SPリーチ 激熱!" : "SPリーチ";
    this.lcdSub = this.pendingJackpot ? "図柄が揃うか!?" : "第三停止まで";
    this.yakumonoOpen = true;
    return true;
  }

  forceOutcome(outcome: "jackpot" | "miss" | null): void {
    this.forcedOutcome = outcome;
  }

  launchOnce(): boolean {
    if (this.balls <= 0) return false;
    if (this.power < 0.08) return false;
    const ball = spawnBall(this.world, this.power);
    if (!ball) return false;
    this.tray.consume();
    this.balls -= 1;
    this.events.push({ type: "launch" });
    return true;
  }

  tick(dt: number): void {
    const shouldFire = (this.firing || this.autoFire) && this.power >= 0.08;
    if (shouldFire) this.launchOnce();

    stepWorld(this.world, dt);
    this.tray.step(dt);
    for (const hit of this.tray.hits) {
      this.events.push({ type: "trayHit", speed: hit.speed, x: hit.x });
    }
    for (const hit of this.world.hits) {
      if (hit.kind !== "tray") {
        const pan=this.world.sakura?(hit.x-525)/435:(hit.x-200)/200;
        this.events.push({ type:hit.kind, speed:hit.speed, x:hit.x, y:hit.y,pan });
      }
    }
    for (const cap of this.world.captures) {
      this.handleCapture(cap);
    }

    this.updateTulip(dt);
    this.updateMode(dt);
  }

  dropInto(pocketId: string): void {
    if (pocketId === "thru") {
      this.handleCapture({ ballId: -1, pocketId: "thru", kind: "thru", payout: 0 });
      return;
    }
    if (pocketId === "tulip") {
      this.handleCapture({
        ballId: -1,
        pocketId: "tulip",
        kind: "tulip",
        payout: TULIP_PAYOUT,
      });
      return;
    }
    const pocket = this.world.pockets.find((p) => p.id === pocketId);
    if (!pocket) {
      if (pocketId === "attacker") {
        this.handleCapture({
          ballId: -1,
          pocketId: "attacker",
          kind: "attacker",
          payout: FEVER_HIT_PAYOUT,
        });
      }
      return;
    }
    this.handleCapture({
      ballId: -1,
      pocketId: pocket.id,
      kind: pocket.kind,
      payout: pocket.payout,
    });
  }

  private jackpotRate(): number {
    if (this.jackpotRateOverride !== undefined) return this.jackpotRateOverride;
    if (this.mode === "rush" || this.kakuhen) {
      return this.oddsMode === "fun" ? FUN_RUSH_RATE : AMADEJI_RUSH_RATE;
    }
    return this.oddsMode === "fun" ? FUN_JACKPOT_RATE : AMADEJI_JACKPOT_RATE;
  }

  private pay(amount: number): void {
    if (amount <= 0) return;
    this.balls += amount;
    this.lastPayout = amount;
    this.tray.pour(amount);
    this.events.push({ type: "payout", amount });
  }

  private handleCapture(cap: CaptureEvent): void {
    if (cap.kind === "thru") {
      this.events.push({ type: "thru" });
      this.openTulip(this.mode === "fever" || this.mode === "rush" ? 2.4 : 1.1);
      return;
    }
    if (cap.kind === "heso") {
      const payout = randInt(this.rng, HESO_PAYOUT_MIN, HESO_PAYOUT_MAX);
      this.pay(payout);
      this.events.push({ type: "heso" });
      this.queueOrSpin();
      return;
    }
    if (cap.kind === "tulip") {
      this.pay(TULIP_PAYOUT);
      this.events.push({ type: "tulip" });
      if (this.mode === "rush" || this.kakuhen) this.queueOrSpin();
      return;
    }
    if (cap.kind === "side") {
      this.pay(cap.payout);
      this.events.push({ type: "side" });
      return;
    }
    if (cap.kind === "attacker") {
      if (this.mode === "fever") {
        this.pay(FEVER_HIT_PAYOUT);
        this.feverHits += 1;
        this.events.push({ type: "feverHit" });
        if (this.feverHits >= this.feverHitsNeeded) {
          this.advanceFeverRound();
        }
      } else {
        this.pay(5);
      }
    }
  }

  private openTulip(seconds: number): void {
    setTulipOpen(this.world, true);
    this.tulipTimer = Math.max(this.tulipTimer, seconds);
  }

  private updateTulip(dt: number): void {
    if (this.mode === "fever") {
      setTulipOpen(this.world, true);
      return;
    }
    if (this.tulipTimer > 0) {
      this.tulipTimer -= dt;
      if (this.tulipTimer <= 0) setTulipOpen(this.world, this.mode === "rush");
    } else if (this.mode === "rush") {
      setTulipOpen(this.world, true);
    }
  }

  private busyLottery(): boolean {
    return (
      this.mode === "spin" ||
      this.mode === "reach" ||
      this.mode === "superReach" ||
      this.mode === "jackpot" ||
      this.mode === "fever"
    );
  }

  private queueOrSpin(): void {
    const draw = this.rollDraw();
    if (this.busyLottery()) {
      if (this.reserveOrbs.length < MAX_RESERVE) {
        this.reserveOrbs.push(draw);
        this.reserved = this.reserveOrbs.length;
      }
      return;
    }
    this.beginSpin(draw);
  }

  private rollDraw(): ReserveOrb {
    const rate = this.jackpotRate();
    let jackpot = this.rng() < rate;
    if (this.forcedOutcome === "jackpot") jackpot = true;
    if (this.forcedOutcome === "miss") jackpot = false;
    this.forcedOutcome = null;

    if (jackpot) {
      const n = this.rng() < 0.42 ? 7 : pick(this.rng, SYMBOLS.filter((s) => s !== 7));
      const kakuhen = n === 7 || this.rng() < this.kakuhenRate;
      const color: ReserveColor = n === 7 ? "rainbow" : "gold";
      return {
        color,
        jackpot: true,
        reach: true,
        superReach: true,
        kakuhen,
        result: [n, n, n],
      };
    }

    const a = pick(this.rng, SYMBOLS);
    const reachChance = this.oddsMode === "fun" ? 0.46 : 0.22;
    const reach = this.rng() < reachChance;
    if (reach) {
      let c: number = pick(this.rng, SYMBOLS);
      if (c === a) c = (a % 9) + 1;
      const superReach = this.rng() < (this.oddsMode === "fun" ? 0.55 : 0.28);
      const color: ReserveColor = superReach ? (this.rng() < 0.45 ? "red" : "green") : "blue";
      return {
        color,
        jackpot: false,
        reach: true,
        superReach,
        kakuhen: false,
        result: [a, a, c],
      };
    }

    let b: number = pick(this.rng, SYMBOLS);
    let c: number = pick(this.rng, SYMBOLS);
    if (b === a) b = (a % 9) + 1;
    return {
      color: "white",
      jackpot: false,
      reach: false,
      superReach: false,
      kakuhen: false,
      result: [a, b, c],
    };
  }

  private beginSpin(draw: ReserveOrb): void {
    this.mode = "spin";
    this.spinTime = 0;
    this.reachArmed = false;
    this.pushReady = false;
    this.cutIn = "";
    this.yakumonoOpen = false;
    this.reelStart = this.reels.values.map(n => n - 1);
    this.reels.spinning = [true, true, true];
    this.reels.stoppedAt = [-1, -1, -1];
    this.result = [...draw.result] as [number, number, number];
    this.pendingJackpot = draw.jackpot;
    this.pendingKakuhen = draw.kakuhen;
    this.pendingSuper = draw.superReach;
    this.lcdBanner = this.kakuhen ? "RUSH抽選!" : "抽選中…";
    this.lcdSub = "リール回転";
    this.events.push({ type: "spinStart" });
    if (draw.jackpot) this.spinDuration = draw.superReach ? 6.4 : 3.8;
    else if (draw.superReach) this.spinDuration = 6.2;
    else if (draw.reach) this.spinDuration = 4.0;
    else this.spinDuration = 2.15;
  }

  // Integrate a trapezoidal speed curve over whole symbol pitches. The
  // result is still drawn just once. Every drum coasts to that exact stop.
  private updateReels(): void {
    for (let i = 0; i < 3; i++) {
      if (!this.reels.spinning[i]) continue;
      const stop = i === 0 ? 1.04 : i === 1 ? 1.56 : this.spinDuration - .28;
      const ramp = .14;
      const brake = i === 2 && this.result[0] === this.result[1] ? 1.25 : .44;
      const start = this.reelStart[i];
      const end = this.result[i] - 1;
      const t = this.spinTime;
      if (t >= stop) {
        this.reels.offsets[i] = end;
        this.reels.values[i] = end + 1;
        this.reels.spinning[i] = false;
        this.reels.stoppedAt[i] = this.world.time;
        this.events.push({type:"reelStop", index:i});
        continue;
      }
      const distance = stop - (ramp + brake) / 2;
      const turns = Math.max(1, Math.round((distance * (10 + i * .6) + start - end) / 9));
      const area = t < ramp ? t*t/(2*ramp) : t < stop-brake ? t-ramp/2
        : distance - (stop-t)**2/(2*brake);
      const offset = (start + (turns*9 + end - start) * area/distance) % 9;
      this.reels.offsets[i] = offset;
      this.reels.values[i] = Math.floor(offset) + 1;
    }
  }

  private updateMode(dt: number): void {
    if (this.mode === "spin" || this.mode === "reach" || this.mode === "superReach") {
      this.spinTime += dt;
      this.updateReels();
      if (!this.reachArmed && !this.reels.spinning[1] && this.result[0] === this.result[1]) {
        this.reachArmed = true;
        this.mode = "reach";
        this.lcdBanner = "リーチ! / 聽牌!";
        this.lcdSub = "もう一息… 第三輪";
        this.events.push({ type: "reach" });
      }
      if (this.reachArmed && this.pendingSuper && this.mode === "reach" && this.spinTime > 2.6) {
        this.mode = "superReach";
        this.pushReady = true;
        this.pushWait = 2.8;
        this.yakumonoOpen = true;
        this.cutIn = "スーパーリーチ";
        this.lcdBanner = "SPリーチ!";
        this.lcdSub = "PUSH!";
        this.events.push({ type: "superReach" });
        this.events.push({ type: "pushReady" });
      }
      if (this.mode === "superReach") {
        this.reachCountdown = Math.max(0, this.spinDuration - this.spinTime);
        if (this.pushReady) {
          this.pushWait -= dt;
          this.reachCountdown = Math.max(0, this.pushWait);
          if (this.pushWait <= 0) this.pressPush();
        }
      }
      if (this.spinTime >= this.spinDuration) {
        this.finishSpin();
      }
      return;
    }

    if (this.mode === "jackpot") {
      this.jackpotHold -= dt;
      if (this.jackpotHold <= 0) this.startFever();
      return;
    }

    if (this.mode === "fever") {
      this.feverRoundTimer += dt;
      if (this.feverRoundTimer > 12) this.advanceFeverRound();
    }
  }

  private finishSpin(): void {
    this.events.push({ type: "spinEnd" });
    this.reels.spinning = [false, false, false];
    this.reels.values = [...this.result] as [number, number, number];
    this.reels.offsets = [this.result[0] - 1, this.result[1] - 1, this.result[2] - 1];
    this.pushReady = false;
    this.cutIn = "";
    this.yakumonoOpen = this.pendingJackpot;

    if (this.pendingJackpot) {
      this.mode = "jackpot";
      this.jackpotHold = 1.8;
      this.bonusCount += 1;
      this.feverRounds = this.result[0] === 7 ? FEVER_ROUNDS_LONG : FEVER_ROUNDS_SHORT;
      this.lcdBanner = this.pendingKakuhen ? "確変 FEVER!" : "大当たり! / 大獎!";
      this.lcdSub = this.result[0] === 7 ? "777 GOLD FEVER 10R" : `${this.feverRounds}R BONUS`;
      this.events.push({ type: "jackpot", kakuhen: this.pendingKakuhen });
      return;
    }

    if (this.kakuhen) {
      this.rushSpinsLeft -= 1;
      if (this.rushSpinsLeft <= 0) {
        this.endRush();
      } else {
        this.mode = "rush";
        this.lcdBanner = "RUSH / ST";
        this.lcdSub = `残り ${this.rushSpinsLeft} 回転 · 右打ち`;
        this.consumeReserve();
      }
      return;
    }

    this.mode = "idle";
    this.yakumonoOpen = false;
    this.lcdBanner = "ハズレ…";
    this.lcdSub = "もう一球、ヘソへ";
    this.consumeReserve();
  }

  private startFever(): void {
    this.mode = "fever";
    this.pushReady=false;
    this.reachCountdown=0;
    this.reels.spinning = [false, false, false];
    this.feverRound = 1;
    this.feverHits = 0;
    this.feverRoundTimer = 0;
    this.promptRight = true;
    this.promptLeft = false;
    this.yakumonoOpen = true;
    setAttackerOpen(this.world, true);
    setTulipOpen(this.world, true);
    if (this.pendingKakuhen) {
      this.kakuhen = true;
      this.feverStreak += 1;
    } else {
      this.kakuhen = false;
      this.feverStreak = 0;
    }
    this.lcdBanner = "右打ち!! / SHOOT RIGHT!";
    this.lcdSub = `FEVER ${this.feverRound}/${this.feverRounds} ラウンド`;
  }

  private advanceFeverRound(): void {
    if (this.feverRound >= this.feverRounds) {
      this.endFever();
      return;
    }
    this.feverRound += 1;
    this.feverHits = 0;
    this.feverRoundTimer = 0;
    this.lcdBanner = "右打ち!! / SHOOT RIGHT!";
    this.lcdSub = `FEVER ${this.feverRound}/${this.feverRounds} ラウンド`;
  }

  private endFever(): void {
    setAttackerOpen(this.world, false);
    this.events.push({ type: "feverEnd" });
    if (this.kakuhen) {
      this.startRush();
    } else {
      setTulipOpen(this.world, false);
      this.promptRight = false;
      this.promptLeft = true;
      this.yakumonoOpen = false;
      this.mode = "idle";
      this.lcdBanner = "大当たり終了";
      this.lcdSub = "左打ちに戻してね";
      this.consumeReserve();
    }
  }

  private startRush(): void {
    this.mode = "rush";
    this.rushSpinsLeft = RUSH_SPINS;
    this.promptRight = true;
    this.promptLeft = false;
    this.yakumonoOpen = true;
    setTulipOpen(this.world, true);
    this.lcdBanner = "RUSH突入!";
    this.lcdSub = "右打ち継続 · 電チュー開放";
    this.events.push({ type: "rushStart" });
    this.consumeReserve();
  }

  private endRush(): void {
    this.kakuhen = false;
    this.feverStreak = 0;
    this.mode = "idle";
    this.promptRight = false;
    this.promptLeft = true;
    this.yakumonoOpen = false;
    setTulipOpen(this.world, false);
    this.lcdBanner = "RUSH終了";
    this.lcdSub = "左打ちに戻してね";
    this.events.push({ type: "rushEnd" });
    this.consumeReserve();
  }

  private consumeReserve(): void {
    if (this.reserveOrbs.length === 0) {
      this.reserved = 0;
      return;
    }
    if (this.busyLottery()) return;
    const next = this.reserveOrbs.shift()!;
    this.reserved = this.reserveOrbs.length;
    this.beginSpin(next);
  }

  debugStartFever(kakuhen = true): void {
    this.pendingJackpot = true;
    this.pendingKakuhen = kakuhen;
    this.result = kakuhen ? [7, 7, 7] : [3, 3, 3];
    this.reels.values = [...this.result] as [number, number, number];
    this.reels.spinning = [false, false, false];
    this.bonusCount += 1;
    this.feverRounds = kakuhen ? FEVER_ROUNDS_LONG : FEVER_ROUNDS_SHORT;
    this.startFever();
  }
}
