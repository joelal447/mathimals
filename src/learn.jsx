import React, { useState, useEffect, useRef } from "react";
import { FONT, ClockFace, FractionBar, sameFraction } from "./mathimal-quest.jsx";

/* ============================================================
   LEARNING TOOLS (v5.5)
   modelFor(q)       a picture + a hint for any maths question (null for general knowledge)
   ShowMe            draws that picture; it never gives the final answer away in words
   strategyQuestion  a sum with two sound ways to crack it, and one tempting mistake
   ReviewCard        one missed question, with its clock / bar / choices intact
   ============================================================ */

const ri = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const SYM = { "½": [1, 2], "⅓": [1, 3], "⅔": [2, 3], "¼": [1, 4], "¾": [3, 4], "⅕": [1, 5], "⅖": [2, 5], "⅗": [3, 5], "⅙": [1, 6], "⅛": [1, 8], "⅒": [1, 10] };
const frac = (s) => SYM[s] || (/^\d+\/\d+$/.test(s) ? s.split("/").map(Number) : null);
const NAMES = { 2: "2 equal parts", 3: "3 equal parts", 4: "4 equal parts", 5: "5 equal parts", 10: "10 equal parts" };

function arrayModel(rows, cols, extra = 0) {
  if (rows > cols && cols > 0 && rows > 10) [rows, cols] = [cols, rows];
  const split = rows > 5 ? 5 : rows > 2 ? 2 : 0;
  let tip = split
    ? `${rows} rows of ${cols}. The top ${split} rows make ${split * cols}. The other ${rows - split === 1 ? "row makes" : `${rows - split} rows make`} ${(rows - split) * cols}. Put them together!`
    : `${rows} row${rows === 1 ? "" : "s"} of ${cols}. Count on in ${cols}s.`;
  if (extra) tip = `First ${rows} rows of ${cols}${split ? `: ${split * cols} and ${(rows - split) * cols} more` : ""}. Then add the ${extra} on the side.`;
  return { kind: "array", rows, cols, split, extra, tip };
}
function addModel(a, b) {
  const tens = Math.floor(b / 10) * 10, ones = b % 10, jumps = [];
  if (tens && !ones && tens <= 90) return { kind: "line", from: a, jumps: Array(tens / 10).fill(10), tip: b === 10 ? `Only the tens change: ${a} has one more ten.` : `Start at ${a}. Jump on 10, ${tens / 10} times.` };
  if (tens) { jumps.push(tens); if (ones) jumps.push(ones); }
  else {
    const gap = (10 - (a % 10)) % 10;
    if (gap && gap < b) { jumps.push(gap, b - gap); } else jumps.push(b);
  }
  return { kind: "line", from: a, jumps, tip: jumps.length > 1 ? `Start at ${a}. Jump ${jumps[0]} to land on ${a + jumps[0]}, then ${jumps[1]} more.` : `Start at ${a} and jump on ${b}.` };
}
function subModel(a, b) {
  const tens = Math.floor(b / 10) * 10, ones = b % 10, jumps = [];
  if (tens && !ones && tens <= 90) return { kind: "line", from: a, jumps: Array(tens / 10).fill(-10), tip: b === 10 ? `Only the tens change: ${a} loses one ten.` : `Start at ${a}. Jump back 10, ${tens / 10} times.` };
  if (tens) { jumps.push(-tens); if (ones) jumps.push(-ones); }
  else {
    const gap = a % 10;
    if (gap && gap < b) jumps.push(-gap, -(b - gap)); else jumps.push(-b);
  }
  return { kind: "line", from: a, jumps, tip: jumps.length > 1 ? `Start at ${a}. Jump back ${-jumps[0]} to ${a + jumps[0]}, then back ${-jumps[1]} more.` : `Start at ${a} and jump back ${b}.` };
}
const skipModel = (step, target, unit = "") => ({ kind: "skip", step, target, unit, tip: `Count in ${step}s until you land on ${target}. How many jumps did it take?` });
const partModel = (whole, known, unit = "") => ({ kind: "bars", whole: `${unit}${whole}`, parts: [{ v: known, label: `${unit}${known}` }, { v: whole - known, label: "?" }], tip: `The whole bar is ${unit}${whole}. One part is ${unit}${known}. How far is it from ${unit}${known} up to ${unit}${whole}?` });
const sumModel = (vals, unit = "", tip) => ({ kind: "bars", whole: "?", parts: vals.map((v) => ({ v, label: `${unit}${v}` })), tip: tip || "Join the parts to make the whole bar." });
const fracOf = (n, d, total) => ({ kind: "fracof", n, d, total, tip: `Share ${total} into ${NAMES[d] || d + " equal parts"}. Find one part first${n > 1 ? `, then take ${n} of them` : ""}.` });
const placeModel = (n, tip) => ({ kind: "place", digits: String(n).split("").map(Number), tip });

