# Target Pulse (G0107)

A single-screen 2D neon arcade timing game built with **HTML5 Canvas** and **vanilla ES6 JavaScript** (zero frameworks, zero build step).

---

## Objective

Hit targets **only** when their expanding/contracting pulse ring enters the **glowing green zone**.

- **Level 1 — Calibration Grid:** Guided starter stage with slow pulses, a wide hit zone, unlimited ammo, and a 3-step interactive overlay.
- **Level 2 — Overdrive Nexus:** Faster concurrent targets, a narrower hit zone, **decoy** targets, rare **bonus** targets, tactical **environmental switches**, and a strict **ammo & miss cap**.

---

## Controls

| Input | Action |
| :--- | :--- |
| **Mouse Move** / **Arrow Keys** | Aim crosshair |
| **Left-Click** / **Space** | Fire / Activate Switch / Click UI Buttons |
| **P** | Pause / Resume |
| **R** | Restart current level |
| **M** | Mute / Unmute Web Audio SFX |
| **I** | Open Instructions (from Menu) |
| **F** | Toggle debug FPS & `dt` counter |
| **H** | Toggle debug hitboxes & pulse zone boundaries |
| **N** *(Debug)* | Skip to next level |
| **A** *(Debug)* | Refill ammo to level cap |
| **T** *(Debug)* | Toggle slow-motion (`0.4x` / `1.0x`) |

---

## Rules & Scoring

- **Timing Grades:**
  - `PERFECT!` — `200` base points (center of the green zone) + hit-stop & particle burst.
  - `GOOD!` — `100` base points (inside the green zone).
  - `BONUS!` — `500` base points (rare fast gold target).
  - `TOO EARLY` / `TOO LATE` / `MISS` — `0` points, resets combo, costs 1 miss.
  - `DECOY!` — `-150` points, resets combo, costs 1 miss (avoid red `X` decoys!).
- **Combo Multiplier:** Consecutive valid hits build a multiplier (`1.0x` → `1.5x` → `2.0x` … up to `5.0x`).
- **Time Bonus:** Remaining seconds on the countdown timer award `+25` points/sec upon clearing a level.
- **Tactical Switches (Level 2):** Shoot switches on the flanks to **SLOW** all pulses, **FREEZE** the fastest target's pulse, or **REVERSE** pulse direction. Watch their cooldowns and ammo cost!

---

## Project Structure

```text
target-pulse/
├── index.html       # Centered 16:9 canvas shell
├── style.css        # Neon arcade cabinet styling
├── README.md        # Documentation & controls
└── js/
    ├── main.js      # Entry point, HiDPI & aspect-ratio scaling
    ├── game.js      # Central GameState, rAF loop, collision & flow
    ├── sprite.js    # Sprite base class & 2D collision utilities
    ├── player.js    # Input manager & CrosshairSprite (smoothing, recoil, cooldown)
    ├── target.js    # Target, TargetSpawner, decoy/bonus logic, tryHit()
    ├── pulse.js     # Pulse ring & valid green zone evaluation
    ├── switches.js  # Tactical environmental switches & visual links
    ├── feedback.js  # Particles, popups, screen flash, shake, hit-stop
    ├── audio.js     # Procedural Web Audio API sound synthesizer
    ├── levels.js    # Data-driven Level 1 & Level 2 configurations
    └── ui.js        # HUD, Menu, Instructions, Score Breakdown, Debug overlays
```

---

## Running & Deploying

Because the game uses ES6 modules (`<script type="module">`), serve `target-pulse/` over HTTP(S):

```bash
cd target-pulse
python -m http.server 8000
```

Then open `http://localhost:8000` in any modern browser. For deployment, upload the `target-pulse/` folder directly to any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages).
