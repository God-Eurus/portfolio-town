// ============================================================
//  EDIT ME — this file is the portfolio's content.
//  Each entry in BUSINESSES becomes a shop building in town.
//  url: null  → the card shows "link on request" instead of a button.
// ============================================================

export const ABOUT = {
  name: "Gaurang",
  title: "Full-stack developer & builder",
  bio: "I design and build products end-to-end — from healthcare platforms to playful experiments like this town.",
  email: "medivoyagehealthcare@gmail.com",
  links: [
    { label: "GitHub", url: "https://github.com/God-Eurus" },
    { label: "Email", url: "mailto:medivoyagehealthcare@gmail.com" },
  ],
};

export const BUSINESSES = [
  {
    id: "thecraftings",
    name: "The Craftings",
    icon: "🎨",
    tagline: "Bespoke design, beautifully shown",
    blurb:
      "A digital showcase for bespoke design and creative assets. Features a minimalist gallery and interactive portfolio elements.",
    tech: ["Next.js", "Framer Motion", "GSAP"],
    url: "https://thecraftings.com",
    accent: "#e07a5f",
    image: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=900&auto=format&fit=crop",
    interior: "./assets/interiors/craftings.glb", // walk into a real 3D room
  },
  {
    id: "maison3",
    name: "Maison No. 3",
    icon: "✨",
    tagline: "Luxury creative marketing",
    blurb:
      "A digital presence for a forward-thinking creative marketing agency. A minimalist, luxury aesthetic and elegant animations showcase premium campaigns.",
    tech: ["Next.js", "GSAP", "Tailwind CSS"],
    url: "https://www.maisonnoiii.com/",
    accent: "#9b8cf0",
    image: "https://images.unsplash.com/photo-1629904853716-f0bc54eea481?q=80&w=2070&auto=format&fit=crop",
  },
  {
    id: "razlot",
    name: "Razlot",
    icon: "🚀",
    tagline: "Scalable apps on AWS",
    blurb:
      "Scalable web application architecture deployed on AWS. Focuses on high-performance delivery and seamless user management.",
    tech: ["Next.js", "AWS Amplify", "Tailwind CSS"],
    url: "https://razlot.com",
    accent: "#4aa3c0",
    image: "./assets/interiors/razlot.jpg", // the "image on the screen" approach
  },
  {
    id: "medivoyage",
    name: "MediVoyage",
    icon: "🏥",
    tagline: "Healthcare without borders",
    blurb:
      "Medical tourism platform featuring a teleconsultation portal for international patients. Designed for trust and accessibility.",
    tech: ["React", "WebRTC", "Tailwind"],
    url: "https://mymedivoyage.com",
    accent: "#1fa8a0",
    image: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=1200&auto=format&fit=crop",
  },
  {
    id: "treasure",
    name: "Treasure Residences",
    icon: "🏡",
    tagline: "Luxury living, showcased",
    blurb:
      "Luxury property showcase featuring a dark maroon aesthetic, immersive galleries, and premium service listings.",
    tech: ["Next.js", "GSAP", "Radix UI"],
    url: "https://katewacompanies.in",
    accent: "#9e3b4a",
    image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?q=80&w=1200&auto=format&fit=crop",
  },
  {
    id: "hq",
    name: "Gaurang HQ",
    icon: "👋",
    tagline: "The human behind the town",
    blurb:
      "Want a website, a product, or a town of your own? This office is always open — say hi.",
    tech: ["Coffee", "Curiosity"],
    url: "mailto:medivoyagehealthcare@gmail.com",
    accent: "#f4c84a",
  },
];

// ---------- world & feel tuning (safe to tweak) ----------
export const SEED = 20260613;

export const WORLD = {
  bound: 168,        // invisible wall (half-size of drivable square)
  ringRadius: 100,   // ring-road centerline
  roadHalf: 5,       // half road width
  plazaRadius: 26,
  shopTrigger: 9,    // how close the car must be to a shop door
  npcCount: 12,
  treeCount: 90,
  lampCount: 28,
  cloudCount: 9,
};

export const CAR = {
  accel: 13,
  brakeDecel: 26,
  drag: 0.6,
  maxSpeedRoad: 24,
  maxSpeedGrass: 13,
  maxReverse: 8,
  turboBonus: 9,
  wheelBase: 2.6,
  maxSteer: 0.62,     // radians at standstill
  steerSpeedFalloff: 0.55,
  radius: 1.7,        // collision circle
};

export const PALETTE = {
  skyTop: "#a6c9e0",
  skyBottom: "#e9f0ee",
  fog: "#dde6e4",
  grass: "#a7bd8d",
  grassDark: "#99b07e",
  road: "#565b64",
  roadLine: "#e9e2cf",
  plaza: "#e4d8bf",
  plazaLine: "#d2c4a6",
  building: ["#f3e9d6", "#d8e8db", "#d4e2ef", "#efdfdb", "#ece4d1", "#ddd9ec"],
  roof: ["#cf6440", "#2c8f88", "#d39440", "#6f7cc8", "#c45663", "#4691ac"],
  trunk: "#9c764f",
  leaf: ["#7eb079", "#6aa775", "#8cba78"],
  hill: ["#b8cda6", "#acc6bf", "#c3d4b6"],
  car: "#ff5a4e",
  carDark: "#d8453c",
  npcSkin: ["#f5d3b3", "#e8b88a", "#c98e62", "#a96f4c"],
  npcShirt: ["#7cc7c0", "#f6b56e", "#9aa8f5", "#f29a9a", "#8fd49b", "#f3df8f"],
  npcPants: ["#5874a8", "#7a8aa0", "#b07a5c", "#6b6f8a"],
};