export function modelFor(q) {
  if (!q || q.op === "gk" || !q.text) return null;
  const t = q.text, nums = (t.match(/\d+/g) || []).map(Number);
  let m;
  // plain sums
  if ((m = /^(\d+) × (\d+) [+] (\d+)$/.exec(t))) return arrayModel(+m[1], +m[2], +m[3]);
  if ((m = /^(\d+) × (\d+)$/.exec(t))) return arrayModel(+m[1], +m[2]);
  if ((m = /^(\d+) ÷ (\d+)$/.exec(t))) return skipModel(+m[2], +m[1]);
  if ((m = /^(\d+) [+] (\d+)$/.exec(t))) return addModel(+m[1], +m[2]);
  if ((m = /^(\d+) − (\d+)$/.exec(t))) return subModel(+m[1], +m[2]);
  if ((m = /^half of (\d+)$/.exec(t))) return fracOf(1, 2, +m[1]);
  if ((m = /^\? [+] (\d+) = (\d+)$/.exec(t))) return partModel(+m[2], +m[1]);
  if ((m = /^\? − (\d+) = (\d+)$/.exec(t))) return sumModel([+m[1], +m[2]], "", `${m[1]} was taken away and ${m[2]} is left. Put both parts back together.`);
  if ((m = /^\? × (\d+) = (\d+)$/.exec(t))) return skipModel(+m[1], +m[2]);
  // stories
  if (q.op === "word") {
    if (/worth/.test(t)) return arrayModel(nums[0], nums[1], nums[2]);
    if (/each eat/.test(t)) return arrayModel(nums[0], nums[1]);
    if (/shared equally/.test(t)) return { ...skipModel(nums[1], nums[0]), tip: `Give 1 berry to each of the ${nums[1]} friends: that uses ${nums[1]}. Keep going until all ${nums[0]} are gone. How many rounds?` };
    if (/spent/.test(t)) return subModel(nums[0], nums[1]);
    return addModel(nums[0], nums[1]);
  }
  if (q.op === "money") {
    if ((m = /have (\d+) × \$2 .* and (\d+) × \$1/.exec(t))) return sumModel([...Array(+m[1]).fill(2), ...Array(+m[2]).fill(1)], "$", "Count the $2 coins in twos first, then add the $1 coins.");
    if ((m = /costs \$(\d+) and .* costs \$(\d+)\./.exec(t))) return sumModel([+m[1], +m[2]], "$");
    if ((m = /\$(\d+) note .* costs \$(\d+)\.(\d\d)/.exec(t))) return { kind: "cents", from: +m[2] * 100 + +m[3], to: +m[1] * 100, tip: `Count up from $${m[2]}.${m[3]}. First to the next whole dollar, then on to $${m[1]}.` };
    if ((m = /\$(\d+) note .* costs \$(\d+)/.exec(t))) return partModel(+m[1], +m[2], "$");
    if ((m = /How many (\d+)c coins make \$(\d+)/.exec(t))) return { ...arrayModel(+m[2], 100 / +m[1]), split: 0, tip: `Each row is $1. It takes ${100 / +m[1]} coins of ${m[1]}c to make $1. How many for $${m[2]}?` };
    if (/treats cost/.test(t)) return arrayModel(nums[0], nums[1]);
    if ((m = /have (\d+) × (\d+)c/.exec(t))) return sumModel(Array(+m[1]).fill(+m[2]), "", `Count in ${m[2]}s, once for each coin.`);
    if ((m = /^\$(\d+)\.(\d\d) \+ \$(\d+)\.(\d\d)/.exec(t))) return { kind: "bars", whole: "?", parts: [{ v: +m[1] + +m[3] || 1, label: `$${m[1]} + $${m[3]}` }, { v: 2, label: `${m[2]}c + ${m[4]}c` }], tip: "Add the dollars. Add the cents. If the cents reach 100, they make another dollar." };
    if ((m = /cents is \$(\d+)\.(\d\d)/.exec(t))) return { kind: "bars", whole: "?", parts: [...Array(+m[1]).fill({ v: 100, label: "100c" }), { v: 60, label: `${m[2]}c` }], tip: "Every dollar is 100 cents. Count the dollars, then add the extra cents." };
  }
  if (q.op === "time") {
    if (q.clock && /will it be in/.test(t)) return { kind: "clock", ...q.clock, tip: `Read the clock first. Then move the long hand on ${nums[0]} minutes: that's ${nums[0] / 5} jump${nums[0] === 5 ? "" : "s"} of 5. If it passes 12, the hour goes up.` };
    if (q.clock) return { kind: "clock", ...q.clock, tip: "The short hand tells the hour it has reached or just passed. For the long hand, count in 5s from the 12." };
    if ((m = /It is (\d+):(\d\d)\. How many minutes until (\d+):(\d\d)/.exec(t))) return { kind: "skip", step: 5, target: ((+m[4] - +m[2]) + 60) % 60 || 60, start: +m[2], tip: `Jump in 5-minute steps from ${m[1]}:${m[2]} to ${m[3]}:${m[4]}. Count the minutes as you go.` };
    if (/two hours/.test(t)) return sumModel([60, 60], "", "One hour is 60 minutes. Two hours is that much twice.");
    if (/quarter/.test(t)) return { kind: "clock", h: 12, m: 15, tip: "A quarter of an hour takes the long hand from 12 to 3. Count that in 5s." };
    if (/half/.test(t)) return { kind: "clock", h: 12, m: 30, tip: "Half an hour takes the long hand from 12 down to 6. Count that in 5s." };
    return { kind: "clock", h: 1, m: 0, tip: "In one hour the long hand goes past all 12 numbers. That's 12 jumps of 5 minutes." };
  }
  if (q.op === "fraction") {
    if (q.bar) return { kind: "bar", ...q.bar, tip: "Bottom number: how many equal parts altogether? Top number: how many are coloured?" };
    if ((m = /^(\S+) of (\d+)$/.exec(t)) && frac(m[1])) return fracOf(...frac(m[1]), +m[2]);
    if (/shared in half/.test(t)) return fracOf(1, 2, nums[0]);
    if ((m = /pizza has (\d+)/.exec(t))) return fracOf(1, 4, +m[1]);
    if (/BIGGER|SMALLER/.test(t) && q.choices) return { kind: "compare", fr: q.choices.map(frac).filter(Boolean), tip: "Both bars are the same length. Cutting a bar into more parts makes each part smaller." };
  }
  if (q.op === "place") {
    if ((m = /Round (\d+) to the nearest (\d+)/.exec(t))) { const n = +m[1], s = +m[2], lo = Math.floor(n / s) * s; return { kind: "round", n, lo, hi: lo + s, tip: `${n} is between ${lo} and ${lo + s}. Which one is closer? Exactly halfway goes up.` }; }
    if (/What comes next/.test(t)) {
      const diff = nums[1] - nums[0], steady = nums[2] - nums[1] === diff;
      return { kind: "pattern", nums, step: steady ? `${diff > 0 ? "+" : "−"}${Math.abs(diff)}` : "double", tip: steady ? `Each jump is the same size: ${diff > 0 ? "add" : "take away"} ${Math.abs(diff)}. Do it once more.` : "Each number is double the one before. Double the last one." };
    }
    if ((m = /What is the \w+ digit in (\d+)/.exec(t))) return placeModel(+m[1], "Read the names above the digits. Find the column you need.");
    if ((m = /In (\d+), what is the (\d) worth/.exec(t))) return placeModel(+m[1], `Find the ${m[2]}. Which column is it in? That tells you what each one is worth.`);
    if ((m = /What is (\d+) (more|less) than (\d+)/.exec(t))) return placeModel(+m[3], `Only the ${{ 10: "tens", 100: "hundreds", 1000: "thousands" }[m[1]]} column goes ${m[2] === "more" ? "up" : "down"} by 1${m[1] === "10" ? ". (If it runs past 9 or 0, the next column changes too.)" : ""}. The rest stay the same.`);
    if ((m = /(\d) hundreds?, (\d) tens? and (\d) ones?/.exec(t))) return sumModel([+m[1] * 100, +m[2] * 10, +m[3]].filter((x) => x), "", "Each hundred is 100, each ten is 10. Put the parts together.");
    if ((m = /(\d) tens? and (\d) ones?/.exec(t))) return sumModel([+m[1] * 10, +m[2]].filter((x) => x), "", "Each ten is worth 10. Then add the ones.");
  }
  return null;
}

