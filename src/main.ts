import "./style.css";
import { attachCabinet } from "./skin/cabinet";
import { PLAY_H, PLAY_W, TRAY_H, TRAY_W } from "./game/constants";
import { ParlourAudio } from "./game/audio";
import { drawPlayfield } from "./game/render";
import { PachinkoGame } from "./game/state";
import { drawTray } from "./game/trayRender";

const app = document.querySelector<HTMLDivElement>("#app")!;

app.innerHTML = `
  <main class="parlour">
    <div class="cabinet" id="cabinet">
      <div class="led-strip" aria-hidden="true"></div>
      <header class="marquee">
        <div class="crown-wing left" aria-hidden="true"></div>
        <div class="brand"><span>東京ネオン</span><h1>TOKYO <em>祭</em></h1><small>MATSURI · パチンコ</small></div>
        <div class="crown-wing right" aria-hidden="true"></div>
      </header>
      <div class="ic-bar">
        <span class="ic-chip" aria-hidden="true">IC</span>
        <span>IC 残高 <strong id="icYen">¥10000</strong></span>
        <span>持ち玉 <strong id="ballCountTop">0</strong></span>
        <button id="oddsBtn" class="odds-toggle" type="button">Showcase</button>
      </div>
      <div class="play-wrap">
        <div class="rail left" aria-hidden="true"></div>
        <canvas id="playfield" width="${PLAY_W}" height="${PLAY_H}" aria-label="柏青哥鋼珠盤面"></canvas>
        <div class="rail right" aria-hidden="true"></div>
      </div>
      <div class="tray-wrap">
        <canvas id="tray" width="${TRAY_W}" height="${TRAY_H}" aria-label="上皿及下皿鋼珠"></canvas>
      </div>
      <div class="controls">
        <div class="mode-line"><strong id="modeLabel">左打ち</strong><span id="modeHint">左打ち · 目標ヘソ</span><span class="live-light"></span></div>
        <div class="stats">
          <div class="stat"><span>鋼珠</span><strong id="ballCount">0</strong></div>
          <div class="stat"><span>大当たり</span><strong id="bonusCount">0</strong></div>
          <div class="stat"><span>連莊</span><strong id="feverStreak">0</strong></div>
          <div class="stat"><span>保留</span><strong id="reserveCount">0</strong></div>
        </div>
        <div class="operation">
          <div class="panel">
            <div class="power-row">
              <label for="powerSlider"><span>發射強度</span><span id="powerLabel">40%</span></label>
              <input id="powerSlider" type="range" min="0" max="100" value="40" />
              <div class="power-presets"><button id="leftBtn" type="button">◀ 左打ち</button><button id="rightBtn" type="button">右打ち ▶</button></div>
            </div>
            <div class="actions">
              <button id="rentBtn" class="rent" type="button">玉貸し +125</button>
              <button id="autoBtn" type="button">自動連射</button>
              <button id="fireBtn" class="fire" type="button">按住發射</button>
              <button id="muteBtn" type="button">音效 ON</button>
            </div>
          </div>
          <div class="handle-wrap">
            <button class="push-btn" id="pushBtn" type="button">PUSH</button>
            <div class="handle" id="handle" aria-label="旋轉把手"><div class="handle-grip" id="handleGrip"></div></div>
          </div>
        </div>
        <div class="hint">模擬遊戲 · 虛擬玉貸し · 不涉及真金錢</div>
      </div>
    </div>
  </main>
`;

const canvas = document.querySelector<HTMLCanvasElement>("#playfield")!;
const ctx = canvas.getContext("2d")!;
const trayCanvas = document.querySelector<HTMLCanvasElement>("#tray")!;
const trayCtx = trayCanvas.getContext("2d")!;
const game = new PachinkoGame({ seed: Date.now() % 1_000_000 });
game.setPower(0.4);
const audio = new ParlourAudio();

const cabinet = document.querySelector<HTMLDivElement>("#cabinet")!;
const handle = document.querySelector<HTMLDivElement>("#handle")!;
const grip = document.querySelector<HTMLDivElement>("#handleGrip")!;
const slider = document.querySelector<HTMLInputElement>("#powerSlider")!;
const powerLabel = document.querySelector<HTMLSpanElement>("#powerLabel")!;
const fireBtn = document.querySelector<HTMLButtonElement>("#fireBtn")!;
const autoBtn = document.querySelector<HTMLButtonElement>("#autoBtn")!;
const muteBtn = document.querySelector<HTMLButtonElement>("#muteBtn")!;
const rentBtn = document.querySelector<HTMLButtonElement>("#rentBtn")!;
const oddsBtn = document.querySelector<HTMLButtonElement>("#oddsBtn")!;
const pushBtn = document.querySelector<HTMLButtonElement>("#pushBtn")!;

