// Every player-visible string lives here — translate or reword without touching game code.
export const STR = {
  name: "Gaurang’s Town",
  subtitle: "A snowbound village below an old castle. Every building with a glowing ring is a real project I made. Fly up, step inside.",
  loadingTips: [
    "Every glowing ring marks a real project. Land in it and step inside.",
    "Cast Patronus with 1. The Deatheaters hate it.",
    "Visit every glowing ring to unlock comet speed.",
    "The Moon Gate goes straight to the castle. Fly through it.",
    "Cross the viaduct to reach the castle.",
  ],
  startBtn: "Start flying",
  listBtn: "Just show me the projects",
  greeterPassby: ["Welcome! The village is straight ahead.", "The castle door is open. Mind the stairs.", "Light all the rings on the ring course, if you dare."],
  greeterName: "Towny",

  start: { keys: "W A S D to fly, Space up, Q down. F to walk, 1 to 4 for magic.", touch: "Joystick flies. Tap Walk to step off, or a spell to cast." },
  rings: { hint: "Fly through every ring", count: "Ring {n} of {all}", done: "All rings lit in {t} seconds!" },
  hits: { warden: "A ghost shoves you off. Cast Patronus (1)!", snowball: "The willow got you!" },
  theme: { on: "Opening the theme. The town’s own tune is resting.", off: "The town’s own tune is back." },
  foot: { on: "On foot. Space jumps, F calls your broom.", wet: "That’s water. Find solid ground first." },
  spells: { ember: ["Emberlight", "leaves a lantern where it lands"], frost: ["Frostbloom", "grows ice crystals"], gale: ["Galesong", "throws you skyward"], way: ["Waymark", "lights a trail to the next project"] },
  allSeen: "You’ve seen every project. Waymark leads to the castle.",
  hud: { turbo: "Comet speed unlocked. Hold Shift." },
  prompt: { visit: "Step inside {name}", talk: "Say hi to Towny", site: "Open the website", leave: "Head out" },
  card: { visit: "Visit website", contact: "Say hello", close: "Keep flying", techLabel: "Built with" },
  list: { title: "Projects in town", places: "Places to find", drive: "Fly me there", site: "Website", visited: "Visited" },

  // the two shops you can walk into that are not projects
  indoors: {
    wands: { name: "The Wand Shop", tagline: "Every wand turned by hand", blurb: "Timber comes in one door, wands go out the other. Speak to the wandmaker: five questions, and one of these is yours.", prompt: "Find my wand", again: "Try the questions again" },
    boat: { name: "The Beastkeeper’s Hut", tagline: "Home to whoever needs mending", blurb: "A boat that stopped sailing and started keeping the rain off. The calf in the straw has a sprained hoof. Mind your voice, it only just fell asleep." },
  },
  quiz: { title: "The wandmaker looks up", step: "Question {n} of {all}", restart: "Start again", made: "Your wand", take: "Take it", heart: "Heart", length: "Length", wood: "Wood", kept: "Yours now. Give it a wave." },
  places: [
    ["boat", "Hagrid’s Hut", "An upturned boat west of the village, with a woolly beast asleep outside"],
    ["wands", "Olliwanders, wand shop", "Beside the station road, left of the welcome arch"],
    ["root", "The Whomping Willow", "A copper oak that throws snowballs"],
    ["pitch", "The Ring Course", "Fly all eight rings against the clock"],
    ["glade", "The Standing Stones", "In the dark of the forest"],
    ["gloam", "Azkaban", "An iron prison guarded by giant Deatheaters"],
  ],

  complete: {
    title: "You’ve seen the whole town!",
    body: "Every building visited, and your broom has found comet speed. Hold Shift (or the Boost button).",
    contact: "Work with Gaurang",
    keep: "Keep flying",
  },

  controls: {
    title: "Controls",
    rows: [
      ["Fly / walk", "W A S D or arrows"], ["Up / down", "Space / Q"], ["Jump on foot", "Space"], ["Look around", "Drag"], ["Enter, open", "E or Enter"],
      ["Run / boost", "Shift"], ["Walk / fly", "F"], ["Cast a spell", "1 2 3 4"], ["Cast it again", "Click or H"], ["Camera", "C"], ["Sound", "M"], ["Leave a building", "Esc, or use the door"],
    ],
    foot: "Gamepad: left stick steers, triggers fly, right stick up and down, A enters. Touch: joystick on the left, buttons on the right.",
    closeBtn: "Got it",
  },

  touchUI: { spark: "Cast", ask: "Talk", mount: "Walk", mountOn: "Fly", jump: "Jump", visit: "Enter", turbo: "Boost", rise: "Up", sink: "Down" },
  showroom: {
    back: "Back outside",
    hint: "Walk with W A S D, drag to look, 1 to 4 for magic",
    hintTouch: "Joystick walks, drag to look, tap a spell",
  },
  a11y: { theme: "Play the theme (opens a new tab)", themeOff: "Bring back the town’s own tune", canvas: "3D winter village you can fly around", joystick: "Movement joystick", minimap: "Town map, opens the project list", weather: "Change weather", sound: "Sound", camera: "Change camera", help: "Controls" },
};
