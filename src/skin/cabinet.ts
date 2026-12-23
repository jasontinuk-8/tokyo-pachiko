import "./skin.css";
import original from "./original.b64?raw";
import hdURL from "./hd.b64?url&no-inline";
import { drawLive, WIDTH, HEIGHT } from "./display";
import { drawTray } from "../game/trayRender";
import type { GameEvent, GameSnapshot, PachinkoGame } from "../game/state";
import { RENT_YEN, RIGHT_POWER_MIN, LEFT_SHOOT_POWER, RIGHT_SHOOT_POWER } from "../game/constants";

type Quality = "original"|"hd";

const portrait = matchMedia("(max-aspect-ratio:4/5)");

export function attachCabinet(
  root:HTMLElement, game:PachinkoGame, unlock:()=>Promise<void>,
  changeVolume:()=>void, refit:()=>void
){
  const query=new URLSearchParams(location.search);
  const section=document.createElement("main");
  section.className="retro";
  section.setAttribute("aria-label","Tokyo Pachiko");
  section.innerHTML=`
  <section class="game-stage" aria-label="柏青哥機台">
    <img alt="柏青哥盤面" width="256" height="223" draggable="false" />
    <canvas class="live-glass" width="1024" height="892" aria-hidden="true"></canvas>
  </section>
  <aside class="drawer" hidden aria-label="鋼珠盤">
    <div class="drawer-top">
      <span id="retroCredit"></span><span id="retroStock"></span><span id="retroBonuses"></span>
      <button aria-label="收起鋼珠盤" id="hideTray">×</button>
    </div>
    <canvas id="liveTray" width="800" height="256" aria-label="上皿及下皿鋼珠"></canvas>
    <div class="drawer-controls">
      <button id="trayLeft">◀ 左打ち</button><button id="trayFire">連射</button>
      <button id="trayRight">右打ち ▶</button>
    </div>
  </aside>
  <dialog class="detail" aria-labelledby="itemTitle">
    <header><h2 id="itemTitle">遊戲設定</h2><button id="closeItems" aria-label="關閉">×</button></header>
    <div class="readout"><span>IC <b id="balance"></b></span><span>持ち玉 <b id="stock"></b></span><span>大当たり <b id="wins"></b></span><span>連莊 <b id="streak"></b></span></div>
    <div class="short-row">
      <div class="settings-row"><button id="originalSkin">原圖</button><button id="hdSkin">高清</button><button id="festivalSkin">東京祭</button></div>
      <div class="settings-row"><button id="retroMute"></button><button id="retroOdds"></button></div>
    </div>
    <label for="retroPower">發射強度 <b id="retroPercent"></b></label>
    <input id="retroPower" type="range" min="8" max="100" step="1" />
    <div class="settings-row"><button id="retroLeft">◀ 左打ち</button><button id="retroRight">右打ち ▶</button></div>
    <p>PLAY 連射，STOP 停射。BALL 用虛擬 ¥500 借 125 粒珠，LOOK 睇上皿同下皿。撳盤面左、右邊切換打點，或按住右下角旋鈕拖動調校力度。見到 PUSH 就撳中間個屏幕。</p>
    <button class="go" id="resumeGame">返回遊戲</button>
  </dialog>`;
  root.append(section);
  const node=<T extends HTMLElement=HTMLButtonElement>(selector:string)=>section.querySelector<T>(selector)!;
  const stage=node<HTMLElement>(".game-stage"), img=node<HTMLImageElement>("img");
  const live=node<HTMLCanvasElement>(".live-glass"), ctx=live.getContext("2d")!;
  const drawer=node<HTMLElement>(".drawer"), tray=node<HTMLCanvasElement>("#liveTray").getContext("2d")!;
  const dialog=node<HTMLDialogElement>("dialog");
  const slider=node<HTMLInputElement>("#retroPower");
  tray.scale(2,2);
  let quality:Quality=query.get("skin")==="hd"?"hd":"original";
  let retro=query.get("skin")!=="matsuri";
  let played=false, hasSpun=false, startedAt=0, message="", messageEnd=0;
  let trayPinned=false, peekUntil=0, lastHud=-Infinity, dialPointer:number|null=null;
  let dialY=0, dialPower=0;

  const text=(id:string,value:string)=>{
    const e=node(id); if(e.textContent!==value) e.textContent=value;
  };
  const mark=(id:string,active:boolean)=>node(id).setAttribute("aria-pressed",String(active));
  function messageFor(value:string,seconds=1.25){
    message=value;messageEnd=game.world.time+seconds;
  }
  // The opening view always uses the supplied pixels. Only fetch the larger
  // reconstruction on request. The offline build already contains its data.
  let hdData=document.getElementById("hd-panel")?.textContent?.trim();
  async function qualitySelect(q:Quality){
    quality=q;
    mark("#originalSkin",q==="original");mark("#hdSkin",q==="hd");
    if(q==="hd"&&!hdData){
      text("#hdSkin","載入中…");
      try {
        const response=await fetch(hdURL);
        if(!response.ok)throw new Error("Panel unavailable");
        hdData=(await response.text()).trim();
        text("#hdSkin","高清");
      } catch {
        if(quality==="hd")void qualitySelect("original");
        text("#hdSkin","重試高清");
        return;
      }
    }
    if(q!==quality)return;
    img.dataset.quality=q;
    img.src="data:image/webp;base64,"+(q==="original"?original.trim():hdData);
  }
  img.addEventListener("error",()=>{if(quality==="hd"){hdData=undefined;void qualitySelect("original");text("#hdSkin","重試高清");}});
  const initial=quality;
  void qualitySelect("original");
  if(initial==="hd")void qualitySelect("hd");

  function fit(){
    if(!retro)return;
    const dpr=Math.min(devicePixelRatio||1,3);
    const size=stage.getBoundingClientRect();
    const w=Math.max(1,Math.round(size.width*dpr)),h=Math.max(1,Math.round(size.height*dpr));
    if(live.width!==w||live.height!==h){live.width=w;live.height=h;}
    ctx.setTransform(w/WIDTH,0,0,h/HEIGHT,0,0);
  }
  function trayLayout(){
    (portrait.matches?section:stage).append(drawer);
    if(played)trayPinned=portrait.matches;
    fit();
  }
  trayLayout();
  new ResizeObserver(fit).observe(stage);
  portrait.addEventListener("change",trayLayout);
  window.addEventListener("resize",fit);

  function key(id:string,title:string,x:number,y:number,w:number,h:number,action?:()=>void,kind="key"){
    const b=document.createElement("button");
    b.type="button";b.id=id;b.className="hotspot "+kind;
    b.title=title;b.setAttribute("aria-label",title);
    Object.assign(b.style,{left:x/WIDTH*100+"%",top:y/HEIGHT*100+"%",width:w/WIDTH*100+"%",height:h/HEIGHT*100+"%"});
    if(action)b.addEventListener("click",action);
    stage.insertBefore(b,stage.querySelector(".drawer"));
    return b;
  }
  function start(){
    void unlock();
    if(!played){
      played=true;startedAt=game.world.time;section.classList.add("played");
      trayPinned=portrait.matches;
    }
    lastHud=-Infinity;
  }
  function stop(){
    game.autoFire=false;game.setFiring(false);dialPointer=null;
  }
  function borrow(){
    start();
    if(!game.rentBalls()){
      messageFor("IC 残高不足",2.5);return false;
    }
    messageFor("+125");return true;
  }
  function available(){
    if(game.balls>0)return true;
    if(game.rentCount===0)return borrow();
    messageFor(game.icYen>=RENT_YEN?"BALL ↓":"IC 残高不足",2);return false;
  }
  function play(){
    start();
    if(game.pushReady){game.pressPush();return;}
    if(available())game.autoFire=true;
  }
  function aim(right:boolean){
    game.setPower(right?RIGHT_SHOOT_POWER:LEFT_SHOOT_POWER);
    if(!dialog.open){start();messageFor(right?"右打ち ▶":"◀ 左打ち",.9);}
    sync();
  }
  function openItems(){
    game.setFiring(false);dialPointer=null;sync();dialog.showModal();
  }
  function look(){
    const visible=!drawer.hidden;
    start();trayPinned=!visible;peekUntil=0;
    if(visible)drawer.hidden=true;
  }
  const playKey=key("retroPlay","PLAY · 自動連射",196,94.5,48,17.6,play);
  const ballKey=key("retroBall","BALL · 玉貸し +125",196,112.1,48,15.8,borrow);
  const lookKey=key("retroLook","LOOK · 上皿及下皿",196,127.9,48,16,look);
  key("retroItem","ITEM · 遊戲設定",196,143.9,48,16,openItems);
  key("retroStop","STOP · 停止發射",196,159.9,48,18,()=>{stop();if(played)messageFor("停止",.7);});
  key("aimLeft","左打ち",17,34,56,132,()=>aim(false),"aim");
  key("aimRight","右打ち",126,34,49,132,()=>aim(true),"aim");
  const pushKey=key("retroPush","PUSH",73,67,53,50,()=>{if(game.pushReady)game.pressPush();},"push-sensor");
  key("traySlot","查看鋼珠盤",14,199,40,21,look,"slot");
  key("powerPanel","調校發射強度",194,12,53,26,openItems,"slot");
  const dial=key("retroDial","旋鈕 · 按住發射，上下拖動調校強度",191,184,53,39,undefined,"dial");
  const handleMark=document.createElement("span");handleMark.className="dial-mark";handleMark.hidden=true;dial.append(handleMark);
  dial.addEventListener("pointerdown",e=>{
    if(!e.isPrimary||e.button!==0)return;
    start();if(!available())return;
    dialPointer=e.pointerId;dialY=e.clientY;dialPower=game.power;
    dial.setPointerCapture(e.pointerId);game.setFiring(true);game.launchOnce();
  });
  dial.addEventListener("pointermove",e=>{
    if(e.pointerId!==dialPointer)return;
    const d=(dialY-e.clientY)/Math.max(95,stage.clientHeight*.33);
    game.setPower(Math.max(.08,dialPower+d));lastHud=-Infinity;
  });
  const endDial=(e:PointerEvent)=>{if(e.pointerId===dialPointer){game.setFiring(false);dialPointer=null;}};
  for(const type of ["pointerup","pointercancel","lostpointercapture"] as const)dial.addEventListener(type,endDial);
  dial.addEventListener("click",e=>{if(e.detail===0){start();if(available())game.launchOnce();}});

  node("#hideTray").onclick=look;
  node("#trayLeft").onclick=node("#retroLeft").onclick=()=>aim(false);
  node("#trayRight").onclick=node("#retroRight").onclick=()=>aim(true);
  node("#trayFire").onclick=()=>{if(game.pushReady||!game.autoFire)play();else stop();};
  node("#originalSkin").onclick=()=>qualitySelect("original");
  node("#hdSkin").onclick=()=>qualitySelect("hd");
  node("#retroMute").onclick=()=>{game.toggleMute();changeVolume();sync();};
  node("#retroOdds").onclick=()=>{game.setOddsMode(game.oddsMode==="fun"?"amadeji":"fun");sync();};
  slider.oninput=()=>{game.setPower(+slider.value/100);sync();};
  node("#closeItems").onclick=node("#resumeGame").onclick=()=>dialog.close();
  dialog.addEventListener("click",e=>{
    const r=dialog.getBoundingClientRect();
    if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
  });
  const back=document.createElement("button");
  back.id="returnToRetro";back.title="返回原圖機台";back.setAttribute("aria-label",back.title);
  root.querySelector(".marquee")!.append(back);
  function switchView(next:boolean){
    if(dialog.open)dialog.close();
    game.setFiring(false);retro=next;root.dataset.view=next?"retro":"matsuri";
    if(next){
      if(game.rentCount||game.balls||game.mode!=="idle")start();
      fit();
    }else refit();
  }
  back.onclick=()=>switchView(true);
  node("#festivalSkin").onclick=()=>switchView(false);
  switchView(retro);
  sync();

  function sync(){
    const pct=Math.round(game.power*100);
    slider.value=String(pct);text("#retroPercent",pct+"%");
    text("#balance","¥"+game.icYen);text("#stock",String(game.balls));
    text("#wins",String(game.bonusCount));text("#streak",String(game.feverStreak));
    text("#retroMute",game.muted?"音效 OFF":"音效 ON");
    text("#retroOdds",game.oddsMode==="fun"?"Showcase":"甘デジ 1/99");
    for(const k of ["#retroLeft","#trayLeft"])mark(k,game.power<RIGHT_POWER_MIN);
    for(const k of ["#retroRight","#trayRight"])mark(k,game.power>=RIGHT_POWER_MIN);
    text("#retroCredit","IC ¥"+game.icYen);
    text("#retroStock","持ち玉 "+game.balls);text("#retroBonuses","大当たり "+game.bonusCount);
    text("#trayFire",game.pushReady?"PUSH":game.autoFire?"停射":"連射");
    playKey.classList.toggle("on",game.autoFire);
    playKey.setAttribute("aria-pressed",String(game.autoFire));
    ballKey.setAttribute("aria-disabled",String(game.icYen<RENT_YEN));
    pushKey.classList.toggle("ready",game.pushReady);
    pushKey.disabled=!game.pushReady;
    lookKey.setAttribute("aria-expanded",String(!drawer.hidden));
    handleMark.hidden=!played;
    handleMark.style.transform="rotate("+(game.power*240-120)+"deg)";
  }
  window.addEventListener("keydown",e=>{
    if(!retro||dialog.open||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.target instanceof HTMLInputElement)return;
    if(e.repeat)return;
    switch(e.code){
      case "KeyA":if(game.autoFire)stop();else play();break;
      case "ArrowLeft":aim(false);break;
      case "ArrowRight":aim(true);break;
      case "Space":
        if(e.target instanceof HTMLButtonElement&&e.target.matches(":focus-visible"))return;
        start();if(available()){game.setFiring(true);game.launchOnce();}break;
      case "KeyR":borrow();break;
      case "KeyP":game.pressPush();break;
      case "KeyL":look();break;
      case "KeyI":openItems();break;
      case "Escape":if(!drawer.hidden)look();else stop();break;
      default:return;
    }
    e.preventDefault();
  });
  window.addEventListener("blur",()=>{dialPointer=null;game.setFiring(false);});

  function draw(s:GameSnapshot, events:GameEvent[], time:number){
    if(events.some(e=>e.type==="spinStart")||s.mode!=="idle")hasSpun=true;
    if(!retro)return;
    if(!played&&!events.length)return;
    if(!played)start();
    for(const e of events){
      if(e.type==="rent"&&!game.autoFire&&!game.firing)peekUntil=game.world.time+2.6;
      if(e.type==="feverHit")messageFor("+15",.65);
      if(e.type==="launch"&&s.balls===0){game.autoFire=false;messageFor("BALL ↓",2);}
    }
    if((s.autoFire||s.firing)&&!trayPinned)peekUntil=0;
    const showTray=trayPinned||game.world.time<peekUntil;
    if(drawer.hidden===showTray){drawer.hidden=!showTray;lastHud=-Infinity;}
    if(showTray)drawTray(tray,game.tray,s,time);
    if(game.world.time-lastHud>.08){sync();lastHud=game.world.time;}
    const elapsed=game.world.time-startedAt;
    drawLive(ctx,game.world,s,time,elapsed,hasSpun,game.world.time<messageEnd?message:"");
  }
  return {active:()=>retro, paused:()=>dialog.open,draw};
}
