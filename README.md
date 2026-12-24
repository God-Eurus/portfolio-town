# Gaurang's Town

A 3D portfolio you fly around on a broom. Arrive by steam train in a snowy village where **every
building with a glowing ring is a real project**, land outside, and walk in: each project has its own themed
interior. Cross the viaduct to the castle, fly the rings on the ring
course, dodge Old Grumbleroot's snowballs, brave the ghosts at Gloamhold, and visit every
project to unlock comet speed.

Built with Three.js (vendored, no build step). Fully responsive — desktop keyboard,
touch joystick on mobile, and gamepad.

The castle, buildings, train, broom, furniture and landscape are modelled in code. The townsfolk are
**Microsoft Rocketbox** (MIT), and surfaces, sky and lantern come from **Poly Haven** (CC0); see `assets/real/CREDITS.md`. All audio is synthesized.
The designs and names are original; nothing is taken from any film or book.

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
  sign: ["#17837d", "#ffffff"], // shop sign: background, lettering
  tagline: "Healthcare without borders",
  blurb: "One paragraph about what it is and what you built.",
  tech: ["React", "TypeScript", "AI"],
  url: "https://...",    // null  → no button on the card
  image: "./assets/sites/medivoyage.jpg", // shown on the big screen inside; leave it out for a drawn poster
  accent: "#1fa8a0",     // name tag, parking ring and map colour
}
```

- There are **nine project plots**: eight in the village, and `hq`, which is the castle
  (`landmarks.js`). Each other `id` has a building in `buildings.js` (`SHOPS`), and all have a
  room in `rooms.js` (`THEMES`); a new `id` needs an entry in both. `npm test` checks this.
- `ABOUT` (top of the file) powers the **greeter** card and the "Work with Gaurang" button.

Other tunables in `config.js`: `WORLD` (loop size, plot depth, NPC count), `FLY` (handling),
`PALETTE` (every color), `SEED` (regenerates the town layout).

## Controls

| Action | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Fly / walk | WASD / arrows | left joystick | left stick, RT/LT |
| Up / down | Space / Q | Up and Down buttons | right stick |
| Look around | drag | drag | — |
| Enter, open website | E / Enter | Enter button | A |
| Run / boost (after all nine) | Shift | Boost button | RB |
| Walk / fly | F | Walk / Fly button | LB |
| Jump (on foot) | Space | Jump button | right stick up |
| Cast a spell | 1 2 3 4 | spell buttons | d-pad |
| Cast it again | Click or H | Cast button | X |
| Camera | C | camera button | Y |
| Sound | M | sound button | — |
| Leave a building | Esc, or the door | Back outside, or the door | B |

The map (bottom left, top right on phones) opens a plain list of all projects with links.

## How it stays smooth

Physics runs at a fixed 60 Hz and the renderer blends between steps, so motion is even at any
refresh rate. The world is merged into a few meshes and drawn straight to the screen with no
post-processing. Only one scene is ever drawn: the world, or the room you are in. If a device
drops under 50 fps for three seconds, resolution steps down.

Append `?dev=1` to the URL for an FPS overlay and a `window.__game` debug handle.

## Files

- `config.js` / `strings.js` — **your content** and every visible word
- `main.js` — boot, game loop, cameras, input, going in and out of buildings
- `land.js` — the map: roads, lanes, lakes, hills, and how low you can fly
- `town.js` — builds the world on that map: ground, water, streets, trees, lamps, signs
- `landmarks.js` — castle, viaduct, station, standing stones, ring course, Gloamhold,
  Old Grumbleroot, the Upturned Boat, Thistle & Rune, the Moon Gate
- `buildings.js` — the eight village project buildings and the cottage generator
- `rooms.js` — the nine themed interiors and walking around in them
- `geo.js` — small modelling kit everything above is built with
- `broom.js` — broom, flight, collisions
- `walk.js` — walking, jumping, stepping on and off the broom
- `magic.js` — the wand and four spells: Emberlight, Frostbloom, Galesong, Waymark
- `characters.js` / `npcs.js` — rigged people and what they do
- `weather.js` / `audio.js` — sky, rain and snow; synthesized sound
- `ui.js` / `index.html` — title, HUD, map, touch controls, dialogs, styles
- `check.mjs` — `npm test`: road, collision and flight self-check
- `assets/sites/` — screenshots of the live projects; `assets/adventurers/` — earlier characters, unused
- `serve.js` — no-cache local server; `logic.js` — stub required by the deploy platform

## How the realistic look works

- `geo.js` gives every shape one of eight photographed surfaces (`surf_d.jpg`, `surf_n.jpg`) in a single material, so texture adds almost no draw calls. Pass `{ m: "stone" }` to choose one, `{ dry: true }` to keep snow off.
- `trees.js` draws the firs and bare trees. `characters.js` dresses two realistic people and generates their walking, waving and riding motions.
- `assets/real/` holds the photographed files, with sources and licences in its `CREDITS.md`.
- `street.html` / `street.js` is the earlier look test. The town does not load it, and `assets/adventurers/` is no longer used.

## Music

Visitors hear an original tune made in `audio.js`. On your own computer, `private/music.mp3` plays instead if it exists. `private/` is ignored by git; do not upload it with the site unless you have the rights to the track.

## Animation

`fx.js` holds all of it. **GSAP** 3.14 (free standard licence, notice kept in the file) moves the camera, title and name tags. **Motion** 12 (MIT, `vendor/MOTION-LICENSE.md`) springs the menus. **Three.js** post-processing adds glow and grading on desktop; it switches itself off if the frame rate drops, and `?plain` turns it off. People who ask their system for reduced motion skip the movement.

The layout is set by `WORLD.loop` in `config.js` and the lane points in `land.js`; `NORTH` in `land.js` places the castle and bridge.

## Private models

`local.js` looks for `private/models/{hut,engine,wizard,boy}.glb` on your own computer only and shows them in place of, or beside, the town's own versions. `private/` is ignored by git, so visitors see the originals.

## The wand shop and the hut

Both can be entered but do not count as projects. Their names and text are in `indoors` in `strings.js`, their rooms are `wands` and `boat` in `rooms.js`, and the questions and wands are in `wands.js`. A visitor's wand is remembered in their own browser.