function syncHud(snap = game.snapshot()): void {
  document.querySelector("#ballCount")!.textContent = String(snap.balls);
  document.querySelector("#ballCountTop")!.textContent = String(snap.balls);
  document.querySelector("#bonusCount")!.textContent = String(snap.bonusCount);
  document.querySelector("#feverStreak")!.textContent = String(snap.feverStreak);
  document.querySelector("#reserveCount")!.textContent = String(snap.reserved);
  document.querySelector("#icYen")!.textContent = `¥${snap.icYen}`;
  powerLabel.textContent = `${Math.round(snap.power * 100)}%`;
  slider.value = String(Math.round(snap.power * 100));
  grip.style.transform = `rotate(${snap.power * 270}deg)`;
  autoBtn.classList.toggle("active", snap.autoFire);
  muteBtn.textContent = snap.muted ? "音效 OFF" : "音效 ON";
  oddsBtn.textContent = snap.oddsMode === "fun" ? "Showcase" : "甘デジ 1/99";
  oddsBtn.classList.toggle("active", snap.oddsMode === "amadeji");
  pushBtn.classList.toggle("ready", snap.pushReady);
  cabinet.classList.toggle("fever", snap.mode === "fever" || snap.mode === "jackpot");
  cabinet.classList.toggle("rush", snap.mode === "rush");
  cabinet.classList.toggle("reach", snap.mode === "superReach");
  document.querySelector("#modeLabel")!.textContent = snap.mode === "fever" || snap.mode === "jackpot" ? "FEVER" : snap.mode === "rush" ? "RUSH / ST" : snap.mode === "superReach" ? "SUPER REACH" : snap.power >= .74 ? "右打ち" : "左打ち";
  document.querySelector("#modeHint")!.textContent = snap.pushReady ? "按 PUSH!" : snap.promptRight ? "請轉右打ち · アタッカー" : snap.promptLeft ? "請返回左打ち" : snap.power >= .74 ? "右路 · スルー" : "左打ち · 目標ヘソ";
  rentBtn.disabled = snap.icYen < 500;
  autoBtn.setAttribute("aria-pressed",String(snap.autoFire));
  muteBtn.setAttribute("aria-pressed",String(snap.muted));
  document.querySelector("#leftBtn")!.classList.toggle("active",snap.power<.74);
  document.querySelector("#rightBtn")!.classList.toggle("active",snap.power>=.74);
}

function fitCanvas(
  target: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  logicalW: number,
  logicalH: number,
): void {
  const wrap = target.parentElement!;
  const rect = wrap.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = Math.min(rect.width / logicalW, rect.height / logicalH) * 0.995;
  const cssW = Math.max(1, Math.floor(logicalW * scale));
  const cssH = Math.max(1, Math.floor(logicalH * scale));
  target.style.width = `${cssW}px`;
  target.style.height = `${cssH}px`;
  target.width = Math.floor(cssW * dpr);
  target.height = Math.floor(cssH * dpr);
  context.setTransform(target.width / logicalW, 0, 0, target.height / logicalH, 0, 0);
}

function resizeCanvas(): void {
  fitCanvas(canvas, ctx, PLAY_W, PLAY_H);
  fitCanvas(trayCanvas, trayCtx, TRAY_W, TRAY_H);
  if (trayCanvas.width > 1) drawTray(trayCtx, game.tray, 0, true);
}

async function unlockAudio(): Promise<void> {
  try { await audio.unlock(); } catch { /* Audio may be unavailable; gameplay still works. */ }
  audio.setMuted(game.muted);
}

const skin = attachCabinet(app, game, unlockAudio, audio, resizeCanvas);

function setPower(power: number): void {
  game.setPower(power);
  syncHud();
}

slider.addEventListener("input", () => {
  setPower(Number(slider.value) / 100);
});

let handleDragging = false;
function powerFromPointer(ev: PointerEvent): number {
  const rect = handle.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const ang = Math.atan2(ev.clientY - cy, ev.clientX - cx);
  let deg = (ang * 180) / Math.PI + 90;
  if (deg < 0) deg += 360;
  return Math.max(0, Math.min(1, deg / 270));
}

