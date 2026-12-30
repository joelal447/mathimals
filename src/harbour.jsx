import React, { useState } from "react";
import { FONT, PixelButton } from "./mathimal-quest.jsx";

/* ============================================================
   TIDEGLASS HARBOUR (v5.5)
   Six buildings, three stages each. Every stage is a design problem with a
   fresh set of numbers: choose the sizes, then TEST. Tests are free and unlimited.
   gen(stage) returns { brief, vars, init, view, check(v) -> { ok, msg }, tip, facts }
   ============================================================ */

const ri = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = (a) => a[ri(0, a.length - 1)];
const v = (k, label, min, max, unit = "m") => ({ k, label, min, max, unit });
const metres = (cm) => `${Math.floor(cm / 100)} m${cm % 100 ? ` ${cm % 100} cm` : ""}`;
const diff = (got, want, unit) => (got > want ? `That's ${got - want}${unit} too much.` : `You need ${want - got}${unit} more.`);

export const PROJECTS = [
  {
    id: "jetty", emoji: "🪵", name: "Jetty", reo: "Wāpu", topic: "Area",
    gen(s) {
      const max = s === 1 ? 8 : s === 2 ? 10 : 12;
      const w0 = s === 3 ? ri(4, 8) : 0;
      const area = s === 1 ? pick([12, 15, 18, 20, 24]) : s === 2 ? pick([28, 30, 35, 36, 40, 42, 48]) : w0 * (w0 + 2);
      return {
        brief: s === 1 ? `Build a rectangle deck that covers exactly ${area} square metres.`
          : s === 2 ? `The big boats need a deck of exactly ${area} square metres. It must be at least 4 m wide.`
            : `The deck must cover exactly ${area} square metres, and be 2 m longer than it is wide.`,
        vars: [v("a", "Length", 1, max), v("b", "Width", 1, max)], init: { a: 2, b: 2 }, view: "deck",
        tip: `Area = rows × squares in each row. Which two numbers multiply to make ${area}?`,
        check({ a, b }) {
          if (a * b !== area) return { ok: false, msg: `${a} × ${b} = ${a * b} square metres. ${diff(a * b, area, "")}` };
          if (s === 1 && Math.min(a, b) < 2) return { ok: false, msg: `The area is right! But a deck 1 m wide is too narrow. Try another pair.` };
          if (s === 2 && Math.min(a, b) < 4) return { ok: false, msg: `The area is right! But one side is only ${Math.min(a, b)} m. Boats need at least 4 m.` };
          if (s === 3 && a - b !== 2) return { ok: false, msg: `The area is right! Now make the length exactly 2 m more than the width.` };
          return { ok: true, msg: `${a} × ${b} = ${area}. A perfect fit!` };
        },
      };
    },
  },
  {
    id: "market", emoji: "🐟", name: "Fish Market", reo: "Mākete", topic: "Perimeter",
    gen(s) {
      let a = ri(3, 7), b = ri(2, 5);
      if (s === 2) { a = ri(5, 9); b = ri(3, a - 1); }
      if (s === 3) { a = ri(4, 8); b = a; }
      const rope = 2 * (a + b), area = a * b;
      return {
        brief: s === 1 ? `A rope goes all the way around the market floor. Use exactly ${rope} m of rope.`
          : s === 2 ? `Use exactly ${rope} m of rope around the edge, and make the floor exactly ${area} square metres.`
            : `You have ${rope} m of rope. Use all of it to rope off the BIGGEST rectangle floor you can.`,
        vars: [v("a", "Length", 1, 14), v("b", "Width", 1, 14)], init: { a: 2, b: 2 }, view: "rope",
        tip: s === 3 ? `Length + width is always ${rope / 2}. Try a few pairs and compare their areas. What happens as the sides get closer?` : `The rope passes each side twice, so length + width must be half of ${rope}.`,
        check({ a: x, b: y }) {
          const p = 2 * (x + y);
          if (p !== rope) return { ok: false, msg: `${x} + ${y} + ${x} + ${y} = ${p} m of rope. ${diff(p, rope, " m")}` };
          if (s === 1 && Math.min(x, y) < 2) return { ok: false, msg: "The rope fits! But nobody can walk past in a 1 m market. Try another shape." };
          if (s === 2 && x * y !== area) return { ok: false, msg: `The rope fits! The floor is ${x * y} square metres. ${diff(x * y, area, "")}` };
          if (s === 3 && x * y !== area) return { ok: false, msg: `The rope fits, and the floor is ${x * y} square metres. A different shape with the same rope is even bigger!` };
          return { ok: true, msg: s === 3 ? `${x * y} square metres: the biggest there is. The square wins!` : `${p} m of rope, all the way around!` };
        },
      };
    },
  },
  {
    id: "light", emoji: "🗼", name: "Lighthouse", reo: "Whare tūrama", topic: "Measuring height",
    gen(s) {
      const blocks = s === 1 ? [100, 50] : s === 2 ? [100, 50, 20] : [120, 80, 25];
      const n = blocks.map((_, i) => (i === 0 ? ri(2, s === 3 ? 3 : 4) : i === 1 ? ri(1, 3) : s === 3 ? ri(1, 3) : ri(1, 2)));
      const H = blocks.reduce((t, c, i) => t + c * n[i], 0);
      const target = s === 3 ? `${H / 100} m` : metres(H);
      return {
        brief: `Stack the blocks to make a tower exactly ${target} tall.`,
        vars: blocks.map((c, i) => v("abc"[i], c >= 100 && s < 3 ? `${c / 100} m blocks` : `${c} cm blocks`, 0, 8, "")), init: { a: 1, b: 0, c: 0 }, view: "tower", blocks, target: H,
        tip: `1 metre is 100 cm, so the tower is ${H} cm. Use the big blocks first, then fill the gap.`,
        check(x) {
          const h = blocks.reduce((t, c, i) => t + c * (x["abc"[i]] || 0), 0);
          return h === H ? { ok: true, msg: `${h} cm is exactly ${target}. The light is on!` } : { ok: false, msg: `Your tower is ${h} cm (${metres(h)}). ${diff(h, H, " cm")}` };
        },
      };
    },
  },
  {
    id: "shed", emoji: "🛶", name: "Waka Shed", reo: "Whare waka", topic: "Budget",
    gen(s) {
      const size = pick(s === 1 ? [4, 5] : s === 2 ? [5, 6] : [6, 8]), single = pick([3, 4]), pack = size * single - pick(s === 1 ? [3, 4] : [4, 5, 6]);
      const packs0 = ri(2, s + 2), extra = ri(1, Math.max(1, Math.min(size - 1, Math.floor((pack - 1) / single))));
      const need = packs0 * size + extra;
      let best = Infinity;
      for (let p = 0; p <= 12; p++) for (let q = 0; q <= 24; q++) if (p * size + q >= need) best = Math.min(best, p * pack + q * single);
      const budget = best + (s === 1 ? 4 : s === 2 ? 2 : 0);
      return {
        brief: `The roof needs at least ${need} poles. Spend no more than $${budget}.`,
        facts: `Pack of ${size} poles: $${pack}  ·  Single pole: $${single}`,
        vars: [v("a", `Packs of ${size} ($${pack})`, 0, 12, ""), v("b", `Single poles ($${single})`, 0, 24, "")], init: { a: 0, b: 0 }, view: "poles", size,
        tip: `One pole in a pack costs less than a single. How many full packs get you close to ${need}? Then top up with singles.`,
        check({ a, b }) {
          const n = a * size + b, cost = a * pack + b * single;
          if (n < need) return { ok: false, msg: `That's ${n} poles for $${cost}. You need ${need - n} more pole${need - n === 1 ? "" : "s"}.` };
          if (cost > budget) return { ok: false, msg: `You have ${n} poles, which is enough! But they cost $${cost}: $${cost - budget} over budget.` };
          return { ok: true, msg: `${n} poles for $${cost}. Smart shopping!` };
        },
      };
    },
  },
  {
    id: "garden", emoji: "🌽", name: "Kai Garden", reo: "Māra kai", topic: "Fractions",
    gen(s) {
      const [f, g, tot] = s === 1 ? pick([[[1, 2], [1, 4], 12], [[1, 2], [1, 4], 16], [[1, 2], [1, 4], 20]]) : s === 2 ? pick([[[1, 3], [1, 4], 24], [[1, 3], [1, 2], 18], [[1, 4], [1, 3], 36], [[1, 5], [1, 2], 20]]) : pick([[[2, 5], [1, 4], 40], [[3, 8], [1, 4], 32], [[2, 3], [1, 6], 30], [[3, 4], [1, 8], 32]]);
      const A = (tot * f[0]) / f[1], B = (tot * g[0]) / g[1], C = tot - A - B;
      return {
        brief: `The garden has ${tot} squares. Plant ${f[0]}/${f[1]} kūmara, ${g[0]}/${g[1]} beans, and fill the rest with corn.`,
        vars: [v("a", "🍠 Kūmara", 0, tot, ""), v("b", "🫘 Beans", 0, tot, ""), v("c", "🌽 Corn", 0, tot, "")], init: { a: 0, b: 0, c: 0 }, view: "garden", total: tot,
        tip: `For ${f[0]}/${f[1]}: share ${tot} into ${f[1]} equal groups, then take ${f[0]}.`,
        check({ a, b, c }) {
          if (a + b + c > tot) return { ok: false, msg: `You planted ${a + b + c} squares, but there are only ${tot}.` };
          if (a !== A) return { ok: false, msg: `Check the kūmara. ${a} squares isn't ${f[0]}/${f[1]} of ${tot}.` };
          if (b !== B) return { ok: false, msg: `The kūmara is right! ${b} squares isn't ${g[0]}/${g[1]} of ${tot}, so check the beans.` };
          if (c !== C) return { ok: false, msg: `Kūmara and beans are right! There are ${tot - a - b} squares left for corn.` };
          return { ok: true, msg: `${A} + ${B} + ${C} = ${tot}. Every square is planted!` };
        },
      };
    },
  },
  {
    id: "square", emoji: "⛲", name: "Harbour Square", reo: null, topic: "Area with a hole",
    gen(s) {
      const L = s === 1 ? ri(6, 8) : s === 2 ? ri(8, 10) : ri(9, 12), Wd = s === 1 ? ri(5, 6) : s === 2 ? ri(6, 8) : ri(8, 10);
      const pa = s === 3 ? ri(3, Wd - 3) : ri(2, L - 3), pb = s === 3 ? pa : ri(2, Wd - 3), left = L * Wd - pa * pb;
      return {
        brief: `The square is ${L} m by ${Wd} m. Dig a ${s === 3 ? "SQUARE" : "rectangle"} pool that leaves exactly ${left} square metres of paving.`,
        vars: [v("a", "Pool length", 1, L - 2), v("b", "Pool width", 1, Wd - 2)], init: { a: 1, b: 1 }, view: "pool", L, W: Wd,
        tip: `Find the whole square first: ${L} × ${Wd}. Take away ${left} to find the size of the pool.`,
        check({ a, b }) {
          const got = L * Wd - a * b;
          if (got !== left) return { ok: false, msg: `The pool is ${a * b} square metres, so ${got} of paving is left. You want ${left}, so make the pool ${got > left ? "bigger" : "smaller"}.` };
          if (s === 3 && a !== b) return { ok: false, msg: "The area is right! Now make the pool a square: all sides the same." };
          return { ok: true, msg: `${L * Wd} − ${a * b} = ${left}. Splash!` };
        },
      };
    },
  },
];
export const PROJECT_IDS = PROJECTS.map((p) => p.id);
export const emptyHarbour = () => Object.fromEntries(PROJECT_IDS.map((k) => [k, { s: 0, a: 0, b: 0 }]));
export function cleanHarbour(raw) {
  const n = (x, hi) => (Number.isSafeInteger(x) ? Math.min(hi, Math.max(0, x)) : 0), out = emptyHarbour();
  PROJECT_IDS.forEach((k) => { const r = raw && typeof raw === "object" ? raw[k] : null; if (r && typeof r === "object") out[k] = { s: n(r.s, 3), a: n(r.a, 40), b: n(r.b, 40) }; });
  return out;
}

