/* Ten more ground plans. Same promise as the first four: the nth building always gets the same spot. */
import { WATER, TAU, clamp, sm, h2, noise, loop, line, take, distTo, rounded } from "./plans.js";
const flat = () => 0;
const boxTo = (x, z, hx, hz, k) => { const a = Math.abs(x) - hx + k, b = Math.abs(z) - hz + k; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - k; };
/** Adds points along long edges, so a shape can be bent smoothly afterwards. */
const dense = (O, step = 0.7) => O.flatMap((a, i) => { const c = O[(i + 1) % O.length], k = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / step)); return Array.from({ length: k }, (_, q) => [a[0] + ((c[0] - a[0]) * q) / k, a[1] + ((c[1] - a[1]) * q) / k]); });
const block = (x0, x1, z0, z1, k, f, step) => dense(rounded((x1 - x0) / 2, (z1 - z0) / 2, k).filter((_, i) => i % 3 === 0 || i % 13 === 12), step).map(([x, z]) => f(x + (x0 + x1) / 2, z + (z0 + z1) / 2));
/** Lots that stay open as gardens and squares, so a big town isn't one long pattern. The middle is always built. */
const spare = (x, z, one = 0.05, patch = 0.76) => Math.hypot(x, z) > 2.4 && (h2(Math.round(x * 9), Math.round(z * 9) + 13) < one || noise(x * 0.36 + 40, z * 0.36 + 11) > patch);
/** Keeps only the parts of a path that are on land. */
const onLand = (p, sd, m = 0.3) => { const out = []; let run = []; for (const q of p) { if (sd(q[0], q[2]) < -m) run.push(q); else { if (run.length > 1) out.push(run); run = []; } } if (run.length > 1) out.push(run); return out; };
const maxOf = (a, lo, f) => a.reduce((m, s) => Math.max(m, f(s)), lo);

/* ---------- Santorini: white houses stepping down a cliff around a bay ---------- */
function santorini(n) {
  const SD = 1.04, SY = 0.72, BY = 0.75, N = Math.ceil(Math.sqrt(n) * 2) + 5, bend = (x) => 0.013 * x * x + 0.3 * Math.sin(x * 0.4), slope = (x) => 0.026 * x + 0.12 * Math.cos(x * 0.4), gx = (i) => i * 0.98 + Math.floor(i / 4) * 0.44 - 1.7, cand = [];
  for (let i = -N; i <= N; i++) for (let j = 0; j < N; j++) { const x = gx(i), d = 0.62 + j * SD; if (spare(x, d, 0.09, 0.8)) continue; cand.push({ x, d, j, y: BY + j * SY, z: bend(x) - d, rot: -Math.atan(slope(x)), m: Math.hypot(x / 1.45, d * 1.2) + h2(i, j + 9) * 0.8 }); }
  const slots = take(cand, n), J = maxOf(slots, 0, (s) => s.j), Dp = J * SD + 1.24, isles = [], wide = [];
  for (let j = 0; j <= J; j++) { const w = maxOf(slots.filter((s) => s.j >= j), 1.2, (s) => Math.abs(s.x)) + 0.85; wide.push(w); isles.push({ O: block(-w, w, j * SD + 0.1, Dp + 0.1 - j * 0.015, 0.5, (x, d) => [x, bend(x) - d]), y: BY + j * SY, foot: j ? BY + (j - 1) * SY - 0.05 : WATER - 0.4, bands: ["#5f382c", "#86543c", "#a87d5c"] }); }
  const W = wide[0], outline = isles[0].O, bow = bend(W);
  return { slots, parks: [], roads: [], isles, outline, sd: distTo(outline), height: flat, ext: W + 9, cz: bow * 0.4 - Dp * 0.5, R: Math.max(W * 1.02, Dp * 1.1 + bow * 0.5) + 0.7, ground: "#d9cbb4", rim: "#a87d5c", cap: "#f4f1ea", pool: 0.6, plot: "#efebe2",
    extra(b, K) {
      const r = K.rng(3);
      for (let j = 1; j <= J; j++) for (let g = -9; g <= 9; g++) { const x = gx(g * 4) - 0.71; if (Math.abs(x) > wide[j] - 0.5) continue; for (let i = 0; i < 6; i++) { const d = j * SD + 0.1 - 0.5 + i * 0.09, y0 = BY + (j - 1) * SY; b.at(x, bend(x) - d, 0, 0, "#fff", 0, -Math.atan(slope(x))); b.box(0.13, 0.05, y0 - 0.02, y0 + ((i + 1) * SY) / 6, { color: "#f7f5ef" }); } }
      for (let i = 0; i < 40 + n * 0.5; i++) { const j = Math.floor(r() * (J + 1)), x = (r() * 2 - 1) * (wide[j] - 0.4), d = j * SD + 0.2, y = BY + j * SY; b.at(x, bend(x) - d, 0, 0, "#fff", y); r() < 0.6 ? b.blob(0, 0.06, 0, 0.055 + r() * 0.04, { color: r() < 0.6 ? "#d8498f" : "#7ea35a" }) : (b.cone(K.ngon(6, 0.05), 0, 0.42, { color: "#3f6b47" })); }
      if (n > 10) for (const x of [-W * 0.45, W * 0.3]) { b.at(x, bend(x) + 0.4, 0, 0, "#ffe0a8"); b.box(0.16, 0.62, WATER - 0.2, -0.14, { color: "#cfc3ac" }); }
      b.at(0, 0, 0, 0, "#fff");
    },
    boats: [{ p: [[-W, WATER, bow + 1], [0, WATER, 3], [W, WATER, bow + 1]], kind: "yacht", n: 5 }, { p: [[W * 1.2, WATER, bow + 4], [-W * 1.2, WATER, bow + 4]], kind: "yacht", n: 4 }] };
}