handle.addEventListener("pointerdown", (ev) => {
  handleDragging = true;
  handle.setPointerCapture(ev.pointerId);
  void unlockAudio();
  setPower(powerFromPointer(ev));
  game.setFiring(true);
});
handle.addEventListener("pointermove", (ev) => {
  if (!handleDragging) return;
  setPower(powerFromPointer(ev));
});
function endHandle(ev: PointerEvent): void {
  if (!handleDragging) return;
  handleDragging = false;
  try {
    handle.releasePointerCapture(ev.pointerId);
  } catch {
    /* already released */
  }
  game.setFiring(false);
}
handle.addEventListener("pointerup", endHandle);
handle.addEventListener("pointercancel", endHandle);
handle.addEventListener("lostpointercapture", endHandle);

fireBtn.addEventListener("pointerdown", (ev) => {
  fireBtn.setPointerCapture(ev.pointerId);
  void unlockAudio();
  game.setFiring(true);
});
for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
  fireBtn.addEventListener(event, () => game.setFiring(false));
}
document.querySelector("#leftBtn")!.addEventListener("click", () => {setPower(.4);audio.direction(false);});
document.querySelector("#rightBtn")!.addEventListener("click", () => {setPower(.9);audio.direction(true);});
window.addEventListener("blur", () => { handleDragging = false; game.setFiring(false); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { game.setFiring(false); game.autoFire = false; }
});

autoBtn.addEventListener("click", async () => {
  await unlockAudio();
  game.toggleAutoFire();
  syncHud();
});
muteBtn.addEventListener("click", async () => {
  await unlockAudio();
  game.toggleMute();
  audio.setMuted(game.muted);
  syncHud();
});
rentBtn.addEventListener("click", async () => {
  await unlockAudio();
  game.rentBalls();
  syncHud();
});
oddsBtn.addEventListener("click", () => {
  game.setOddsMode(game.oddsMode === "fun" ? "amadeji" : "fun");
  syncHud();
});
pushBtn.addEventListener("click", async () => {
  await unlockAudio();
  game.pressPush();
  syncHud();
});

window.addEventListener("keydown", (ev) => {
  if (skin.active()) return;
  if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLButtonElement) return;
  if (ev.repeat && ev.code !== "Space") return;
  void unlockAudio();
  if (ev.code === "ArrowLeft") setPower(game.power - 0.04);
  if (ev.code === "ArrowRight") setPower(game.power + 0.04);
  if (ev.code === "Space") {
    ev.preventDefault();
    game.setFiring(true);
  }
  if (ev.code === "KeyA") {
    game.toggleAutoFire();
    syncHud();
  }
  if (ev.code === "KeyP") game.pressPush();
  if (ev.code === "KeyR") game.rentBalls();
});
window.addEventListener("keyup", (ev) => {
  if (ev.code === "Space") game.setFiring(false);
});

window.addEventListener("resize", resizeCanvas);
window.addEventListener("orientationchange", resizeCanvas);
new ResizeObserver(resizeCanvas).observe(cabinet);

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let last = performance.now();
let lastHud = 0;
let accumulator = 0;
const STEP = 1/60;
function frame(now: number): void {
  if (skin.paused()) { last=now; requestAnimationFrame(frame); return; }
  accumulator += Math.min(0.067, Math.max(0,(now-last)/1000));
  last=now;
  while(accumulator + 1e-8 >= STEP){game.tick(STEP);accumulator-=STEP;}
  const events=game.drainEvents();
  audio.handle(events);
  const snap = game.snapshot();
  const visualTime = reducedMotion.matches ? 0 : now / 1000;
  skin.draw(snap,events,visualTime);
  if (!skin.active()) {
    drawPlayfield(ctx, game.world, snap, visualTime);
    drawTray(trayCtx, game.tray, visualTime);
    if (now-lastHud > 90) {syncHud(snap);lastHud=now;}
  }
  requestAnimationFrame(frame);
}

resizeCanvas();
syncHud();
requestAnimationFrame(frame);

declare global {
  interface Window {
    __PACHINKO__?: {
      game: PachinkoGame;
      snapshot: () => ReturnType<PachinkoGame["snapshot"]>;
      setPower: (p: number) => void;
      launch: () => boolean;
      forceFever: () => void;
      dropHeso: () => void;
      rent: () => boolean;
      push: () => boolean;
      trayBalls: () => number;
    };
  }
}

if (import.meta.env.DEV || new URLSearchParams(location.search).has("playtest")) window.__PACHINKO__ = {
  game,
  snapshot: () => game.snapshot(),
  setPower: (p) => setPower(p),
  launch: () => game.launchOnce(),
  forceFever: () => game.debugStartFever(true),
  dropHeso: () => game.dropInto("heso"),
  rent: () => game.rentBalls(),
  push: () => game.pressPush(),
  trayBalls: () => game.tray.balls.length,
};