const INK = "#1f2937";
function View({ d, x }) {
  const VW = 330, VH = 190;
  const grid = (cols, rows, cell, ox, oy, fill, key = "g") => Array.from({ length: cols * rows }, (_, i) => <rect key={key + i} x={ox + (i % cols) * cell} y={oy + Math.floor(i / cols) * cell} width={cell} height={cell} fill={typeof fill === "function" ? fill(i % cols, Math.floor(i / cols), i) : fill} stroke="rgba(31,41,55,0.45)" strokeWidth={1} />);
  const label = (tx, ty, s, rot) => <text x={tx} y={ty} fontSize={14} fontWeight={700} fontFamily="system-ui" fill={INK} textAnchor="middle" transform={rot ? `rotate(-90 ${tx} ${ty})` : undefined}>{s}</text>;
  let body = null;
  if (d.view === "deck" || d.view === "rope") {
    const c = Math.min(26, 280 / x.a, 150 / x.b), ox = (VW - c * x.a) / 2 + 8, oy = (VH - c * x.b) / 2 + 8;
    body = <>{grid(x.a, x.b, c, ox, oy, d.view === "deck" ? (i, j) => ((i + j) % 2 ? "#d6a15c" : "#e2b373") : "#fef3c7")}
      {d.view === "rope" && <rect x={ox - 3} y={oy - 3} width={c * x.a + 6} height={c * x.b + 6} fill="none" stroke="#dc2626" strokeWidth={5} strokeDasharray="9 3" />}
      {label(ox + (c * x.a) / 2, oy - 7, `${x.a} m`)}{label(ox - 9, oy + (c * x.b) / 2, `${x.b} m`, true)}</>;
  } else if (d.view === "pool") {
    const c = Math.min(26, 280 / d.L, 150 / d.W), ox = (VW - c * d.L) / 2 + 8, oy = (VH - c * d.W) / 2 + 8, px = Math.floor((d.L - x.a) / 2), py = Math.floor((d.W - x.b) / 2);
    body = <>{grid(d.L, d.W, c, ox, oy, (i, j) => (i >= px && i < px + x.a && j >= py && j < py + x.b ? "#38bdf8" : "#e7e5e4"))}{label(ox + (c * d.L) / 2, oy - 7, `${d.L} m`)}{label(ox - 9, oy + (c * d.W) / 2, `${d.W} m`, true)}</>;
  } else if (d.view === "garden") {
    const cols = d.total % 8 === 0 ? 8 : d.total % 10 === 0 ? 10 : d.total % 6 === 0 ? 6 : 4, rows = d.total / cols, c = Math.min(30, 300 / cols, 170 / rows);
    body = grid(cols, rows, c, (VW - c * cols) / 2, (VH - c * rows) / 2, (i, j, n) => (n < x.a ? "#c084fc" : n < x.a + x.b ? "#4ade80" : n < x.a + x.b + x.c ? "#fde047" : "#a16207"));
  } else if (d.view === "tower") {
    const h = d.blocks.reduce((t, b, i) => t + b * (x["abc"[i]] || 0), 0), top = Math.max(d.target, h) * 1.08, k = (VH - 14) / top;
    let y = VH - 6; const rects = [];
    d.blocks.forEach((b, i) => { for (let n = 0; n < (x["abc"[i]] || 0); n++) { y -= b * k; rects.push(<rect key={i + "-" + n} x={140} y={y} width={64} height={b * k} fill={["#f8fafc", "#f87171", "#93c5fd"][i]} stroke={INK} strokeWidth={1.5} />); } });
    body = <>{rects}<line x1={95} x2={250} y1={VH - 6 - d.target * k} y2={VH - 6 - d.target * k} stroke="#7c3aed" strokeWidth={3} strokeDasharray="7 4" /><text x={256} y={VH - 2 - d.target * k + 1} fontSize={13} fontWeight={700} fill="#7c3aed" fontFamily="system-ui">top</text><line x1={90} x2={255} y1={VH - 6} y2={VH - 6} stroke={INK} strokeWidth={3} /></>;
  } else if (d.view === "poles") {
    const items = []; let px = 8, py = 8;
    const step = (w) => { if (px + w > VW - 6) { px = 8; py += 34; } const at = [px, py]; px += w + 5; return at; };
    for (let i = 0; i < x.a; i++) { const w = d.size * 6 + 6, [ax, ay] = step(w); items.push(<g key={"p" + i}><rect x={ax} y={ay} width={w} height={29} rx={4} fill="#fde68a" stroke={INK} />{Array.from({ length: d.size }, (_, k) => <rect key={k} x={ax + 4 + k * 6} y={ay + 4} width={4} height={21} fill="#92400e" />)}</g>); }
    for (let i = 0; i < x.b; i++) { const [ax, ay] = step(5); items.push(<rect key={"s" + i} x={ax} y={ay + 4} width={4} height={21} fill="#92400e" />); }
    body = items;
  }
  return <svg data-testid="harbour-view" viewBox={`0 0 ${VW} ${VH}`} width="100%" style={{ maxWidth: 360, maxHeight: 210, background: d.view === "garden" ? "#ecfccb" : "#e0f2fe", borderRadius: 10, border: "2px solid #94a3b8" }}>{body}</svg>;
}