/* ---------- Venice: small islands with canals between them ---------- */
function venice(n) {
  const PX = 3.6, PZ = 2.62, HX = 1.5, HZ = 1.02, warp = (z) => 1.7 * Math.sin(z * 0.23), dw = (z) => 0.391 * Math.cos(z * 0.23), cx = (i) => (i >= 0 ? 2.25 + i * PX : -2.25 + (i + 1) * PX), cz = (j) => j * PZ, N = Math.ceil(Math.sqrt(n / 6)) + 4, cells = [], square = "0,-1", put = (x, z) => [x + warp(z), z];
  for (let i = -N; i < N; i++) for (let j = -N; j <= N; j++) if (`${i},${j}` !== square) cells.push({ i, j, m: j === 0 && (i === 0 || i === -1) ? -1 - i : Math.hypot(cx(i), cz(j) * 1.05) + h2(i, j) * 0.8 });
  cells.sort((p, q) => p.m - q.m); const slots = [], used = new Map();
  for (const c of cells) { if (slots.length >= n) break; used.set(`${c.i},${c.j}`, c); [0, 1, 2, 3, 4, 5].sort((p, q) => h2(p + c.i * 7, c.j) - h2(q + c.i * 7, c.j)).forEach((k) => { if (slots.length >= n) return; const z = cz(c.j) + ((k % 2) - 0.5) * 0.98, x = cx(c.i) + ((k >> 1) - 1) * 0.95; slots.push({ x: x + warp(z), z, rot: Math.atan(dw(z)) + (k % 2 ? 0 : Math.PI) }); }); }
  used.set("-1,0", { i: -1, j: 0 }); const grand = n > 20; if (grand) used.set(square, { i: 0, j: -1 });
  const all = [...used.values()], isles = all.map((c) => ({ O: block(cx(c.i) - HX, cx(c.i) + HX, cz(c.j) - HZ, cz(c.j) + HZ, 0.22, put, 0.9), y: 0, foot: WATER - 0.3, lamps: 1.7 })), X = maxOf(all, 3, (c) => Math.abs(cx(c.i))) + HX, Z = maxOf(all, 1, (c) => Math.abs(cz(c.j))) + HZ;
  const sd = (x, z) => { const u = x - warp(z); let d = 9; const i0 = u >= 0 ? Math.round((u - 2.25) / PX) : Math.round((u + 2.25) / PX) - 1, j0 = Math.round(z / PZ); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) if (used.has(`${i},${j}`)) d = Math.min(d, boxTo(u - cx(i), z - cz(j), HX, HZ, 0.22)); return d; };
  const boats = [{ p: line([0, Z + 4], [0, -Z - 4], 60, () => WATER).map(([, y, z]) => [warp(z), y, z]), kind: "gondola", n: 3 + Math.round(Z * 0.6), side: 0.5, v: 0.5 }, { p: line([0, -Z - 5], [0, Z + 5], 60, () => WATER).map(([, y, z]) => [warp(z), y, z]), kind: "ferry", n: 2, side: 0.1, k: 0.9 }];
  for (let j = -N; j < N; j++) { const z = (j + 0.5) * PZ; if (Math.abs(z) < Z - 1) boats.push({ p: [[-X - 2, WATER, z], [X + 2, WATER, z]], kind: "gondola", n: 1 + Math.round(X * 0.12), side: 0, v: 0.4 }); }
  return { slots, parks: [], roads: [], isles, sd, height: flat, ext: Math.max(X + 2, Z) + 8, cz: 0, R: Math.hypot(X, Z) * 0.93 + 0.6, ground: "#c9b79c", rim: "#b59a80", cap: "#e6dcc8", bands: ["#7d8b76", "#c08a6c"], plot: "#d3c2a6", pool: 0.7,
    extra(b, K) {
      const arch = (A, B, w, h, c) => { const p = []; for (let i = 0; i <= 8; i++) { const t = i / 8; p.push([A[0] + (B[0] - A[0]) * t, 0.02 + h * 4 * t * (1 - t), A[1] + (B[1] - A[1]) * t]); } b.ribbon(p, w, { color: c }, 0.08); for (const s of [-1, 1]) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = (-(B[1] - A[1]) / L) * w * 0.5 * s, nz = ((B[0] - A[0]) / L) * w * 0.5 * s; for (let i = 0; i < 8; i++) b.beam([p[i][0] + nx, p[i][1] + 0.07, p[i][2] + nz], [p[i + 1][0] + nx, p[i + 1][1] + 0.07, p[i + 1][2] + nz], 0.035, { color: "#f1eadc" }); } };
      b.at(0, 0, 0, 0, "#ffcf8a");
      for (const c of all) { if (used.has(`${c.i},${c.j + 1}`) && h2(c.i, c.j + 30) < 0.7) { const x = cx(c.i) + 0.48, z = cz(c.j) + HZ; arch(put(x, z - 0.1), put(x, z + PZ - 2 * HZ + 0.1), 0.24, 0.2, "#d8c6aa"); } if (c.i !== -1 && used.has(`${c.i + 1},${c.j}`) && h2(c.i + 30, c.j) < 0.7) { const z = cz(c.j), x = cx(c.i) + HX; arch(put(x - 0.1, z), put(x + PX - 2 * HX + 0.1, z), 0.24, 0.2, "#d8c6aa"); } }
      if (n <= 6) { const r = K.rng(5); for (let i = 0; i < 13; i++) { const p = put(cx(-1) + (r() - 0.5) * 2.4, (r() - 0.5) * 1.5); b.tree(p[0], p[1], 1 + r() * 0.9, r); } }
      for (const j of [0, -3, 3, 6, -6]) if (used.has(`-1,${j}`) && used.has(`0,${j}`)) { const z = cz(j); arch(put(-0.95, z), put(0.95, z), 0.46, 0.5, "#efe6d6"); if (j === 0) for (let i = -2; i <= 2; i++) { const p = put(i * 0.24, z); b.at(p[0], p[1], 0, 2, "#ffcf8a", 0.5 - i * i * 0.055); b.box(0.1, 0.14, 0, 0.16, { color: "#f4ecdf" }); b.gable(0.1, 0.14, 0.16, 0.07, { color: "#c4643f", wall: "#f4ecdf" }); } b.at(0, 0, 0, 0, "#ffcf8a"); }
      if (grand) { const p = put(cx(0), cz(-1)); b.at(p[0], p[1], 0, 9, "#ffd9a0", 0, Math.atan(dw(p[1]))); K.campanile(b, -0.85, 0.45, 3.6); K.basilica(b, 0.55, -0.15); }
    }, boats };
}

