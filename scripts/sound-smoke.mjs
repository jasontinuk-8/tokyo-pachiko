import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import assert from "node:assert/strict";

const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:["--no-sandbox","--disable-gpu"]});
try{
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  // Use the real Web Audio graph. Only the system voice list and speech
  // sink are simulated, so the test works on a machine without Japanese TTS.
  await p.addInitScript(()=>{
    window.toneLog=[];window.voiceLog=[];
    const start=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...args){
      window.toneLog.push(this.frequency.value);
      return start.apply(this,args);
    };
    Object.defineProperty(window,"speechSynthesis",{configurable:true,value:{
      getVoices:()=>[{lang:"en-GB",localService:true},{lang:"ja-JP",localService:true}],
      speak:u=>window.voiceLog.push([u.lang,u.text]),cancel:()=>{}
    }});
    Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,value:class{
      constructor(text){this.text=text;}
    }});
  });
  await p.goto(pathToFileURL(resolve("tokyo-neon.html")).href+"?skin=hd&playtest=1");
  await p.waitForFunction(()=>document.querySelector(".game-stage img").naturalWidth===1344);
  const tap=id=>p.locator("#"+id).tap();
  const log=()=>p.evaluate(()=>[window.toneLog,window.voiceLog]);
  await tap("trayRight");await tap("trayLeft");
  await p.waitForFunction(()=>window.toneLog.length>=4);
  const [directions,voices]=await log();
  assert.deepEqual(directions,[988,1480,1319,880]);
  assert.deepEqual(voices,[["ja-JP","右打ち"],["ja-JP","左打ち"]]);
  await tap("retroItem");await tap("retroMute");await tap("retroRight");
  assert.deepEqual(await log(),[directions,voices]);
  await tap("retroMute");await tap("retroVoice");await tap("retroLeft");
  await p.waitForFunction(()=>window.toneLog.length>4);
  assert.deepEqual((await log())[1],voices);
  await tap("retroVoice");await tap("resumeGame");
  await tap("retroBall");await tap("retroPlay");
  await p.waitForFunction(()=>window.__PACHINKO__.game.world.nextId>7,null,{timeout:60000});
  await tap("retroStop");
  const [tones]=await log();
  assert(tones.some(h=>h>2000),"No bright pin resonance");
  assert(tones.some(h=>h>605&&h<645),"No wheel resonance");
  await p.evaluate(()=>{const game=window.__PACHINKO__.game;game.debugStartFever(true);game.dropInto("attacker");});
  await p.waitForFunction(()=>window.toneLog.some(h=>h>1110&&h<1270));
  await p.reload();
  await p.waitForFunction(()=>document.querySelector(".game-stage img").naturalWidth===1344);
  await tap("trayLeft");
  await p.evaluate(()=>{
    const g=window.__PACHINKO__.game;
    g.forceOutcome("jackpot");g.dropInto("heso");
    for(let i=0;i<390;i++)g.tick(1/60);
  });
  await p.waitForFunction(()=>window.voiceLog.some(([lang,text])=>lang==="ja-JP"&&text==="大当たり！"));
  assert.deepEqual(errors,[]);
  console.log("Web Audio, aim buttons, muted controls, voice switch and simulated ja-JP system voice passed");
}finally{await b.close();}
