// The wandmaker's questions, and how answers become a wand. All of it is this town's own.
// Each answer leans toward one or two of four natures.
export const NATURES = {
  bold: { word: "bold", color: "#ff9a52" }, curious: { word: "curious", color: "#8fd0ff" }, kind: { word: "kind-hearted", color: "#a8f0b0" }, steady: { word: "steady", color: "#e6c8ff" },
};
export const QUESTIONS = [
  { ask: "Snow has closed the road home. What do you do first?", answers: [["Dig. It’s only snow.", { bold: 2 }], ["Follow the odd tracks beside the path.", { curious: 2 }], ["Check who else is stuck.", { kind: 2 }], ["Light a fire and make a plan.", { steady: 2 }]] },
  { ask: "You may keep one thing from my shelf.", answers: [["The bell nobody has dared to ring", { bold: 2 }], ["The locked box that ticks", { curious: 2 }], ["The lamp that burns for lost travellers", { kind: 2 }], ["The compass that has never been wrong", { steady: 2 }]] },
  { ask: "Your friends would say you are the one who…", answers: [["goes first", { bold: 2, curious: 1 }], ["asks one more question", { curious: 2, steady: 1 }], ["remembers the birthdays", { kind: 2, steady: 1 }], ["is still there at the end", { steady: 2, kind: 1 }]] },
  { ask: "Something goes badly wrong with your work. You…", answers: [["start again, louder", { bold: 2 }], ["take it apart to see why", { curious: 2 }], ["ask someone to sit with you", { kind: 2 }], ["mend it, a little each day", { steady: 2 }]] },
  { ask: "Last one. Pick a sound.", answers: [["Thunder, close by", { bold: 2 }], ["Pages turning at midnight", { curious: 2 }], ["A kettle, and voices downstairs", { kind: 2 }], ["Rain on a good roof", { steady: 2 }]] },
];
const WOOD = { // look: shaft, grip, and how the shaft is carved
  bold: { name: "storm-felled ash", shaft: "#7a4a30", grip: "#2b1a14", band: "#c8743a", carve: "twist" }, curious: { name: "blue-stained pear", shaft: "#4c5a66", grip: "#20262e", band: "#9fb8c8", carve: "knots" },
  kind: { name: "old orchard apple", shaft: "#9a6a44", grip: "#4a3020", band: "#b8a04c", carve: "vine" }, steady: { name: "bog oak", shaft: "#33291f", grip: "#15110d", band: "#8d8a94", carve: "rings" },
};
const HEART = { bold: "a splinter of lightning glass", curious: "a coil of clockwork silver", kind: "a drop of hearth amber", steady: "a sliver of river slate" };
const TRAIT = {
  bold: "It pulls a little ahead of your hand. Let it.", curious: "It will twitch toward locked doors. Try to be polite about it.", kind: "It works best when the spell is for somebody else.", steady: "Slow to start and very hard to stop.",
};
export function choose(picks) { // picks: the answer index for each question
  const s = { bold: 0, curious: 0, kind: 0, steady: 0 }; picks.forEach((a, q) => { for (const [k, v] of Object.entries(QUESTIONS[q].answers[a][1])) s[k] += v; });
  const order = Object.keys(s).sort((a, b) => s[b] - s[a] || picks.join("").charCodeAt(0) % 2 - 0.5), [first, second] = [order[0], s[order[1]] ? order[1] : order[0]];
  return { first, second, length: 9 + ((s.bold * 3 + s.curious * 2 + s.steady + picks.reduce((a, b) => a + b, 0)) % 13) / 4 };
}
export function describe(w) {
  const q = { 0: "", 0.25: "¼", 0.5: "½", 0.75: "¾" }[w.length % 1] ?? "", a = NATURES[w.first], b = NATURES[w.second];
  return { ...WOOD[w.first], color: a.color, title: WOOD[w.first].name, heart: HEART[w.second], size: `${Math.floor(w.length)}${q} inches`, you: w.first === w.second ? `You are ${a.word}, all the way through.` : `You are ${a.word} first, and ${b.word} underneath.`, trait: TRAIT[w.first] };
}
const KEY = "gtown.wand";
export function savedWand() { try { const w = JSON.parse(localStorage.getItem(KEY)); return w && WOOD[w.first] && HEART[w.second] && w.length > 0 ? w : null; } catch { return null; } }
export function keepWand(w) { try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* lasts for this visit */ } }
