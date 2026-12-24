/*
 * Turns a list of buildings into 3D shapes. Ported from the city-look prototype.
 * The shapes, ground plans and colours are one long table of numbers, so it is kept compact.
 */
import * as THREE from "three";
import { colorForSubject } from "../../../lib/subject-colors";
import { PLANS as FIRST, WATER, noise } from "./plans.js";
import { PLANS2 } from "./more-plans.js";
import { more } from "./more-buildings.js";

const FH = 0.2, PLANS = { ...FIRST, ...PLANS2 };
export const GREEN = ["#4f8f4a", "#6aa84f", "#3f7d55", "#8bb04f"], PINES = ["#2f6b4c", "#377a56"]; let leaf = GREEN, pine = PINES, vents = [];
export const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const C = (c) => new THREE.Color(c);

/* ---------- geometry: everything goes into one mesh ---------- */
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.w = []; this.a = []; this.f = []; this.h = []; this.order = 0; this.ox = 0; this.oz = 0; this.oy = 0; this.cs = 1; this.sn = 0; this.k = 1; this.seed = 0; this.acc = C("#fff"); }
  at(x, z, order, seed, accent, y = 0, rot = 0, k = 1) { this.finish(); this.oy = y; this.cs = Math.cos(rot); this.sn = Math.sin(rot); this.k = k; this.ox = x; this.oz = z; this.order = order; this.seed = seed; this.acc = C(accent); }
  /** Tells every corner of the last building how tall that building is, so it can rise out of the ground. */
  finish() { const i0 = this.h.length, n = this.p.length / 3; let top = 0; for (let i = i0; i < n; i++) top = Math.max(top, this.p[i * 3 + 1] - this.oy); for (let i = i0; i < n; i++) this.h.push(top); }
  tri(v, out, o, uv) {
    const [A, B, D] = v.map((q) => new THREE.Vector3(...q));
    const n = B.clone().sub(A).cross(D.clone().sub(A)).normalize();
    let idx = [0, 1, 2];
    if (n.dot(out) < 0) { n.negate(); idx = [0, 2, 1]; }
    const col = o._c ??= C(o.color ?? "#888"), acc = o.accent ? (o._a ??= C(o.accent)) : this.acc;
    for (const i of idx) {
      const X = v[i][0] * this.k, Z = v[i][2] * this.k;
      this.p.push(X * this.cs + Z * this.sn + this.ox, v[i][1] + this.oy, -X * this.sn + Z * this.cs + this.oz);
      this.n.push(n.x * this.cs + n.z * this.sn, n.y, -n.x * this.sn + n.z * this.cs); this.c.push(col.r, col.g, col.b);
      this.w.push(uv ? uv[i][0] : 0, uv ? uv[i][1] : 0, uv ? (o.style ?? 0) : -1, this.seed);
      this.a.push(acc.r, acc.g, acc.b); this.f.push(o.glow ?? 0, this.order, o.tint ?? 0, this.oy);
    }
  }
  quad(a, b, c, d, out, o, uv) { this.tri([a, b, c], out, o, uv && [uv[0], uv[1], uv[2]]); this.tri([a, c, d], out, o, uv && [uv[0], uv[2], uv[3]]); }
  /** Walls between two outlines, plus a lid. Handles boxes, tapers, twists and round towers. */
  prism(lo, hi, y0, y1, o = {}) {
    const mid = (P) => [P.reduce((s, q) => s + q[0], 0) / P.length, P.reduce((s, q) => s + q[1], 0) / P.length];
    const [mx, mz] = mid(lo), m = lo.length;
    let run = 0;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, a = lo[i], b = lo[j], c = hi[j], d = hi[i];
      const out = new THREE.Vector3((a[0] + b[0]) / 2 - mx, 0, (a[1] + b[1]) / 2 - mz);
      let uv;
      if (o.style !== undefined) {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = m > 8 ? 1 : Math.max(1, Math.round(len / (o.cell ?? (o.style === 2 ? 0.095 : 0.14)))), VH = o.cell && o.style > 3 ? o.cell : FH;
        uv = [[run, y0 / VH], [run + k, y0 / VH], [run + k, y1 / VH], [run, y1 / VH]]; run += k + (m > 8 ? 0 : 7);
      }
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], out, o, uv);
    }
    const lid = { color: o.roof ?? o.color, tint: o.roofTint ?? o.tint, glow: o.glow, accent: o.accent }, [tx, tz] = mid(hi), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; if (Math.hypot(hi[i][0] - tx, hi[i][1] - tz) > 1e-4) this.tri([[hi[i][0], y1, hi[i][1]], [hi[j][0], y1, hi[j][1]], [tx, y1, tz]], up, lid); }
  }
  box(hx, hz, y0, y1, o, dx = 0, dz = 0) { const P = rectP(hx, hz, dx, dz); this.prism(P, P, y0, y1, o); }
  cone(P, y0, y1, o) { const x = P.reduce((s, q) => s + q[0], 0) / P.length, z = P.reduce((s, q) => s + q[1], 0) / P.length; this.prism(P, P.map(() => [x, z]), y0, y1, o); }
  /** Glowing line around a roof edge. */
  rim(P, y, t = 0.022) {
    const x = P.reduce((s, q) => s + q[0], 0) / P.length, z = P.reduce((s, q) => s + q[1], 0) / P.length;
    const big = P.map((q) => [x + (q[0] - x) * 1.035, z + (q[1] - z) * 1.035]);
    this.prism(big, big, y - t, y + t, { color: "#cfd3dc", glow: 1, tint: 1 });
    this.prism(P, P, y + t, y + t + 0.004, { color: "#5b606c", tint: 0.25 });
  }
  gable(hx, hz, y, rise, o) {
    const e = 0.035, X = hx + e, Z = hz + e, up = new THREE.Vector3(0, 1, 0);
    this.quad([-X, y, Z], [X, y, Z], [X, y + rise, 0], [-X, y + rise, 0], up, o);
    this.quad([-X, y, -Z], [X, y, -Z], [X, y + rise, 0], [-X, y + rise, 0], up, o);
    for (const s of [1, -1]) this.tri([[s * hx, y, hz], [s * hx, y, -hz], [s * hx, y + rise, 0]], new THREE.Vector3(s, 0, 0), { color: o.wall, tint: 0.3 });
  }
  blob(x, y, z, r, o, sy = 1) {
    const g = new THREE.IcosahedronGeometry(r, r > 0.3 ? 1 : 0), q = g.attributes.position;
    for (let i = 0; i < q.count; i += 3) {
      const v = [0, 1, 2].map((k) => [q.getX(i + k) + x, q.getY(i + k) * sy + y, q.getZ(i + k) + z]);
      this.tri(v, new THREE.Vector3(q.getX(i) + q.getX(i + 1), q.getY(i) + q.getY(i + 1), q.getZ(i) + q.getZ(i + 1)), o);
    }
  }
  beam(A, B, t, o) { const a = new THREE.Vector3(...A), d = new THREE.Vector3(...B).sub(a), u = Math.abs(d.y) > d.length() * 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), s = d.clone().cross(u).setLength(t / 2), w = d.clone().cross(s).setLength(t / 2), c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => s.clone().multiplyScalar(i).addScaledVector(w, j)); for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4], f = (v, e) => [A[0] + v.x + (e ? d.x : 0), A[1] + v.y + (e ? d.y : 0), A[2] + v.z + (e ? d.z : 0)]; this.quad(f(p), f(q), f(q, 1), f(p, 1), p.clone().add(q), o); } }
  /** A strip along a path, with sides when it has thickness. */
  ribbon(P, w, o, thick = 0) { const up = new THREE.Vector3(0, 1, 0), E = P.map((p, i) => { const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1, nx = (-(c[2] - a[2]) / l) * (w / 2), nz = ((c[0] - a[0]) / l) * (w / 2); return [[p[0] + nx, p[1], p[2] + nz], [p[0] - nx, p[1], p[2] - nz], nx, nz]; }); for (let i = 0; i + 1 < E.length; i++) { const [a, c, nx, nz] = E[i], [d, e] = E[i + 1]; this.quad(a, c, e, d, up, o); if (thick) { const g = (q) => [q[0], q[1] - thick, q[2]]; this.quad(a, d, g(d), g(a), new THREE.Vector3(nx, 0, nz), o); this.quad(c, e, g(e), g(c), new THREE.Vector3(-nx, 0, -nz), o); } } }
  tree(x, z, s, r) {
    this.box(0.012 * s, 0.012 * s, 0, 0.1 * s, { color: "#6b4a35" }, x, z);
    const g = leaf[Math.floor(r() * 4)];
    if (r() < 0.35) { const P = ngon(6, 0.085 * s, 0, x, z); this.cone(P, 0.07 * s, 0.24 * s, { color: pine[0] }); this.cone(ngon(6, 0.065 * s, 0.4, x, z), 0.17 * s, 0.34 * s, { color: pine[1] }); }
    else { this.blob(x, 0.17 * s, z, 0.09 * s, { color: g }); if (r() < 0.6) this.blob(x + 0.05 * s, 0.13 * s, z + 0.03 * s, 0.06 * s, { color: g }); }
  }
  /** Somewhere smoke comes out. */
  vent(x, y, z) { vents.push([x * this.k * this.cs + z * this.k * this.sn + this.ox, y + this.oy, -x * this.k * this.sn + z * this.k * this.cs + this.oz]); }
  geometry() {
    this.finish();
    const g = new THREE.BufferGeometry(), set = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    const small = (k, a, n, T, m) => g.setAttribute(k, new THREE.BufferAttribute(T.from(a, (v) => Math.round(v * m)), n, true));
    set("position", this.p, 3); small("normal", this.n, 3, Int8Array, 127); small("color", this.c, 3, Uint16Array, 65535); set("aWin", this.w, 4); small("aAccent", this.a, 3, Uint16Array, 65535); set("aFx", this.f, 4); set("aTall", this.h, 1); this.p = this.n = this.c = this.w = this.a = this.f = this.h = null;
    return g;
  }
}
export const rectP = (hx, hz, dx = 0, dz = 0) => [[dx - hx, dz - hz], [dx + hx, dz - hz], [dx + hx, dz + hz], [dx - hx, dz + hz]];
export const ngon = (n, r, rot = 0, dx = 0, dz = 0) => Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * Math.PI * 2; return [dx + Math.cos(a) * r, dz + Math.sin(a) * r]; });
const cham = (h, k) => [[-h + k, -h], [h - k, -h], [h, -h + k], [h, h - k], [h - k, h], [-h + k, h], [-h, h - k], [-h, -h + k]];
const scaleP = (P, s, rot = 0) => P.map(([x, z]) => [(x * Math.cos(rot) - z * Math.sin(rot)) * s, (x * Math.sin(rot) + z * Math.cos(rot)) * s]);

