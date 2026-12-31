import React, { useState, useEffect, useRef } from "react";
import * as THREE from "three";
import { FONT, PixelButton, DEX, SPRITES, SPECIES_LIST, TYPE_COLORS, fnv32, hasWebGL, spriteToModel, disposeObject } from "./mathimal-quest.jsx";

/* ============================================================
   MATHIMAL WORKSHOP (v5.6)
   A design is plain data:
     { n, e, t, hp, atk, m: [quick, power], pal: [colour], evo: [colour], c: "144 digits" }
   c holds the 12x12 drawing from the top left: 0 is empty, 1-9 is a place in pal.
   A finished design becomes a species whose key is made from its own contents, so the same
   drawing is always the same species, on every laptop. Designs live only in saves and are
   sent only to the linked partner.
   ============================================================ */

const N = 12, CELLS = N * N;
export const SLOTS = 6, BUDGET = 42, HP_MIN = 18, HP_MAX = 30, ATK_MIN = 4, ATK_MAX = 8, MIN_SQUARES = 20;
export const TYPES = ["fire", "water", "grass", "electric", "rock", "ghost", "dragon", "ice", "psychic"];
export const COLOURS = [
  ["eye ink", "#111827"], ["red", "#ef4444"], ["orange", "#f97316"], ["yellow", "#facc15"], ["green", "#22c55e"], ["blue", "#2563eb"],
  ["light blue", "#7dd3fc"], ["purple", "#9333ea"], ["pink", "#f9a8d4"], ["brown", "#92400e"], ["white", "#f8fafc"], ["grey", "#94a3b8"], ["dark green", "#166534"],
  // earned with design briefs
  ["gold", "#ca8a04"], ["teal", "#14b8a6"], ["coral", "#fb7185"], ["lime", "#a3e635"], ["navy", "#1e3a8a"], ["lavender", "#c4b5fd"],
  ["cream", "#fef3c7"], ["maroon", "#7f1d1d"], ["peach", "#fdba74"], ["mint", "#a7f3d0"], ["charcoal", "#374151"], ["magenta", "#d946ef"],
];
const BASE_COLOURS = 13;
const STAMPS = { // offsets from the tapped square: [across, down]
  eyes: { e: "👀", name: "Eyes", ink: true, px: [[-2, 0], [2, 0]] },
  smile: { e: "🙂", name: "Smile", ink: true, px: [[-2, 0], [-1, 1], [0, 1], [1, 1], [2, 0]] },
  horns: { e: "🐂", name: "Horns", px: [[-4, -1], [-4, 0], [-3, 1], [4, -1], [4, 0], [3, 1]] },
  wings: { e: "🦋", name: "Wings", px: [[-5, -1], [-5, 0], [-4, 0], [-5, 1], [-4, 1], [5, -1], [5, 0], [4, 0], [5, 1], [4, 1]] },
  crown: { e: "👑", name: "Crown", px: [[-2, -1], [0, -1], [2, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0]] },
  spikes: { e: "🦔", name: "Spikes", px: [[-4, 0], [-2, 0], [0, 0], [2, 0], [4, 0]] },
  star: { e: "⭐", name: "Star", px: [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]] },
  tail: { e: "🦎", name: "Tail", px: [[0, 0], [1, 0], [2, -1], [2, -2]] },
};
export const REWARDS = [13, "horns", 14, 15, "wings", 16, 17, "crown", 18, 19, "spikes", 20, 21, "star", 22, 23, "tail", 24];
const unlockedColours = (done) => [...Array(BASE_COLOURS).keys(), ...REWARDS.slice(0, done).filter((r) => typeof r === "number")];
const unlockedStamps = (done) => ["eyes", "smile", ...REWARDS.slice(0, done).filter((r) => typeof r === "string")];
const rewardName = (r) => (typeof r === "number" ? `the colour ${COLOURS[r][0]}` : `the ${STAMPS[r].name} stamp`);
const MOVE_IDEAS = {
  fire: ["Spark Kick", "Lava Leap"], water: ["Splash Dash", "Wave Crash"], grass: ["Leaf Spin", "Root Rumble"], electric: ["Zip Zap", "Thunder Roll"], rock: ["Pebble Toss", "Boulder Drop"],
  ghost: ["Boo Bounce", "Shadow Swoop"], dragon: ["Tail Flick", "Dragon Dive"], ice: ["Snow Flick", "Frost Slam"], psychic: ["Mind Poke", "Dream Blast"],
};

/* ---------------- Designs as data ---------------- */
const isInt = Number.isSafeInteger, clamp = (v, a, b, d) => (isInt(v) ? Math.min(b, Math.max(a, v)) : d);
const OKCH = /[\p{L}\p{M}\p{N} ]/u;
const typed = (s, max) => Array.from(String(s == null ? "" : s).normalize("NFC")).filter((c) => OKCH.test(c)).slice(0, max).join("").replace(/ {2,}/g, " ").replace(/^ /, "");
const label = (s, max) => typed(s, max).trim();
export const NAME_LEN = 12, EVO_LEN = 14, MOVE_LEN = 14;
export const blankDesign = () => ({ n: "", e: "", t: 0, hp: 24, atk: 6, m: ["", ""], pal: [], evo: [], c: "0".repeat(CELLS) });

/* Rebuild a design from untrusted data, in one standard form (or null). */
export function cleanDesign(raw) {
  if (!raw || typeof raw !== "object" || typeof raw.c !== "string" || !/^\d{144}$/.test(raw.c) || !Array.isArray(raw.pal) || raw.pal.length > 9) return null;
  const okC = (x) => isInt(x) && x >= 0 && x < COLOURS.length;
  if (!raw.pal.every(okC)) return null;
  const pal = [], evo = [], map = {};
  let c = "";
  for (const ch of raw.c) {
    const i = Number(ch);
    if (!i) { c += "0"; continue; }
    if (raw.pal[i - 1] === undefined) return null;
    if (!map[i]) { // merge repeats, drop colours that aren't used
      const col = raw.pal[i - 1], at = pal.indexOf(col);
      if (at >= 0) map[i] = at + 1;
      else { pal.push(col); evo.push(Array.isArray(raw.evo) && okC(raw.evo[i - 1]) ? raw.evo[i - 1] : col); map[i] = pal.length; }
    }
    c += map[i];
  }
  const atk = clamp(raw.atk, ATK_MIN, ATK_MAX, 6), hp = Math.min(clamp(raw.hp, HP_MIN, HP_MAX, 24), BUDGET - 3 * atk);
  return { n: label(raw.n, NAME_LEN), e: label(raw.e, EVO_LEN), t: clamp(raw.t, 0, TYPES.length - 1, 0), hp, atk, m: [0, 1].map((i) => label(raw.m && raw.m[i], MOVE_LEN)), pal, evo, c };
}
export const squares = (d) => CELLS - (d.c.match(/0/g) || []).length;
export const isReady = (d) => !!d && d.n.length > 0 && squares(d) >= MIN_SQUARES;
const designText = (d) => JSON.stringify([d.n, d.e, d.t, d.hp, d.atk, d.m, d.pal, d.evo, d.c]);
export const designKey = (d) => { const s = designText(d); return `w${fnv32(s).toString(36)}_${fnv32("mq" + s + s.length).toString(36)}`; };

