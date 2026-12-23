import { chromium } from "playwright";
import fs from "node:fs";

const outDir = "/tmp/pachinko-shots";
fs.mkdirSync(outDir, { recursive: true });

async function shot(page, name) {
  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: false });
}

async function runViewport(browser, name, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.goto("http://127.0.0.1:4173/?playtest=1&skin=matsuri", { waitUntil: "networkidle" });
  await page.waitForTimeout(350);

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight,
  }));

  await shot(page, `${name}-idle`);

  await page.click("#rentBtn");
  await page.waitForTimeout(1600);
  const afterRent = await page.evaluate(() => ({
    snap: window.__PACHINKO__.snapshot(),
    trayBalls: window.__PACHINKO__.trayBalls(),
    pile: window.__PACHINKO__.game.tray.pileHeight(),
  }));
  await shot(page, `${name}-rent-tray`);

  await page.evaluate(() => {
    const api = window.__PACHINKO__;
    api.setPower(0.4);
    api.game.setFiring(true);
  });
  await page.waitForTimeout(2200);
  await page.evaluate(() => window.__PACHINKO__.game.setFiring(false));
  const left = await page.evaluate(() => window.__PACHINKO__.snapshot());
  await shot(page, `${name}-left-shoot`);

  await page.evaluate(() => {
    window.__PACHINKO__.dropHeso();
    window.__PACHINKO__.dropHeso();
    window.__PACHINKO__.dropHeso();
  });
  await page.waitForTimeout(400);
  const reserve = await page.evaluate(() => window.__PACHINKO__.snapshot());
  await shot(page, `${name}-reserve`);

  await page.evaluate(() => window.__PACHINKO__.forceFever());
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    window.__PACHINKO__.setPower(0.92);
    window.__PACHINKO__.game.autoFire = true;
  });
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    window.__PACHINKO__.dropIntoAttacker = null;
    window.__PACHINKO__.game.dropInto("attacker");
    window.__PACHINKO__.game.dropInto("attacker");
  });
  await page.waitForTimeout(1400);
  const fever = await page.evaluate(() => ({
    snap: window.__PACHINKO__.snapshot(),
    trayBalls: window.__PACHINKO__.trayBalls(),
    pile: window.__PACHINKO__.game.tray.pileHeight(),
  }));
  await shot(page, `${name}-fever-tray`);

  const layout = await page.evaluate(() => {
    const cabinet = document.querySelector(".cabinet").getBoundingClientRect();
    const handle = document.querySelector("#handle").getBoundingClientRect();
    const canvas = document.querySelector("#playfield").getBoundingClientRect();
    const tray = document.querySelector("#tray").getBoundingClientRect();
    const rent = document.querySelector("#rentBtn").getBoundingClientRect();
    return {
      cabinet,
      handle,
      canvas,
      tray,
      rent,
      handleVisible: handle.bottom <= window.innerHeight + 1 && handle.top >= 0,
      canvasVisible: canvas.height > 160 && canvas.width > 140,
      trayVisible: tray.height > 50 && tray.bottom <= window.innerHeight + 1 && tray.top >= 0,
      rentVisible: rent.bottom <= window.innerHeight + 1 && rent.top >= 0,
      cabinetFits:
        cabinet.top >= -1 &&
        cabinet.bottom <= window.innerHeight + 1 &&
        cabinet.left >= -1 &&
        cabinet.right <= window.innerWidth + 1,
    };
  });

  await page.close();
  return { name, viewport, overflow, afterRent, left, reserve, fever, layout, errors };
}

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {}),
  args: ["--no-sandbox", "--disable-gpu"],
});

const desktop = await runViewport(browser, "desktop", { width: 1280, height: 720 });
const desktopWide = await runViewport(browser, "desktop-wide", { width: 1920, height: 1080 });
const mobile = await runViewport(browser, "mobile", { width: 390, height: 844 });
await browser.close();

const report = { desktop, desktopWide, mobile };
fs.writeFileSync(`${outDir}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