/* ---------- Kyoto in snow: low wooden blocks and an avenue of gates ---------- */
function kyoto(n) {
  const N = Math.ceil(Math.sqrt(n)) + 5, ax = (k) => 1.2 + k * 1.0 + Math.floor(k / 3) * 0.44, az = (j) => j * 1.0 + Math.floor(j / 2) * 0.46 - 0.7, pond = [-3.9, -3.2], free = (x, z) => Math.hypot((x - pond[0]) / 1.5, z - pond[1]) > 1.35, cand = [];
  for (const s of [-1, 1]) for (let k = 0; k < N; k++) for (let j = -N; j <= N; j++) { const x = s * ax(k), z = az(j); if (free(x, z) && !spare(x, z, 0.05, 0.72)) cand.push({ x, z, rot: j & 1 ? 0 : Math.PI, m: Math.max(Math.abs(x) * 0.92, Math.abs(z)) + Math.hypot(x, z) * 0.35 + h2(k * s, j) * 0.8 }); }
  const slots = take(cand, n), hx = maxOf(slots, 2.2, (s) => Math.abs(s.x)) + 1.2, hz = maxOf(slots, 1.7, (s) => Math.abs(s.z)) + 1.2, outline = rounded(hx, hz, 1.7), sd = distTo(outline), roads = [], garden = sd(pond[0] - 1.8, pond[1] - 1.2) < -0.2;
  for (let j = -N; j <= N; j += 2) { const z = az(j) - 0.73; if (Math.abs(z) < hz - 0.4) onLand(line([-hx, z], [hx, z], 40, flat).filter(([x]) => !garden || free(x, z)), sd).forEach((p) => roads.push({ p, w: 0.26, cars: 0.12 })); }
  for (const s of [-1, 1]) for (let k = 3; k < N; k += 3) { const x = s * (ax(k) - 0.72); if (Math.abs(x) < hx - 0.4) onLand(line([x, -hz], [x, hz], 40, flat).filter(([, , z]) => !garden || free(x, z)), sd).forEach((p) => roads.push({ p, w: 0.24, cars: 0 })); }
  return { slots, parks: [], roads, outline, sd, height: flat, flat: true, curved: true, fill: true, ext: Math.max(hx, hz) + 9, cz: 0, R: Math.hypot(hx, hz) * 0.93, ground: "#dfe7f0", road: "#9aa6b8", rim: "#6f7787", cap: "#f3f7fb", plot: "#eef3f8", pool: 0.8, keep: (x, z) => Math.abs(x) > 0.75 && (!garden || free(x, z)),
    extra(b, K) {
      b.at(0, 0, 0, 0, "#ffb45e"); b.ribbon([[0, -0.006, -hz + 0.2], [0, -0.006, hz - 0.2]], 0.7, { color: "#b9b6b4" });
      for (let z = hz - 0.8; z > -hz + 0.7; z -= 1.15) { b.at(0, z, 0, 0, "#ffb45e"); K.torii(b, 0.42, 0.95); for (const s of [-1, 1]) { b.box(0.03, 0.03, 0, 0.14, { color: "#8b8f98" }, s * 0.52, 0.5); b.box(0.045, 0.045, 0.14, 0.21, { color: "#fff", glow: 1.3 }, s * 0.52, 0.5); b.cone(K.rectP(0.075, 0.075, s * 0.52, 0.5), 0.21, 0.28, { color: "#eef3f8" }); } }
      if (garden) { const r = K.rng(6), [x, z] = pond; b.at(x, z, 0, 0, "#ffb45e"); const P = K.ngon(20, 1).map(([a, c]) => [a * 1.45, c * 0.92]); b.prism(P, P, -0.03, -0.004, { color: "#3f6f8f" }); const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10; p.push([-1.5 + 3 * t, 0.03 + 0.55 * 4 * t * (1 - t), 0.1]); } b.ribbon(p, 0.26, { color: "#c23a2c" }, 0.07); for (const s of [-1, 1]) for (let i = 0; i < 10; i++) b.beam([p[i][0], p[i][1] + 0.13, 0.1 + s * 0.13], [p[i + 1][0], p[i + 1][1] + 0.13, 0.1 + s * 0.13], 0.03, { color: "#d8452f", glow: 0.15 }); for (let i = 0; i < 26; i++) { const a = r() * TAU, q = 1.05 + r() * 0.2; b.tree(Math.cos(a) * q * 1.6, Math.sin(a) * q * 1.12, 1.2 + r() * 0.9, r); } }
      b.at(0, 0, 0, 0, "#fff");
    }, boats: [{ p: loop(1, 1, 60).map(([x, , z]) => [x * (hx + 2.4), WATER, z * (hz + 2.4)]), kind: "junk", n: 2 }], drift: "snow" };
}

/* ---------- Tokyo: tight alleys inside an elevated railway loop ---------- */
function tokyo(n) {
  const N = Math.ceil(Math.sqrt(n)) + 5, ax = (i) => { const k = Math.abs(i) - 1; return Math.sign(i) * (0.86 + k * 0.94 + Math.floor(k / 3) * 0.4); }, tower = [2.85, -2.75], LR = 5.7, onLoop = (x, z) => Math.abs(boxTo(x, z, LR, LR, 2.4)), cand = [], ids = [...Array(N * 2 + 1).keys()].map((i) => i - N).filter(Boolean);
  for (const i of ids) for (const j of ids) { const x = ax(i) + (h2(i, j) - 0.5) * 0.08, z = ax(j) + (h2(j, i) - 0.5) * 0.08; if (onLoop(x, z) < 0.62 || Math.hypot(x - tower[0], z - tower[1]) < 1.35) continue; cand.push({ x, z, rot: (Math.floor(h2(i + 5, j) * 4) * Math.PI) / 2, zone: Math.hypot(x, z) < 3.4 ? 0 : undefined, m: Math.pow(Math.abs(x) ** 3 + Math.abs(z) ** 3, 1 / 3) + h2(i, j + 60) * 0.8 }); }
  const slots = take(cand, n), h = maxOf(slots, 2, (s) => Math.max(Math.abs(s.x), Math.abs(s.z))) + 1.1, c = h * 0.42, outline = dense([[h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c], [-h + c, -h], [h - c, -h]], 1.4), sd = distTo(outline), roads = [], open = sd(tower[0] + 1, tower[1] - 1) < -0.2, rail = h > LR + 0.9;
  const avoid = (p) => (open ? p.filter(([x, , z]) => Math.hypot(x - tower[0], z - tower[1]) > 1.2) : p);
  for (const s of [-1, 0, 1]) for (let k = 3; k < N; k += 3) { const x = s * (ax(k + 1) - 0.67); if (Math.abs(x) > h) continue; for (const f of [(t) => [x, 0, t], (t) => [t, 0, x]]) onLand(avoid(Array.from({ length: 81 }, (_, i) => f(-h + (2 * h * i) / 80))), sd).forEach((p) => roads.push({ p, w: s ? 0.26 : 0.62, cars: s ? 0.4 : 0.8 })); if (!s) break; }
  if (!roads.some((q) => q.w > 0.5)) for (const p of [line([0, -h + 0.3], [0, h - 0.3], 2, flat), line([-h + 0.3, 0], [h - 0.3, 0], 2, flat)]) roads.push({ p, w: 0.62, cars: 0.8 });
  const L = dense(rounded(LR, LR, 2.4), 0.5).map(([x, z]) => [x, 1.02, z]); L.push(L[0]);
  return { slots, parks: [], roads, rail: rail ? L : null, trains: 3, outline, sd, height: flat, flat: true, curved: true, fill: true, ext: h + 9, cz: 0, R: h * 1.22 + 0.4, ground: "#4c4f5a", rim: "#7d8290", keep: (x, z) => Math.min(Math.abs(x), Math.abs(z)) > 0.5 && onLoop(x, z) > 0.4 && (!open || Math.hypot(x - tower[0], z - tower[1]) > 1.55), tall: open ? 5.4 : 0,
    extra(b, K) {
      b.at(0, 0, 0, 0, "#fff"); for (const [dx, dz, a] of [[0, 0.52, 0], [0, -0.52, 0], [0.52, 0, 1], [-0.52, 0, 1]]) for (let i = -3; i <= 3; i++) a ? b.box(0.1, 0.02, -0.003, 0.004, { color: "#f4f4f4", glow: 0.12 }, dx, i * 0.08) : b.box(0.02, 0.1, -0.003, 0.004, { color: "#f4f4f4", glow: 0.12 }, i * 0.08, dz);
      if (open) { b.at(tower[0], tower[1], 0, 0, "#ff6a3c"); b.box(1.05, 1.05, -0.02, 0.012, { color: "#5f8a55" }); K.iron(b, 0.72, 5.1, "#e2452a", "#ff7a3c", 0.35, "#f3efe8"); const r = K.rng(2); for (let i = 0; i < 26; i++) { const a = r() * TAU; b.tree(Math.cos(a) * 0.96, Math.sin(a) * 0.96, 0.8 + r() * 0.5, r); } }
      if (rail) { b.at(0, 0, 0, 0, "#8fd0ff"); b.ribbon(L.map(([x, y, z]) => [x, y - 0.05, z]), 0.34, { color: "#8a8f9a" }, 0.1); for (let i = 0; i < L.length; i += 3) b.box(0.05, 0.05, 0, 0.88, { color: "#747a86" }, L[i][0], L[i][2]); for (const [x, z, t] of [[LR, 0, 1], [-LR, 0, 1], [0, LR, 0], [0, -LR, 0]]) { b.at(x, z, 0, 7, "#8dffb0", 0, t ? Math.PI / 2 : 0); for (const s of [-1, 1]) b.box(0.85, 0.09, 0.86, 1.0, { color: "#cfd4dc" }, 0, s * 0.27); b.box(0.9, 0.4, 1.36, 1.41, { color: "#eef1f5" }); b.box(0.86, 0.02, 1.3, 1.36, { color: "#fff", glow: 1.2 }, 0, 0.36); for (const p of [-0.8, 0.8]) for (const s of [-1, 1]) b.box(0.02, 0.02, 0.98, 1.36, { color: "#aab" }, p, s * 0.34); } }
    }, boats: [{ p: loop(1, 1, 60).map(([x, , z]) => [x * (h + 2.6) * 1.1, WATER, z * (h + 2.6) * 1.1]), kind: "ferry", n: 4 }] };
}