/* The pixel picture in the same form as the built-in sprites. Eye ink is "k", which 3D models paint on the front. */
export function toSprite(d) {
  const sym = d.pal.map((c, i) => (c === 0 ? "k" : "ABCDEFGHI"[i])), colors = {}, evo = {};
  d.pal.forEach((c, i) => { colors[sym[i]] = COLOURS[c][1]; if (c !== 0) evo[sym[i]] = COLOURS[d.evo[i]][1]; });
  const rows = Array.from({ length: N }, (_, y) => Array.from(d.c.slice(y * N, y * N + N)).map((ch) => (ch === "0" ? "." : sym[ch - 1])).join(""));
  return { colors, rows, evo };
}
/* In the world, a creature stands on the ground however high up it was drawn. */
const grounded = (rows) => { let r = rows; while (r.some((x) => /[^.]/.test(x)) && !/[^.]/.test(r[N - 1])) r = [r[N - 1], ...r.slice(0, N - 1)]; return r; };
/* Turn a finished design into a real species. Returns its key, or null. */
export function registerDesign(raw) {
  const d = cleanDesign(raw);
  if (!isReady(d)) return null;
  const key = designKey(d);
  if (Object.prototype.hasOwnProperty.call(DEX, key)) return key;
  const s = toSprite(d), type = TYPES[d.t], idea = MOVE_IDEAS[type];
  SPRITES[key] = { colors: s.colors, rows: grounded(s.rows) };
  DEX[key] = { name: d.n, type, hp: d.hp, atk: d.atk, sprite: key, moves: [d.m[0] || idea[0], d.m[1] || idea[1]], evoName: d.e || `Mega ${d.n}`, evoColors: s.evo, custom: true, design: d };
  return key;
}
export const isCustom = (sp) => !!(typeof sp === "string" && Object.prototype.hasOwnProperty.call(DEX, sp) && DEX[sp].custom);
export const designOf = (sp) => (isCustom(sp) ? DEX[sp].design : undefined);
/* Everything the partner sends that shows a creature brings its design with it: learn those first. */
export function adoptDesigns(m) {
  if (!m || typeof m !== "object") return;
  [m.mon, m.give, m.enemy, m.lead, m.mount, ...(Array.isArray(m.team) ? m.team.slice(0, 6) : [])].forEach((x) => { if (x && typeof x === "object" && x.design) registerDesign(x.design); });
}

/* ---------------- Workshop state ---------------- */
export const emptyWorkshop = () => ({ slots: Array(SLOTS).fill(null), done: 0, brief: null });
export function cleanWorkshop(raw) {
  const out = emptyWorkshop();
  if (!raw || typeof raw !== "object") return out;
  out.slots = out.slots.map((_, i) => {
    const s = Array.isArray(raw.slots) ? raw.slots[i] : null, d = s && cleanDesign(s.d);
    return d ? { d, key: isCustom(s.key) ? s.key : null, h: clamp(s.h, 0, 999, 0) } : null;
  });
  out.done = clamp(raw.done, 0, 9999, 0);
  const b = raw.brief;
  if (b && BRIEFS[b.k] && Array.isArray(b.p) && b.p.length === BRIEFS[b.k].len && b.p.every((x) => isInt(x) && x >= 0 && x <= CELLS) && (BRIEFS[b.k].cols || []).every((i) => b.p[i] < COLOURS.length)) out.brief = { k: b.k, p: b.p.slice() };
  return out;
}
/* Every design a save needs: creatures you own, creatures in a waiting trade, and your slots */
export function collectDesigns(mons, ws, pending = []) {
  const out = new Map(), add = (d) => { if (d) out.set(designKey(d), d); };
  mons.forEach((m) => add(designOf(m.species)));
  pending.forEach((r) => { if (r.k === "trade") { add(designOf(r.giveSpecies)); add(designOf(r.takeSpecies)); } });
  ((ws && ws.slots) || []).forEach((s) => { if (s) { add(designOf(s.key)); add(cleanDesign(s.d)); } });
  return [...out.values()];
}
/* Save codes: whole numbers of up to 7 digits */
export function designNums(d) {
  const str = (s) => { const a = Array.from(s).map((ch) => ch.codePointAt(0)); return [a.length, ...a]; };
  const px = []; for (let i = 0; i < CELLS; i += 7) px.push(Number(d.c.slice(i, i + 7)));
  return [d.t, d.hp, d.atk, d.pal.length, ...d.pal, ...d.evo, ...str(d.n), ...str(d.e), ...str(d.m[0]), ...str(d.m[1]), ...px];
}
export function readDesign(take) {
  const str = () => { const n = take(); if (n > 40) throw new Error("text"); let s = ""; for (let i = 0; i < n; i++) { const c = take(); if (c > 0x10ffff || (c >= 0xd800 && c <= 0xdfff)) throw new Error("text"); s += String.fromCodePoint(c); } return s; };
  const t = take(), hp = take(), atk = take(), pn = take(); if (pn > 9) throw new Error("palette");
  const pal = Array.from({ length: pn }, take), evo = Array.from({ length: pn }, take), n = str(), e = str(), m = [str(), str()];
  let c = ""; for (let i = 0; i < CELLS; i += 7) { const w = Math.min(7, CELLS - i), s = String(take()); if (s.length > w) throw new Error("pixels"); c += s.padStart(w, "0"); }
  return { n, e, t, hp, atk, m, pal, evo, c };
}

/* ---------------- Design briefs ----------------
   Each is data: { k: kind, p: [whole numbers] }. check() says exactly what is missing. */
