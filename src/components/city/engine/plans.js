/* Ground plans, terrain and landmarks. Each city decides where the nth building goes, so growth never moves one. */
export const WATER = -0.42;
export const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j), l = (a, b, t) => a + (b - a) * t; return l(l(h2(i, j), h2(i + 1, j), u), l(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
export const loop = (r, ex, n = 96, y = () => 0, wob = () => 0) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU, q = r + wob(a); return [Math.cos(a) * q * ex, y(Math.cos(a) * q * ex, Math.sin(a) * q), Math.sin(a) * q]; });
/** Signed distance to a closed outline: negative inside. */
export const distTo = (O) => (x, z) => { let d = 1e9, inside = false; for (let i = 0, j = O.length - 1; i < O.length; j = i++) { const [ax, az] = O[j], [bx, bz] = O[i], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)), px = x - ax - ex * t, pz = z - az - ez * t; d = Math.min(d, px * px + pz * pz); if (az > z !== bz > z && x < (ex * (z - az)) / ez + ax) inside = !inside; } return Math.sqrt(d) * (inside ? -1 : 1); };
export const rounded = (hx, hz, k) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], q) => Array.from({ length: 13 }, (_, i) => { const a = ((q + i / 12) * Math.PI) / 2; return [sx * (hx - k) + Math.cos(a) * k, sz * (hz - k) + Math.sin(a) * k]; }));
export const line = (a, b, n, y) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; return [x, y(x, z), z]; });
export const take = (cand, n) => cand.sort((p, q) => p.m - q.m).slice(0, n);

/* ---------- New York: a strict grid on a long flat island ---------- */
function newyork(n) {
  const AX = 0.55, SZ = 0.42, ax = (g) => g + Math.floor(g / 2) * AX, az = (g) => g + Math.floor(g / 4) * SZ, N = Math.ceil(Math.sqrt(n) * 1.5) + 6, cand = [];
  const park = (x, z) => Math.abs(x) < 2.35 && z < -5.2 && z > -14.4;
  for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) { const x = ax(i) - 0.72, z = az(j) - 0.8; if (!park(x, z)) cand.push({ x, z, m: Math.max(Math.abs(x) * 2.1, Math.abs(z)) + h2(i, j) * 0.8 + Math.hypot(x, z) * 0.15 }); }
  const slots = take(cand, n), hx = Math.max(2.4, ...slots.map((s) => Math.abs(s.x) + 1.25)), hz = Math.max(3.2, ...slots.map((s) => Math.abs(s.z) + 1.3));
  const used = new Set(slots.map((s) => `${s.x},${s.z}`)), parks = cand.filter((s) => !used.has(`${s.x},${s.z}`) && Math.abs(s.x) < hx - 0.6 && Math.abs(s.z) < hz - 0.6);
  const flat = () => 0, roads = [], big = hz > 7, zE = Math.min(14.4, hz - 0.5), whole = hz > 15;
  const skip = (x, z0) => big && Math.abs(x) < 2.3 && z0 > -zE - 0.2 && z0 < -5;
  for (let g = -N; g < N; g += 2) { const x = ax(g) - 1.5, z = [-hz + 0.35, hz - 0.35]; if (Math.abs(x) > hx - 0.35) continue; if (big && Math.abs(x) < 2.3) { if (whole) roads.push({ p: line([x, z[0]], [x, -14.6], 2, flat), w: 0.42, cars: 0.5 }); roads.push({ p: line([x, -5], [x, z[1]], 2, flat), w: 0.42, cars: 0.5 }); } else roads.push({ p: line([x, z[0]], [x, z[1]], 2, flat), w: 0.42, cars: 0.5 }); }
  for (let g = -N; g < N; g += 4) { const z = az(g) - 1.51; if (Math.abs(z) > hz - 0.35) continue; if (skip(0, z)) { roads.push({ p: line([-hx + 0.35, z], [-2.5, z], 2, flat), w: 0.32, cars: 0.35 }, { p: line([2.5, z], [hx - 0.35, z], 2, flat), w: 0.32, cars: 0.35 }); } else roads.push({ p: line([-hx + 0.35, z], [hx - 0.35, z], 2, flat), w: 0.32, cars: 0.35 }); }
  const outline = rounded(hx, hz, 1.4);
  return { slots, parks, roads, outline, sd: distTo(outline), height: flat, flat: true, ext: Math.max(hx, hz) + 9, cz: 0, R: Math.hypot(hx, hz) * 0.93, ground: "#565a62", rim: "#8d8a86",
    extra(b, K) {
      if (big) { b.at(0, 0, 0, 0, "#fff"); const half = (zE - 5.2) / 2, mz = -5.2 - half, q = Math.min(1, half / 2.6), lz = mz + half * 0.25; b.box(2.3, half, -0.02, 0.012, { color: "#6f9f55" }, 0, mz); const L = K.ngon(18, 1).map(([x, z]) => [x * 1.1 + 0.3, z * 1.5 * q + lz]); b.prism(L, L, 0, 0.02, { color: "#2c5f78" }); const r = K.rng(4); for (let i = 0; i < half * 50; i++) { const x = (r() - 0.5) * 4.3, z = mz + (r() - 0.5) * (half * 2 - 0.3); if (Math.hypot((x - 0.3) / 1.25, (z - lz) / (1.65 * q)) > 1) b.tree(x, z, 0.9 + r() * 0.9, r); } }
    },
    boats: [{ p: loop(1, 1, 60).map(([x, , z]) => [x * (hx + 3), WATER, z * (hz + 3)]), kind: "ferry", n: 6 }] };
}

