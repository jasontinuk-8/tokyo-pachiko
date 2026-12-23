# Tokyo Pachiko · 復古柏青哥

[Original panel](https://jasontinuk-8.github.io/tokyo-pachiko/) · [HD panel](https://jasontinuk-8.github.io/tokyo-pachiko/?skin=hd) · [Matsuri cabinet](https://jasontinuk-8.github.io/tokyo-pachiko/?skin=matsuri)

The 1344 × 1170 HD cabinet redraws the cherry blossoms, samurai, chrome housing and blue dial in the original layout. The pixel edition also uses the new dial. The HD playfield uses 100 brass pins, six red wheels, curved cherry-blossom guides and shaped gate lips. Ball and pin positions use the plate's own coordinates throughout. A short trail follows each steel ball and a spark marks a hard hit. The original pixel edition keeps extra decorative studs on the crown. Matsuri has its own pin layout.

The three 5 × 7 LED reels accelerate and brake independently. A light and a click mark each stop. Matching symbols turn gold on Reach, and Super Reach shows a PUSH countdown in tenths of a second. Reduced motion suppresses sparks, trails and moving light effects.

## Retro controls

- **PLAY** starts continuous fire. If this is your first shot and the tray is empty, it rents 125 balls from the virtual IC card. **STOP** stops firing.
- **BALL** rents 125 more balls for 500 virtual yen. **LOOK** or a tap on the trays opens a close-up. The game keeps running and returns to the board automatically when a PUSH is due. On tall phones the upper and lower trays stack vertically.
- Tap the left or right side of the field to set the launch power. Hold the lower-right dial to shoot and drag vertically to adjust the power. Tap the centre display when **PUSH** lights up.
- **ITEM** pauses the game. Choose 原圖 (original), 高清 (HD) or 東京祭 (Matsuri) without losing the session. Tap the Matsuri title to switch back. Sound, launch power and odds are also adjustable.
- Keyboard shortcuts in the retro view: Left/Right to aim, Space to fire, A for auto, R for rental, L for the close-up, I for settings, P for PUSH.

## Shared gameplay and Matsuri controls

- The machine starts with an IC card balance. Press **玉貸し** to rent 125 steel balls; they pour out of the payout spout and physically pile up in the **上皿**.
- Drag the rotary handle (ハンドル) or use the power slider to set launch strength. Hold **按住發射**, tap the handle, or press Space to fire. **自動連射** keeps the cadence going.
- Soft to medium power is **左打ち**: balls fall down the left nail field toward the centre **ヘソ** start chucker.
- A ball in the heso starts the LCD lottery, or queues up to 4 **保留** orbs. Orb colour climbs 白 → 青 → 緑 → 赤 → 金/虹 as the chance heats up.
- Two matching reels trigger **リーチ**. A hotter draw becomes **スーパーリーチ** and lights the cabinet **PUSH** button.
- Matching reels trigger **大当たり**. During Fever the attacker opens and the machine calls **右打ち!!**.
- High power is **右打ち**: balls travel the right route through the **スルー** gate and **電チュー**, then into the open **アタッカー**.
- After a kakuhen jackpot the machine enters **RUSH / ST**. Keep shooting right until RUSH ends, then return to **左打ち**.
- Default odds are **Fun / Parlor Showcase** so reaches, Fever, and RUSH show up quickly. Toggle **甘デジ 1/99** for realistic odds.

## HD collisions and sound

The 28-pixel ball spans 3.5% of the 800-pixel playfield. Isolated pins leave room for the ball to pass. The tightly spaced diagonal rows provide rolling surfaces. The launcher sets the initial velocity and the outer rim bends the path. Gravity, normal impulses, friction and angular momentum determine the rest of the motion. The solver uses a spatial grid and 420 Hz substeps with extra iterations for simultaneous contacts. Wheel rotation responds to the direction and strength of each strike.

The open gate lips are drawn from the same data as their contacts. The through gate is an optical sensor. A ball passing through continues down the board. The electric tulip accepts balls during its timed window and in RUSH. During Fever the tulip stays retracted to expose the attacker route.

Web Audio generates separate left and right selection tones and spatial impact sounds for steel, brass, rails, wheels, trays and award cups. A local Japanese system voice can announce the shot direction and a jackpot. **ITEM → 日語** toggles speech independently, and **音效 OFF** mutes both. If the browser has no local Japanese voice the tones still work. There are no external audio files.

## Payout and tray physics

Press **BALL** once to watch the full pour before shooting. A three-dimensional sphere simulation drives both glass chambers. Spin, rolling resistance and friction at the point of contact slow the balls as they settle. The stacked phone layout adapts the tray radius and depth to keep the ball diameter in proportion to the playfield. The visible slots alternate front and back lanes. Each ball accelerates, rebounds and rolls into the pile. The renderer uses depth sorting, perspective and reflected highlights. Impacts drive short, position-dependent sounds. Low-speed contacts damp out as each pile settles. A pour into the lower tray leaves the upper pile at rest.

The upper tray holds 96 visible balls. Further payouts drop into the lower tray, with up to 70 visible balls. When both are full, older balls move into storage as new ones arrive. The lower display includes stored balls. **持ち玉** also includes any balls still travelling through the feed. Shooting draws from the upper tray and automatically feeds it from the lower tray when needed.

## Develop

```bash
npm install
npm test
npm run dev
```

Matsuri keyboard: Left/Right adjust power, Space fires, A toggles auto-fire, R rents balls, P hits PUSH. Touch the handle to rotate and fire, or use the left/right presets.

## TOKYO NEON · Matsuri edition

- Original festival-themed lacquer and chrome cabinet, phoenix-like gold feather artwork, jewel lights, glass reflections and HD cached metallic sprites.
- Explicit multilingual font fallbacks for Japanese, Traditional Chinese and numeric readouts.
- Fixed 60 Hz game simulation and 180 Hz tray simulation with spatial collision buckets, restitution, friction, upper/lower trays, and conserved virtual ball inventory.
- Touch-friendly controls, left/right presets and compact portrait, desktop and landscape layouts.
- Offline entertainment only: virtual IC credit and virtual balls have no monetary value.

## Build and GitHub Pages

Run `npm ci && npm test && npm run build:pages`. The command writes the production site into `docs/` (relative asset URLs and .nojekyll) and a single-file offline version, `tokyo-neon.html`.
Commit and push the entire source project including docs. In GitHub repository **Settings → Pages**, choose **Deploy from a branch**, then **main /docs**, and Save. Wait for the deployment to succeed. For future updates, rerun build:pages and commit the updated docs folder.

For local browser testing, run `npm run preview` after building, then `node scripts/playtest.mjs` in another terminal. Install Playwright Chromium (`npx playwright install chromium`) or set CHROME_PATH to an installed Chromium executable.

To verify all three skins after building, run `node scripts/skin-smoke.mjs`, `node scripts/smoke.mjs` and `node scripts/sound-smoke.mjs`. The audio check exercises the browser's Web Audio graph and simulates an installed Japanese voice. The smoke suite checks the source backplate, pin layer, live payout, tray close-up, rotation, subpath deployment, offline HTML, viewport bounds, touch controls and bonus modes.