/* ---------- Paris: avenues meeting at a star, on an island shaped like a leaf ---------- */
function paris(n) {
  const rk = (k) => 1.95 + k * 1.0 + Math.floor(k / 2) * 0.66, SP = 8, AS = 1.62, rho = (x, z) => (Math.abs(z) + Math.sqrt(z * z + 4 * (x / AS) ** 2)) / 2, tower = [-4.35, 1.8], cand = [], K0 = Math.ceil(Math.sqrt(n) * 1.3) + 5;
  const arm = (a, r) => { const q = ((((a / TAU) * SP) % 1) + 1) % 1; return Math.min(q, 1 - q) * (TAU / SP) * r; };
  for (let k = 0; k < K0; k++) { const r = rk(k); for (let s = 0; s < SP; s++) { const span = (TAU / SP) * r - 1.0, c = Math.floor(span / 0.96); for (let i = 0; i < c; i++) { const a = (s / SP) * TAU + (0.5 + (span * (i + 0.5)) / c) / r, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.hypot(x - tower[0], z - tower[1]) < 1.5 || spare(x, z, 0.03, 0.73)) continue; cand.push({ x, z, rot: -a + (k & 1 ? Math.PI / 2 : -Math.PI / 2), m: rho(x, z) + h2(k * 9 + s, i) * 0.35 }); } } }
  const slots = take(cand, n), Q = maxOf(slots, 2.6, (s) => rho(s.x, s.z)) + 0.95, L = AS * Q, half = Array.from({ length: 61 }, (_, i) => { const x = L * Math.sin(((i / 30 - 1) * Math.PI) / 2); return [x, Q * (1 - (x / L) ** 2)]; }), outline = [...half.slice(0, 60), ...half.slice(1).reverse().map(([x, z]) => [x, -z])], sd = distTo(outline), roads = [], open = sd(tower[0] - 1.2, tower[1] + 0.9) < -0.05;
  const away = (p) => p.filter(([x, , z]) => !open || Math.hypot(x - tower[0], z - tower[1]) > 1.35);
  for (let k = 0; k < K0; k += 2) onLand(away(loop(rk(k) - 0.83, 1, 120)), sd).forEach((p) => roads.push({ p, w: 0.3, cars: 0.35 }));
  for (let s = 0; s < SP; s++) { const a = (s / SP) * TAU; onLand(away(line([Math.cos(a) * 1.15, Math.sin(a) * 1.15], [Math.cos(a) * L, Math.sin(a) * L], 60, flat)), sd).forEach((p) => roads.push({ p, w: 0.46, cars: 0.6, arm: a })); }
  return { slots, parks: [], roads, outline, sd, height: flat, flat: true, curved: true, fill: true, ext: L + 8, cz: 0, R: Math.max(L * 0.92, Q * 1.2) + 0.5, ground: "#b9ab93", road: "#6d6a68", rim: "#b8a88c", cap: "#e9dec8", plot: "#cdbfa6", keep: (x, z) => Math.hypot(x, z) > 0.85 && (!open || Math.hypot(x - tower[0], z - tower[1]) > 1.6), tall: open ? 5 : 0,
    extra(b, K) {
      const r = K.rng(5); b.at(0, 0, 0, 0, "#ffd08a"); b.prism(K.ngon(28, 0.62), K.ngon(28, 0.62), -0.01, 0.02, { color: "#d9ccb2" }); K.arc(b, 0.4);
      for (const q of roads.filter((w) => w.arm !== undefined)) { const [A, B] = [q.p[0], q.p[q.p.length - 1]], len = Math.hypot(B[0] - A[0], B[2] - A[2]); for (let d = 0.4; d < len; d += 0.52) for (const s of [-1, 1]) { b.at(A[0] + Math.cos(q.arm) * d - Math.sin(q.arm) * 0.32 * s, A[2] + Math.sin(q.arm) * d + Math.cos(q.arm) * 0.32 * s, 0, 0, "#fff"); b.tree(0, 0, 0.85 + r() * 0.3, r); } }
      if (open) { b.at(tower[0], tower[1], 0, 0, "#ffc05a", 0, 0.4); b.box(1.15, 1.0, -0.02, 0.012, { color: "#86a862" }); b.box(0.18, 1.0, 0.012, 0.016, { color: "#d9ccb2" }); K.iron(b, 0.78, 4.8, "#8a6a4a", "#ffc05a", 0.6); for (let i = 0; i < 34; i++) { const s = r() < 0.5 ? 1 : -1; b.tree(s * (0.92 + r() * 0.16), (r() - 0.5) * 1.9, 0.9 + r() * 0.5, r); } }
      b.at(0, 0, 0, 0, "#fff");
    }, boats: [1, -1].map((s) => ({ p: line([-L * 1.25, 0], [L * 1.25, 0], 40, () => WATER).map(([x, y]) => [x * s, y, s * (Math.max(0, Q * (1 - (x / L) ** 2)) + 1.3)]), kind: "cruise", n: 4, side: 0.3 })) };
}