/* ---------- buildings ---------- */
const STONE = ["#e8dcc8", "#d9cbb8", "#c9b8a6", "#e4e2dc", "#b9a596", "#cfd2d3"], BRICK = ["#b5674d", "#a5583f", "#c58a67", "#93503f"], GLASS = ["#5b6b80", "#4c5a6e", "#6d7f8e", "#54687a"];
/** Buildings keep growing as the city grows around them, so the old centre becomes downtown. */
const drawn = (f, later, h, n) => { const v = ((h >>> 5) % 100) / 100, g = 1 + (later / n) ** 1.3 * (n / (n + 160)) * (1.2 + 1.9 * v + 5.6 * v ** 7); return Math.max(1, Math.min(88, Math.round(Math.min(f, 16) * g))); };

function rooftop(b, r, hx, hz, y) {
  const k = r();
  if (k < 0.3) { b.box(0.012, 0.012, y, y + 0.07, { color: "#555" }, hx * 0.4, -hz * 0.4); b.prism(ngon(8, 0.065, 0, hx * 0.4, -hz * 0.4), ngon(8, 0.065, 0, hx * 0.4, -hz * 0.4), y + 0.06, y + 0.17, { color: "#8a5a3f" }); b.cone(ngon(8, 0.075, 0, hx * 0.4, -hz * 0.4), y + 0.17, y + 0.22, { color: "#5d4636" }); }
  else if (k < 0.65) { b.box(hx * 0.8, hz * 0.8, y, y + 0.02, { color: "#6ba055" }); for (let i = 0; i < 4; i++) b.blob((r() - 0.5) * hx * 1.3, y + 0.05, (r() - 0.5) * hz * 1.3, 0.04 + r() * 0.025, { color: "#4f8f4a" }); }
  else { b.box(hx * 0.3, hz * 0.3, y, y + 0.1, { color: "#9aa0a8" }, -hx * 0.3, -hz * 0.3); b.box(0.05, 0.04, y, y + 0.05, { color: "#c4c8cc" }, hx * 0.4, hz * 0.3); b.box(0.05, 0.04, y, y + 0.05, { color: "#c4c8cc" }, hx * 0.4, -hz * 0.1); }
}
function lobby(b, h) { b.box(h + 0.02, h + 0.02, 0, 0.05, { color: "#b8b2a8" }); }

