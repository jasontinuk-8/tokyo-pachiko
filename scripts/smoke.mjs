import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:["--no-sandbox","--disable-gpu"]});
const result=[];
try {
  for(const [name,width,height] of [["desktop",1280,720],["wide",1920,1080],["iphone",390,844],["compact",320,568],["landscape",844,390]]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:name==="iphone"||name==="compact"||name==="landscape"});
    const errors=[];page.on("pageerror",e=>errors.push(String(e)));
    await page.goto(pathToFileURL(resolve("tokyo-neon.html")).href+"?playtest=1&skin=matsuri");
    const layout=await page.evaluate(()=>{
      const selectors=["#cabinet","#playfield","#tray","#rentBtn","#fireBtn","#pushBtn","#handle","#autoBtn","#powerSlider","#leftBtn","#rightBtn"];
      return selectors.map(sel=>{const r=document.querySelector(sel).getBoundingClientRect();return {sel,w:Math.round(r.width),h:Math.round(r.height),fits:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};});
    });
    assert(layout.every(x=>x.fits&&x.w>0&&x.h>0),JSON.stringify(layout));
    await page.locator("#rentBtn").click();await page.locator("#rentBtn").click();
    await page.waitForTimeout(550);
    await page.locator("#rightBtn").click();
    assert.equal(await page.evaluate(()=>window.__PACHINKO__.snapshot().power),.9);
    await page.locator("#leftBtn").click();
    assert.equal(await page.evaluate(()=>window.__PACHINKO__.snapshot().power),.4);
    await page.locator("#autoBtn").click();
    await page.waitForTimeout(900);
    await page.locator("#autoBtn").click();
    const state=await page.evaluate(()=>{let a=window.__PACHINKO__;return {balls:a.game.balls,stock:a.game.tray.total,lower:a.game.tray.lowerBalls.length,launched:a.game.world.nextId-1,ic:a.game.icYen};});
    assert.equal(state.balls,state.stock);assert.equal(state.ic,9000);assert(state.launched>0);
    assert.equal(errors.length,0,errors.join("\n"));
    if(name==="iphone"||name==="desktop")await page.screenshot({path:"/tmp/pachinko-"+name+"-final.png"});
    result.push({name,width,height,layout,state,errors});await page.close();
  }
  console.log(JSON.stringify(result,null,2));
} finally {await browser.close();}