/* ---------- Dubai: towers down the trunk of a palm, villas on its fronds ---------- */
function dubai(n) {
  const PZ = 2.15, TW = 2.3, fz = (k, s) => 0.2 - k * PZ - 0.26 * s - 0.008 * s * s, N = Math.ceil(Math.sqrt(n)) + 6, cand = [];
  for (let i = 0; i < N * 3; i++) for (const x of [-1.72, -0.76, 0.76, 1.72]) cand.push({ x, z: 0.5 - i * 1.04, zone: 0, m: i * 0.52 + Math.abs(x) * 0.25 + h2(i, x) * 0.3 });
  for (let k = 0; k < N * 2; k++) for (const s of [-1, 1]) for (let t = 0; t < N * 2; t++) { const q = 0.75 + t * 1.02; cand.push({ x: s * (TW + q * 0.96), z: fz(k, q), k, s, t, q, zone: 1, rot: s * Math.atan(0.26 + 0.016 * q) + (k & 1 ? Math.PI : 0), m: 1.6 + k * 1.09 + t * (0.72 + 0.7 / (k + 1)) + h2(k * s, t) * 0.3 }); }
  const slots = take(cand, n), len = new Map(); let z1 = -1.2; for (const s of slots) { if (s.zone) { const id = `${s.k},${s.s}`; len.set(id, Math.max(len.get(id) ?? 0, s.q + 0.6)); } z1 = Math.min(z1, s.z - 1.0 - (s.zone ? 0.4 : 0)); }
  for (const s of slots) if (s.zone) z1 = Math.min(z1, fz(s.k, 0) - 1.3); const z0 = 1.35, fw = 0.6;
  const side = (s) => { const O = []; for (let k = 0; len.has(`${k},${s}`) || len.has(`${k + 1},${s}`); k++) { const e = len.get(`${k},${s}`); if (!e) continue; const st = Math.max(2, Math.ceil(e / 0.8)); for (let i = 0; i <= st; i++) { const q = (e * i) / st; O.push([s * (TW + q * 0.96), fz(k, q) + fw]); } for (let i = 1; i < 6; i++) { const a = Math.PI / 2 - (i / 6) * Math.PI; O.push([s * (TW + e * 0.96 + Math.cos(a) * 0.45), fz(k, e) + Math.sin(a) * fw]); } for (let i = st; i >= 0; i--) { const q = (e * i) / st; O.push([s * (TW + q * 0.96), fz(k, q) - fw]); } } return O; };
  const outline = [[-TW + 0.6, z0], [TW - 0.6, z0], [TW, z0 - 0.5], ...side(1), [TW, z1 + 0.6], [TW - 0.6, z1], [-TW + 0.6, z1], [-TW, z1 + 0.6], ...side(-1).reverse(), [-TW, z0 - 0.5]];
  const X = TW + maxOf([...len.values()], 0, (e) => e) * 0.96 + 0.5, mid = (z0 + z1) / 2, zMin = maxOf(slots, -z1, (s) => -s.z + 0.8), rail = line([0, z0 - 0.4], [0, z1 + 0.4], 30, () => 0.95);
  const sd = (x, z) => { let d = boxTo(x, z - mid, TW, (z0 - z1) / 2, 0.6); const s = x < 0 ? -1 : 1, q = (Math.abs(x) - TW) / 0.96, k0 = Math.round((0.2 - 0.26 * Math.max(0, q) - z) / PZ); for (let k = k0 - 2; k <= k0 + 1; k++) { const e = len.get(`${k},${s}`); if (!e) continue; const c = clamp(q, 0, e), a = Math.abs(z - fz(k, c)) - fw, u = (q - c) * 0.96; d = Math.min(d, u ? Math.hypot(u, Math.max(a, 0)) - (a < 0 ? 0.4 : 0) : a); } return d; };
  return { slots, parks: [], roads: [{ p: [[0, 0, z0 - 0.3], [0, 0, z1 + 0.3]], w: 0.5, cars: 1 }], rail: n > 40 ? [...rail, ...rail.slice().reverse()] : null, trains: 1, outline, sd, height: flat, flat: true, curved: true, ext: Math.max(X, (z0 + zMin) / 2 + Math.abs((z0 - zMin) / 2)) + 8, cz: (z0 - zMin) / 2, R: Math.max(X, (z0 + zMin) / 2) * 1.06 + 0.7, ground: "#e6cf9f", road: "#7d766d", rim: "#d9bd86", cap: "#f3e4c0", plot: "#efe0bd", lamps: 0,
    extra(b, K) {
      const r = K.rng(8); b.at(0, 0, 0, 0, "#fff"); if (n > 40) { b.ribbon(rail.map(([x, y, z]) => [x, y - 0.05, z]), 0.12, { color: "#e4e0d8" }, 0.09); for (let i = 1; i < 30; i += 2) b.beam([0, 0, rail[i][2]], [0, 0.88, rail[i][2]], 0.05, { color: "#cfc9bd" }); }
      for (const [id, e] of len) { const [k, s] = id.split(",").map(Number); for (let q = 0.3; q < e; q += 0.52) for (const d of [-1, 1]) if (r() < 0.62) K.palm(b, s * (TW + q * 0.96), fz(k, q) + d * 0.5, 0.85 + r() * 0.5, r); }
      for (let z = z0 - 0.3; z > z1 + 0.3; z -= 0.8) for (const s of [-1, 1]) K.palm(b, s * 0.32, z, 0.9, r);
    }, boats: [{ p: loop(1, 1, 80).map(([x, , z]) => [x * (X + 1.8), WATER, (z0 - zMin) / 2 + z * ((z0 + zMin) / 2 + 2.6)]), kind: "yacht", n: 7, v: 0.4 }] };
}