const LOW = [
  function house(b, r, f, pick) { const y = f * FH * 0.85, wall = pick(STONE); b.box(0.3, 0.24, 0, y, { color: wall, style: 0, tint: 0.35 }); b.gable(0.3, 0.24, y, 0.2, { color: "#b05a3f", tint: 0.75, wall }); b.box(0.035, 0.035, y, y + 0.24, { color: "#a5583f" }, 0.16, -0.1); b.tree(-0.38, 0.36, 0.9, r); b.tree(0.38, 0.38, 0.8, r); },
  function row(b, r, f, pick) { for (let i = -1; i <= 1; i++) { const y = f * FH * 0.8 + r() * 0.12, dx = i * 0.25; b.box(0.12, 0.27, 0, y, { color: pick([...STONE, ...BRICK]), style: 0, tint: 0.45 }, dx); if (r() < 0.6) b.cone(rectP(0.13, 0.28, dx), y, y + 0.13, { color: "#7a4a3a", tint: 0.6 }); else b.box(0.125, 0.275, y, y + 0.03, { color: "#ddd", tint: 0.8 }, dx); } },
  function shop(b, r, f, pick) { const y = f * FH; b.box(0.36, 0.3, 0, FH, { color: "#d8d2c8", style: 2 }); b.box(0.36, 0.3, FH, Math.max(y, FH * 1.6), { color: pick([...BRICK, ...STONE]), style: 0, tint: 0.4 }); b.box(0.38, 0.04, FH * 0.9, FH * 1.02, { color: "#eee", tint: 1, glow: 0.8 }, 0, 0.33); b.box(0.04, 0.32, FH * 0.9, FH * 1.02, { color: "#eee", tint: 1, glow: 0.8 }, 0.39, 0); rooftop(b, r, 0.36, 0.3, Math.max(y, FH * 1.6)); },
];
const MID = [
  function apartments(b, r, f, pick) { const y = f * FH, c = pick([...BRICK, ...STONE]); lobby(b, 0.34); b.box(0.36, 0.28, 0.05, y, { color: c, style: 0, tint: 0.4 }); b.box(0.375, 0.295, y, y + 0.035, { color: "#eae4da", tint: 0.5 }); for (let k = 2; k < f; k += 1) b.box(0.07, 0.035, k * FH, k * FH + 0.03, { color: "#eee", tint: 0.8 }, k % 2 ? 0.17 : -0.17, 0.31); rooftop(b, r, 0.33, 0.25, y + 0.035); },
  function terraces(b, r, f, pick) { const c = pick(["#efe9df", "#e4e2dc", "#dfe4e6"]), n = 3; for (let i = 0; i < n; i++) { const h = 0.4 - i * 0.09, y0 = (f * FH * i) / n, y1 = (f * FH * (i + 1)) / n, d = -i * 0.04; b.box(h, h, y0, y1, { color: c, style: 1, tint: 0.35 }, d, d); if (i < n - 1) { b.box(h * 0.96, h * 0.96, y1, y1 + 0.018, { color: "#6ba055" }, d, d); for (let k = 0; k < 4; k++) b.blob(d + h * (0.15 + r() * 0.7), y1 + 0.05, d + h * 0.86, 0.045, { color: "#4f8f4a" }); } } rooftop(b, r, 0.2, 0.2, f * FH); },
  function offset(b, r, f, pick) { const y = f * FH, c = pick(GLASS), low = Math.max(2, Math.round(f * 0.5)) * FH; b.box(0.37, 0.19, 0, y, { color: c, style: 2, tint: 0.45 }, 0, -0.17); b.box(0.37, 0.18, 0, low, { color: pick(STONE), style: 1, tint: 0.3 }, 0, 0.2); b.box(0.35, 0.16, low, low + 0.02, { color: "#6ba055" }, 0, 0.2); b.blob(0.2, low + 0.06, 0.2, 0.05, { color: "#4f8f4a" }); b.blob(-0.1, low + 0.06, 0.24, 0.045, { color: "#6aa84f" }); b.rim(rectP(0.37, 0.19, 0, -0.17), y); },
];
const TALL = [
  function glass(b, r, f, pick) { const y = f * FH, P = cham(0.34, 0.1); lobby(b, 0.37); b.prism(P, P, 0.05, y, { color: pick(GLASS), style: 2, tint: 0.5 }); b.rim(P, y); b.box(0.13, 0.13, y, y + 0.12, { color: "#7b838f" }); },
  function deco(b, r, f, pick) { const c = pick(STONE), cuts = [[0.39, 0, 0.45], [0.3, 0.45, 0.76], [0.2, 0.76, 1]]; for (const [h, a, z] of cuts) { const y1 = Math.round(f * z) * FH, y0 = Math.round(f * a) * FH; if (y1 > y0) { b.box(h, h, y0, y1, { color: c, style: 3, tint: 0.4 }); b.rim(rectP(h, h), y1, 0.014); } } b.cone(rectP(0.15, 0.15), f * FH, f * FH + 0.3, { color: "#b98d4f", tint: 0.7 }); },
  function round(b, r, f, pick) { const y = f * FH, P = ngon(20, 0.34); lobby(b, 0.33); b.prism(P, P, 0.05, y, { color: pick(["#e4e2dc", ...GLASS]), style: 1, tint: 0.45 }); b.rim(P, y); const Q = ngon(20, 0.2); b.prism(Q, Q, y, y + 0.1, { color: "#aeb4bc", tint: 0.4 }); },
  function twist(b, r, f, pick) { const P = cham(0.31, 0.05), c = pick(GLASS), turn = (r() < 0.5 ? 1 : -1) * 1.1; for (let i = 0; i < f; i++) b.prism(scaleP(P, 1, (turn * i) / f), scaleP(P, 1, (turn * (i + 1)) / f), i * FH, (i + 1) * FH, { color: c, style: 2, tint: 0.5 }); b.rim(scaleP(P, 1, turn), f * FH); },
  function slab(b, r, f, pick) { const y = f * FH; lobby(b, 0.35); b.box(0.37, 0.23, 0.05, y, { color: pick([...STONE, ...GLASS]), style: r() < 0.5 ? 3 : 1, tint: 0.45 }); b.box(0.014, 0.03, 0.2, y + 0.16, { color: "#eee", tint: 1, glow: 1 }, 0.384, 0.2); rooftop(b, r, 0.33, 0.2, y); },
  function taper(b, r, f, pick) { const y = f * FH, P = rectP(0.38, 0.38), Q = scaleP(P, 0.55); b.prism(P, Q, 0, y, { color: pick(GLASS), style: 2, tint: 0.5 }); b.rim(Q, y); b.box(0.01, 0.01, y, y + 0.3, { color: "#ccc" }); b.blob(0, y + 0.32, 0, 0.022, { color: "#fff", glow: 1.2, accent: "#ff5a4a" }); },
];
const MARKS = [
  function spire(b, r, f) { const H = (f + 7) * FH, c = "#e9dfcd"; [[0.45, 0, 0.3], [0.34, 0.3, 0.58], [0.24, 0.58, 0.8], [0.15, 0.8, 0.93]].forEach(([h, a, z]) => { b.prism(cham(h, h * 0.2), cham(h, h * 0.2), a * H, z * H, { color: c, style: 3, tint: 0.15 }); b.rim(cham(h, h * 0.2), z * H, 0.02); }); b.cone(cham(0.13, 0.03), 0.93 * H, 1.32 * H, { color: "#e2b45c", glow: 0.5, accent: "#ffc56b" }); return 1.3 * H; },
  function helix(b, r, f) { const n = f + 9, P = ngon(6, 0.4); for (let i = 0; i < n; i++) { const s = (t) => 1 - 0.62 * t * t, t0 = i / n, t1 = (i + 1) / n; const lo = scaleP(P, s(t0), t0 * 2.4), hi = scaleP(P, s(t1), t1 * 2.4); b.prism(lo, hi, i * FH, (i + 1) * FH, { color: "#7f93ab", style: 2, tint: 0.4 }); if (i % 4 === 3) b.rim(hi, (i + 1) * FH, 0.014); } return n * FH; },
  function ring(b, r, f) { const H = (f + 5) * FH; for (const s of [-1, 1]) { b.box(0.13, 0.27, 0, H, { color: "#6b7c92", style: 2, tint: 0.45 }, s * 0.26, 0); b.rim(rectP(0.13, 0.27, s * 0.26, 0), H); } b.box(0.14, 0.18, H * 0.62, H * 0.62 + 0.16, { color: "#eee", glow: 0.8, tint: 0.8 }); b.box(0.4, 0.28, H, H + 0.07, { color: "#dfe4ea", tint: 0.4 }); return H; },
];

