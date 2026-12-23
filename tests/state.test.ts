import { describe, expect, it } from "vitest";
import { FEVER_HIT_PAYOUT, MAX_RESERVE, RENT_BALLS, RENT_YEN, START_IC_YEN } from "../src/game/constants";
import { PachinkoGame } from "../src/game/state";

function advance(game: PachinkoGame, seconds: number): void {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) game.tick(dt);
}

describe("pachinko game state", () => {
  it("starts with IC credit and no balls until 玉貸し", () => {
    const game = new PachinkoGame({ seed: 2 });
    expect(game.balls).toBe(0);
    expect(game.icYen).toBe(START_IC_YEN);
    expect(game.rentBalls()).toBe(true);
    expect(game.balls).toBe(RENT_BALLS);
    expect(game.icYen).toBe(START_IC_YEN - RENT_YEN);
    expect(game.tray.pendingPour).toBe(RENT_BALLS);
  });

  it("starts an LCD spin when a ball enters the start chucker", () => {
    const game = new PachinkoGame({ seed: 7, balls: 40, jackpotRate: 0 });
    const before = game.balls;
    game.dropInto("heso");
    expect(game.mode).toBe("spin");
    expect(game.balls).toBeGreaterThanOrEqual(before + 3);
    expect(game.snapshot().lcdBanner.length).toBeGreaterThan(0);
  });

  it("queues up to four reserved spins while a spin is running", () => {
    const game = new PachinkoGame({ seed: 11, balls: 40, jackpotRate: 0 });
    game.dropInto("heso");
    expect(game.mode).toBe("spin");
    for (let i = 0; i < 6; i++) game.dropInto("heso");
    expect(game.reserved).toBe(MAX_RESERVE);
    expect(game.reserveOrbs).toHaveLength(MAX_RESERVE);
    expect(game.reserveOrbs.every((orb) => orb.color.length > 0)).toBe(true);
  });

  it("opens the attacker in fever and pays fever balls per hit", () => {
    const game = new PachinkoGame({ seed: 3, balls: 20 });
    game.debugStartFever(true);
    expect(game.mode).toBe("fever");
    expect(game.world.attackerOpen).toBe(true);
    expect(game.promptRight).toBe(true);
    const before = game.balls;
    game.dropInto("attacker");
    expect(game.balls).toBe(before + FEVER_HIT_PAYOUT);
    expect(game.feverHits).toBe(1);
    expect(game.tray.pendingPour).toBeGreaterThan(0);
  });

  it("consumes reserved spins after the current lottery finishes", () => {
    const game = new PachinkoGame({ seed: 21, balls: 50, jackpotRate: 0 });
    game.forceOutcome("miss");
    game.dropInto("heso");
    game.dropInto("heso");
    expect(game.reserved).toBe(1);
    advance(game, 4.2);
    expect(game.reserved).toBe(0);
    expect(["spin", "reach", "superReach", "idle", "rush"]).toContain(game.mode);
  });

  it("opens the electric tulip after a ball passes the through gate", () => {
    const game = new PachinkoGame({ seed: 5, balls: 20 });
    game.dropInto("thru");
    expect(game.world.tulipOpen).toBe(true);
  });

  it("switches between Fun showcase odds and 甘デジ", () => {
    const game = new PachinkoGame({ seed: 8 });
    expect(game.oddsMode).toBe("fun");
    game.setOddsMode("amadeji");
    expect(game.oddsMode).toBe("amadeji");
  });
});

describe("ball inventory", () => {
  it("keeps simulated tray stock equal to holding count during firing and payout", () => {
    const game=new PachinkoGame({seed:42});
    game.rentBalls();game.setFiring(true);
    for(let i=0;i<300;i++){
      game.tick(1/60);
      if(i%37===0)game.dropInto("heso");
      expect(game.tray.total).toBe(game.balls);
    }
    game.setFiring(false);game.debugStartFever(true);game.dropInto("attacker");
    expect(game.tray.total).toBe(game.balls);
  });
});

describe("complete bonus sequence", () => {
  it("rolls continuously in symbol order and stops each reel once on the drawn value", () => {
    const game=new PachinkoGame({seed:45});
    game.forceOutcome("jackpot");
    game.dropInto("heso");
    const stops:number[]=[];
    let previous=game.snapshot().reels;
    for(let frame=0;frame<390;frame++){
      game.tick(1/60);
      const {reels}=game.snapshot();
      for(let i=0;i<3;i++){
        const travel=(reels.offsets[i]-previous.offsets[i]+9)%9;
        expect(travel).toBeLessThan(.45);
        expect(reels.values[i]).toBe(1+Math.floor(reels.offsets[i]));
        if(!previous.spinning[i])expect(travel).toBe(0);
      }
      for(const e of game.drainEvents())if(e.type==="reelStop"){
        stops.push(e.index);
        expect(reels.stoppedAt[e.index]).toBe(game.world.time);
        expect(reels.spinning[e.index]).toBe(false);
        expect(reels.offsets[e.index]).toBe(reels.values[e.index]-1);
      }
      previous=reels;
    }
    expect(stops).toEqual([0,1,2]);
    expect(new Set(previous.values).size).toBe(1);
    expect(game.mode).toBe("jackpot");
    expect(game.bonusCount).toBe(1);
  });

  it("runs a forced SP reach with PUSH, fever rounds, then ST", () => {
    const game = new PachinkoGame({seed:45,balls:20,kakuhenRate:1});
    game.forceOutcome("jackpot");
    game.dropInto("heso");advance(game,2.7);
    expect(game.mode).toBe("superReach");
    expect(game.pushReady).toBe(true);
    expect(game.pressPush()).toBe(true);
    expect(game.pushReady).toBe(false);
    expect(game.yakumonoOpen).toBe(true);
    advance(game,6);
    expect(game.mode).toBe("fever");
    const rounds=game.feverRounds;
    for(let i=0;i<rounds*8;i++)game.dropInto("attacker");
    expect(game.mode).toBe("rush");
    expect(game.promptRight).toBe(true);
    expect(game.world.tulipOpen).toBe(true);
    expect(game.tray.total).toBe(game.balls);
  });
});