const ri = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a, pick = (a) => a[ri(0, a.length - 1)];
const CNAME = (i) => COLOURS[i][0], paintable = [1, 2, 3, 4, 5, 7, 8, 9];
const count = (d, col) => { const i = d.pal.indexOf(col); return i < 0 ? 0 : d.c.split(String(i + 1)).length - 1; };
const at = (d, x, y) => { const ch = d.c[(N - y) * N + (x - 1)]; return ch === "0" ? null : d.pal[ch - 1]; }; // x across, y up, from 1
const sq = (n) => `${n} square${n === 1 ? "" : "s"}`;
const off = (have, want) => (have < want ? "Add some more." : "Take some away.");
function mirrorMiss(d, turn = false) { // how many squares don't match their partner
  let miss = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = d.c[y * N + x], b = turn ? d.c[(N - 1 - y) * N + (N - 1 - x)] : d.c[y * N + (N - 1 - x)]; if (a !== b) miss++; }
  return miss / 2;
}
function rectOf(d, col) { // the box round one colour, and whether it is solid
  const i = d.pal.indexOf(col); if (i < 0) return null;
  let x0 = N, x1 = -1, y0 = N, y1 = -1, n = 0;
  Array.from(d.c).forEach((ch, k) => { if (Number(ch) === i + 1) { const x = k % N, y = Math.floor(k / N); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); n++; } });
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  return { w, h, n, solid: w * h === n };
}
const no = (msg, hint) => ({ ok: false, msg, hint }), yes = (msg) => ({ ok: true, msg });
export const BRIEFS = {
  total: { len: 1, make: () => [ri(5, 9) * 5], text: ([n]) => `Use exactly ${n} coloured squares.`,
    check: (d, [n]) => { const h = squares(d); return h === n ? yes(`${n} squares exactly!`) : no(`You have ${sq(h)}. You need ${n}, so ${h < n ? `add ${n - h}` : `take away ${h - n}`}.`, "The counter under the grid keeps track for you."); } },
  colour: { len: 2, cols: [0], make: () => [pick(paintable), ri(8, 16)], text: ([c, n]) => `Use exactly ${n} ${CNAME(c)} squares.`,
    check: (d, [c, n]) => { const h = count(d, c); return h === n ? yes(`${n} ${CNAME(c)} squares!`) : no(`You have ${h} ${CNAME(c)}. You need ${n}, so ${h < n ? `add ${n - h}` : `take away ${h - n}`}.`, `Pick ${CNAME(c)} from the colours, then paint.`); } },
  coords: { len: 3, make: () => { const a = ri(2, 5); return [a, 13 - a, ri(6, 10)]; }, text: ([x, x2, y]) => `Put eye ink at (${x}, ${y}) and (${x2}, ${y}).`,
    check: (d, [x, x2, y]) => { const a = at(d, x, y) === 0, b = at(d, x2, y) === 0; return a && b ? yes("Eyes in exactly the right places!") : no(a || b ? `One eye is right. Now find (${a ? x2 : x}, ${y}).` : `No eye ink at (${x}, ${y}) yet.`, `Go across to ${x} first, then up to ${y}.`); } },
  sym: { len: 1, make: () => [ri(5, 8) * 5], text: ([n]) => `Give it a line of symmetry down the middle. Use at least ${n} squares.`,
    check: (d, [n]) => { const m = mirrorMiss(d), h = squares(d); return m ? no(`${m === 1 ? "1 square doesn't" : `${m} squares don't`} match across the middle.`, "Each side must be a mirror of the other. The mirror tool can help.") : h < n ? no(`It's symmetrical! You have ${sq(h)}. Use at least ${n}.`, "Add squares in matching pairs.") : yes("Both sides match perfectly!"); } },
  symn: { len: 1, make: () => [ri(18, 30) * 2], text: ([n]) => `Make it symmetrical down the middle, with exactly ${n} squares.`,
    check: (d, [n]) => { const m = mirrorMiss(d), h = squares(d); return m ? no(`${m === 1 ? "1 square doesn't" : `${m} squares don't`} match across the middle.`, "The mirror tool paints both sides at once.") : h !== n ? no(`It's symmetrical! You have ${sq(h)}, not ${n}. ${off(h, n)}`, `Half of ${n} goes on each side.`) : yes(`${n / 2} on each side makes ${n}!`); } },
  area: { len: 2, cols: [0], make: () => [pick(paintable), pick([12, 15, 16, 18, 20, 24])], text: ([c, A]) => `Make all the ${CNAME(c)} squares one solid rectangle with an area of ${A}.`,
    check: (d, [c, A]) => { const r = rectOf(d, c); return !r ? no(`There's no ${CNAME(c)} yet.`, `Which two numbers multiply to make ${A}?`) : !r.solid ? no(`The ${CNAME(c)} squares aren't one solid rectangle yet.`, "Fill every gap, and check for stray squares.") : r.n !== A ? no(`${r.w} × ${r.h} = ${r.n}. You need an area of ${A}.`, `Which two numbers multiply to make ${A}?`) : yes(`${r.w} × ${r.h} = ${A}!`); } },
  perim: { len: 3, cols: [0], make: () => { const w = ri(3, 8); let h = ri(3, 7); if (h === w) h = h === 7 ? 4 : h + 1; return [pick(paintable), w * h, 2 * (w + h)]; }, text: ([c, A, P]) => `Make all the ${CNAME(c)} squares one solid rectangle. Area ${A}, perimeter ${P}.`,
    check: (d, [c, A, P]) => { const r = rectOf(d, c); if (!r) return no(`There's no ${CNAME(c)} yet.`, `Length + width must be half of ${P}.`); if (!r.solid) return no(`The ${CNAME(c)} squares aren't one solid rectangle yet.`, "Fill every gap, and check for stray squares."); const p = 2 * (r.w + r.h); return r.n === A && p === P ? yes(`${r.w} by ${r.h}: area ${A}, perimeter ${P}!`) : no(`Yours is ${r.w} by ${r.h}: area ${r.n}, perimeter ${p}.`, `Length + width must be half of ${P}. Which pair multiplies to ${A}?`); } },
  frac: { len: 4, cols: [0], make: (L) => { const [a, b] = pick(L < 6 ? [[1, 2], [1, 3], [1, 4]] : [[2, 3], [3, 4], [2, 5], [3, 8], [1, 6], [3, 5]]); const lo = Math.ceil(30 / b), hi = Math.floor(60 / b); return [pick(paintable), a, b, ri(lo, hi) * b]; },
    text: ([c, a, b, T]) => `Use exactly ${T} squares, and make ${a}/${b} of them ${CNAME(c)}.`,
    check: (d, [c, a, b, T]) => { const h = squares(d), k = count(d, c); return h !== T ? no(`You have ${sq(h)} in all. You need ${T}. ${off(h, T)}`, `Get to ${T} squares first, then fix the ${CNAME(c)}.`) : k * b !== T * a ? no(`${T} squares, good! But ${k} ${CNAME(c)} isn't ${a}/${b} of ${T}. ${k * b < T * a ? "It needs more." : "It needs fewer."}`, `Share ${T} into ${b} equal groups${a > 1 ? `, then take ${a} of them` : ""}.`) : yes(`${k} out of ${T} is ${a}/${b}!`); } },
  ratio: { len: 5, cols: [0, 1], make: () => { const c = pick(paintable), c2 = pick(paintable.filter((x) => x !== c)), [p, q] = pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4]]); return [c, c2, p, q, p * ri(3, 5)]; },
    text: ([c, c2, p, q, min]) => `For every ${p} ${CNAME(c)}, use ${q} ${CNAME(c2)}. Use at least ${min} ${CNAME(c)}.`,
    check: (d, [c, c2, p, q, min]) => { const a = count(d, c), b = count(d, c2); return a < min ? no(`You have ${a} ${CNAME(c)}. Use at least ${min}.`, `Think in packs: ${p} ${CNAME(c)} and ${q} ${CNAME(c2)} in each.`) : a * q !== b * p ? no(`${a} ${CNAME(c)} and ${b} ${CNAME(c2)} isn't ${p} to ${q} yet.`, `Make packs of ${p} ${CNAME(c)} and ${q} ${CNAME(c2)}. How many packs do you have?`) : yes(`${a} to ${b} is the same as ${p} to ${q}!`); } },
  pct: { len: 3, cols: [0], make: () => { const p = pick([10, 20, 25, 30, 40, 50, 75]); return [pick(paintable), p, p % 25 ? pick([30, 40, 50, 60]) : pick([40, 48, 52, 60])]; },
    text: ([c, p, T]) => `Use exactly ${T} squares, and make ${p}% of them ${CNAME(c)}.`,
    check: (d, [c, p, T]) => { const h = squares(d), k = count(d, c); return h !== T ? no(`You have ${sq(h)} in all. You need ${T}. ${off(h, T)}`, `Get to ${T} squares first.`) : k * 100 !== T * p ? no(`${T} squares, good! But ${k} ${CNAME(c)} isn't ${p}% of ${T}. ${k * 100 < T * p ? "It needs more." : "It needs fewer."}`, p % 25 ? `10% of ${T} is ${T / 10}. Use that to build ${p}%.` : `25% is a quarter. Share ${T} into 4 equal groups.`) : yes(`${k} out of ${T} is ${p}%!`); } },
  turn: { len: 1, make: () => [ri(12, 20) * 2], text: ([n]) => `Make a design that looks the same upside down (a half turn). Use at least ${n} squares.`,
    check: (d, [n]) => { const m = mirrorMiss(d, true), h = squares(d); return m ? no(`${m === 1 ? "1 square doesn't" : `${m} squares don't`} match after a half turn.`, "A square near the top left needs a partner near the bottom right. (1, 12) pairs with (12, 1).") : h < n ? no(`It works! You have ${sq(h)}. Use at least ${n}.`, "Add squares in matching pairs.") : yes("Spin it round and it's the same!"); } },
};
const POOLS = [["total", "colour", "coords", "sym"], ["colour", "coords", "sym", "symn", "area", "frac"], ["symn", "area", "perim", "frac", "ratio"], ["perim", "frac", "ratio", "pct", "turn"]];
export function newBrief(level, not) {
  const pool = POOLS[level <= 2 ? 0 : level <= 5 ? 1 : level <= 7 ? 2 : 3].filter((k) => k !== not), k = pick(pool);
  return { k, p: BRIEFS[k].make(level) };
}

/* ---------------- Remix: start from a Mathimal you've caught ---------------- */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function remixDesign(sp) {
  const s = SPRITES[DEX[sp].sprite], syms = [...new Set(s.rows.join("").replace(/\./g, ""))].filter((ch) => s.colors[ch]).slice(0, 9);
  const near = (hex, taken) => { const a = rgb(hex); return COLOURS.map(([, h], i) => [rgb(h).reduce((t, v, k) => t + (v - a[k]) ** 2, 0), i]).filter(([, i]) => i !== 0 && !taken.includes(i)).sort((x, y) => x[0] - y[0])[0][1]; };
  const pal = []; syms.forEach((ch) => pal.push(ch === "k" ? 0 : near(s.colors[ch], pal)));
  const c = s.rows.map((r) => Array.from(r).map((ch) => syms.indexOf(ch) + 1).join("")).join("");
  return cleanDesign({ ...blankDesign(), t: Math.max(0, TYPES.indexOf(DEX[sp].type)), pal, evo: pal, c });
}

/* ---------------- Pictures ---------------- */
export function PixelArt({ d, size = 72, evolved = false }) {
  const s = toSprite(d), colors = evolved ? { ...s.colors, ...s.evo } : s.colors;
  return <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges">{s.rows.flatMap((r, y) => Array.from(r).map((ch, x) => (colors[ch] ? <rect key={x + "-" + y} x={x} y={y} width={1.02} height={1.02} fill={colors[ch]} /> : null)))}</svg>;
}
function Preview3D({ d, evolved, size = 190 }) {
  const box = useRef(null), st = useRef(null);
  useEffect(() => {
    if (!hasWebGL()) return undefined;
    let r; try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return undefined; }
    r.setSize(size, size); r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); box.current.append(r.domElement);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20), pivot = new THREE.Group();
    cam.position.set(0, 1.5, 4.7); cam.lookAt(0, 0.95, 0); scene.add(pivot, new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.1));
    const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(2, 4, 4); scene.add(sun);
    let raf; const tick = (t) => { pivot.rotation.y = Math.sin(t / 1300) * 0.95; r.render(scene, cam); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick);
    st.current = { pivot, model: null };
    return () => { cancelAnimationFrame(raf); if (st.current && st.current.model) disposeObject(st.current.model.group); st.current = null; r.dispose(); r.forceContextLoss(); r.domElement.remove(); };
  }, [size]);
  useEffect(() => {
    const t = setTimeout(() => {
      const c = st.current; if (!c) return;
      if (c.model) { disposeObject(c.model.group); c.model = null; }
      if (!squares(d)) return;
      const s = toSprite(d); c.model = spriteToModel({ colors: s.colors, rows: grounded(s.rows) }, { colorsOverride: evolved ? s.evo : null, height: 1.9 }); c.pivot.add(c.model.group);
    }, 90);
    return () => clearTimeout(t);
  }, [d.c, d.pal.join(), d.evo.join(), evolved]); // eslint-disable-line
  return <div data-testid="preview" ref={box} style={{ width: size, height: size, margin: "0 auto", borderRadius: 12, background: "linear-gradient(#bae6fd,#ecfccb)", border: "3px solid #1f2937", overflow: "hidden" }}>{!hasWebGL() && <PixelArt d={d} size={size} evolved={evolved} />}</div>;
}

