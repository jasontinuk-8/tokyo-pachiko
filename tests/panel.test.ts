import { describe, it, expect, vi } from "vitest";
import { createWorld, spawnBall, stepWorld } from "../src/game/physics";
import { mulberry32 } from "../src/game/rng";
import { projectedPosition, retroPins } from "../src/skin/display";

describe("illustrated machine", () => {
  it("places raised colliders within the board and clear of the reel display", () => {
    const pins=retroPins();
    expect(pins.length).toBeGreaterThan(100);
    for (const pin of pins) {
      const {x,y}=projectedPosition({...pin,power:.4,skyRouted:true},false);
      expect(x>=18&&x<=176&&y>35&&y<167).toBe(true);
      expect(x>80&&x<120&&y>75&&y<109).toBe(false);
    }
  });

  it("reaches the chucker, through gate and attacker without forced captures", () => {
    const random=vi.spyOn(Math,"random").mockImplementation(mulberry32(71));
    try {
      for (const power of [.4,.9]){
        const world=createWorld(power>.8);
        world.pins=retroPins();
        const captures=new Set<string>();
        let repeatedContacts=0;
        for(let frame=0;frame<60*25;frame++) {
          if(!(frame%32))spawnBall(world,power);
          stepWorld(world,1/60);
          for(const hit of world.hits)if(hit.kind==="pin"&&Math.abs(hit.x-200)<15&&hit.y>280&&hit.y<310)repeatedContacts++;
          for(const c of world.captures)captures.add(c.kind);
        }
        if(power<.8){
          expect(captures.has("heso")).toBe(true);
          // A pin above the feed rail repeatedly strikes a wedged ball.
          expect(repeatedContacts).toBeLessThan(3*world.nextId);
        }
        else {
          expect(captures.has("thru")).toBe(true);
          expect(captures.has("attacker")).toBe(true);
        }
      }
    } finally { random.mockRestore(); }
  });
});
