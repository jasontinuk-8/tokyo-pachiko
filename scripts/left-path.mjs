import { createWorld, spawnBall, stepWorld } from "../src/game/physics.ts";

for (let n = 0; n < 6; n++) {
  const world = createWorld(false);
  const ball = spawnBall(world, 0.4);
  let minY = 999;
  let maxX = 0;
  let routed = false;
  let cap = null;
  const samples = [];
  for (let i = 0; i < 600; i++) {
    stepWorld(world, 1 / 120);
    if (world.captures[0]) cap = world.captures[0].pocketId;
    const b = world.balls.find((x) => x.id === ball.id);
    if (!b) break;
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x);
    routed = routed || b.skyRouted;
    if (i % 30 === 0) samples.push([i, +b.x.toFixed(1), +b.y.toFixed(1), +b.vx.toFixed(0), +b.vy.toFixed(0), b.skyRouted]);
  }
  console.log(JSON.stringify({ n, minY: +minY.toFixed(1), maxX: +maxX.toFixed(1), routed, cap, samples }));
}
