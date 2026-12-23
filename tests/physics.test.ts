import { describe, expect, it } from "vitest";
import { LEFT_SHOOT_POWER, RIGHT_SHOOT_POWER } from "../src/game/constants";
import {
  classifyPower,
  createWorld,
  setAttackerOpen,
  setTulipOpen,
  spawnBall,
  stepWorld,
} from "../src/game/physics";

function fireAndTrack(power: number, shots = 8) {
  const world = createWorld(false);
  let left = 0;
  let right = 0;
  let launched = 0;
  for (let i = 0; i < shots; i++) {
    world.fireCooldown = 0;
    const ball = spawnBall(world, power);
    expect(ball).toBeTruthy();
    launched += 1;
    const id = ball!.id;
    let sawLeft = false;
    let sawRight = false;
    for (let t = 0; t < 8; t += 1 / 120) {
      stepWorld(world, 1 / 120);
      const live = world.balls.find((b) => b.id === id);
      if (!live) break;
      if (live.enteredLeft) sawLeft = true;
      if (live.enteredRight) sawRight = true;
    }
    if (sawLeft) left += 1;
    if (sawRight) right += 1;
  }
  return { left, right, launched, remaining: world.balls.length };
}

describe("pachinko physics", () => {
  it("classifies left-shoot and right-shoot powers", () => {
    expect(classifyPower(LEFT_SHOOT_POWER)).toBe("left");
    expect(classifyPower(RIGHT_SHOOT_POWER)).toBe("right");
  });

  it("launches multiple balls at left-shoot power into the left lane", () => {
    const result = fireAndTrack(LEFT_SHOOT_POWER, 6);
    expect(result.launched).toBe(6);
    expect(result.left).toBeGreaterThanOrEqual(4);
  });

  it("launches multiple balls at right-shoot power into the right lane", () => {
    const result = fireAndTrack(RIGHT_SHOOT_POWER, 6);
    expect(result.launched).toBe(6);
    expect(result.right).toBeGreaterThanOrEqual(3);
  });

  it("opens the attacker gate geometry during fever physics", () => {
    const world = createWorld(false);
    expect(world.attackerOpen).toBe(false);
    setAttackerOpen(world, true);
    expect(world.attackerOpen).toBe(true);
    expect(world.pockets.some((p) => p.kind === "attacker")).toBe(true);
  });

  it("opens the electric tulip pocket when the gate is live", () => {
    const world = createWorld(false, false);
    expect(world.tulipOpen).toBe(false);
    setTulipOpen(world, true);
    expect(world.pockets.some((p) => p.kind === "tulip")).toBe(true);
  });

  it("does not leave balls stuck on the playfield", () => {
    const world = createWorld(false);
    for (let i = 0; i < 10; i++) {
      world.fireCooldown = 0;
      spawnBall(world, i % 2 === 0 ? LEFT_SHOOT_POWER : RIGHT_SHOOT_POWER);
      for (let t = 0; t < 0.56; t += 1 / 120) stepWorld(world, 1 / 120);
    }
    for (let t = 0; t < 10; t += 1 / 60) stepWorld(world, 1 / 60);
    expect(world.balls.length).toBe(0);
    expect(world.balls.every((b) => b.stuckTime < 0.5)).toBe(true);
  });
});