const text = { font: "600 15px/1.45 system-ui, sans-serif", color: INK };

function Stepper({ d, val, set }) {
  const btn = { width: 44, height: 44, font: "700 22px system-ui", borderRadius: 10, border: "3px solid " + INK, background: "#fde68a", cursor: "pointer" };
  const go = (n) => set(Math.min(d.max, Math.max(d.min, val + n)));
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "space-between", margin: "7px 0" }}>
      <span style={{ ...text, textAlign: "left", flex: 1 }}>{d.label}</span>
      {d.max > 15 && <button aria-label={`5 less ${d.label}`} data-testid={`less5-${d.k}`} style={{ ...btn, fontSize: 15 }} disabled={val <= d.min} onClick={() => go(-5)}>−5</button>}
      <button aria-label={`Less ${d.label}`} data-testid={`less-${d.k}`} style={btn} disabled={val <= d.min} onClick={() => go(-1)}>−</button>
      <span data-testid={`val-${d.k}`} style={{ ...text, fontSize: 18, minWidth: 46 }}>{val}{d.unit ? ` ${d.unit}` : ""}</span>
      <button aria-label={`More ${d.label}`} data-testid={`more-${d.k}`} style={btn} disabled={val >= d.max} onClick={() => go(1)}>+</button>
      {d.max > 15 && <button aria-label={`5 more ${d.label}`} data-testid={`more5-${d.k}`} style={{ ...btn, fontSize: 15 }} disabled={val >= d.max} onClick={() => go(5)}>+5</button>}
    </div>
  );
}

