import {chromium} from "playwright";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";

const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:["--no-sandbox","--disable-gpu"]});
const url="https://cabinet.test/tokyo-pachiko/";
const original="data:image/webp;base64,"+readFileSync("src/skin/original.b64","utf8").trim();
const errors=[];
try {
  const p=await b.newPage({viewport:{width:256,height:223},hasTouch:true});
  p.setDefaultTimeout(12000);
  p.on("pageerror",e=>errors.push(e.message));
  // Serve the precise Pages build from a subpath without depending on a live deployment.
  await p.route(url+"**",r=>{
    const path=new URL(r.request().url()).pathname.slice("/tokyo-pachiko/".length)||"index.html";
    assert.match(path,/^(index\.html|assets\/[a-zA-Z0-9._-]+)$/);
    return r.fulfill({path:resolve("docs",path)});
  });
  const get=sel=>p.locator(sel);
  const hit=sel=>get(sel).tap();
  const snap=()=>p.evaluate(()=>window.__PACHINKO__.snapshot());
  const state=()=>p.evaluate(()=>{const g=window.__PACHINKO__.game;return {total:g.tray.total,fires:g.world.nextId-1,clock:g.world.time,lower:g.tray.lowerBalls.length};});
  await p.goto(url+"?playtest=1");
  await get(".game-stage img").evaluate(i=>i.decode());
  assert.equal(await get(".game-stage img").getAttribute("src"),original);
  const opening=await p.screenshot();
  const reference=await b.newPage({viewport:{width:256,height:223}});
  await reference.setContent('<body style="margin:0"><img style="display:block" src="'+original+'"></body>');
  await reference.locator("img").evaluate(i=>i.decode());
  assert(opening.equals(await reference.screenshot()),"Idle view must match supplied image at native size");
  await reference.close();
  console.log("Source image and opening screenshot match, 256×223");
  async function fits(){
    const checks=await p.evaluate(()=>{
      const nodes=[...document.querySelectorAll(".game-stage,.hotspot,.drawer:not([hidden]),dialog[open]")];
      return nodes.map(n=>{const r=n.getBoundingClientRect();return {id:n.id||n.className,inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.width>0&&r.height>0};});
    });
    assert(checks.every(c=>c.inside),JSON.stringify(checks.filter(c=>!c.inside)));
    assert(await p.evaluate(()=>document.documentElement.scrollHeight===innerHeight&&document.documentElement.scrollWidth===innerWidth));
  }
  for (const [width,height] of [[1280,720],[1920,1080],[320,568],[844,390],[390,844]]){
    await p.setViewportSize({width,height});
    await fits();
    await hit("#retroItem");
    await get("dialog").waitFor();
    await fits();
    await hit("#resumeGame");
    if (!await get(".drawer").isVisible()) await hit("#retroLook");
    await get(".drawer").waitFor();
    await fits();
    await hit("#retroLook");
    await get(".drawer").waitFor({state:"hidden"});
    console.log("Layout and controls",width,height);
  }
  await p.reload();
  await hit("#retroPlay");
  await p.waitForFunction(()=>window.__PACHINKO__.game.world.nextId>2);
  await hit("#retroStop");
  assert.equal((await snap()).icYen,9500);
  assert.equal((await snap()).autoFire,false);
  await hit("#retroBall");
  assert.equal((await snap()).icYen,9000);
  await p.waitForFunction(()=>window.__PACHINKO__.game.tray.lowerBalls.length>1);
  await fits();
  assert(await p.evaluate(()=>{const g=window.__PACHINKO__.game;return g.balls===g.tray.total;}));
  await hit("#aimRight");assert.equal((await snap()).power,.9);
  await hit("#aimLeft");assert.equal((await snap()).power,.4);
  await hit("#retroItem");
  const paused=await state();
  await hit("#retroMute");assert((await snap()).muted);
  await hit("#retroOdds");assert.equal((await snap()).oddsMode,"amadeji");
  await hit("#hdSkin");
  await p.waitForFunction(()=>document.querySelector(".game-stage img").naturalWidth===1344);
  assert.equal((await state()).clock,paused.clock);
  await hit("#resumeGame");
  await p.setViewportSize({width:844,height:390});await fits();
  const k=await get("#retroDial").boundingBox();
  const fired=(await state()).fires;
  await p.waitForFunction(()=>window.__PACHINKO__.game.world.fireCooldown<=0);
  await p.mouse.move(k.x+k.width/2,k.y+k.height/2);
  await p.mouse.down();await p.mouse.move(k.x+k.width/2,k.y-85);await p.mouse.up();
  assert((await snap()).power>=.74);assert(!(await snap()).firing);assert((await state()).fires>fired);
  await p.evaluate(()=>{const g=window.__PACHINKO__.game;g.debugStartFever(true);g.dropInto("attacker");});
  assert.equal((await snap()).feverHits,1);
  await hit("#retroItem");await hit("#festivalSkin");
  await get("#playfield").waitFor();
  assert.equal((await snap()).mode,"fever");
  await hit("#returnToRetro");await get("#retroPlay").waitFor();
  console.log("Launch, rent, stacking, aim, pause, HD, dial, Fever, skin switching passed");
  await p.goto(pathToFileURL(resolve("tokyo-neon.html")).href+"?playtest=1&skin=hd");
  await p.waitForFunction(()=>document.querySelector(".game-stage img").naturalWidth===1344);
  await p.evaluate(()=>{const g=window.__PACHINKO__.game;g.forceOutcome("jackpot");g.dropInto("heso");for(let i=0;i<5;i++)g.dropInto("heso");});
  assert.equal((await snap()).reserved,4);
  await p.waitForFunction(()=>window.__PACHINKO__.game.pushReady);
  await hit("#retroPush");
  assert(!(await snap()).pushReady);
  assert.equal((await snap()).cutIn,"PUSH成功!!");
  assert.deepEqual(errors,[]);
  console.log("Offline HD, 4 reserves and Super Reach PUSH passed");
} finally {await b.close();}