/* shapes for particular cities */
const DARK = ["#2a2f3d", "#343847", "#23293a", "#3b3547"];
const beacon = (b, x, y, z) => b.blob(x, y, z, 0.022, { color: "#fff", glow: 1.4, accent: "#ff4a3a" });
function flats(b, r, f, pick) { const y = f * FH, c = pick(["#d8c7b4", "#c9b0a4", "#b8c4bd", "#d4cfc2", "#c8a99a"]); b.box(0.42, 0.42, 0, 2.5 * FH, { color: "#9a958c", style: 1, tint: 0.4 }); b.box(0.39, 0.15, 2.5 * FH, y, { color: c, style: 0, cell: 0.1, tint: 0.35 }); b.box(0.15, 0.39, 2.5 * FH, y, { color: c, style: 0, cell: 0.1, tint: 0.35 }); b.box(0.2, 0.2, y, y + 0.12, { color: "#a39e95", tint: 0.4 }); if (f > 26) beacon(b, 0, y + 0.16, 0); }
function crown(b, r, f, pick) { const y = f * FH, P = cham(0.33, 0.08), a = 0.86 * y, Q = scaleP(P, 0.72); lobby(b, 0.37); b.prism(P, P, 0.05, a, { color: pick(GLASS), style: 2, tint: 0.45 }); b.rim(P, a); b.prism(Q, Q, a, y, { color: "#dfe6f0", style: 3, tint: 0.8, glow: 0.5 }); b.rim(Q, y, 0.03); b.box(0.012, 0.012, y, y + 0.5, { color: "#ccc" }); beacon(b, 0, y + 0.52, 0); }
function facet(b, r, f, pick) { const y = (f + 6) * FH, P = rectP(0.36, 0.36), n = 4, c = pick(GLASS); for (let i = 0; i < n; i++) { const q = 1 - i * 0.2; b.prism(cham(0.36 * q, 0.06 * q), cham(0.36 * q * 0.86, 0.12 * q), (y * i) / n, (y * (i + 1)) / n, { color: c, style: 2, tint: 0.4 }); b.rim(cham(0.36 * q * 0.86, 0.12 * q), (y * (i + 1)) / n, 0.018); } for (const d of [-0.05, 0.05]) b.box(0.008, 0.008, y, y + 0.55, { color: "#eee", glow: 0.6 }, d, 0); return y + 0.5; }
function brick(b, r, f, pick) { const y = f * FH, c = pick(BRICK), a = Math.round(f * 0.7) * FH; b.box(0.41, 0.38, 0, a, { color: c, style: 0, cell: 0.11, tint: 0.2 }); b.box(0.425, 0.395, a, a + 0.03, { color: "#d9cbb8" }); b.box(0.28, 0.27, a, y, { color: c, style: 0, cell: 0.11, tint: 0.2 }, -0.08, -0.08); rooftop(b, () => 0.1, 0.26, 0.24, y); }
function needle(b, r, f, pick) { const y = Math.round(f * 1.25) * FH; b.box(0.4, 0.4, 0, 3 * FH, { color: "#cfc8bb", style: 1, tint: 0.3 }); b.box(0.21, 0.21, 3 * FH, y, { color: "#e4e2dc", style: 0, cell: 0.1, tint: 0.2 }); b.rim(rectP(0.21, 0.21), y); if (f > 26) beacon(b, 0.1, y + 0.05, 0.1); }
function empire(b, r, f) { const H = (f + 9) * FH; [[0.46, 0, 0.16], [0.38, 0.16, 0.3], [0.29, 0.3, 0.8], [0.22, 0.8, 0.88], [0.14, 0.88, 0.95]].forEach(([h, a, z]) => { b.box(h, h * 0.86, a * H, z * H, { color: "#dccfb6", style: 3, cell: 0.1, tint: 0.05, glow: z > 0.8 ? 0.35 : 0, accent: "#ffd08a" }); }); b.prism(ngon(10, 0.1), ngon(10, 0.05), 0.95 * H, 1.05 * H, { color: "#eee", glow: 1, accent: "#fff0c8" }); b.cone(ngon(6, 0.025), 1.05 * H, 1.25 * H, { color: "#ddd", glow: 0.6, accent: "#fff0c8" }); return 1.2 * H; }
function chrys(b, r, f) { const H = (f + 8) * FH; b.box(0.42, 0.42, 0, 0.25 * H, { color: "#d9d4c8", style: 0, cell: 0.1 }); b.box(0.27, 0.27, 0.25 * H, 0.78 * H, { color: "#e4e0d6", style: 3, cell: 0.1 }); for (let i = 0; i < 6; i++) { const q = 0.27 * (1 - i / 6.5), Q = 0.27 * (1 - (i + 0.8) / 6.5); b.prism(cham(q, q * 0.4), cham(Q, Q * 0.4), (0.78 + i * 0.04) * H, (0.818 + i * 0.04) * H, { color: "#c8d0da", glow: i % 2 ? 0.55 : 0.1, accent: "#dfeaff" }); } b.cone(ngon(6, 0.04), 1.01 * H, 1.3 * H, { color: "#dfe6ee", glow: 0.4, accent: "#e8f1ff" }); return 1.2 * H; }
function mega(b, r, f, pick) { const y = f * FH, c = pick(DARK), c2 = pick(DARK); b.box(0.44, 0.44, 0, 0.22 * y, { color: c2, style: 1, tint: 0.2 }); b.rim(rectP(0.44, 0.44), 0.22 * y); b.box(0.32, 0.4, 0.22 * y, 0.7 * y, { color: c, style: 2, tint: 0.25 }, -0.06, 0); b.box(0.38, 0.24, 0.7 * y, y, { color: c2, style: 1, tint: 0.25 }, 0.02, -0.1); b.rim(rectP(0.38, 0.24, 0.02, -0.1), y); for (const x of [-0.386, 0.27]) b.box(0.01, 0.01, 0.22 * y, 0.7 * y, { color: "#eee", glow: 1.2 }, x, 0.405); b.box(0.01, 0.01, y, y + 0.35, { color: "#555" }, 0.2, -0.2); beacon(b, 0.2, y + 0.37, -0.2); }
function stack(b, r, f, pick) { const n = Math.max(2, Math.round(f / 7)), y = f * FH; for (let i = 0; i < n; i++) { const dx = (r() - 0.5) * 0.14, dz = (r() - 0.5) * 0.14, h = 0.27 + r() * 0.1; b.box(h, h, (y * i) / n, (y * (i + 1)) / n - 0.05, { color: pick(DARK), style: r() < 0.5 ? 1 : 0, cell: 0.11, tint: 0.3 }, dx, dz); b.box(h * 0.9, h * 0.9, (y * (i + 1)) / n - 0.05, (y * (i + 1)) / n, { color: "#eee", glow: 0.75, tint: 1 }, dx, dz); } }
function pyramid(b, r, f, pick) { const y = f * FH * 0.8; for (let i = 0; i < 5; i++) { const q = 0.46 * (1 - i * 0.15), Q = q * 0.9; b.prism(rectP(q, q), rectP(Q, Q), (y * i) / 5, (y * (i + 1)) / 5, { color: DARK[0], style: 1, tint: 0.2 }); b.rim(rectP(Q, Q), (y * (i + 1)) / 5, 0.016); } beacon(b, 0, y + 0.05, 0); return y; }
function halo(b, r, f) { const H = (f + 8) * FH, P = ngon(16, 0.3); b.prism(P, scaleP(P, 0.6), 0, H, { color: DARK[2], style: 2, tint: 0.3 }); for (const t of [0.45, 0.68, 0.88]) { const Q = ngon(24, 0.47 - t * 0.12); b.prism(Q, Q, t * H, t * H + 0.05, { color: "#eee", glow: 1.3, accent: t > 0.6 ? "#ff3fa4" : "#35e0ff" }); } return H; }
/** Neon lettering down a corner, and moving screens on the larger towers. */
function signs(b, r, f, T) {
  if (f < 3) return; const y = f * FH, col = () => T.neon[Math.floor(r() * T.neon.length)];
  if (r() < T.signs) { const h = Math.min(y * 0.55, 0.5 + r() * 1.1), y0 = 0.25 + r() * Math.max(0, Math.min(y, 2.6) - h - 0.25), side = r() < 0.5, o = { color: "#14161f", style: 4, cell: 0.075, accent: r() < 0.4 ? undefined : col() }; side ? b.box(0.02, 0.075, y0, y0 + h, o, 0.45, 0.3) : b.box(0.075, 0.02, y0, y0 + h, o, 0.3, 0.45); }
  if (f > 9 && r() < T.screens) { const h = Math.min(1.5, y * 0.3), y0 = y * (0.3 + r() * 0.25), o = { color: "#10121a", style: 5, cell: 0.08, accent: col() }; r() < 0.5 ? b.box(0.015, 0.22, y0, y0 + h, o, 0.43, 0) : b.box(0.22, 0.015, y0, y0 + h, o, 0, 0.43); }
}
/* Chongqing */
function eave(b, hx, hz, y, h, dz, last) { b.box(hx, hz, y, y + h * 0.72, { color: "#b5532f", style: 0, cell: 0.075, tint: 0.1, glow: 0.12, accent: "#ff9a3c" }, 0, dz); b.box(hx + 0.07, hz + 0.07, y + h * 0.7, y + h * 0.74, { color: "#fff", glow: 1.25, accent: "#ffb040" }, 0, dz); b.prism(rectP(hx + 0.1, hz + 0.1, 0, dz), rectP(hx * (last ? 0.35 : 0.9), hz * (last ? 0.2 : 0.8), 0, dz), y + h * 0.74, y + h * (last ? 1.35 : 1), { color: "#43392f" }); for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b.beam([sx * (hx + 0.08), y + h * 0.76, dz + sz * (hz + 0.08)], [sx * (hx + 0.15), y + h * 0.95, dz + sz * (hz + 0.15)], 0.022, { color: "#fff", glow: 1, accent: "#ffb040" }); }
function stilt(b, r, f) { const n = Math.min(5, Math.max(2, f)); for (let i = 0; i < n; i++) eave(b, 0.34 - i * 0.03, 0.3 - i * 0.025, i * 0.3, 0.3, 0, i === n - 1); }
function lined(b, r, f, pick) { const y = f * FH, w = 0.24 + r() * 0.12, d = 0.24 + r() * 0.1, c = pick(["#b9a48e", "#a89c94", "#c4b49b", "#8f8a8c"]), a = pick(["#ffb23d", "#ff5a36", "#ffd98a", "#ff8a2e"]); b.box(w, d, 0, y, { color: c, style: 0, cell: 0.1, tint: 0.2 }); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b.box(0.012, 0.012, y * 0.15, y + 0.1, { color: "#eee", glow: 1.1, accent: a }, x * (w + 0.005), z * (d + 0.005)); b.rim(rectP(w, d), y, 0.018); if (r() < 0.4) { b.box(w * 0.6, d * 0.6, y, y + 0.22, { color: "#8a4a33" }); b.cone(rectP(w * 0.75, d * 0.75), y + 0.22, y + 0.5, { color: "#5a4334" }); } }
function facade(b, r, f, pick) { const y = f * FH; b.box(0.36, 0.27, 0, y, { color: "#4b4850", style: 1, tint: 0.2 }); const o = { color: "#17131a", style: 5, cell: 0.08, accent: pick(["#ff3b2f", "#ffae2e", "#ff5f7a", "#ffd257"]) }; b.box(0.3, 0.012, y * 0.12, y * 0.93, o, 0, 0.28); b.box(0.012, 0.21, y * 0.12, y * 0.93, o, 0.37, 0); }
function sail(b, r, f) { const H = (f + 6) * FH; for (const [x, z, q] of [[-0.3, -0.24, 0.8], [0.3, -0.24, 0.8], [-0.3, 0.26, 0.92], [0.3, 0.26, 1]]) { const P = rectP(0.17, 0.17, x, z), Q = rectP(0.1, 0.12, x * 0.9, z * 1.05); b.prism(P, Q, 0, H * q, { color: "#8fa0b0", style: 2, tint: 0.2 }); b.rim(Q, H * q, 0.02); } b.box(0.52, 0.12, H * 0.62, H * 0.62 + 0.16, { color: "#fff", glow: 0.9, accent: "#ffc65e" }, 0, 0.26); b.box(0.5, 0.45, 0, 0.35, { color: "#a89c8c", style: 1 }); return H; }
function hall(b, r) { b.box(0.46, 0.42, 0, 0.3, { color: "#d9cbb0" }); for (let i = 0; i < 3; i++) eave(b, 0.38 - i * 0.08, 0.34 - i * 0.07, 0.3 + i * 0.42, 0.42, 0, i === 2); return 1.9; }
/* Neon */
function hive(b, r, f, pick) { const n = Math.max(2, Math.round(f / 4)), y = f * FH; for (let i = 0; i < n; i++) { const q = 0.42 - 0.17 * (i / n) + (i % 2) * 0.03, P = ngon(6, q, i * 0.26); b.prism(P, P, (y * i) / n, (y * (i + 0.86)) / n, { color: pick(DARK), style: 1, tint: 0.2 }); b.prism(ngon(6, q * 0.86, i * 0.26), ngon(6, q * 0.86, i * 0.26), (y * (i + 0.86)) / n, (y * (i + 1)) / n, { color: "#fff", glow: 1.1 }); } }
function pod(b, r, f, pick) { const y = Math.max(0.8, f * FH), P = ngon(12, 0.13); b.prism(P, P, 0, y, { color: "#3b4258", style: 3 }); const n = Math.max(1, Math.floor(y / 0.8)); for (let i = 0; i < n; i++) { const h = y - i * 0.62, A = ngon(12, 0.2), B = ngon(12, 0.42 - i * 0.02); if (h < 0.4) break; b.prism(A, B, h - 0.3, h - 0.16, { color: "#2f3548" }); b.prism(B, B, h - 0.16, h - 0.06, { color: "#475069", style: 2, tint: 0.4 }); b.prism(B, A, h - 0.06, h, { color: "#2f3548" }); b.rim(B, h - 0.06, 0.012); } }
/* extras shared by the ground plans */
const lights = (b, A, B, n, a, sag) => { let p = null; for (let i = 0; i <= n; i++) { const t = i / n, q = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t]; if (p) b.beam(p, q, 0.02, { color: "#eee", glow: 0.9, accent: a }); p = q; } };
function deckOf(b, A, B, y, c, glow) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]); b.at(A[0], A[1], 0.02, 0, glow, 0, -Math.atan2(B[1] - A[1], B[0] - A[0])); b.ribbon([[0, y, 0], [L, y, 0]], 0.42, { color: "#4c4a4c" }, 0.09); for (const s of [-1, 1]) b.beam([0, y + 0.02, s * 0.21], [L, y + 0.02, s * 0.21], 0.025, { color: "#fff", glow: 1.1, accent: glow }); return L; }
const KIT = { ngon, rectP, rng, eave,
  bridge(b, A, B, y, c, glow, H) { const L = deckOf(b, A, B, y, c, glow), T = [L * 0.24, L * 0.76]; for (const x of T) { for (const s of [-1, 1]) b.box(0.13, 0.06, WATER - 0.2, H, { color: c }, x, s * 0.24); b.box(0.13, 0.28, H * 0.62, H * 0.7, { color: c }, x); b.box(0.15, 0.32, H, H + 0.1, { color: c }, x); } for (const s of [-1, 1]) { const z = s * 0.24; lights(b, [0, y, z], [T[0], H, z], 8, glow, 0.15); lights(b, [T[0], H, z], [T[1], H, z], 18, glow, H - y - 0.12); lights(b, [T[1], H, z], [L, y, z], 8, glow, 0.15); for (let i = 1; i < 18; i++) { const t = i / 18, x = T[0] + (T[1] - T[0]) * t; b.beam([x, y, z], [x, H - (H - y - 0.12) * 4 * t * (1 - t), z], 0.01, { color: "#b9b0a0" }); } } },
  cableBridge(b, A, B, y, glow) { const L = deckOf(b, A, B, y, "#ccc", glow), H = y + L * 0.42 + 0.5, x = L * 0.5; for (const s of [-1, 1]) b.beam([x, WATER - 0.2, s * 0.3], [x, H, s * 0.05], 0.1, { color: "#d8cdbd", glow: 0.22 }); for (let i = 1; i <= 7; i++) for (const d of [-1, 1]) for (const s of [-1, 1]) b.beam([x + (d * i * L) / 15, y, s * 0.2], [x, H - 0.06 * (8 - i), 0], 0.012, { color: "#eee", glow: 0.7, accent: glow }); },
  archBridge(b, A, B, y, glow) { const L = deckOf(b, A, B, y, "#ccc", glow), H = L * 0.3; for (const s of [-1, 1]) { let p = null; for (let i = 0; i <= 16; i++) { const t = i / 16, q = [L * (0.1 + 0.8 * t), y - 0.25 + (H + 0.25) * 4 * t * (1 - t), s * 0.24]; if (p) b.beam(p, q, 0.06, { color: "#c8392b", glow: 0.75, accent: glow }); if (q[1] > y) b.beam([q[0], y, q[2]], q, 0.014, { color: "#d8715e" }); p = q; } } },
  wheel(b, x, y, z, R) { for (const s of [-0.05, 0.05]) for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.2832, c = ((i + 1) / 28) * 6.2832; b.beam([x + Math.cos(a) * R, y + Math.sin(a) * R, z + s], [x + Math.cos(c) * R, y + Math.sin(c) * R, z + s], 0.03, { color: "#fff", glow: 1.4 }); if (i % 2 && s > 0) { b.beam([x, y, z], [x + Math.cos(a) * R, y + Math.sin(a) * R, z], 0.01, { color: "#ddd", glow: 0.4 }); b.blob(x + Math.cos(a) * R * 1.06, y + Math.sin(a) * R * 1.06, z, 0.045, { color: "#fff", glow: 0.6 }); } } for (const s of [-1, 1]) b.beam([x + s * 0.45, 0, z], [x, y, z], 0.05, { color: "#dfe6ea" }); },
};
/* Each city is a set of neighbourhoods, so one part never looks like the next. `k` scales height there. */
export const THEMES = {
  newyork: { name: "New York", low: [LOW[1], LOW[2], brick], signs: 0, screens: 0, marks: [empire, chrys], neon: ["#ff5a4a", "#ffd9a0", "#5ab4ff", "#ffffff"], cars: ["#f2b72c", "#f2b72c", "#f2b72c", "#e8e8e8", "#20242c"], roofs: 0.5,
    areas: [{ k: 1.35, mid: [TALL[1], MID[2]], tall: [TALL[1], TALL[0], crown, TALL[1], TALL[4]] }, { k: 0.5, mid: [brick, brick, LOW[1]], tall: [brick, brick, MID[0]] }, { k: 1.1, mid: [brick, TALL[1]], tall: [needle, TALL[0], TALL[5], needle, brick] }, { k: 0.85, mid: [MID[0], brick], tall: [brick, TALL[1], TALL[4]], signs: 0.7, screens: 0.95 }],
    night: { top: "#03060f", bg: "#1d2a4a", water: "#070e1c", water2: "#24406a", haze: "#c27a35", hazeK: 0.07, lit: 0.46, sky: "#38507e", tint: 0.15 }, warm: 1, fog: 7, stars: 1, lamp: "#ffb469" },
  hongkong: { name: "Hong Kong", low: [LOW[2], LOW[1], flats], signs: 0.35, screens: 0.06, marks: [facet, MARKS[2], crown], neon: ["#ff3f7f", "#38e1c6", "#5aff9a", "#ffb02e", "#4fc3ff"], cars: ["#d8322a", "#d8322a", "#e8e8e8", "#2f8f5b"], roofs: 0,
    areas: [{ k: 1.3, mid: [TALL[0], TALL[2]], tall: [crown, TALL[0], TALL[2], facet, TALL[5]] }, { k: 0.95, mid: [flats, flats], tall: [flats, flats, pencil, pencil] }, { k: 0.5, mid: [LOW[2], MID[0], flats], tall: [flats, MID[0], pencil], signs: 0.95, screens: 0.3 }, { k: 1.05, mid: [pencil], tall: [pencil, pencil, TALL[4]] }],
    night: { top: "#03141c", bg: "#0f3d44", water: "#052029", water2: "#1a7a78", haze: "#1fa08e", hazeK: 0.05, lit: 0.66, neon: 1.6, sky: "#3a7486", sun: "#9fe6ff", tint: 0.35 }, warm: 0.35, yaw: 0.22, fog: 4.6, stars: 0.3, lamp: "#ffe0a8" },
  chongqing: { name: "Chongqing", low: [stilt, LOW[2], stilt], signs: 0.35, screens: 0.1, marks: [sail, hall, sail], neon: ["#ff4b2e", "#ffb02e", "#ff7a2e", "#ffd76a"], cars: ["#f2c02c", "#f2c02c", "#e8e8e8", "#b33a2c"], roofs: 0,
    areas: [{ k: 1.2, mid: [facade, lined], tall: [facade, lined, TALL[5], facade, crown] }, { k: 0.95, mid: [lined, lined], tall: [lined, flats, lined] }, { k: 0.28, mid: [stilt], tall: [stilt, stilt, lined] }, { k: 1.1, mid: [lined, TALL[2]], tall: [TALL[2], lined, facade, TALL[3]] }],
    night: { top: "#050914", bg: "#33303f", water: "#070c14", water2: "#3c3a44", haze: "#ff7a2c", hazeK: 0.075, lit: 0.42, neon: 1.45, sky: "#4a5a80", ground: "#2a1c18", sun: "#a9b8e0", sunI: 1.5, hemi: 1.1, tint: 0.1, bloom: 0.36, pool: 0.4 }, warm: 1, mono: 1, yaw: 0.3, fog: 2.6, stars: 0, lamp: "#ff9a3c" },
  neon: { name: "Neon future", low: [stack, pod], signs: 0.7, screens: 0.4, marks: [halo, pyramid], neon: ["#ff2f92", "#22e0ff", "#a45bff", "#ffd02e", "#38ffa1"], cars: ["#20242c", "#3a3f55", "#c9d0e0"], roofs: 0,
    areas: [{ k: 1.35, mid: [mega, hive], tall: [mega, hive, TALL[5], mega, TALL[0]] }, { k: 0.7, mid: [stack, pod], tall: [stack, stack, hive] }, { k: 1.05, mid: [pod, hive], tall: [TALL[3], hive, mega, pod, TALL[0]] }, { k: 0.4, mid: [pyramid], tall: [pyramid, stack] }],
    night: { top: "#06020f", bg: "#5a1a66", water: "#0a0418", water2: "#6a1f8a", haze: "#d0308f", hazeK: 0.15, lit: 0.3, win: 1, neon: 1.6, bloom: 0.42, sky: "#5a3c96" }, cool: 0.9, warm: 0, fog: 4, stars: 0.5, lamp: "#22e0ff" },
};
function pencil(b, r, f, pick) { const y = f * 1.15 * FH, w = 0.2 + r() * 0.1, c = pick(["#e3cfc0", "#c7d8d2", "#e6dcb9", "#cfc4d8", "#d8b3a4", "#b9ccd8"]); b.box(0.4, 0.36, 0, 2 * FH, { color: "#8f8a84", style: 1 }); b.box(w, 0.3, 2 * FH, y, { color: c, style: 0, cell: 0.085, tint: 0.2 }); b.box(w * 0.4, 0.33, 2 * FH, y - 0.1, { color: c, style: 1, tint: 0.2 }); b.box(w * 0.5, 0.15, y, y + 0.14, { color: "#9a958f" }); }