/* ---------------- The drawings ---------------- */
const W = 420, INK = "#1f2937";
const T = ({ x, y, s = 14, c = INK, children, a = "middle", b = 700 }) => <text x={x} y={y} fontSize={s} fill={c} textAnchor={a} fontFamily="system-ui, sans-serif" fontWeight={b}>{children}</text>;

function Jumps({ labels, jumps, H = 92 }) { // evenly spaced, so close numbers never overlap
  const n = jumps.length, x = (i) => 34 + (i * (W - 68)) / n;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }}>
      <line x1={20} x2={W - 20} y1={62} y2={62} stroke={INK} strokeWidth={3} />
      {jumps.map((j, i) => (
        <g key={i}>
          <path d={`M${x(i)} 58 Q${(x(i) + x(i + 1)) / 2} ${14} ${x(i + 1)} 58`} fill="none" stroke="#ea580c" strokeWidth={3} />
          {n <= 9 && <T x={(x(i) + x(i + 1)) / 2} y={n > 6 ? 28 : 26} s={n > 6 ? 11 : 14} c="#c2410c">{j}</T>}
        </g>
      ))}
      {labels.map((l, i) => <g key={i}><line x1={x(i)} x2={x(i)} y1={56} y2={68} stroke={INK} strokeWidth={2.5} /><T x={x(i)} y={85} s={n > 9 ? 11 : 14} c={l === "?" ? "#7c3aed" : INK}>{l}</T></g>)}
    </svg>
  );
}