export function HarbourPanel({ harbour, onBuilt, onClose }) {
  const [job, setJob] = useState(null); // { p, stage, d, x, tries, res, done }
  if (typeof window !== "undefined") window.__mqJob = job; // test hook
  const open = (p) => { const stage = Math.min(3, harbour[p.id].s + 1), d = p.gen(stage); setJob({ p, stage, d, x: { ...d.init }, tries: 0, res: null, done: false }); };
  const total = PROJECT_IDS.reduce((t, k) => t + harbour[k].s, 0);
  if (!job) return (
    <div data-testid="harbour">
      <div style={{ fontFamily: FONT, fontSize: 12, color: INK, marginBottom: 6 }}>🏗 TIDEGLASS HARBOUR</div>
      <div style={{ ...text, fontWeight: 500, marginBottom: 10 }}>{total === 0 ? "A storm washed the harbour away. You're the new designer! Start with the Jetty." : total === 18 ? "The whole harbour is finished. You can redesign anything you like." : `${total} of 18 stages built.`}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {PROJECTS.map((p) => {
          const s = harbour[p.id].s, locked = p.id !== "jetty" && !harbour.jetty.s;
          return (
            <button key={p.id} data-testid={`build-${p.id}`} disabled={locked} onClick={() => open(p)} style={{ textAlign: "left", padding: 10, borderRadius: 10, border: "3px solid " + INK, background: locked ? "#e5e7eb" : s === 3 ? "#bbf7d0" : "#fff", cursor: locked ? "default" : "pointer", ...text }}>
              <div>{p.emoji} {p.name} <span style={{ letterSpacing: 2, color: "#ea580c" }}>{"★".repeat(s)}{"☆".repeat(3 - s)}</span></div>
              {p.reo && <div style={{ fontWeight: 500, fontSize: 13, color: "#0f766e" }}>{p.reo}</div>}
              <div style={{ fontWeight: 500, fontSize: 13, color: "#4b5563" }}>{locked ? "Build the Jetty first" : `${p.topic} · ${s === 0 ? "Build" : s === 3 ? "Redesign" : "Upgrade"}`}</div>
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 14 }}><PixelButton small hotkey="escape" color="#e5e7eb" onClick={onClose}>CLOSE</PixelButton></div>
    </div>
  );
  const { p, d, x, res, done, tries } = job;
  const test = () => {
    const r = d.check(x);
    setJob({ ...job, res: r, tries: tries + 1, done: r.ok });
    if (r.ok) onBuilt(p.id, job.stage, x, tries === 0);
  };
  return (
    <div data-testid="harbour-job">
      <div style={{ fontFamily: FONT, fontSize: 10, color: INK, marginBottom: 6 }}>{p.emoji} {p.name.toUpperCase()} · STAGE {job.stage}</div>
      <div data-testid="brief" style={text}>{d.brief}</div>
      {d.facts && <div style={{ ...text, color: "#0f766e" }}>{d.facts}</div>}
      <div style={{ margin: "8px 0" }}><View d={d} x={x} /></div>
      {!done && d.vars.map((it) => <Stepper key={it.k} d={it} val={x[it.k]} set={(n) => setJob({ ...job, x: { ...x, [it.k]: n }, res: null })} />)}
      <div data-testid="harbour-msg" style={{ ...text, minHeight: 42, color: res ? (res.ok ? "#15803d" : "#b45309") : "#6b7280" }}>{res ? res.msg : tries >= 2 ? `💡 ${d.tip}` : "Choose the sizes, then test your design. Test as often as you like."}</div>
      {res && !res.ok && tries >= 2 && <div style={{ ...text, color: "#7c3aed" }}>💡 {d.tip}</div>}
      <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 8 }}>
        {!done && <PixelButton small color="#4ade80" onClick={test}>🔨 TEST IT</PixelButton>}
        <PixelButton small hotkey="escape" color="#e5e7eb" onClick={() => setJob(null)}>{done ? "BACK TO HARBOUR" : "← BACK"}</PixelButton>
      </div>
    </div>
  );
}
