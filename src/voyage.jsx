import React, { useState, useEffect, useRef } from "react";
import { FONT, PixelButton } from "./mathimal-quest.jsx";

/* ============================================================
   WAKA STAR VOYAGE (v5.5)
   Five voyages on a coordinate chart, each following a star Maori navigators knew.
   Answers are places on the chart, or a distance. A miss draws the working, then asks again.
   ============================================================ */

const ri = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = (a) => a[ri(0, a.length - 1)];
export const GX = 9, GY = 7; // chart runs 0-9 across and 0-7 up
export const VOYAGES = [
  { star: "Matariki", en: "the Pleiades", legs: ["coord", "dir", "coord", "dir2"] },
  { star: "Puanga", en: "Rigel", legs: ["dir2", "coord", "scale", "turn"] },
  { star: "Takurua", en: "Sirius", legs: ["scale", "turn", "dist", "dir2"] },
  { star: "Autahi", en: "Canopus", legs: ["half", "scale2", "turn", "dist"] },
  { star: "Rehua", en: "Antares", legs: ["half", "turn3", "dist", "scale2", "half"] },
];
const NUM = [null, "tahi", "rua", "toru", "whā", "rima", "ono", "whitu", "waru", "iwa"];
const DIRS = [ // clockwise from north
  { r: "raki", e: "north", dx: 0, dy: 1 }, { r: "rāwhiti", e: "east", dx: 1, dy: 0 },
  { r: "tonga", e: "south", dx: 0, dy: -1 }, { r: "uru", e: "west", dx: -1, dy: 0 },
];
const inside = ([x, y]) => x >= 0 && y >= 0 && x <= GX && y <= GY;
const move = ([x, y], d, n) => [x + DIRS[d].dx * n, y + DIRS[d].dy * n];
const at = (p) => `(${p[0]}, ${p[1]})`;

export function genLeg(kind, from, voyage = 0) {
  const num = (n) => (voyage >= 2 ? NUM[n] : `${NUM[n]} (${n})`), dir = (d) => (voyage >= 3 ? DIRS[d].r : `${DIRS[d].r} (${DIRS[d].e})`);
  const sq = (n) => `square${n === 1 ? "" : "s"}`;
  for (let i = 0; i < 400; i++) {
    if (kind === "coord") {
      const to = [ri(0, GX), ri(0, GY)];
      if (to[0] === to[1] || (to[0] === from[0] && to[1] === from[1])) continue;
      return { kind, from, to, text: `Find the hidden reef at ${at(to)}.`, path: [[0, 0], [to[0], 0], to], hint: `Start at 0. Go ${to[0]} across first, then ${to[1]} up. Across comes before up!` };
    }
    if (kind === "dir") {
      const d = ri(0, 3), n = ri(2, 6), to = move(from, d, n);
      if (!inside(to)) continue;
      return { kind, from, to, text: `Sail ${num(n)} ${sq(n)} ${dir(d)}.`, path: [from, to], hint: `${NUM[n]} is ${n}. ${DIRS[d].r} is ${DIRS[d].e}. Count ${n} ${sq(n)} from the waka.` };
    }
    if (kind === "dir2") {
      const d = pick([0, 2]), e = pick([1, 3]), n = ri(2, 5), k = ri(2, 6), mid = move(from, e, k), to = move(mid, d, n);
      if (!inside(to)) continue;
      return { kind, from, to, text: `Sail ${num(k)} ${sq(k)} ${dir(e)}, then ${num(n)} ${sq(n)} ${dir(d)}.`, path: [from, mid, to], hint: `${NUM[k]} is ${k} and ${NUM[n]} is ${n}. First go ${DIRS[e].e}, then ${DIRS[d].e}.` };
    }
    if (kind === "scale" || kind === "scale2") {
      const km = kind === "scale" ? pick([2, 5, 10]) : pick([3, 4, 6, 8, 25]), d = ri(0, 3), n = ri(2, 7), to = move(from, d, n);
      if (!inside(to)) continue;
      return { kind, from, to, km, text: `Scale: 1 square = ${km} km. Sail ${km * n} km ${dir(d)}.`, path: [from, to], hint: `How many ${km}s are in ${km * n}? That's how many squares to sail ${DIRS[d].e}.` };
    }
    if (kind === "turn" || kind === "turn3") {
      const f = ri(0, 3), q = kind === "turn" ? pick([1, 2]) : pick([2, 3]), cw = Math.random() < 0.5, d = (f + (cw ? q : 4 - q)) % 4, n = ri(2, 5), to = move(from, d, n);
      if (!inside(to)) continue;
      const tn = q === 1 ? "a quarter turn" : q === 2 ? "a half turn" : "a three-quarter turn";
      return { kind, from, to, text: `The waka faces ${dir(f)}. Make ${tn}${q === 2 ? "" : cw ? " clockwise" : " anticlockwise"}, then sail ${num(n)} ${sq(n)}.`, path: [from, to], hint: `Turn from ${DIRS[f].e} on the compass: ${q} quarter turn${q === 1 ? "" : "s"}${q === 2 ? "" : cw ? " to the right" : " to the left"}. Now you face ${DIRS[d].e}.` };
    }
    if (kind === "half") {
      const a = [ri(0, GX), ri(0, GY)], b = [ri(0, GX), ri(0, GY)], to = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (Math.abs(a[0] - b[0]) < 2 || Math.abs(a[1] - b[1]) < 2 || !Number.isInteger(to[0]) || !Number.isInteger(to[1]) || (to[0] === from[0] && to[1] === from[1])) continue;
      return { kind, from, to, marks: [a, b], text: `Stop exactly halfway between the two rocks at ${at(a)} and ${at(b)}.`, path: [a, b], hint: `Halfway between ${a[0]} and ${b[0]} across, and halfway between ${a[1]} and ${b[1]} up.` };
    }
    if (kind === "dist") {
      const to = [ri(0, GX), ri(0, GY)], w = Math.abs(to[0] - from[0]), h = Math.abs(to[1] - from[1]), km = pick(voyage >= 3 ? [3, 4, 6, 7] : [2, 3, 5]);
      if (w < 2 || h < 1 || w + h > 12) continue;
      return { kind, from, to, km, answer: (w + h) * km, showTo: true, text: `Scale: 1 square = ${km} km. Follow the dotted route. How many km is it?`, path: [from, [to[0], from[1]], to], hint: `Count the squares: ${w} along and ${h} ${to[1] > from[1] ? "up" : "down"}. Each square is ${km} km.` };
    }
  }
  return genLeg("coord", from, voyage);
}