export function Picture({ m }) {
  if (m.kind === "clock") return <div style={{ display: "flex", justifyContent: "center" }}><MinuteClock h={m.h} m={m.m} /></div>;
  if (m.kind === "bar") return <div style={{ display: "flex", justifyContent: "center" }}><FractionBar parts={m.parts} shaded={m.shaded} /></div>;
  if (m.kind === "line") {
    let at = m.from; const labels = [at];
    m.jumps.forEach((j, i) => { at += j; labels.push(i === m.jumps.length - 1 ? "?" : at); });
    return <Jumps labels={labels} jumps={m.jumps.map((j) => (j > 0 ? `+${j}` : `−${-j}`))} />;
  }
  if (m.kind === "skip") {
    const n = Math.round(m.target / m.step);
    const lab = (i) => (m.start === undefined ? i * m.step : `:${String((m.start + i * m.step) % 60).padStart(2, "0")}`);
    return <Jumps labels={Array.from({ length: n + 1 }, (_, i) => lab(i))} jumps={Array.from({ length: n }, () => `+${m.step}`)} />;
  }
  if (m.kind === "pattern") return <Jumps labels={[...m.nums, "?"]} jumps={m.nums.map(() => (m.step === "double" ? "×2" : m.step))} />;
  if (m.kind === "array") {
    const c = Math.min(17, Math.floor(130 / m.rows), Math.floor(280 / m.cols)), gap = m.split ? 7 : 0;
    const w = m.cols * c, h = m.rows * c + gap, x0 = (W - w - (m.extra ? 70 : 0)) / 2;
    return (
      <svg viewBox={`0 0 ${W} ${h + 6}`} width="100%" style={{ maxWidth: W }}>
        {Array.from({ length: m.rows * m.cols }, (_, i) => {
          const r = Math.floor(i / m.cols), k = i % m.cols, low = m.split && r >= m.split;
          return <circle key={i} cx={x0 + k * c + c / 2} cy={3 + r * c + c / 2 + (low ? gap : 0)} r={c * 0.38} fill={low ? "#2563eb" : "#ea580c"} />;
        })}
        {m.extra ? Array.from({ length: m.extra }, (_, i) => <circle key={"e" + i} cx={x0 + w + 28 + (i % 4) * c} cy={3 + Math.floor(i / 4) * c + c / 2} r={c * 0.38} fill="#16a34a" />) : null}
      </svg>
    );
  }
  if (m.kind === "bars") {
    const min = 34, tot = m.parts.reduce((s, p) => s + p.v, 0) || 1, free = W - 20 - min * m.parts.length;
    let x = 10;
    return (
      <svg viewBox={`0 0 ${W} 92`} width="100%" style={{ maxWidth: W }}>
        <rect x={10} y={4} width={W - 20} height={32} rx={5} fill="#fde68a" stroke={INK} strokeWidth={2.5} /><T x={W / 2} y={26} s={16}>{m.whole}</T>
        {m.parts.map((p, i) => {
          const w = min + (free * p.v) / tot, g = <g key={i}><rect x={x} y={46} width={w} height={36} rx={5} fill={p.label === "?" ? "#ede9fe" : ["#fed7aa", "#bfdbfe", "#bbf7d0"][i % 3]} stroke={INK} strokeWidth={2.5} /><T x={x + w / 2} y={69} s={m.parts.length > 7 ? 11 : 14}>{p.label}</T></g>;
          x += w; return g;
        })}
      </svg>
    );
  }
  if (m.kind === "cents") {
    const f = (c) => `$${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`, next = Math.ceil(m.from / 100) * 100;
    const L = next === m.from || next === m.to ? [f(m.from), f(m.to)] : [f(m.from), f(next), f(m.to)];
    return <Jumps labels={L} jumps={L.slice(1).map(() => "+ ?")} />;
  }
  if (m.kind === "fracof") {
    const per = m.total / m.d, w = (W - 20) / m.d;
    return (
      <svg viewBox={`0 0 ${W} 84`} width="100%" style={{ maxWidth: W }}>
        {Array.from({ length: m.d }, (_, i) => (
          <g key={i}>
            <rect x={10 + i * w} y={4} width={w} height={74} fill={i < m.n ? "#fed7aa" : "#fff"} stroke={INK} strokeWidth={2.5} />
            {Array.from({ length: per }, (_, k) => { const cols = Math.max(1, Math.min(per, Math.floor(w / 13))); return <circle key={k} cx={10 + i * w + (w - cols * 12) / 2 + (k % cols) * 12 + 6} cy={14 + Math.floor(k / cols) * 12} r={4.3} fill={i < m.n ? "#ea580c" : "#94a3b8"} />; })}
          </g>
        ))}
      </svg>
    );
  }
  if (m.kind === "compare") return (
    <svg viewBox={`0 0 ${W} 86`} width="100%" style={{ maxWidth: W }}>
      {m.fr.map(([n, d], r) => Array.from({ length: d }, (_, i) => <rect key={r + "-" + i} x={60 + (i * 340) / d} y={6 + r * 42} width={340 / d} height={30} fill={i < n ? "#ea580c" : "#fff"} stroke={INK} strokeWidth={2} />))}
      {m.fr.map(([n, d], r) => <T key={r} x={30} y={27 + r * 42} s={17}>{n}/{d}</T>)}
    </svg>
  );
  if (m.kind === "place") {
    const names = ["Thousands", "Hundreds", "Tens", "Ones"].slice(4 - m.digits.length), w = 88, x0 = (W - w * m.digits.length) / 2;
    return (
      <svg viewBox={`0 0 ${W} 82`} width="100%" style={{ maxWidth: W }}>
        {m.digits.map((d, i) => <g key={i}><rect x={x0 + i * w} y={4} width={w} height={24} fill="#bfdbfe" stroke={INK} strokeWidth={2} /><T x={x0 + i * w + w / 2} y={21} s={13}>{names[i]}</T><rect x={x0 + i * w} y={28} width={w} height={48} fill="#fff" stroke={INK} strokeWidth={2} /><T x={x0 + i * w + w / 2} y={63} s={30}>{d}</T></g>)}
      </svg>
    );
  }
  if (m.kind === "round") {
    const x = (v) => 40 + ((v - m.lo) / (m.hi - m.lo)) * (W - 80);
    return (
      <svg viewBox={`0 0 ${W} 86`} width="100%" style={{ maxWidth: W }}>
        <line x1={30} x2={W - 30} y1={50} y2={50} stroke={INK} strokeWidth={3} />
        {Array.from({ length: 11 }, (_, i) => <line key={i} x1={40 + (i * (W - 80)) / 10} x2={40 + (i * (W - 80)) / 10} y1={i % 5 ? 45 : 40} y2={i % 5 ? 55 : 60} stroke={INK} strokeWidth={2} />)}
        <T x={40} y={78} s={16}>{m.lo}</T><T x={W - 40} y={78} s={16}>{m.hi}</T><T x={W / 2} y={78} s={12} c="#6b7280">halfway</T>
        <circle cx={x(m.n)} cy={50} r={7} fill="#ea580c" /><T x={x(m.n)} y={30} s={16} c="#c2410c">{m.n}</T>
      </svg>
    );
  }
  return null;
}

