import { createWorld, spawnBall, stepWorld } from "../src/game/physics.ts";

function trace(power) {
  const world = createWorld(false);
  const ball = spawnBall(world, power);
  const samples = [];
  let enteredLeft = false;
  let enteredRight = false;
  let captured = null;
  for (let i = 0; i < 960; i++) {
    stepWorld(world, 1 / 120);
    const live = world.balls.find((b) => b.id === ball.id);
    if (!live) {
      captured = world.captures[0] ?? { kind: "gone" };
      break;
    }
    enteredLeft = enteredLeft || live.enteredLeft;
    enteredRight = enteredRight || live.enteredRight;
    if (i % 40 === 0) {
      samples.push({
        i,
        x: +live.x.toFixed(1),
        y: +live.y.toFixed(1),
        vx: +live.vx.toFixed(1),
        vy: +live.vy.toFixed(1),
        enteredLeft: live.enteredLeft,
        enteredRight: live.enteredRight,
      });
    }
  }
  return {
    power,
    enteredLeft,
    enteredRight,
    captured,
    remaining: world.balls.length,
    samples,
  };
}

console.log(JSON.stringify({ left: trace(0.4), right: trace(0.9) }, null, 2));