export const EXTRA = more({ FH, rectP, ngon, cham, scaleP, LOW, MID, TALL, MARKS, crown, needle, facet, beacon, pencil }); Object.assign(THEMES, EXTRA.THEMES); Object.assign(KIT, EXTRA.KIT);

/**
 * A generator, so a big city can be built a little at a time without freezing the page.
 * `city` is { standing, lost }. Each building keeps the lot its `order` gives it, whatever else falls.
 * Buildings from `risingFrom` on rise out of the ground; the rest are simply there.
 * `site` is a building still under construction: { floors, subject }.
 */
export function* buildCity(city, key, { risingFrom = 0, site = null } = {}) {
  const smoke = [], setPalette = () => { leaf = THEMES[key].leaf ?? GREEN; pine = THEMES[key].pine ?? PINES; vents = smoke; }; setPalette();
  const T = THEMES[key], n = [...city.standing, ...city.lost].reduce((m, b) => Math.max(m, b.order + 1), 0) + (site ? 1 : 0), P = PLANS[key](n), hits = [], rising = Math.max(1, n - risingFrom), few = risingFrom > 0 && rising <= 12, beams = [], pools = [], chunks = new Map(), size = Math.max(5, P.R / 2.5);
  const chunk = (x, z) => { const k = `${Math.floor(x / size)},${Math.floor(z / size)}`; if (!chunks.has(k)) chunks.set(k, new Builder()); return chunks.get(k); };
  let tall = 0;
  const area = (x, z) => T.areas[Math.min(T.areas.length - 1, Math.floor(noise(x * 0.24 + 31, z * 0.24 + 17) * 1.5 * T.areas.length - 0.25 * T.areas.length) * 1)] ?? T.areas[0];
  yield; setPalette();
  let done = 0, crane = null;
  const lot = (b, s, y) => {
    if (P.rows) { let lo = y; for (const [dx, dz] of [[0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]]) lo = Math.min(lo, P.height(s.x + dx, s.z + dz)); b.box(0.45, 0.45, lo - y - 0.15, 0.012, { color: P.podium ?? "#7b6a58" }); }
    else if (!P.bare) b.box(0.47, 0.47, -0.02, 0.008, { color: P.plot ?? "#a8a49c" });
  };
  /** Draws one building and returns how high it reaches. */
  const raise = (it, b, order, light = true) => {
    const s = P.slots[it.order], h = hash(it.id), r = rng(h), pick = (l) => l[Math.floor(r() * l.length)], y = s.y ?? P.height(s.x, s.z), acc = it.source === "streak" ? (key === "chongqing" ? "#ffb545" : "#6ea8ff") : it.source === "starter" ? "#e8a05c" : colorForSubject(it.subject ?? "");
    const A = s.zone !== undefined ? T.areas[s.zone] : r() < 0.16 ? pick(T.areas) : area(s.x, s.z), start = it.source === "starter", squeeze = start ? 1 : 0.86 + r() * 0.2; let turn = s.rot ?? 0;
    b.at(s.x, s.z, 0, (h % 997) / 7, acc, y, (turn += P.flat && !P.curved && r() < 0.5 ? Math.PI / 2 : 0), squeeze);
    lot(b, s, y);
    b.at(s.x, s.z, order, (h % 997) / 7, acc, y, turn, squeeze);
    let f = start ? it.floors : drawn(it.floors, n - it.order, h, n); if (!start && it.source !== "streak") f = Math.max(1, Math.round(f * (1 + (A.k - 1) * Math.min(1, n / 90))));
    // Old towns stay low however long they grow, and nothing may poke through a glass dome.
    const max = A.max ?? T.max, roof = s.roof ?? 99; if (!start && max) f = 1 + Math.round((max - 1) * (1 - Math.exp(-(f - 1) / (max * 0.9)))); f = Math.max(1, Math.min(f, Math.floor(roof / FH)));
    let top = f * FH; if (it.source === "streak" && roof > 2.35) { top = pick(A.marks ?? T.marks)(b, r, Math.max(f, 14), pick) ?? Math.max(f, 14) * FH; beams.push([s.x, y + top, s.z]); }
    else { const set = start ? T.start ?? [key === "chongqing" ? stilt : key === "neon" ? pod : LOW[0]] : f <= (T.max ? T.max * 0.4 : 3) ? A.low ?? T.low : f <= (T.max ? T.max * 0.7 : 9) ? A.mid : A.tall; pick(set)(b, r, start ? 2 : f, pick); if (!start) signs(b, r, f, { neon: T.neon, signs: A.signs ?? T.signs, screens: A.screens ?? T.screens }); }
    tall = Math.max(tall, y + top);
    if (light) pools.push([s.x, y + 0.014, s.z, P.pool ?? 0.95, b.acc.clone().multiplyScalar(0.45)]);
    return { x: s.x, y, z: s.z, top };
  };
  for (const it of city.standing) {
    const s = P.slots[it.order], k = it.order - risingFrom, order = k < 0 ? 0 : Math.max(0.001, few ? k * 0.03 : k / rising);
    const at = raise(it, chunk(s.x, s.z), order); hits.push({ id: it.id, ...at });
    if (++done % 12 === 0) { yield; setPalette(); }
  }
  // Fallen buildings leave their lot behind, so there is something to win back.
  for (const it of city.lost) { const s = P.slots[it.order], b = chunk(s.x, s.z), y = s.y ?? P.height(s.x, s.z); b.at(s.x, s.z, 0, 0, "#fff", y, s.rot ?? 0); lot(b, s, y); }
  let work = null;
  if (site) {
    work = new Builder(); const at = raise({ id: site.id ?? "site", source: "focus", subject: site.subject, floors: site.floors, order: n - 1 }, work, 0.001, false);
    const b = chunk(at.x, at.z), H = at.top + 0.55, Y = { color: "#f0b429", accent: "#ffb545", glow: 0.25 }; b.at(at.x, at.z, 0, 0, "#ffb545", at.y);
    for (const [dx, dz] of [[0, 0], [0.05, 0], [0, 0.05], [0.05, 0.05]]) b.beam([-0.5 + dx, 0, -0.5 + dz], [-0.5 + dx, H, -0.5 + dz], 0.012, Y);
    for (let y = 0; y + 0.16 < H; y += 0.16) { b.beam([-0.5, y, -0.45], [-0.45, y + 0.16, -0.45], 0.008, Y); b.beam([-0.45, y, -0.5], [-0.45, y + 0.16, -0.45], 0.008, Y); }
    b.box(0.045, 0.045, H, H + 0.09, { color: "#e8e4da" }, -0.475, -0.475); b.beam([-0.85, H + 0.1, -0.85], [0.42, H + 0.1, 0.42], 0.03, Y); b.box(0.05, 0.05, H - 0.02, H + 0.08, { color: "#6b6f78" }, -0.82, -0.82);
    b.beam([0.2, H + 0.1, 0.2], [0.2, at.top + 0.12, 0.2], 0.006, { color: "#ddd" }); beacon(b, -0.475, H + 0.14, -0.475); crane = { x: at.x, y: at.y, z: at.z, top: H }; tall = Math.max(tall, at.y + H);
  }
  yield; setPalette();
  beams.sort((p, q) => q[1] - p[1]).splice(T.beams === false ? 0 : 3); tall = Math.max(tall, P.tall ?? 0);
  const g = new Builder(), up = new THREE.Vector3(0, 1, 0), isles = P.isles ?? [{ O: P.outline, y: P.rows ? undefined : 0 }]; g.at(0, 0, 0, 0, "#fff");
  if (P.fill) { const r = rng(77), lim = 60 + P.R * 26; for (let i = 0, c = 0; i < lim * 5 && c < lim; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * P.R * 1.15, x = Math.cos(a) * q, z = Math.sin(a) * q + P.cz; if (P.sd(x, z) > -0.3 || (P.keep && !P.keep(x, z)) || P.slots.some((s) => Math.abs(s.x - x) < 0.58 && Math.abs(s.z - z) < 0.58) || P.roads.some((w) => w.p.some((v) => Math.abs(v[0] - x) < 0.34 && Math.abs(v[2] - z) < 0.34))) continue; c++; g.oy = P.height(x, z) - 0.03; g.tree(x, z, 1 + r() * 0.8, r); } g.oy = 0; }
  // An island ends exactly on its outline: a wall down into the water with a stone edge on top.
  const lampAt = (x, y, z) => { g.box(0.008, 0.008, y, y + 0.16, { color: "#4b4f57" }, x, z); g.box(0.016, 0.016, y + 0.16, y + 0.185, { color: "#fff3d6", glow: 1.2, accent: T.lamp }, x, z); };
  for (const I of isles) {
    const O = I.O, L = O.length, rim = I.rim ?? P.rim, foot = I.foot ?? WATER - 0.4, Yat = I.y === undefined ? P.height : () => I.y, edge = P.coping === false ? 0 : 0.03, bands = I.bands ?? P.bands ?? [rim], walls = bands.map((color) => ({ color })), cap = { _c: I.cap ?? P.cap ? C(I.cap ?? P.cap) : C(rim).lerp(C("#fff"), P.bare ? 0.06 : 0.22) };
    let turnSum = 0; for (let i = 0; i < L; i++) { const a = O[i], c = O[(i + 1) % L]; turnSum += a[0] * c[1] - c[0] * a[1]; }
    const way = Math.sign(turnSum), normal = (i, a = O[(i + L - 1) % L], c = O[(i + 1) % L]) => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [((c[1] - a[1]) / l) * way, (-(c[0] - a[0]) / l) * way]; };
    const inner = O.map(([x, z], i) => { const [nx, nz] = normal(i); return [x - nx * 0.13, z - nz * 0.13]; }), topAt = O.map(([x, z]) => Yat(x, z));
    for (let i = 0; i < L; i++) { const j = (i + 1) % L, a = O[i], c = O[j], e = inner[i], f = inner[j], [nx, nz] = normal(i, a, c), nrm = new THREE.Vector3(nx, 0, nz), ya = topAt[i] + edge, yc = topAt[j] + edge, k = walls.length;
      walls.forEach((w, q) => { const at = (y, t) => foot + (y - foot) * t, t0 = q / k, t1 = (q + 1) / k; g.quad([a[0], at(ya, t0), a[1]], [c[0], at(yc, t0), c[1]], [c[0], at(yc, t1), c[1]], [a[0], at(ya, t1), a[1]], nrm, w); });
      if (edge) { g.quad([a[0], ya, a[1]], [c[0], yc, c[1]], [f[0], yc, f[1]], [e[0], ya, e[1]], up, cap); g.quad([e[0], ya - 0.1, e[1]], [f[0], yc - 0.1, f[1]], [f[0], yc, f[1]], [e[0], ya, e[1]], nrm.clone().negate(), cap); } }
    if (I.y !== undefined) { const top = { _c: C(I.ground ?? P.ground) }; for (const t of THREE.ShapeUtils.triangulateShape(O.map(([x, z]) => new THREE.Vector2(x, z)), [])) g.tri(t.map((i) => [O[i][0], I.y - 0.02, O[i][1]]), up, top); }
    const gap = I.lamps ?? P.lamps ?? (P.bare ? 0 : 1.25); if (gap) { let run = gap / 2; for (let i = 0; i < L; i++) { const a = inner[i], c = inner[(i + 1) % L], len = Math.hypot(c[0] - a[0], c[1] - a[1]); for (; run < len; run += gap) { const t = run / len, x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t; lampAt(x, Yat(x, z), z); } run -= len; } }
  }
  if (P.rows) {
    const gc = C(P.ground), wc = C(P.wild ?? "#fff"), paint = P.paint ? (x, z) => ({ _c: C(P.paint(x, z)) }) : (x, z) => ({ _c: gc.clone().lerp(wc, 0.15 + 0.7 * noise(x * 0.5 + 4, z * 0.5)) }), Y = ([x, z]) => [x, P.height(x, z) - 0.012, z];
    P.rows.forEach((row, k) => { for (let i = 0; i < row.length; i++) { const j = (i + 1) % row.length, a = Y(row[i]), c = Y(row[j]), o = paint(a[0], a[2]); if (!k) g.tri([a, c, Y([0, 0])], up, o); else g.quad(a, c, Y(P.rows[k - 1][j]), Y(P.rows[k - 1][i]), up, o); } });
  }
  yield; setPalette();
  const lamp = C(T.lamp);
  for (const rd of P.roads) { if (rd.fly) continue; const lift = rd.lift ?? (P.flat ? -0.004 : 0.012); g.at(0, 0, 0, 0, T.lamp); g.ribbon(rd.p.map(([x, y, z]) => [x, y + lift, z]), rd.w, { color: P.road ?? (P.bare ? "#1b1e28" : "#3b3e45") }); if (rd.glow) for (const s of [-1, 1]) g.ribbon(rd.p.map(([x, y, z], i, a) => { const c = a[Math.min(a.length - 1, i + 1)], e = a[Math.max(0, i - 1)], l = Math.hypot(c[0] - e[0], c[2] - e[2]); return [x - ((c[2] - e[2]) / l) * rd.w * 0.5 * s, y + 0.002, z + ((c[0] - e[0]) / l) * rd.w * 0.5 * s]; }), 0.022, { color: "#fff", glow: 0.9, accent: s > 0 ? "#22e0ff" : "#ff2f92" });
    let acc = 0; for (let i = 1; i < rd.p.length; i++) { const a = rd.p[i - 1], c = rd.p[i], L = Math.hypot(c[0] - a[0], c[2] - a[2]); for (; acc < L; acc += 1.9) { const t = acc / L, x = a[0] + (c[0] - a[0]) * t, y = a[1] + (c[1] - a[1]) * t, z = a[2] + (c[2] - a[2]) * t; pools.push([x, y + lift + 0.012, z, 0.62, lamp]); if (!P.bare) { const nx = -((c[2] - a[2]) / L) * rd.w * 0.5, nz = ((c[0] - a[0]) / L) * rd.w * 0.5; g.box(0.008, 0.008, y, y + 0.2, { color: "#4b4f57" }, x + nx, z + nz); g.box(0.018, 0.018, y + 0.2, y + 0.225, { color: "#fff3d6", glow: 1.1 }, x + nx, z + nz); } } acc -= L; } }
  P.parks.slice(0, 400).forEach((s) => { const r = rng(hash(`${s.x},${s.z}`)); g.at(s.x, s.z, 0, 0, "#fff"); g.box(0.47, 0.47, -0.02, 0.008, { color: "#78a75c" }); const c = 2 + Math.floor(r() * 4); for (let i = 0; i < c; i++) g.tree((r() - 0.5) * 0.8, (r() - 0.5) * 0.8, 0.9 + r() * 0.8, r); });
  P.extra(g, KIT); if (P.mist) { const r = rng(8); for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = 0.2 + r() * 0.6; pools.push([Math.cos(a) * q * P.R, 0.4 + r() * 1.7, Math.sin(a) * q * P.R * 0.75, 2.4 + r() * 2.6, C("#a8653c").multiplyScalar(0.13)]); } }
  yield;
  const E = P.ext, S = P.sea ? 2 : 200, data = new Uint8Array(S * S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) data[j * S + i] = Math.max(0, Math.min(255, ((P.sd(((i + 0.5) / S) * 2 * E - E, ((j + 0.5) / S) * 2 * E - E) + 1) / 5) * 255));
  const coast = new THREE.DataTexture(data, S, S, THREE.RedFormat); coast.magFilter = coast.minFilter = THREE.LinearFilter; coast.unpackAlignment = 1; coast.needsUpdate = true;
  const geometries = []; for (const b of [g, ...chunks.values()]) { geometries.push(b.geometry()); yield; }
  return { geometries, hits, few, crane, site: work?.geometry() ?? null, coast, ext: E, half: P.R * 0.8, R: P.R, cz: P.cz, tall, paths: P.roads.filter((q) => q.cars && T.cars), P, vents: P.smoke ? smoke : [], rail: P.rail, boats: P.boats, hologram: P.hologram, beams, pools, n };
}