/* The clock again, with the minutes written round the outside */
function MinuteClock({ h, m }) {
  const S = 172, c = S / 2;
  return (
    <div style={{ position: "relative", width: S, height: S }}>
      <div style={{ position: "absolute", left: 22, top: 22 }}><ClockFace h={h} m={m} size={S - 44} /></div>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 - 90) * Math.PI / 180;
        return <div key={i} style={{ position: "absolute", left: c + Math.cos(a) * 76 - 12, top: c + Math.sin(a) * 76 - 9, width: 24, textAlign: "center", font: "700 13px system-ui", color: "#2563eb" }}>{i * 5}</div>;
      })}
    </div>
  );
}

export function ShowMe({ q }) {
  const m = modelFor(q);
  if (!m) return null;
  return (
    <div data-testid="show-me" style={{ width: 440, maxWidth: "82vw", boxSizing: "border-box", background: "#fffbe6", border: "4px solid #0f172a", borderRadius: 14, padding: "10px 12px", boxShadow: "0 6px 0 rgba(15,23,42,0.45)", textAlign: "center" }}>
      <div style={{ fontFamily: FONT, fontSize: 9, color: "#7c3aed", marginBottom: 6 }}>💡 SHOW ME</div>
      <Picture m={m} />
      <div style={{ font: "600 15px/1.4 system-ui, sans-serif", color: INK, marginTop: 6 }}>{m.tip}</div>
    </div>
  );
}