/* ---------- Hong Kong: a curved harbourfront ---------- */
function hongkong(n) {
  const N = Math.ceil(Math.sqrt(n) * 1.9) + 5, cand = [], bend = (x) => -0.011 * x * x + 0.35 * Math.sin(x * 0.33), gx = (i) => i * 0.98 + Math.floor(i / 3) * 0.36, gz = (j) => j * 1.02 + Math.floor(j / 2) * 0.36;
  for (let i = -N; i <= N; i++) for (let j = 0; j < N; j++) { const x = gx(i) - 0.98, d = gz(j) + 0.55; cand.push({ x, d, z: bend(x) - d, rot: Math.atan(0.022 * x - 0.115 * Math.cos(x * 0.33)), m: Math.hypot(x / 1.45, d * 1.25) + h2(i, j + 40) * 0.9 }); }
  const slots = take(cand, n), W = Math.max(2.3, ...slots.map((s) => Math.abs(s.x))), Dp = Math.max(1.7, ...slots.map((s) => s.d)), height = () => 0;
  // Nearly straight along the harbour, rounded at the back.
  const outline = Array.from({ length: 140 }, (_, i) => { const a = (i / 140) * TAU, c = Math.cos(a), v = Math.sin(a), e = v > 0 ? 2 / 2.7 : 2 / 6, x = Math.sign(c) * Math.abs(c) ** e * (W + 1.15), d = 0.3 + (v > 0 ? (Dp + 0.8) * v ** e : -0.78 * (-v) ** e); return [x, bend(x) - d]; });
  const roads = [];
  for (let j = 0; j < N; j += 2) { const d = gz(j) - 0.16; if (d > Dp + 0.8) break; const w = W * Math.sqrt(Math.max(0.05, 1 - (d / (Dp + 1)) ** 2)) + 0.5, p = []; for (let i = 0; i <= 50; i++) { const x = -w + (2 * w * i) / 50, z = bend(x) - d; p.push([x, height(x, z), z]); } roads.push({ p, w: 0.3, cars: j < 4 ? 0.7 : 0.3 }); }
  for (let i = -N; i <= N; i += 3) { const x = gx(i) - 1.65, e = Dp * Math.sqrt(Math.max(0, 1 - (x / (W + 1)) ** 2)); if (e < 1.4) continue; const p = []; for (let k = 0; k <= 16; k++) { const z = bend(x) - (e * k) / 16; p.push([x, height(x, z), z]); } roads.push({ p, w: 0.26, cars: 0.25 }); }
  return { slots, parks: [], roads, outline, sd: distTo(outline), height, flat: true, curved: true, fill: true, ext: W + 9, cz: -Dp * 0.45, R: Math.max(W * 1.02, Dp * 1.2) + 0.8, ground: "#5a5d63", rim: "#8b8f92",
    extra(b, K) {
      b.at(0, 0, 0, 0, "#fff");
      for (let i = -3; i <= 3; i++) { const x = i * Math.max(1.35, W * 0.24); if (Math.abs(x) > W * 0.8) continue; const z = bend(x) + 0.85; b.at(x, z, 0, 5, "#6fe0d0"); b.box(0.24, 0.72, WATER, -0.06, { color: "#8b8f92" }); b.box(0.17, 0.5, -0.06, 0.1, { color: "#dfe3df", style: 1 }); b.gable(0.18, 0.5, 0.1, 0.1, { color: "#3f8b7d", wall: "#dfe3df" }); }
      if (n > 40) { const x = W * 0.42, z = bend(x) + 0.75; b.at(x, z, 0, 0, "#6ff0ff"); b.box(0.5, 0.45, WATER, -0.02, { color: "#8b8f92" }); K.wheel(b, 0, 0.92, 0, 0.8); }
    },
    boats: [{ p: [[-W * 1.5, WATER, 4], [W * 1.5, WATER, 3]], kind: "junk", n: 4 }, { p: [[W * 1.4, WATER, 6.4], [-W * 1.4, WATER, 7.4]], kind: "ferry", n: 4 }, { p: [[-W * 1.2, WATER, 9], [W * 1.3, WATER, 10.5]], kind: "junk", n: 3 }] };
}