/* ---------- Rio: colourful houses piled up a hill, a beach and a cable car ---------- */
function rio(n) {
  const EX = 1.35, AN = 160, peak = [0, -2.7], cand = [], N = Math.ceil(Math.sqrt(n) * 1.5) + 5;
  for (let i = -Math.ceil(N * 1.5); i < N * 1.5; i++) for (let j = -N; j < N; j++) { const x = (i + (j & 1) / 2) * 0.98 + (h2(i, j) - 0.5) * 0.14, z = j * 0.94 + (h2(j, i) - 0.5) * 0.14; if (Math.hypot(x - peak[0], z - peak[1]) < 0.95) continue; cand.push({ x, z, rot: (noise(x * 0.3, z * 0.3 + 5) - 0.5) * 2.2, zone: undefined, m: Math.hypot(x / EX, z) + h2(i, j + 77) * 0.6 }); }
  const slots = take(cand, n), Rm = maxOf(slots, 3.2, (s) => Math.hypot(s.x / EX, s.z)) + 0.65; slots.forEach((s) => (s.zone = s.z > Rm * 0.55 ? 1 : 0));
  const front = (a) => sm(0.3, 0.75, Math.sin(a)), end = (a) => Math.exp(-(((((a + 0.12 + Math.PI) % TAU) + TAU) % TAU - Math.PI) ** 2) * 9 * (Rm / 6 + 0.4)), edge = (a) => Rm + 0.35 + front(a) * 1.05 + end(a) * 2.4 + 0.12 * Math.sin(5 * a);
  const top = 1.1 + Rm * 0.5, sig = 1.2 + Rm * 0.36, loaf = [(Rm + 1.15) * EX, -0.14 * Rm], loafH = 1.6 + Rm * 0.26, loafR = 0.85 + Rm * 0.03;
  const height = (x, z) => { const a = Math.atan2(z, x / EX), q = Math.hypot(x / EX, z), e = edge(a), d = Math.hypot(x - peak[0], (z - peak[1]) * 1.1), l = Math.hypot(x - loaf[0], z - loaf[1]) / loafR; let y = 0.2 + top * Math.exp(-(d * d) / (2 * sig * sig)) * (0.8 + 0.4 * noise(x * 0.4 + 2, z * 0.4)) * sm(1, 0.72, q / Rm); y = Math.max(y, l < 1.5 ? 0.2 + loafH * Math.pow(clamp(1 - (l / 1.5) ** 2.6), 0.8) : 0); const f = front(a) * sm(Rm - 0.1, e, q); return y * (1 - f) + (WATER + 0.03) * f; };
  const at = (a, q) => [Math.cos(a) * q * EX, Math.sin(a) * q], ang = (i) => (i / AN) * TAU, rows = []; for (let q = 0.35; q < Rm - 0.1; q += 0.35) rows.push(Array.from({ length: AN }, (_, i) => at(ang(i), q))); for (let t = 0; t <= 8; t++) rows.push(Array.from({ length: AN }, (_, i) => at(ang(i), Rm + (edge(ang(i)) - Rm) * (t / 8)))); const outline = rows[rows.length - 1];
  const wire = [[peak[0] + 0.5, height(...peak) + 1.05, peak[1]], [loaf[0], 0.2 + loafH + 0.3, loaf[1]]], sag = Array.from({ length: 21 }, (_, i) => { const t = i / 20; return wire[0].map((v, k) => v + (wire[1][k] - v) * t - (k === 1 ? 0.5 * 4 * t * (1 - t) : 0)); });
  const prom = Array.from({ length: 61 }, (_, i) => { const a = Math.PI * (0.13 + (0.74 * i) / 60), [x, z] = at(a, Rm + 0.05); return [x, height(x, z), z]; });
  return { slots, parks: [], roads: [{ p: prom, w: 0.34, cars: 0.8, lift: 0.03 }], outline, rows, sd: distTo(outline), height, fill: true, coping: false, lamps: 0, keep: (x, z) => height(x, z) > 0.1 && Math.hypot(x - loaf[0], z - loaf[1]) > loafR * 1.1 && Math.hypot(x - peak[0], z - peak[1]) > 0.5, podium: "#a08468", ext: (Rm + 3) * EX + 7, cz: 0.4, R: (Rm + 1.2) * EX + 0.6, tall: height(...peak) + 3.4, ground: "#6b7a4a", rim: "#7b7466",
    paint: (x, z) => { const a = Math.atan2(z, x / EX), q = Math.hypot(x / EX, z), l = Math.hypot(x - loaf[0], z - loaf[1]) / loafR; if (front(a) > 0.25 && q > Rm + 0.12) return "#f0dcae"; if (l < 0.95) return noise(x * 3, z * 3) > 0.45 ? "#8d8478" : "#79705f"; return noise(x * 0.9, z * 0.9) > 0.55 ? "#4f8a45" : "#3f7a44"; },
    extra(b, K) {
      const r = K.rng(4); b.at(0, 0, 0, 0, "#fff"); for (let i = 0; i < 40 + Rm * 9; i++) { const a = Math.PI * (0.16 + r() * 0.68), [x, z] = at(a, Rm + 0.3 + r() * 0.45); b.oy = height(x, z) - 0.01; if (r() < 0.45) K.palm(b, x, z, 1.1 + r() * 0.5, r); else { b.cone(K.ngon(7, 0.1, 0, x, z), 0.1, 0.16, { color: ["#e8443a", "#f3b52e", "#2f9fd0", "#f7f3ea"][Math.floor(r() * 4)] }); b.box(0.006, 0.006, 0, 0.1, { color: "#eee" }, x, z); } } b.oy = 0;
      if (n > 10) { b.at(peak[0], peak[1], 0, 0, "#e8f0ff", height(...peak) - 0.12); b.prism(K.ngon(9, 0.62, 0), K.ngon(9, 0.3, 0.2), -0.3, 1.15, { color: "#7d8a5a" }); b.oy += 1.15; K.statue(b, 2.3); b.at(0, 0, 0, 0, "#ffe9bd"); for (let i = 0; i < 20; i++) b.beam(sag[i], sag[i + 1], 0.014, { color: "#3b3b40" }); for (const p of wire) b.box(0.16, 0.14, p[1] - 0.45, p[1] - 0.1, { color: "#f2efe8", style: 1 }, p[0], p[2]); }
    }, boats: [{ p: [[-Rm * 2, WATER, Rm + 3.4], [Rm * 2, WATER, Rm + 3.4]], kind: "yacht", n: 5 }, ...(n > 10 ? [{ p: [...sag, ...sag.slice().reverse()].map(([x, y, z]) => [x, y - 0.16, z]), kind: "cabin", n: 2, side: 0, v: 0.45, k: 1 }] : [])] };
}