/* ---------------- Strategy moves ---------------- */
const opt = (kind, label, step, final) => ({ kind, label, step, final, good: true });
const S = (text, answer) => ({ text, answer });

export function strategiesFor(q) {
  const out = [], traps = [];
  let m;
  if ((m = /^(\d+) × (\d+)$/.exec(q.text))) {
    const A = q.answer;
    for (const [a, t] of [[+m[1], +m[2]], [+m[2], +m[1]]]) {
      if (a < 3 || t < 3) continue;
      if (t % 2 === 0) out.push(opt("double", `Double ${a} × ${t / 2}`, S(`${a} × ${t / 2}`, a * t / 2), S(`${a * t / 2} + ${a * t / 2}`, A)));
      if (t === a + 1) out.push(opt("near", `${a} × ${a}, then one more ${a}`, S(`${a} × ${a}`, a * a), S(`${a * a} + ${a}`, A)));
      if (t === 9) out.push(opt("ten", `${a} × 10, take away ${a}`, S(`${a} × 10`, a * 10), S(`${a * 10} − ${a}`, A)));
      if (t === 11) out.push(opt("ten", `${a} × 10, and one more ${a}`, S(`${a} × 10`, a * 10), S(`${a * 10} + ${a}`, A)));
      if (t === 12) out.push(opt("ten", `${a} × 10 and ${a} × 2`, S(`${a} × 2`, a * 2), S(`${a * 10} + ${a * 2}`, A)));
      if (t === 5) out.push(opt("half", `Half of ${a} × 10`, S(`${a} × 10`, a * 10), S(`half of ${a * 10}`, A)));
      if (t >= 6 && t <= 8) out.push(opt("five", `${a} × 5 and ${a} × ${t - 5}`, S(`${a} × 5`, a * 5), S(`${a * 5} + ${a * (t - 5)}`, A)));
      if (t === 3) out.push(opt("split", `Double ${a}, then one more ${a}`, S(`${a} + ${a}`, a * 2), S(`${a * 2} + ${a}`, A)));
      if (t === 9 && a !== 9) traps.push({ label: `${a} × 10, take away 9`, gives: a * 10 - 9, why: `That's one too many ${a}s, so take away ${a}, not 9.` });
      if (a !== t) traps.push({ label: `${a} × ${t - 1}, then add ${t}`, gives: a * (t - 1) + t, why: `One more group means one more ${a}, not ${t}.` });
      else traps.push({ label: `${a} × ${t - 1}, then add 1`, gives: a * (t - 1) + 1, why: `One more group means one more ${a}, not 1.` });
    }
  } else if ((m = /^(\d+) [+] (\d+)$/.exec(q.text))) {
    const a = +m[1], b = +m[2], A = a + b;
    const up = Math.ceil(b / 10) * 10, d = up - b;
    if (b > 10 && d > 0 && d <= 4) {
      out.push(opt("round", `Add ${up}, take away ${d}`, S(`${a} + ${up}`, a + up), S(`${a + up} − ${d}`, A)));
      traps.push({ label: `Add ${up}, then add ${d}`, gives: a + up + d, why: `Adding ${up} already went ${d} too far. Come back ${d}.` });
    }
    if (a > 10 && b > 10 && a % 10 && b % 10) out.push(opt("tens", "Tens together, then ones", S(`${a - a % 10} + ${b - b % 10}`, a - a % 10 + b - b % 10), S(`${a - a % 10 + b - b % 10} + ${a % 10 + b % 10}`, A)));
    const g = 10 - (a % 10);
    if (a % 10 && b < 10 && g < b) out.push(opt("bridge", `Jump ${g} to ${a + g}, then the rest`, S(`${b} − ${g}`, b - g), S(`${a + g} + ${b - g}`, A)));
    if (Math.abs(a - b) === 1) { const lo = Math.min(a, b); out.push(opt("near", `Double ${lo}, then one more`, S(`${lo} + ${lo}`, 2 * lo), S(`${2 * lo} + 1`, A))); }
    if (a < 10 && b < 10) traps.push({ label: `Make 10, then add ${b}`, gives: 10 + b, why: `Some of the ${b} was used up to make the 10.` });
    traps.push({ label: `Double ${a}`, gives: 2 * a, why: `${b} isn't the same as ${a}.` });
  } else if ((m = /^(\d+) − (\d+)$/.exec(q.text))) {
    const a = +m[1], b = +m[2], A = a - b, up = Math.ceil(b / 10) * 10, d = up - b;
    if (d > 0 && d <= 4 && up <= a) {
      out.push(opt("round", `Take ${up}, give back ${d}`, S(`${a} − ${up}`, a - up), S(`${a - up} + ${d}`, A)));
      traps.push({ label: `Take ${up}, then take ${d} more`, gives: a - up - d, why: `Taking ${up} already took ${d} too many. Give ${d} back.` });
    }
    if (d > 0 && up < a && b > 9) out.push(opt("count", `Count up from ${b} to ${a}`, S(`${up} − ${b}`, d), S(`${d} + ${a - up}`, A)));
    if (b > 10 && b % 10) out.push(opt("tens", `Take ${b - b % 10}, then ${b % 10}`, S(`${a} − ${b - b % 10}`, a - b + b % 10), S(`${a - b + b % 10} − ${b % 10}`, A)));
    traps.push({ label: `Take ${b - (b % 10)}, then give back ${b % 10}`, gives: a - b + 2 * (b % 10), why: `You still need to take the ${b % 10}, not give it back.` });
  }
  const seen = new Set();
  return { good: out.filter((o) => o.final.answer === q.answer && !seen.has(o.kind) && seen.add(o.kind)), trap: traps.find((t) => t.gives !== q.answer && t.gives > 0) || null };
}