const C = 40, PX = 34, PY = 14, VW = PX + GX * C + 24, VH = PY + GY * C + 30;
const sx = (x) => PX + x * C, sy = (y) => PY + (GY - y) * C;
const text = { font: "600 16px/1.4 system-ui, sans-serif", color: "#1f2937" };

export function VoyagePanel({ stars, lighthouse, canSummon, reefCaught, onVoyage, onSummon, onLeg, onClose }) {
  const [trip, setTrip] = useState(null); // { v, i, leg, tries, msg, trail, done }
  const [cur, setCur] = useState(null); // keyboard cursor
  const [val, setVal] = useState("");
  const [words, setWords] = useState(false);
  const act = useRef(null), inputRef = useRef(null);
  if (typeof window !== "undefined") window.__mqTrip = trip; // test hook

  const start = (v) => { const from = [ri(3, 6), ri(2, 5)]; setCur(null); setVal(""); setTrip({ v, i: 0, leg: genLeg(VOYAGES[v].legs[0], from, v), tries: 0, msg: null, trail: [from], done: false, moved: false }); };
  const right = () => {
    const t = trip;
    onLeg(t.tries === 0, t.leg);
    const trail = [...t.trail, ...(t.leg.kind === "dist" || t.leg.kind.startsWith("dir") ? t.leg.path.slice(1) : [t.leg.to])];
    setTrip({ ...t, trail, moved: true, msg: { ok: true, s: `${pick(["Ka pai!", "Tino pai!", "Ka rawe!"])} ${t.leg.kind === "dist" ? `${t.leg.answer} km.` : `You reached ${at(t.leg.to)}.`}` } });
  };
  const wrong = (s) => setTrip({ ...trip, tries: trip.tries + 1, msg: { ok: false, s } });
  const tap = (x, y) => {
    if (!trip || trip.moved || trip.leg.answer !== undefined) return;
    if (trip.leg.to[0] === x && trip.leg.to[1] === y) right(); else wrong(`That's ${at([x, y])}. ${trip.leg.hint}`);
  };
  const submit = () => {
    if (!trip || trip.moved || val === "") return;
    if (Number(val) === trip.leg.answer) right(); else { wrong(`Not ${val} km. ${trip.leg.hint}`); setVal(""); }
  };
  const next = () => {
    const i = trip.i + 1, legs = VOYAGES[trip.v].legs;
    setVal(""); setCur(null);
    if (i >= legs.length) { setTrip({ ...trip, done: true }); onVoyage(trip.v); return; }
    setTrip({ ...trip, i, leg: genLeg(legs[i], trip.leg.to, trip.v), tries: 0, msg: null, moved: false });
  };
  act.current = (e) => {
    if (!trip || trip.done || (e.target && e.target.tagName === "INPUT")) return;
    if (trip.moved || trip.leg.answer !== undefined) return;
    const k = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (k) { e.preventDefault(); setCur((c) => { const p = c || trip.leg.from, n = [p[0] + k[0], p[1] + k[1]]; return inside(n) ? n : p; }); }
    else if (e.key === "Enter" && cur && !(e.target && e.target.tagName === "BUTTON")) { e.preventDefault(); tap(...cur); }
  };
  useEffect(() => { const h = (e) => act.current(e); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, []);
  useEffect(() => { if (trip && trip.leg.answer !== undefined && !trip.moved && inputRef.current) inputRef.current.focus(); }, [trip]);

  if (!trip) return (
    <div data-testid="voyage">
      <div style={{ fontFamily: FONT, fontSize: 12, color: "#1f2937", marginBottom: 6 }}>🛶 WAKA STAR VOYAGE</div>
      <div style={{ ...text, fontWeight: 500, fontSize: 15, marginBottom: 10 }}>Navigators crossed the ocean by the stars. Steer the waka across the chart and light each one.</div>
      {VOYAGES.map((v, i) => (
        <button key={v.star} data-testid={`voyage-${i}`} disabled={i > stars} onClick={() => start(i)} style={{ ...text, display: "block", width: "100%", textAlign: "left", padding: "9px 12px", marginBottom: 6, minHeight: 44, borderRadius: 10, border: "3px solid #1f2937", background: i < stars ? "#fde68a" : i === stars ? "#fff" : "#e5e7eb", cursor: i > stars ? "default" : "pointer" }}>
          {i < stars ? "⭐" : i === stars ? "☆" : "🔒"} {v.star} <span style={{ fontWeight: 500, color: "#4b5563" }}>({v.en}){i < stars ? " · sail again" : ""}</span>
        </button>
      ))}
      <div style={{ ...text, fontSize: 15, margin: "10px 0", padding: 10, borderRadius: 10, background: "#ccfbf1" }}>
        🌊 {canSummon ? (reefCaught ? "The path to Reefwarden is open. It will always give you a rematch." : "All five stars are lit and the lighthouse shines. Reefwarden is rising!") : `Light all 5 stars${lighthouse ? "" : " and build the Lighthouse"} to call Reefwarden on your own.`}
        {canSummon && <div style={{ marginTop: 8 }}><PixelButton small color="#5eead4" onClick={onSummon}>🌊 CALL REEFWARDEN</PixelButton></div>}
      </div>
      <PixelButton small hotkey="escape" color="#e5e7eb" onClick={onClose}>CLOSE</PixelButton>
    </div>
  );

  const v = VOYAGES[trip.v];
  if (trip.done) return (
    <div data-testid="voyage-done">
      <div style={{ fontSize: 44 }}>⭐</div>
      <div style={{ fontFamily: FONT, fontSize: 12, color: "#1f2937", margin: "8px 0" }}>{v.star.toUpperCase()} IS LIT!</div>
      <div style={{ ...text, marginBottom: 14 }}>{v.star} is the Māori name for {v.en}.</div>
      <PixelButton small color="#86efac" onClick={() => setTrip(null)}>CONTINUE</PixelButton>
    </div>
  );
  const { leg, msg, moved } = trip, boat = moved ? leg.to : leg.from, help = trip.tries > 0 && !moved;
  const line = (pts) => pts.map((p) => `${sx(p[0])},${sy(p[1])}`).join(" ");
  return (
    <div data-testid="voyage-trip">
      <div style={{ fontFamily: FONT, fontSize: 9, color: "#1f2937", marginBottom: 5 }}>🛶 {v.star.toUpperCase()} · {trip.i + 1} OF {v.legs.length}</div>
      <div data-testid="leg-text" style={{ ...text, minHeight: 44 }}>{leg.text}</div>
      <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" style={{ maxWidth: 440, maxHeight: "46vh", background: "#0c2d57", borderRadius: 10, touchAction: "manipulation" }}>
        {Array.from({ length: GX + 1 }, (_, x) => <g key={"x" + x}><line x1={sx(x)} x2={sx(x)} y1={sy(0)} y2={sy(GY)} stroke={x ? "#2f6ba8" : "#bae6fd"} strokeWidth={x ? 1 : 3} /><text x={sx(x)} y={sy(0) + 21} fill={help && leg.kind === "coord" && x === leg.to[0] ? "#fde047" : "#e0f2fe"} fontSize={16} fontWeight={700} textAnchor="middle" fontFamily="system-ui">{x}</text></g>)}
        {Array.from({ length: GY + 1 }, (_, y) => <g key={"y" + y}><line x1={sx(0)} x2={sx(GX)} y1={sy(y)} y2={sy(y)} stroke={y ? "#2f6ba8" : "#bae6fd"} strokeWidth={y ? 1 : 3} /><text x={sx(0) - 17} y={sy(y) + 5} fill={help && leg.kind === "coord" && y === leg.to[1] ? "#fde047" : "#e0f2fe"} fontSize={16} fontWeight={700} textAnchor="middle" fontFamily="system-ui">{y}</text></g>)}
        <polyline points={line(trip.trail)} fill="none" stroke="#7dd3fc" strokeWidth={3} strokeDasharray="2 6" />
        {leg.showTo && !moved && <><polyline points={line(leg.path)} fill="none" stroke="#fde047" strokeWidth={4} strokeDasharray="5 6" /><circle cx={sx(leg.to[0])} cy={sy(leg.to[1])} r={8} fill="#fde047" /></>}
        {(leg.marks || []).map((p, i) => <circle key={"m" + i} cx={sx(p[0])} cy={sy(p[1])} r={8} fill="#a8a29e" stroke="#fff" strokeWidth={2} />)}
        {help && !leg.showTo && leg.kind === "coord" && <polyline data-testid="guide" points={line(leg.path.slice(0, 2))} fill="none" stroke="#fde047" strokeWidth={5} />}
        {help && !leg.showTo && leg.kind === "half" && <polyline data-testid="guide" points={line(leg.path)} fill="none" stroke="#fde047" strokeWidth={4} strokeDasharray="6 5" />}
        {help && !leg.showTo && !["coord", "half"].includes(leg.kind) && (() => { const [a, b] = leg.path, d = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], e = [a[0] + d[0], a[1] + d[1]]; return <g data-testid="guide"><polyline points={line([a, e])} stroke="#fde047" strokeWidth={6} /><circle cx={sx(e[0])} cy={sy(e[1])} r={5} fill="#fde047" /></g>; })()}
        {cur && !moved && <circle cx={sx(cur[0])} cy={sy(cur[1])} r={13} fill="none" stroke="#fff" strokeWidth={3} />}
        <text x={sx(boat[0])} y={sy(boat[1]) + 9} fontSize={27} textAnchor="middle" style={{ transition: "all .4s" }}>🛶</text>
        {!moved && leg.answer === undefined && Array.from({ length: (GX + 1) * (GY + 1) }, (_, n) => { const x = n % (GX + 1), y = Math.floor(n / (GX + 1)); return <circle key={n} data-testid={`pt-${x}-${y}`} cx={sx(x)} cy={sy(y)} r={19} fill="transparent" style={{ cursor: "pointer" }} onClick={() => tap(x, y)} />; })}
      </svg>
      <div data-testid="leg-msg" style={{ ...text, fontSize: 15, minHeight: 42, color: msg ? (msg.ok ? "#15803d" : "#7c3aed") : "#6b7280" }}>{msg ? (msg.ok ? msg.s : `💡 ${msg.s}`) : leg.answer !== undefined ? "Type the distance." : "Tap a crossing on the chart, or use the arrow keys and Enter."}</div>
      {leg.answer !== undefined && !moved && <div style={{ marginBottom: 8 }}><input ref={inputRef} data-testid="km" aria-label="Kilometres" inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value.replace(/\D/g, "").slice(0, 4))} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} style={{ fontFamily: FONT, fontSize: 15, width: 90, textAlign: "center", padding: 8, border: "3px solid #1f2937", borderRadius: 8 }} /> <span style={text}>km</span></div>}
      {words && <div style={{ ...text, fontSize: 14, background: "#ccfbf1", borderRadius: 8, padding: 8, marginBottom: 8 }}>{DIRS.map((d) => `${d.r} = ${d.e}`).join(" · ")}<br />{NUM.slice(1).map((w, i) => `${w} ${i + 1}`).join(" · ")}</div>}
      <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
        {moved && <PixelButton small color="#86efac" onClick={next}>SAIL ON →</PixelButton>}
        {leg.answer !== undefined && !moved && <PixelButton small color="#4ade80" onClick={submit}>GO!</PixelButton>}
        <PixelButton small color="#ccfbf1" onClick={() => setWords(!words)}>📖 WORDS</PixelButton>
        <PixelButton small hotkey="escape" color="#e5e7eb" onClick={() => setTrip(null)}>← BACK</PixelButton>
      </div>
    </div>
  );
}