/* ---------------- Printable A4 card ---------------- */
export function printCard(d) {
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const dx = DEX[registerDesign(d)]; if (!dx) return null;
  const s = toSprite(d), art = (colors, mm) => `<svg width="${mm}mm" height="${mm}mm" viewBox="-0.5 -0.5 13 13" shape-rendering="crispEdges"><rect x="-0.5" y="-0.5" width="13" height="13" rx="0.8" fill="#dbeafe"/>${s.rows.map((r, y) => Array.from(r).map((ch, x) => (colors[ch] ? `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${colors[ch]}"/>` : "")).join("")).join("")}</svg>`;
  const total = squares(d), rows = d.pal.map((c) => [c, count(d, c)]).sort((a, b) => b[1] - a[1]);
  const el = document.createElement("div"); el.id = "mq-print";
  el.innerHTML = `<style>#mq-print{display:none}@media print{@page{size:A4;margin:14mm}html,body{background:#fff!important;height:auto!important;overflow:visible!important}body>*{display:none!important}#mq-print{display:block!important;font:12pt/1.45 system-ui,Arial,sans-serif;color:#111827;-webkit-print-color-adjust:exact;print-color-adjust:exact}#mq-print .card{border:1.2mm solid ${TYPE_COLORS[dx.type]};border-radius:6mm;padding:8mm;break-inside:avoid}#mq-print h1{font-size:30pt;margin:0}#mq-print .r{display:flex;gap:8mm;justify-content:space-between;align-items:center}#mq-print table{border-collapse:collapse;width:100%}#mq-print td,#mq-print th{border:.3mm solid #9ca3af;padding:1.6mm 3mm;text-align:left}#mq-print .s{display:inline-block;width:5mm;height:5mm;border:.3mm solid #374151;vertical-align:middle;margin-right:2mm}}</style>
<div class="card"><div class="r"><h1>${esc(dx.name)}</h1><b style="font-size:15pt">${dx.type.toUpperCase()}</b></div>
<div class="r" style="margin:6mm 0;justify-content:space-around"><div style="text-align:center">${art(s.colors, 84)}<br><b>${esc(dx.name)}</b></div><div style="text-align:center">${art({ ...s.colors, ...s.evo }, 58)}<br>Evolves into <b>${esc(dx.evoName)}</b></div></div>
<table><tr><th>Health</th><td>${dx.hp}</td><th>Attack</th><td>${dx.atk}</td></tr><tr><th>Quick move</th><td>${esc(dx.moves[0])}</td><th>Power move</th><td>${esc(dx.moves[1])}</td></tr></table>
<h2 style="font-size:15pt;margin:6mm 0 2mm">Maths of the design</h2><table><tr><th>Colour</th><th>Squares</th><th>Fraction</th></tr>${rows.map(([c, n]) => `<tr><td><span class="s" style="background:${COLOURS[c][1]}"></span>${CNAME(c)}</td><td>${n}</td><td>${n}/${total}</td></tr>`).join("")}<tr><th>Total</th><th>${total}</th><th>${total}/${total}</th></tr></table>
<p style="margin:4mm 0 0">Line of symmetry down the middle: <b>${mirrorMiss(d) ? "no" : "yes"}</b></p><p style="margin:8mm 0 0">Designed by: ______________________________</p></div>`;
  document.querySelectorAll("#mq-print").forEach((x) => x.remove()); document.body.append(el);
  window.addEventListener("afterprint", () => el.remove(), { once: true });
  window.print();
  return el;
}