/* A sum at this level that has at least two good strategies and one tempting mistake. */
export function strategyQuestion(level, roll) {
  for (let i = 0; i < 120; i++) {
    let q = i < 80 ? roll(Math.max(1, level - Math.floor(i / 20))) : null;
    if (!q) { const a = level < 3 ? ri(6, 8) : ri(26, 58), b = level < 3 ? a + 1 : ri(2, 3) * 10 + ri(7, 9); q = { text: `${a} + ${b}`, answer: a + b, op: "add", table: null }; }
    if (!["add", "sub", "mul"].includes(q.op) || !/^\d+ [×+−] \d+$/.test(q.text)) continue;
    const { good, trap } = strategiesFor(q);
    if (good.length < 2 || !trap) continue;
    const two = good.sort(() => Math.random() - 0.5).slice(0, 2);
    return { ...q, options: [...two, { ...trap, good: false }].sort(() => Math.random() - 0.5) };
  }
  return null;
}

/* ---------------- Review of missed questions ---------------- */
const bigBtn = { font: "700 16px system-ui", padding: "10px 16px", margin: 4, minHeight: 44, borderRadius: 12, border: "1px solid #719db2", background: "#184668", color: "#fff", cursor: "pointer" };

export function ReviewCard({ q, onDone }) {
  const [val, setVal] = useState("");
  const [tries, setTries] = useState(0); // 0 fresh, 1 has seen the picture, 2 finished
  const [gone, setGone] = useState([]);
  const [msg, setMsg] = useState("");
  const inputRef = useRef(null);
  useEffect(() => { if (inputRef.current && !inputRef.current.disabled) inputRef.current.focus(); }, [tries]);
  const over = tries === 2, model = modelFor(q);
  const answer = (v) => {
    if (over || String(v).trim() === "") return;
    const ok = q.choices ? String(v) === String(q.answer) || sameFraction(v, q.answer) : Number(v) === Number(q.answer);
    if (ok) { setMsg(tries ? "That's it! 🌟 We'll ask it again another day." : "Correct! 🌟"); setTries(2); onDone(tries === 0, false); }
    else if (tries === 0 && model) { setTries(1); setGone([v]); setVal(""); setMsg("Not quite. Have a look at this and try once more."); }
    else { setMsg(`The answer is ${q.answer}. We'll come back to it.`); setTries(2); onDone(false, false); }
  };
  return (
    <div data-testid="review-card">
      <h2 style={{ fontSize: 20 }}>{q.text}{/^[\d ×÷+−?=]+$/.test(q.text) && !q.text.includes("=") ? " = ?" : ""}</h2>
      {tries !== 1 && q.clock && <div style={{ textAlign: "center" }}><ClockFace h={q.clock.h} m={q.clock.m} size={140} /></div>}
      {tries !== 1 && q.bar && <div style={{ display: "inline-block" }}><FractionBar parts={q.bar.parts} shaded={q.bar.shaded} /></div>}
      {tries === 1 && <ShowMe q={q} />}
      <div style={{ margin: "10px 0" }}>
        {q.choices
          ? q.choices.map((c) => <button key={c} style={{ ...bigBtn, opacity: over || (gone.includes(c) && q.choices.length > 2) ? 0.4 : 1 }} disabled={over || (gone.includes(c) && q.choices.length > 2)} onClick={() => answer(c)}>{c}</button>)
          : <><input ref={inputRef} aria-label="Your answer" inputMode="numeric" value={val} disabled={over} onChange={(e) => setVal(e.target.value.replace(/[^0-9-]/g, ""))}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); answer(val); } }} style={{ fontSize: 20, width: 110, padding: 8 }} />
            {!over && <button style={bigBtn} onClick={() => answer(val)}>Check</button>}</>}
      </div>
      {msg && <p>{msg}</p>}
      {over && <button autoFocus style={bigBtn} onClick={() => onDone(null, true)}>Next →</button>}
    </div>
  );
}