/* ---------- Steampunk: a brass city on a cogwheel ---------- */
function steampunk(n) {
  const N = Math.ceil(Math.sqrt(n)) + 5, ring = (k) => 3.05 + k * 4.6, cand = [];
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const x = (i + (j & 1) / 2) * 1.1, z = j * 0.96, q = Math.hypot(x, z), k = Math.max(0, Math.round((q - 3.05) / 4.6)); if (Math.abs(q - ring(k)) < 0.6 || q < 0.5) continue; cand.push({ x, z, rot: (Math.round((Math.atan2(z, x) / TAU) * 6) * TAU) / 6, m: q + h2(i, j) * 0.6 }); }
  const slots = take(cand, n), Rm = maxOf(slots, 2.8, (s) => Math.hypot(s.x, s.z)) + 0.85, T = Math.round((Rm * TAU) / 1.9), cog = (R, d, c) => Array.from({ length: c }, (_, i) => [[0, 0], [0.12, d], [0.45, d], [0.57, 0], [0.78, 0]].map(([f, e]) => { const a = ((i + f) / c) * TAU; return [Math.cos(a) * (R + e), Math.sin(a) * (R + e)]; })).flat();
  const outline = cog(Rm, 0.6, T), roads = [], rails = ring(0) < Rm - 0.4 ? loop(ring(0), 1, 90, () => 0.06) : null; for (let k = 0; ring(k) < Rm - 0.4; k++) roads.push({ p: loop(ring(k), 1, 100), w: 0.5, cars: k ? 0.35 : 0 });
  return { slots, parks: [], roads, rail: rails, trains: 1, engine: "steam", outline, sd: distTo(outline), height: flat, flat: true, curved: true, ext: Rm + 9, cz: 0, R: Rm + 1, ground: "#6a5140", road: "#4b3d35", rim: "#a9773a", cap: "#d9a34e", plot: "#7d6450", smoke: true, tall: 3.4,
    spin: Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.5) / 6) * TAU; return { x: Math.cos(a) * (Rm + 0.78), z: Math.sin(a) * (Rm + 0.78), y: -0.1, r: 0.72, a, v: i & 1 ? 0.5 : -0.5 }; }), cog,
    extra(b, K) {
      b.at(0, 0, 0, 0, "#ffb545"); if (rails) for (const s of [-0.09, 0.09]) b.ribbon(loop(ring(0) + s, 1, 90, () => 0.02), 0.022, { color: "#c9b28a" }); K.clock(b, 2.7);
      for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; b.at(Math.cos(a) * (Rm + 0.4), Math.sin(a) * (Rm + 0.4), 0, 0, "#ffb545", 0, -a); b.box(0.42, 0.05, -0.15, -0.05, { color: "#7a5a34" }); }
      if (n > 40) { const q = Rm - 0.35; b.at(0, 0, 0, 0, "#ffb545"); b.ribbon(loop(q, 1, 90, () => 0.34), 0.1, { color: "#b87333" }, 0.1); for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU; b.box(0.035, 0.035, 0, 0.36, { color: "#d9a34e" }, Math.cos(a) * q, Math.sin(a) * q); } }
    }, boats: [{ p: loop(Rm * 0.75 + 1, 1, 60, () => 3.6 + Rm * 0.22), kind: "airship", n: 3, k: 1.5, v: 0.3, side: 0 }, { p: loop(Rm * 0.4 + 0.8, 1, 60, () => 4.8 + Rm * 0.3).reverse(), kind: "airship", n: 2, k: 1.2, v: 0.35, side: 0 }] };
}

/* ---------- clusters of round islands, used by the next two ---------- */
function clusters(n, pitch, lift) {
  const cells = [], slots = []; for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const q = Math.hypot((i + j / 2) * pitch, j * 0.866 * pitch), id = i * 31 + j, r = q ? 2.75 + h2(i, j) * 0.8 : 3.5, w = q ? 0.6 : 0; cells.push({ id, x: (i + j / 2) * pitch + (h2(i, j + 5) - 0.5) * w, z: j * 0.866 * pitch + (h2(i + 5, j) - 0.5) * w, r, q: q + h2(i + 2, j + 2) * 2 * (q ? 1 : 0), y: q ? lift * (h2(i + 9, j) - 0.45) : 0 }); }
  cells.sort((p, q) => p.q - q.q); const used = [];
  for (const c of cells) { if (slots.length >= n) break; used.push(c); const own = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = (i + (j & 1) / 2) * 1.08, z = j * 0.95, d = Math.hypot(x, z); if (d < c.r - 0.72) own.push({ x: c.x + x, z: c.z + z, y: c.y, d, c, rot: -Math.atan2(z, x) + Math.PI / 2, m: d + h2(i + c.id, j) * 0.9 }); } own.sort((p, q) => p.m - q.m); slots.push(...own); }
  slots.length = n; const links = []; used.forEach((a, i) => used.forEach((b, j) => { if (j > i && Math.hypot(a.x - b.x, a.z - b.z) < pitch * 1.25 && (a.id * b.id) % 5 !== 3) links.push([a, b]); }));
  return { slots, used, links, R: maxOf(used, 0, (c) => Math.hypot(c.x, c.z) + c.r) };
}
const wavy = (c, k, w) => Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * TAU, q = c.r * k * (1 + (noise(Math.cos(a) * 2 + c.id, Math.sin(a) * 2 + 7) - 0.5) * w); return [c.x + Math.cos(a) * q, c.z + Math.sin(a) * q]; });