/* ---------------- The panel ---------------- */
const INK = "#1f2937", txt = { font: "600 15px/1.4 system-ui, sans-serif", color: INK };
const chip = (on, bg = "#fff") => ({ font: "700 14px system-ui, sans-serif", minHeight: 40, padding: "6px 10px", borderRadius: 9, border: `3px solid ${on ? "#7c3aed" : INK}`, background: on ? "#ede9fe" : bg, color: INK, cursor: "pointer" });
const autoEvo = (c) => ({ 1: 20, 2: 1, 3: 2, 4: 12, 5: 17, 6: 5, 7: 24, 8: 7, 9: 23, 10: 3, 11: 23, 12: 4 }[c] ?? c); // a bolder version of each starting colour

export function WorkshopPanel({ ws, setWs, skill, owned, caught, teamLevel, coins, onBrief, onSave, onHatch, onClose }) {
  const [slot, setSlot] = useState(null), [ask, setAsk] = useState(null), [remix, setRemix] = useState(null);
  const put = (i, s) => setWs((w) => ({ ...w, slots: w.slots.map((x, k) => (k === i ? s : x)) }));
  if (slot !== null && ws.slots[slot]) return (
    <Studio key={slot} index={slot} s={ws.slots[slot]} ws={ws} setWs={setWs} skill={skill} owned={owned} teamLevel={teamLevel} coins={coins}
      onDraft={(d) => setWs((w) => (w.slots[slot] ? { ...w, slots: w.slots.map((x, k) => (k === slot ? { ...x, d } : x)) } : w))}
      onBrief={onBrief} onSave={(d) => onSave(slot, d)} onHatch={(d, low) => onHatch(slot, d, low)} onBack={() => setSlot(null)} />
  );
  const start = (i, d) => { put(i, { d, key: null, h: 0 }); setRemix(null); setSlot(i); };
  const next = REWARDS[ws.done];
  return (
    <div data-testid="workshop">
      <div style={{ fontFamily: FONT, fontSize: 12, color: INK, marginBottom: 6 }}>🎨 MATHIMAL WORKSHOP</div>
      <div style={{ ...txt, fontWeight: 500, marginBottom: 10 }}>{remix !== null ? "Pick one to start from. You can change everything." : "Invent your own Mathimals. Everything you draw is kept."}</div>
      {remix !== null ? (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
            {SPECIES_LIST.filter((sp) => caught[sp]).map((sp) => <button key={sp} data-testid={`remix-${sp}`} onClick={() => start(remix, remixDesign(sp))} style={{ ...chip(false), width: 104 }}><PixelArt d={remixDesign(sp)} size={56} /><div style={{ fontSize: 12 }}>{DEX[sp].name}</div></button>)}
          </div>
          <div style={{ marginTop: 12 }}><PixelButton small color="#e5e7eb" onClick={() => setRemix(null)}>← BACK</PixelButton></div>
        </>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 9 }}>
            {ws.slots.map((s, i) => (
              <div key={i} data-testid={`slot-${i}`} style={{ border: `3px solid ${INK}`, borderRadius: 11, padding: 9, background: s && s.h ? "#dcfce7" : "#fff", minHeight: 128 }}>
                {s ? (
                  <>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "center" }}><PixelArt d={s.d} size={66} /><div style={{ textAlign: "left", ...txt }}>{s.d.n || "No name yet"}<div style={{ fontWeight: 500, fontSize: 13, color: "#4b5563" }}>{s.h ? "Hatched" : "Drawing"}</div></div></div>
                    {ask === i ? (
                      <div style={{ ...txt, fontSize: 13, marginTop: 6 }}>Clear this drawing?{s.h ? " Hatched ones stay with you." : ""}<br /><button style={chip(false, "#fecaca")} onClick={() => { put(i, null); setAsk(null); }}>Clear it</button> <button style={chip(false)} onClick={() => setAsk(null)}>Keep it</button></div>
                    ) : (
                      <div style={{ display: "flex", gap: 6, justifyContent: "center", marginTop: 7 }}>
                        <button data-testid={`open-${i}`} style={chip(false, "#ddd6fe")} onClick={() => setSlot(i)}>✏️ Open</button>
                        {isReady(cleanDesign(s.d)) && <button data-testid={`print-${i}`} style={chip(false)} onClick={() => printCard(cleanDesign(s.d))}>🖨 Card</button>}
                        <button aria-label="Clear" style={chip(false)} onClick={() => setAsk(i)}>🗑</button>
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 7, justifyContent: "center", height: "100%" }}>
                    <button data-testid={`new-${i}`} style={chip(false, "#ddd6fe")} onClick={() => start(i, blankDesign())}>✨ New drawing</button>
                    <button data-testid={`remix-start-${i}`} style={chip(false)} onClick={() => setRemix(i)}>🔁 Remix a Mathimal</button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div data-testid="reward-line" style={{ ...txt, margin: "11px 0" }}>📐 {ws.done} design brief{ws.done === 1 ? "" : "s"} done. {next !== undefined ? `The next one earns ${rewardName(next)}.` : "You've earned every colour and stamp!"}</div>
          <PixelButton small hotkey="escape" color="#e5e7eb" onClick={onClose}>CLOSE</PixelButton>
        </>
      )}
    </div>
  );
}

function Studio({ s, ws, setWs, skill, owned, teamLevel, coins, onDraft, onBrief, onSave, onHatch, onBack }) {
  const [d, setD] = useState(() => { const x = cleanDesign(s.d) || blankDesign(); return { ...x, n: s.d.n, e: s.d.e, m: [...s.d.m] }; });
  const [tab, setTab] = useState("draw"), [tool, setTool] = useState("paint"), [col, setCol] = useState(5), [mirror, setMirror] = useState(true);
  const [undo, setUndo] = useState([]), [hover, setHover] = useState(null), [res, setRes] = useState(null), [tries, setTries] = useState(0), [evoCol, setEvoCol] = useState(null), [note, setNote] = useState("");
  const dRef = useRef(d), painting = useRef(null), grid = useRef(null);
  dRef.current = d;
  const draftRef = useRef(onDraft); draftRef.current = onDraft;
  useEffect(() => { if (painting.current) return undefined; const t = setTimeout(() => draftRef.current(dRef.current), 250); return () => clearTimeout(t); }, [d]);
  useEffect(() => () => draftRef.current(dRef.current), []);
  if (typeof window !== "undefined") window.__mqStudio = { d, brief: ws.brief, setD, setBrief: (b) => { setRes(null); setTries(0); setWs((w) => ({ ...w, brief: b })); } }; // test hook

  // paint some squares in one colour (null rubs out). Unused colours are dropped so there is always room for 9.
  const paint = (list, c) => {
    const cur = dRef.current, seen = new Set(list.filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N).map(([x, y]) => y * N + x));
    let { pal, evo } = cur; const cells = Array.from(cur.c);
    let ch = "0";
    if (c !== null) {
      let i = pal.indexOf(c);
      if (i < 0) {
        const free = pal.length < 9 ? pal.length : pal.findIndex((_, k) => !cells.includes(String(k + 1)));
        if (free < 0) { setNote("A creature can use 9 colours. Rub one out to swap it."); return; }
        pal = [...pal]; evo = [...evo]; pal[free] = c; evo[free] = autoEvo(c); i = free;
      }
      ch = String(i + 1);
    }
    let changed = false; seen.forEach((k) => { if (cells[k] !== ch) { cells[k] = ch; changed = true; } });
    if (!changed) return;
    const next = { ...cur, pal, evo, c: cells.join("") }; dRef.current = next; setD(next); setRes(null); setNote("");
  };
  const both = (list) => (mirror ? [...list, ...list.map(([x, y]) => [N - 1 - x, y])] : list);
  const cellAt = (e) => { const r = grid.current.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * N), y = Math.floor(((e.clientY - r.top) / r.height) * N); return x >= 0 && y >= 0 && x < N && y < N ? [x, y] : null; };
  const apply = ([x, y]) => {
    if (tool === "fill") {
      const c = dRef.current.c, want = c[y * N + x], out = [], seen = new Set(), q = [[x, y]];
      while (q.length) { const [a, b] = q.pop(), k = b * N + a; if (a < 0 || b < 0 || a >= N || b >= N || seen.has(k) || c[k] !== want) continue; seen.add(k); out.push([a, b]); q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
      paint(both(out), col);
    } else if (STAMPS[tool]) {
      const S = STAMPS[tool], c = S.ink ? 0 : col, even = S.px.every(([a, b]) => S.px.some(([p, q]) => p === -a && q === b));
      // with the mirror on, a matching pair (eyes, wings...) sits exactly either side of the mirror line
      if (mirror && even && tool !== "star") paint(both(S.px.filter(([a]) => a <= 0).map(([a, b]) => [N / 2 - 1 + a, y + b])), c);
      else paint(both(S.px.map(([a, b]) => [x + a, y + b])), c);
    }
    else paint(both([[x, y]]), tool === "rub" ? null : col);
  };
  const down = (e) => { const p = cellAt(e); if (!p) return; e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ } const before = dRef.current; setUndo((u) => [...u.slice(-39), before]); painting.current = p; apply(p); };
  const move = (e) => {
    const p = cellAt(e); setHover(p);
    if (!painting.current || !p || (tool !== "paint" && tool !== "rub")) return;
    const [a, b] = painting.current, n = Math.max(Math.abs(p[0] - a), Math.abs(p[1] - b)); // join the dots on a fast stroke
    const line = Array.from({ length: n + 1 }, (_, i) => (n ? [Math.round(a + ((p[0] - a) * i) / n), Math.round(b + ((p[1] - b) * i) / n)] : p));
    painting.current = p; paint(both(line), tool === "rub" ? null : col);
  };
  const up = () => { if (!painting.current) return; painting.current = null; onDraft(dRef.current); };
  const back = () => { if (!undo.length) return; setD(undo[undo.length - 1]); setUndo(undo.slice(0, -1)); setRes(null); };
  const field = (k, v) => setD((x) => ({ ...x, [k]: v }));

  const clean = cleanDesign(d) || blankDesign(), ready = isReady(clean), n = squares(d), key = ready ? designKey(clean) : null;
  const live = s.key, same = live && live === key, mineNow = live && owned(live);
  const brief = ws.brief, B = brief && BRIEFS[brief.k];
  const swap = () => { setRes(null); setTries(0); setWs((w) => ({ ...w, brief: newBrief(skill, brief && brief.k) })); };
  const check = () => { const r = B.check(clean, brief.p); setRes(r); if (r.ok) { onBrief(tries === 0); setTries(0); setWs((w) => ({ ...w, brief: null })); } else setTries(tries + 1); };
  const type = TYPES[d.t], idea = MOVE_IDEAS[type], used = d.hp + 3 * d.atk, evolvedView = tab === "evolve";
  const sect = { ...txt, textAlign: "left", margin: "0 0 5px" }, input = { font: "600 17px system-ui, sans-serif", padding: "8px 10px", border: `3px solid ${INK}`, borderRadius: 9, width: "100%", boxSizing: "border-box", color: INK, background: "#fff" };
  const swatch = (i, on, click, extra = {}) => <button key={i} aria-label={CNAME(i)} title={CNAME(i)} data-testid={`col-${i}`} onClick={click} style={{ width: 40, height: 40, borderRadius: 9, background: COLOURS[i][1], border: `4px solid ${on ? "#7c3aed" : "#cbd5e1"}`, boxShadow: on ? "0 0 0 2px #fff inset" : "none", cursor: "pointer", ...extra }} />;
  const step = (lab, k, lo, hi, cost) => {
    const v = d[k], b = { width: 46, height: 44, font: "700 22px system-ui", borderRadius: 10, border: `3px solid ${INK}`, background: "#fde68a", color: INK, cursor: "pointer" };
    return <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "6px 0" }}><span style={{ ...txt, flex: 1, textAlign: "left" }}>{lab}<span style={{ fontWeight: 500, color: "#4b5563" }}> · costs {cost} each</span></span><button aria-label={`Less ${lab}`} data-testid={`less-${k}`} style={b} disabled={v <= lo} onClick={() => field(k, v - 1)}>−</button><span style={{ ...txt, fontSize: 19, minWidth: 30 }}>{v}</span><button aria-label={`More ${lab}`} data-testid={`more-${k}`} style={b} disabled={v >= hi || used + cost > BUDGET} onClick={() => field(k, v + 1)}>+</button></div>;
  };

  return (
    <div data-testid="studio">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center", marginBottom: 9 }}>
        {[["draw", "✏️ Draw"], ["evolve", "✨ Evolve"], ["powers", "⚡ Powers"], ["hatch", "🥚 Hatch"]].map(([k, l]) => <button key={k} data-testid={`tab-${k}`} style={chip(tab === k)} onClick={() => setTab(k)}>{l}</button>)}
        <button data-testid="studio-back" style={chip(false, "#e5e7eb")} onClick={onBack}>← My designs</button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "center", alignItems: "flex-start" }}>
        {tab === "draw" && (
          <div style={{ width: 372 }}>
            <div style={{ display: "grid", gridTemplateColumns: "20px 348px", gridTemplateRows: "348px 20px" }}>
              <div style={{ display: "grid", gridTemplateRows: "repeat(12, 1fr)", font: "700 12px system-ui", color: "#475569", alignItems: "center" }}>{Array.from({ length: N }, (_, i) => <span key={i} style={{ color: hover && hover[1] === i ? "#7c3aed" : undefined }}>{N - i}</span>)}</div>
              <svg ref={grid} data-testid="grid" viewBox="0 0 12 12" width={348} height={348} shapeRendering="crispEdges" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => setHover(null)}
                style={{ background: "#fff", outline: `3px solid ${INK}`, touchAction: "none", cursor: "crosshair", userSelect: "none" }}>
                {Array.from(d.c).map((ch, i) => <rect key={i} x={i % N} y={Math.floor(i / N)} width={1} height={1} fill={ch === "0" ? ((i % N) + Math.floor(i / N)) % 2 ? "#f1f5f9" : "#fff" : COLOURS[d.pal[ch - 1]][1]} stroke="#cbd5e1" strokeWidth={0.03} />)}
                {mirror && <line x1={6} x2={6} y1={0} y2={12} stroke="#7c3aed" strokeWidth={0.09} strokeDasharray="0.3 0.2" />}
              </svg>
              <span />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", font: "700 12px system-ui", color: "#475569", alignItems: "center" }}>{Array.from({ length: N }, (_, i) => <span key={i} style={{ color: hover && hover[0] === i ? "#7c3aed" : undefined }}>{i + 1}</span>)}</div>
            </div>
            <div data-testid="tally" style={{ ...txt, fontSize: 14, minHeight: 40, marginTop: 4 }}>{hover ? `(${hover[0] + 1}, ${N - hover[1]}) · ` : ""}{sq(n)}{clean.pal.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 7, justifyContent: "center" }}>{clean.pal.map((c) => <span key={c}><span style={{ display: "inline-block", width: 12, height: 12, background: COLOURS[c][1], border: "1px solid #475569", verticalAlign: "-1px" }} /> {count(clean, c)}</span>)}</div>}</div>
          </div>
        )}
        <div style={{ flex: "1 1 300px", maxWidth: 470 }}>
          {tab === "draw" && (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, justifyContent: "center", marginBottom: 8 }}>{unlockedColours(ws.done).map((i) => swatch(i, col === i && tool !== "rub", () => { setCol(i); if (tool === "rub" || (STAMPS[tool] && STAMPS[tool].ink)) setTool("paint"); }))}
                {clean.pal.filter((c) => !unlockedColours(ws.done).includes(c)).map((i) => swatch(i, col === i && tool !== "rub", () => setCol(i)))}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5, justifyContent: "center", marginBottom: 9 }}>
                {[["paint", "🖌 Paint"], ["fill", "🪣 Fill"], ["rub", "🧽 Rub out"]].map(([k, l]) => <button key={k} data-testid={`tool-${k}`} style={chip(tool === k)} onClick={() => setTool(k)}>{l}</button>)}
                <button data-testid="mirror" aria-pressed={mirror} style={chip(mirror)} onClick={() => setMirror(!mirror)}>🪞 Mirror {mirror ? "on" : "off"}</button>
                <button data-testid="undo" style={chip(false)} disabled={!undo.length} onClick={back}>↩ Undo</button>
                {unlockedStamps(ws.done).map((k) => <button key={k} data-testid={`stamp-${k}`} style={chip(tool === k)} onClick={() => setTool(k)}>{STAMPS[k].e} {STAMPS[k].name}</button>)}
              </div>
              {note && <div style={{ ...txt, color: "#b45309", marginBottom: 6 }}>{note}</div>}
              <div style={{ background: "#fef3c7", border: `3px solid ${INK}`, borderRadius: 11, padding: 10 }}>
                {res && res.ok ? <div data-testid="brief-msg" style={{ ...txt, color: "#15803d", marginBottom: 6 }}>🎉 {res.msg}</div> : null}
                {brief ? (
                  <>
                    <div data-testid="brief" style={{ ...txt, marginBottom: 6 }}>📐 {B.text(brief.p)}</div>
                    {res && !res.ok && <div data-testid="brief-msg" style={{ ...txt, color: "#b45309", marginBottom: 4 }}>{res.msg}</div>}
                    {res && !res.ok && tries >= 2 && <div style={{ ...txt, color: "#7c3aed", marginBottom: 4 }}>💡 {res.hint}</div>}
                    <button data-testid="check" style={chip(false, "#86efac")} onClick={check}>Check it</button> <button data-testid="swap" style={chip(false)} onClick={swap}>Different brief</button>
                  </>
                ) : <><div style={{ ...txt, fontWeight: 500, marginBottom: 6 }}>{REWARDS[ws.done] !== undefined ? `Want a challenge? A design brief earns ${rewardName(REWARDS[ws.done])}.` : "Want a challenge? Try a design brief for coins."}</div><button data-testid="get-brief" style={chip(false, "#86efac")} onClick={swap}>📐 Give me a brief</button></>}
              </div>
            </>
          )}
          {tab === "evolve" && (
            <>
              <div style={sect}>Name when it evolves</div><input data-testid="evo-name" aria-label="Evolved name" style={input} placeholder={`Mega ${clean.n || "…"}`} value={d.e} onChange={(e) => field("e", typed(e.target.value, EVO_LEN))} />
              <div style={{ ...sect, marginTop: 12 }}>{evoCol === null ? "Tap a colour to change it when it evolves" : `Change ${CNAME(d.pal[evoCol])} into…`}</div>
              {!clean.pal.length && <div style={{ ...txt, fontWeight: 500 }}>Draw something first.</div>}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>{d.pal.map((c, i) => (c === 0 || !d.c.includes(String(i + 1)) ? null : <button key={i} data-testid={`evo-${i}`} style={{ ...chip(evoCol === i), display: "flex", alignItems: "center", gap: 5 }} onClick={() => setEvoCol(evoCol === i ? null : i)}><span style={{ width: 24, height: 24, background: COLOURS[c][1], border: "1px solid #475569" }} />→<span style={{ width: 24, height: 24, background: COLOURS[d.evo[i]][1], border: "1px solid #475569" }} /></button>))}</div>
              {evoCol !== null && <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 9 }}>{unlockedColours(ws.done).filter((i) => i !== 0).map((i) => swatch(i, d.evo[evoCol] === i, () => { setD((x) => ({ ...x, evo: x.evo.map((v, k) => (k === evoCol ? i : v)) })); }))}</div>}
            </>
          )}
          {tab === "powers" && (
            <>
              <div style={sect}>Name</div><input data-testid="mon-name" aria-label="Name" style={input} placeholder="What's it called?" value={d.n} onChange={(e) => field("n", typed(e.target.value, NAME_LEN))} />
              <div style={{ ...sect, marginTop: 10 }}>Type</div><div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>{TYPES.map((t, i) => <button key={t} data-testid={`type-${t}`} style={chip(d.t === i, TYPE_COLORS[t])} onClick={() => field("t", i)}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
              <div style={{ ...sect, marginTop: 10 }}>Powers: you have {BUDGET} points to spend</div>
              {step("Health", "hp", HP_MIN, HP_MAX, 1)}{step("Attack", "atk", ATK_MIN, ATK_MAX, 3)}
              <div data-testid="budget" style={{ ...txt, color: used === BUDGET ? "#15803d" : "#7c3aed" }}>{d.hp} + 3 × {d.atk} = {used}{used === BUDGET ? ". All spent!" : `. ${BUDGET - used} left`}</div>
              <div style={{ ...sect, marginTop: 10 }}>Moves (quick, then power)</div>
              <div style={{ display: "flex", gap: 7 }}>{[0, 1].map((i) => <input key={i} data-testid={`move-${i}`} aria-label={i ? "Power move" : "Quick move"} style={input} placeholder={idea[i]} value={d.m[i]} onChange={(e) => { const v = typed(e.target.value, MOVE_LEN); setD((x) => ({ ...x, m: x.m.map((o, k) => (k === i ? v : o)) })); }} />)}</div>
            </>
          )}
          {tab === "hatch" && (
            <div style={txt}>
              {!ready ? (
                <div data-testid="not-ready">Nearly there!{n < MIN_SQUARES && <div style={{ fontWeight: 500, margin: "6px 0" }}>✏️ Draw at least {MIN_SQUARES} squares. You have {n}.</div>}{!clean.n && <div style={{ fontWeight: 500, margin: "6px 0" }}>⚡ Give it a name in Powers.</div>}</div>
              ) : (
                <>
                  <div style={{ fontSize: 20 }}>{clean.n}</div><div style={{ fontWeight: 500 }}>{type[0].toUpperCase() + type.slice(1)} · Health {clean.hp} · Attack {clean.atk}</div><div style={{ fontWeight: 500, marginBottom: 10 }}>Evolves into {clean.e || `Mega ${clean.n}`} at Level 8</div>
                  {mineNow && !same && <><div style={{ fontWeight: 500, marginBottom: 6 }}>You've changed this design since it hatched.</div><button data-testid="update" style={chip(false, "#86efac")} onClick={() => onSave(clean)}>✅ Update my {DEX[live].name}</button></>}
                  {mineNow && same && <div data-testid="with-you" style={{ color: "#15803d" }}>It's with you now. Find it in your team or Box.</div>}
                  {!mineNow && (() => { const cost = s.h ? 100 : 0, poor = coins < cost; return <>
                    <div style={{ fontWeight: 500, marginBottom: 6 }}>{cost ? `Hatching another costs ${cost} coins. You have ${coins}.` : "The first one is free!"}</div>
                    <button data-testid="hatch-low" disabled={poor} style={{ ...chip(false, "#86efac"), opacity: poor ? 0.5 : 1 }} onClick={() => onHatch(clean, true)}>🥚 Hatch at Level 5</button>{teamLevel > 5 && <> <button data-testid="hatch-high" disabled={poor} style={{ ...chip(false, "#ddd6fe"), opacity: poor ? 0.5 : 1 }} onClick={() => onHatch(clean, false)}>⚡ Hatch at Level {teamLevel}</button></>}
                    {teamLevel >= 8 && <div style={{ fontWeight: 500, fontSize: 13, color: "#4b5563", marginTop: 6 }}>Level 5 lets you watch it evolve. Level {teamLevel} is ready to battle, already evolved.</div>}
                  </>; })()}
                  <div style={{ marginTop: 12 }}><button data-testid="print" style={chip(false)} onClick={() => printCard(clean)}>🖨 Print an A4 card</button></div>
                </>
              )}
            </div>
          )}
        </div>
        <div><Preview3D key={tab === "draw" ? "s" : "l"} d={d} evolved={evolvedView} size={tab === "draw" ? 150 : 210} /></div>
      </div>
    </div>
  );
}
