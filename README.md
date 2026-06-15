# Gaurang's Town 🚗

A drivable 3D portfolio. You start in front of a friendly greeter, hop in a little
coral car, and explore an open town where **every shop is a real project**. Visit all
of them to unlock TURBO.

Built with Three.js (vendored, no build step). Fully responsive — desktop keyboard,
touch joystick on mobile, and gamepad.

The buildings, car, and street props are the **KayKit City Builder Bits** pack by
Kay Lousberg — **CC0 / public domain**, no attribution required (credited here anyway).
The greeter is three.js's CC0 RobotExpressive. Ground, roads, fountain, trees, clouds,
signage, and all audio are generated procedurally in code.

## Run it

It's plain static files, so any static server works:

```bash
cd portfolio-town
python3 -m http.server 8123
# open http://localhost:8123
```

(ES modules don't load over `file://`, so you do need a server, not a double-click.)

## Make it yours — edit `config.js`

`config.js` is the whole portfolio. Each entry in `BUSINESSES` becomes a shop building:

```js
{
  id: "medivoyage",      // stable id (don't reuse across shops)
  name: "MediVoyage",
  icon: "🏥",            // shown on the sign, badge, and minimap
  tagline: "Healthcare without borders",
  blurb: "One paragraph about what it is and what you built.",
  tech: ["React", "TypeScript", "AI"],
  url: "https://...",    // null  → card shows "link on request" instead of a button
  accent: "#1fa8a0",     // the shop's awning / sign / marker color
}
```

- **6 shops** is the layout the town is built for. Add/remove entries and the buildings,
  signs, minimap dots, and the "X/6 visited" counter all follow automatically (extra
  shops past 6 reuse spawn spots — keep it at 6 for the intended layout).
- `ABOUT` (top of the file) powers the **greeter** card and the "Work with Gaurang" button.
- Several entries are **placeholders** (`"Edit me"`) — replace those with your real projects.

Other tunables in `config.js`: `WORLD` (town size, NPC/tree counts), `CAR` (handling),
`PALETTE` (every color), `SEED` (regenerates the town layout).

## Controls

| Action | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Drive | WASD / arrows | left joystick | left stick + RT/LT |
| Handbrake | Space | — | — |
| Visit shop | E / Enter | VISIT button | A |
| Honk | H | 📢 button | X |
| Camera | C | — | Y |
| Mute | M | 🔊 button | — |
| Turbo (after 100%) | Shift | TURBO button | RB |

The car uses **smooth arcade handling** (kinematic model in `car.js` — tune in `config.js` `CAR`).
Reaching a shop plays an **"enter the building"** transition into a dark, premium interior
(`showroom.js`) — reflective floor, accent lighting, a big glowing screen with the project preview
+ a Visit button, and a character on a lit platform describing it (and speaking it aloud).

The render pipeline (`main.js`) is **MSAA** (crisp edges) + **GTAO** ambient occlusion (contact-shadow
depth) + subtle **bloom** + ACES tone-map + a color-grade/vignette pass, over a refined `PALETTE`.
Desktop gets the full chain; touch devices fall back to MSAA-only for performance (`lowEnd`).

> `physics.js` + `vendor/cannon-es.js` are an unused earlier experiment (real rigid-body car).
> They're left on disk but not imported — delete them if you want the repo lean.

Append `?dev=1` to the URL for an FPS overlay and a `window.__game` debug handle.

## Files

- `index.html` — shell, styles, import map
- `main.js` — boot, game loop, camera, input, post-processing pipeline
- `assets.js` — loads the KayKit kit, serves normalized clones / instanced props
- `world.js` — town layout (KayKit buildings/props + procedural ground/roads/fountain)
- `showroom.js` — the "enter the building" interior (screen + character)
- `car.js` — KayKit car + arcade physics (kinematic)
- `npcs.js` — pedestrians
- `audio.js` — all sound (synthesized in WebAudio, no audio files)
- `ui.js` — HUD, minimap, cards, touch controls
- `textures.js` — procedural canvas textures (ground, roads, signs, badges)
- `config.js` / `strings.js` — **your content**
- `assets/kaykit/` — KayKit City Builder Bits models (CC0) + `LICENSE.txt`
- `assets/greeter.glb` — the welcoming character (CC0)
- `serve.py` — tiny no-cache static server for local dev
- `logic.js` — required stub for the deploy platform (game is client-side)
