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

// The music button opens this in a new tab. Any Spotify, Apple Music or YouTube link works; "" hides the button.
export const THEME_URL = "https://youtu.be/7gswtbX8G7Q?si=HwN-Xl--Nfdh72nF";

export const BUSINESSES = [
  {
    id: "thecraftings",
    sign: ["#2f3b26", "#e9d08f"], // shop sign: background, lettering
    name: "The Craftings",
    icon: "🎨",
    tagline: "Bespoke design, beautifully shown",
    blurb:
      "A digital showcase for bespoke design and creative assets. Features a minimalist gallery and interactive portfolio elements.",
    tech: ["Next.js", "Framer Motion", "GSAP"],
    url: "https://thecraftings.com",
    accent: "#e07a5f",
    image: "./assets/sites/thecraftings.jpg",
  },
  {
    id: "maison3",
    sign: ["#2a1f33", "#e6c27a"], // shop sign: background, lettering
    name: "Maison No. 3",
    icon: "✨",
    tagline: "Luxury creative marketing",
    blurb:
      "A digital presence for a forward-thinking creative marketing agency. A minimalist, luxury aesthetic and elegant animations showcase premium campaigns.",
    tech: ["Next.js", "GSAP", "Tailwind CSS"],
    url: "https://www.maisonnoiii.com/",
    accent: "#9b8cf0",
    image: "./assets/sites/maison3.jpg",
  },
  {
    id: "razlot",
    sign: ["#173a44", "#f0cf8b"], // shop sign: background, lettering
    name: "Razlot",
    icon: "🧮",
    tagline: "Accounting for growing businesses",
    blurb:
      "A website for an accounting firm. Business owners can see what the firm offers and get in touch in a couple of clicks.",
    tech: ["Next.js", "AWS Amplify", "Tailwind CSS"],
    url: "https://razlot.com",
    accent: "#4aa3c0",
    image: "./assets/sites/razlot.jpg",
  },
  {
    id: "medivoyage",
    sign: ["#0f4f4c", "#d9f5e6"], // shop sign: background, lettering
    name: "MediVoyage",
    icon: "🏥",
    tagline: "Healthcare without borders",
    blurb:
      "Medical tourism platform featuring a teleconsultation portal for international patients. Designed for trust and accessibility.",
    tech: ["React", "WebRTC", "Tailwind"],
    url: "https://mymedivoyage.com",
    accent: "#1fa8a0",
    image: "./assets/sites/medivoyage.jpg",
  },
  {
    id: "treasure",
    sign: ["#4e1622", "#f0cf8b"], // shop sign: background, lettering
    name: "Treasure Residences",
    icon: "🏡",
    tagline: "Luxury living, showcased",
    blurb:
      "Luxury property showcase featuring a dark maroon aesthetic, immersive galleries, and premium service listings.",
    tech: ["Next.js", "GSAP", "Radix UI"],
    url: "https://katewacompanies.in",
    accent: "#9e3b4a",
    image: "./assets/sites/treasure.jpg",
  },
  {
    id: "zoomedo",
    sign: ["#16307e", "#f3f6ff"], // shop sign: background, lettering
    name: "Zoomedo",
    icon: "🩺",
    tagline: "Planned surgery, made clear",
    blurb:
      "An elective surgery platform. Patients compare hospitals, surgeons and clearly priced packages, with a coordinator beside them at every step.",
    tech: ["Next.js", "React"],
    url: "https://www.zoomedo.com/",
    accent: "#4a78f0",
  },
  {
    id: "curiocity",
    sign: ["#17131c", "#ffab2e"], // shop sign: background, lettering
    name: "Curiocty Box",
    icon: "📚",
    tagline: "Books and a tidy desk",
    blurb:
      "An online shop for books, exam guides and desk stationery, with a bold, playful storefront.",
    tech: ["Shopify"],
    url: "https://curioctybox.com/",
    accent: "#f0549a",
  },
  {
    id: "piko",
    sign: ["#1c1a22", "#eef0f6"], // shop sign: background, lettering
    name: "Piko Jewelry",
    icon: "💎",
    tagline: "Statement jewellery",
    blurb:
      "An online store for a statement jewellery label, with collections, new arrivals and a wishlist.",
    tech: ["Shopify"],
    url: "https://pikojewelry.com/",
    accent: "#b9c6dc",
  },
  {
    id: "hq",
    sign: ["#1f2a52", "#f0cf8b"], // shop sign: background, lettering
    name: "Gaurang's Hogwarts",
    icon: "👋",
    tagline: "The god behind the town",
    blurb:
      "Want a website, a product, or a town of your own? This office is always open — say hi.",
    tech: ["Coffee", "Curiosity"],
    url: "mailto:maharwal.g@gmail.com",
    accent: "#f4c84a",
  },
];

// ---------- world & feel tuning (safe to tweak) ----------
export const SEED = 20260613;

export const WORLD = {
  // the village itself is one loop road: a rounded rectangle (half-width, half-depth, corner radius)
  loop: { hx: 88, hz: 70, r: 34 },
  roadHalf: 4.6,     // half road width
  walk: 7.4,         // outer edge of the pavement, measured from the road centre
  front: 11,         // where building fronts stand, measured from the road centre
  bound: 42,         // open ground kept around the loop
  shopTrigger: 8,    // how close you must be to a shop door
  npcCount: 14,
};

export const FLY = {
  accel: 17, brake: 26, reverse: 9,
  max: 28, boost: 16, maxReverse: 6, // boost is the reward for visiting every project
  turn: 1.75,         // rad/s
  climb: 12,          // up and down speed
  grip: 3.2,          // how fast sideways drift dies
  radius: 0.85, ceiling: 85,
  cx: 40, cz: -130, range: 425, // the sky is a circle this wide
};

export const PALETTE = {
  grass: "#a9b2c6", grassDark: "#949db4", hill: "#a3acc2", hillFar: "#7f86a0", rock: "#5f5d62", snow: "#b9c0d2",
  road: "#6b6762", cobble: ["#6d6a66"], kerb: "#86827c", walk: "#7a7671", path: "#746f69", lane: "#6f6860",
  water: "#0f1a28",
  leaf: ["#4f7a68", "#5a8570", "#456f66", "#6a8a74"], autumn: ["#a8684a", "#b98a5a"],
  robe: ["#5e3a48", "#36455e", "#3a4f46", "#6b4632", "#4a4258", "#5c5440"],
};
