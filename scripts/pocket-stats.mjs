import { LEFT_SHOOT_POWER, RIGHT_SHOOT_POWER } from "../src/game/constants.ts";
import { createWorld, setAttackerOpen, spawnBall, stepWorld } from "../src/game/physics.ts";

function run(power, n, attackerOpen = false) {
  const counts = {};
  let stuck = 0;
  let left = 0;
  let right = 0;
  for (let i = 0; i < n; i++) {
    const world = createWorld(false);
    if (attackerOpen) setAttackerOpen(world, true);
    spawnBall(world, power);
    let sawLeft = false;
    let sawRight = false;
    let t = 0;
    while (world.balls.length && t < 9) {
      stepWorld(world, 1 / 120);
      const live = world.balls[0];
      if (live?.enteredLeft) sawLeft = true;
      if (live?.enteredRight) sawRight = true;
      t += 1 / 120;
    }
    if (world.balls.length) stuck += 1;
    if (sawLeft) left += 1;
    if (sawRight) right += 1;
    const kind = world.captures[0]?.pocketId ?? "none";
    counts[kind] = (counts[kind] ?? 0) + 1;
  }
  return { power, attackerOpen, counts, stuck, left, right };
}

console.log(
  JSON.stringify(
    {
      left: run(LEFT_SHOOT_POWER, 50),
      right: run(RIGHT_SHOOT_POWER, 50),
      fever: run(RIGHT_SHOOT_POWER, 40, true),
    },
    null,
    2,
  ),
);