/* ---------- Neon future: rings around a core ---------- */
function neon(n) {
  const slots = [], SP = 6, arms = (a, r) => { const q = ((a / TAU) * SP) % 1, d = Math.min(q, 1 - q) * (TAU / SP) * r; return d; };
  for (let k = 0; slots.length < n; k++) { const r = 0.95 + k * 1.12 + Math.floor(k / 3) * 0.62, c = Math.floor((TAU * r) / 1.09), ring = []; for (let i = 0; i < c; i++) { const a = ((i + (k % 2) / 2) / c) * TAU; if (k > 0 && arms(a, r) < 0.62) continue; ring.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, rot: -a, r, m: h2(i, k) }); } ring.sort((p, q) => p.m - q.m); slots.push(...ring); }
  slots.length = n; const Rm = Math.max(3.2, ...slots.map((s) => s.r + 1.1)), flat = () => 0, roads = [];
  for (let k = 2; ; k += 3) { const r = 0.95 + k * 1.12 + Math.floor(k / 3) * 0.62 + 0.87; if (r > Rm) break; roads.push({ p: loop(r, 1, 80), w: 0.34, cars: 0.7, glow: 1 }); }
  for (let i = 0; i < SP; i++) { const a = (i / SP) * TAU; roads.push({ p: [[Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4], [Math.cos(a) * (Rm - 0.3), 0, Math.sin(a) * (Rm - 0.3)]], w: 0.5, cars: 0.8, glow: 1 }); }
  const sky = []; [[0.52, 2.1], [0.8, 1.35], [1.0, 2.9], [0.66, 4.2], [1.14, 1.9]].forEach(([q, y], i) => sky.push({ p: loop(Rm * q, 1, 80, () => y * (0.6 + Rm * 0.045)).map((p, j, all) => (i % 2 ? all[all.length - 1 - j] : p)), cars: 1.1, fly: true }));
  const outline = Array.from({ length: 96 }, (_, i) => [Math.cos((i / 96) * TAU) * Rm, Math.sin((i / 96) * TAU) * Rm]);
  return { slots, parks: [], roads: [...roads, ...sky], outline, sd: (x, z) => Math.hypot(x, z) - Rm, height: flat, flat: true, curved: true, ext: Rm + 9, cz: 0, R: Rm + 0.8, ground: "#262a36", rim: "#3a3f52", bare: true,
    extra(b, K) {
      b.at(0, 0, 0, 0, "#22e0ff"); for (const [q, y, c] of [[1.004, -0.12, "#22e0ff"], [1.008, -0.3, "#ff2f92"]]) { const P = K.ngon(96, Rm * q); b.prism(P, P, y - 0.012, y + 0.012, { color: "#223", glow: 0.55, accent: c }); }
      if (n > 60) { const r = Rm * 0.8, y = 1.35 * (0.6 + Rm * 0.045) - 0.14; b.ribbon(loop(r, 1, 90, () => y), 0.42, { color: "#3a4055" }, 0.08); for (const s of [-1, 1]) b.ribbon(loop(r + s * 0.22, 1, 90, () => y + 0.03), 0.025, { color: "#fff", glow: 1.5, accent: s > 0 ? "#22e0ff" : "#ff2f92" }, 0.02); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; b.box(0.04, 0.04, 0, y - 0.06, { color: "#2c3144" }, Math.cos(a) * r, Math.sin(a) * r); } }
    }, boats: [], hologram: true };
}