/* ---------- Sky city: islands floating above the clouds ---------- */
function sky(n) {
  const S = clusters(n, 8.1, 3.4), SEA = -7.5, spill = (c) => (h2(c.id, 4) < 0.62 ? h2(c.id, 8) * 2.6 + 0.2 : null), near = (x, z) => S.used.reduce((m, c) => Math.min(m, Math.hypot(x - c.x, z - c.z) - c.r), 99);
  return { slots: S.slots, parks: [], roads: [], isles: S.used.map((c) => ({ O: wavy(c, 1, 0.16), y: c.y, foot: c.y - 0.3, rim: "#7fa04e", cap: "#a9cf6a", ground: "#8fbf5a" })), sd: near, height: flat, sea: { y: SEA, kind: 0 }, falls: S.used.filter((c) => spill(c) !== null).map((c) => [c.x + Math.cos(spill(c)) * (c.r * 1.02 + 0.14), c.z + Math.sin(spill(c)) * (c.r * 1.02 + 0.14)]), ext: S.R + 6, cz: 0, R: S.R + 0.9, ground: "#8fbf5a", rim: "#7fa04e", plot: "#efe9dc", pool: 0.6, lamps: 0,
    extra(b, K) {
      const r = K.rng(7); b.at(0, 0, 0, 0, "#ffe2a0");
      for (const c of S.used) { const Ls = [[1, 0.3], [0.9, 0.55], [0.7, 1.25], [0.42, 2.1], [0.16, 3.1], [0.02, 3.8]], cut = Ls.map(([k], i) => wavy({ ...c, id: c.id + i * 3 }, k, 0.16 + i * 0.12)); for (let i = 0; i + 1 < Ls.length; i++) b.prism(cut[i + 1], cut[i], c.y - (Ls[i + 1][1] * c.r) / 3.1, c.y - (Ls[i][1] * c.r) / 3.1 + (i ? 0 : 0.02), { color: ["#8d7a62", "#7f6b57", "#75624f", "#6b5a4a", "#61513f"][i] });
        for (let i = 0; i < 22; i++) { const a = r() * TAU, q = c.r - 0.2 - r() * 0.32; b.oy = c.y; b.tree(c.x + Math.cos(a) * q, c.z + Math.sin(a) * q, 1 + r() * 0.8, r); } b.oy = 0;
        if (spill(c) !== null) { const a = spill(c), X = c.x + Math.cos(a) * c.r * 1.02, Z = c.z + Math.sin(a) * c.r * 1.02, tx = -Math.sin(a) * 0.2, tz = Math.cos(a) * 0.2, ox = Math.cos(a) * 0.14, oz = Math.sin(a) * 0.14; for (const s of [1, -1]) K.fall(b, [[X - tx, c.y + 0.05, Z - tz], [X + tx, c.y + 0.05, Z + tz], [X + tx * 1.7 + ox, SEA, Z + tz * 1.7 + oz], [X - tx * 1.7 + ox, SEA, Z - tz * 1.7 + oz]], [Math.cos(a) * s, 0, Math.sin(a) * s]); b.ribbon([[X - ox * 6, c.y + 0.012, Z - oz * 6], [X, c.y + 0.045, Z]], 0.36, { color: "#6cc6e8" }, 0.05); } }
      for (const [a, c] of S.links) { const L = Math.hypot(c.x - a.x, c.z - a.z), ux = (c.x - a.x) / L, uz = (c.z - a.z) / L, p = []; for (let i = 0; i <= 14; i++) { const t = i / 14, d = a.r - 0.25 + (L - a.r - c.r + 0.5) * t; p.push([a.x + ux * d, a.y + (c.y - a.y) * t + 0.35 * 4 * t * (1 - t) + 0.02, a.z + uz * d]); } b.ribbon(p, 0.34, { color: "#f2ead9" }, 0.07); for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const f = (q) => [q[0] - uz * 0.17 * s, q[1] + 0.09, q[2] + ux * 0.17 * s]; b.beam(f(p[i]), f(p[i + 1]), 0.025, { color: "#e0b45a", glow: 0.25 }); } }
    }, boats: [{ p: loop(S.R * 0.8 + 1.5, 1, 60, () => 2.6), kind: "balloon", n: 5, v: 0.16, k: 1.5, side: 1.5 }, { p: loop(S.R * 0.55 + 1, 1, 60, () => 5.2).reverse(), kind: "airship", n: 2, v: 0.3, k: 1.5, side: 0 }] };
}

/* ---------- Underwater: glass domes on the sea floor ---------- */
function undersea(n) {
  const S = clusters(n, 8.0, 0), DH = 1.12; S.slots.forEach((s) => (s.roof = Math.sqrt(Math.max(0.2, (s.c.r - 0.12) ** 2 - (s.d + 0.42) ** 2)) * DH - 0.35));
  return { slots: S.slots, parks: [], roads: [], isles: S.used.map((c) => ({ O: Array.from({ length: 40 }, (_, i) => [c.x + Math.cos((i / 40) * TAU) * c.r, c.z + Math.sin((i / 40) * TAU) * c.r]), y: 0, foot: -0.6, rim: "#5f7f92", cap: "#9fc4cf", ground: "#4f7f7a" })), domes: S.used.map((c) => [c.x, c.z, c.r - 0.06, DH]), sd: (x, z) => S.used.reduce((m, c) => Math.min(m, Math.hypot(x - c.x, z - c.z) - c.r), 99), height: flat, sea: { y: -0.45, kind: 1 }, ext: S.R + 6, cz: 0, R: S.R + 1.4, ground: "#4f7f7a", rim: "#5f7f92", plot: "#7fa3a6", pool: 0.7, lamps: 0, tall: 4, drift: "bubbles",
    extra(b, K) {
      const r = K.rng(21); b.at(0, 0, 0, 0, "#5ff0e0");
      for (const [a, c] of S.links) { const L = Math.hypot(c.x - a.x, c.z - a.z), ux = (c.x - a.x) / L, uz = (c.z - a.z) / L, P = (d) => [a.x + ux * d, a.z + uz * d], d0 = a.r - 0.1, d1 = L - c.r + 0.1, k = Math.max(2, Math.round((d1 - d0) / 0.42)); b.ribbon([[P(d0)[0], 0.02, P(d0)[1]], [P(d1)[0], 0.02, P(d1)[1]]], 0.4, { color: "#8fb0b8" }, 0.5); for (let i = 0; i <= k; i++) { const [x, z] = P(d0 + ((d1 - d0) * i) / k); let p = null; for (let e = 0; e <= 6; e++) { const t = (e / 6) * Math.PI, q = [x - uz * Math.cos(t) * 0.26, 0.02 + Math.sin(t) * 0.42, z + ux * Math.cos(t) * 0.26]; if (p) b.beam(p, q, 0.035, { color: "#cfeef0", glow: 0.55 }); p = q; } } }
      for (const c of S.used) { b.at(c.x, c.z, 0, 0, "#5ff0e0"); const Q = K.ngon(40, c.r + 0.015); b.prism(Q, Q, -0.1, -0.05, { color: "#fff", glow: 0.9 }); for (let i = 0; i < 9; i++) { const a = r() * TAU, q = c.r - 0.3; b.tree(Math.cos(a) * q, Math.sin(a) * q, 0.9 + r() * 0.4, r); } b.oy = -0.45; for (let i = 0; i < 24; i++) { const a = r() * TAU, q = c.r + 0.35 + r() * 1.5, x = Math.cos(a) * q, z = Math.sin(a) * q; if (S.used.some((o) => Math.hypot(c.x + x - o.x, c.z + z - o.z) < o.r + 0.25) || S.links.some(([u, v]) => { const L = Math.hypot(v.x - u.x, v.z - u.z), t = clamp(((c.x + x - u.x) * (v.x - u.x) + (c.z + z - u.z) * (v.z - u.z)) / (L * L)); return Math.hypot(c.x + x - u.x - (v.x - u.x) * t, c.z + z - u.z - (v.z - u.z) * t) < 0.45; })) continue; K.coral(b, x, z, 0.8 + r() * 1.1, r); } }
      b.at(0, 0, 0, 0, "#fff");
    }, boats: [{ p: loop(S.R * 0.7 + 1.5, 1.1, 60, () => 4.7), kind: "sub", n: 3, v: 0.35, k: 1.3, side: 0.6 }, { p: loop(S.R * 0.5 + 1.2, 1, 60, (x, z) => 4.6 + Math.sin(x * 0.5) * 0.5).reverse(), kind: "fish", n: 60, v: 0.55, side: 1.8, k: 2, bob: 1 }, { p: loop(S.R * 0.85 + 1.8, 1, 60, (x) => 1.7 + Math.sin(x * 0.7) * 0.5), kind: "fish", n: 80, v: 0.5, side: 1.6, k: 1.8, bob: 1 }] };
}
export const PLANS2 = { santorini, venice, kyoto, tokyo, paris, dubai, rio, steampunk, sky, undersea };