/* ---------- Chongqing: a steep hill of a city ---------- */
function chongqing(n) {
  const EX = 1.5, N = Math.ceil(Math.sqrt(n) * 1.5) + 5, cand = [], ringR = (k) => 2.2 + k * 3.3, AN = 160;
  const M = (x, z) => Math.hypot(x / EX, z) + (noise(x * 0.35 + 9, z * 0.35) - 0.5) * 0.5;
  for (let i = -Math.ceil(N * 1.5); i < N * 1.5; i++) for (let j = -N; j < N; j++) { const x = (i + (j & 1) / 2) * 1.06 + (h2(i, j) - 0.5) * 0.2, z = j * 0.98 + (h2(j, i) - 0.5) * 0.2, q = Math.hypot(x / EX, z), k = Math.round((q - 2.2) / 3.3); if (k >= 0 && Math.abs(q - ringR(k)) < 0.42) continue; cand.push({ x, z, rot: (noise(x * 0.22, z * 0.22 + 5) - 0.5) * 2.4, m: M(x, z) }); }
  const slots = take(cand, n), Rm = Math.max(2.2, ...slots.map((s) => Math.hypot(s.x / EX, s.z))) + 0.7, top = 0.25 + Rm * 0.5;
  const edge = (a) => Rm + 0.4 + 0.2 * Math.sin(3 * a + 1) + 0.12 * Math.sin(5 * a + 2);
  const raw = (x, z) => { const q = Math.hypot(x / EX, z) / Rm; return top * Math.pow(clamp(1 - q * q), 0.85) * (0.72 + 0.6 * noise(x * 0.24, z * 0.24)) + 0.28; };
  // The ground is level across each ring road, so the hill never pokes through it.
  const height = (x, z) => { const q = Math.hypot(x / EX, z), k = Math.max(0, Math.round((q - 2.2) / 3.3)), R = ringR(k), t = R < Rm ? 1 - sm(0.22, 0.42, Math.abs(q - R)) : 0; return t > 0 ? raw(x, z) * (1 - t) + raw((x * R) / q, (z * R) / q) * t : raw(x, z); };
  const steps = []; for (let q = 0.35; q < Rm - 0.05; q += 0.35) steps.push(q); for (let k = 0; ringR(k) < Rm; k++) for (const d of [-0.42, -0.22, 0.22, 0.42]) steps.push(ringR(k) + d);
  const at = (a, q) => [Math.cos(a) * q * EX, Math.sin(a) * q], outline = Array.from({ length: AN }, (_, i) => at((i / AN) * TAU, edge((i / AN) * TAU)));
  const rows = [...steps.filter((q) => q < Rm).sort((p, q) => p - q).map((q) => Array.from({ length: AN }, (_, i) => at((i / AN) * TAU, q))), outline];
  const roads = []; for (let k = 0; ringR(k) < Rm; k++) roads.push({ p: loop(ringR(k), EX, AN, height), w: 0.34, cars: 0.6 });
  const railR = Rm * 0.66, rail = loop(railR, EX, 120, (x, z) => height(x, z) + 1.25); { const ys = rail.map((p) => p[1]), L = ys.length - 1; for (let i = 0; i <= L; i++) { let s = 0; for (let k = -9; k <= 9; k++) s += ys[(((i + k) % L) + L) % L]; rail[i][1] = s / 19; } }
  const gate = n > 60 ? 88 : -1;
  return { slots, parks: [], roads, rail: n > 40 ? rail : null, outline, rows, sd: distTo(outline), height, fill: true, ext: Rm * EX + 9, cz: 0, R: Rm * 1.42 + 0.8, ground: "#57504a", wild: "#4d7a4a", rim: "#85786a", mist: true,
    extra(b, K) {
      const G = "#ffb545"; b.at(0, 0, 0, 0, G);
      if (n > 40) { b.ribbon(rail.map(([x, y, z]) => [x, y - 0.06, z]), 0.1, { color: "#a9a49a" }, 0.09); for (let i = 0; i < 120; i += 5) { const [x, y, z] = rail[i], g = height(x, z); b.oy = 0; b.beam([x, g - 0.1, z], [x, y - 0.1, z], 0.045, { color: "#8d887e" }); } }
      if (gate > 0) { const [x, y, z] = rail[gate], [x2, , z2] = rail[gate + 1], g = height(x, z); b.at(x, z, 0, 31, "#ffcf6a", 0, -Math.atan2(z2 - z, x2 - x)); for (const s of [-1, 1]) b.box(0.5, 0.2, g - 0.5, y + 0.3, { color: "#cbb79c", style: 0, cell: 0.1 }, 0, s * 0.34); b.box(0.5, 0.54, y + 0.3, y + 2.6, { color: "#cbb79c", style: 0, cell: 0.1 }); b.box(0.52, 0.56, y + 0.26, y + 0.31, { color: "#fff", glow: 1.2, accent: "#ff5136" }); }
      // The stepped cliffside of golden stilt houses, facing the front river.
      if (n > 10) { const w = clamp(Rm * 0.17, 0.75, 2.2), cx = Rm * 0.02; for (let k = -Math.round(w / 0.42); k <= Math.round(w / 0.42); k++) { const x = cx + k * 0.5, a = Math.acos(clamp(x / EX / Rm, -1, 1)), z = Math.sin(a) * edge(a) - 0.02; b.at(x, z, 0, 50 + k, "#ffab3a"); const lv = 5 - Math.min(3, Math.abs(k) >> 1); for (let i = 0; i < lv; i++) K.eave(b, 0.27, 0.3, i * 0.34 + (k & 1) * 0.1 - 0.12, 0.34, -i * 0.13, i === lv - 1); for (const p of [-0.2, 0.2]) b.beam([p, WATER - 0.2, 0.26], [p, 0, 0.26], 0.03, { color: "#6b3b24" }); } }
    },
    boats: [{ p: [[-Rm * 2, WATER, Rm + 2.4], [Rm * 2, WATER, Rm + 2.4]], kind: "cruise", n: 3 }, { p: [[Rm * 2, WATER, -Rm - 2.3], [-Rm * 2, WATER, -Rm - 2.3]], kind: "cruise", n: 3 }] };
}
export const PLANS = { newyork, hongkong, neon, chongqing };
