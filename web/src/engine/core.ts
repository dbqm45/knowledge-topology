/**
 * 3D knowledge bodies — the visual language of the Observatory.
 *
 * Every area is drawn as a body whose shape is a deterministic function of its metrics and document flags
 * (seeded by the area's stable key, so everybody sees the same body):
 *   coherent  → regular lattice sphere (cyan)
 *   deformed  → wobbling membrane with dents (stale/stub/isolated docs) and spikes (conflicts/duplicates)
 *   tangled   → the lattice dissolves into a tangle of threads (ember)
 * The colour moves continuously with the chaos index. Restricted areas (partial visibility) are neutral spheres.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

export const METRIC_KEYS = ["cohesion", "connectivity", "coverage", "consistency", "clarity", "freshness", "duplication", "traceability"] as const;
export type MetricKey = (typeof METRIC_KEYS)[number];

export interface BodyDoc { id: string; t: string; f: string[]; uri?: string | null }
export interface BodyArea {
  key: string;
  id: string;
  label: string;
  docs: BodyDoc[];
  health: number | null;
  chaos: number;
  m: Record<MetricKey, number>;
  pos: [number, number];
  issues: number;
  why: string[];
  restricted: boolean;
  /** document count used for sizing (restricted areas hide their documents) */
  size: number;
}
export interface SceneData { areas: BodyArea[]; edges: [string, string, number | null][] }

export const REDUCED = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* ---------------- deterministic helpers ---------------- */
export function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function noise3(x: number, y: number, z: number, s: number) {
  return (Math.sin(x * 1.9 + s) * Math.cos(y * 2.3 + s * 1.7) + Math.sin(y * 1.6 + z * 1.3 + s * 0.9) * Math.cos(z * 2.1 + s * 0.4) + Math.sin(z * 1.4 + x * 1.1 + s * 2.1)) / 3;
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function fib(n: number) {
  const out: THREE.Vector3[] = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), th = g * i;
    out.push(new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r));
  }
  return out;
}
const knnCache = new Map<string, { dirs: THREE.Vector3[]; edges: [number, number][] }>();
function knn(n: number, k: number) {
  const key = `${n}:${k}`;
  const hit = knnCache.get(key);
  if (hit) return hit;
  const p = fib(n), pairs = new Set<number>(), edges: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const d: [number, number][] = [];
    for (let j = 0; j < n; j++) if (j !== i) d.push([p[i].distanceToSquared(p[j]), j]);
    d.sort((a, b) => a[0] - b[0]);
    for (let q = 0; q < k; q++) {
      const j = d[q][1], a = Math.min(i, j), b = Math.max(i, j), id = a * 100000 + b;
      if (!pairs.has(id)) { pairs.add(id); edges.push([a, b]); }
    }
  }
  const res = { dirs: p, edges };
  knnCache.set(key, res);
  return res;
}

/* ---------------- palette: continuous in chaos ---------------- */
const C = {
  cyan: new THREE.Color("#3ee8f0"), teal: new THREE.Color("#2dd4bf"), blue: new THREE.Color("#4f7bff"), mag: new THREE.Color("#d14bff"),
  ember: new THREE.Color("#ff6a3d"), gold: new THREE.Color("#ffc46b"), rose: new THREE.Color("#ff4f7b"), red: new THREE.Color("#ff3b5c"),
  amber: new THREE.Color("#ffd166"), slate: new THREE.Color("#7b88a6"), white: new THREE.Color("#ffffff"),
};
export function paletteAt(chaos: number, u: number) {
  const reg = C.cyan.clone().lerp(C.teal, u), def = C.blue.clone().lerp(C.mag, u);
  const tan = C.ember.clone().lerp(u > 0.5 ? C.gold : C.rose, Math.abs(u - 0.5) * 2);
  return reg.lerp(def, smooth(0.17, 0.27, chaos)).lerp(tan, smooth(0.36, 0.46, chaos));
}
export type ShapeClass = "regular" | "deformed" | "tangled" | "restricted";
export const classOf = (a: Pick<BodyArea, "chaos" | "restricted">): ShapeClass =>
  a.restricted ? "restricted" : a.chaos < 0.2 ? "regular" : a.chaos < 0.4 ? "deformed" : "tangled";

let glowTex: THREE.Texture | null = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.85)");
  gr.addColorStop(0.55, "rgba(255,255,255,.18)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

export interface BodyUserData {
  area: BodyArea; R: number; anchors: number[];
  anchorPts: THREE.Points; strands: THREE.Group; pick: THREE.Mesh;
  materials: THREE.Material[]; baseOpacity: number[]; spin: number;
}
export type Body = THREE.Group & { userData: BodyUserData };

/* ---------------- body generator (one knowledge area) ---------------- */
export function buildBody(area: BodyArea, opts: { nodeScale?: number; radius?: number } = {}): Body {
  const GLOW = glowTexture();
  const m = area.m, docs = area.docs, ch = area.restricted ? 0 : area.chaos;
  const seed = hashStr(area.key), rand = rng(seed);
  const R = (opts.radius ?? 1) * (0.85 + 0.3 * Math.sqrt(Math.max(1, area.size)));
  const n = Math.min(620, 240 + area.size * 34);
  const { dirs, edges } = knn(n, 4);
  const restricted = area.restricted;
  // deformation from metrics (same intent as the backend Geometry Engine)
  const wobble = restricted ? 0.04 : 0.05 + 0.34 * Math.pow(1 - m.cohesion / 100, 1.1) + 0.35 * smooth(0.15, 0.4, ch);
  const dentAmp = restricted ? 0 : 0.14 + 0.36 * (1 - Math.min(m.coverage, m.freshness) / 100);
  const spikeAmp = restricted ? 0 : 0.42 * (1 - m.consistency / 100) + 0.2 * (1 - m.duplication / 100);
  const anchors = docs.map((_, i) => Math.floor(((i + 0.5) / docs.length) * n * 0.97 + rand() * n * 0.02) % n);
  const dents: THREE.Vector3[] = [], spikes: THREE.Vector3[] = [];
  docs.forEach((d, i) => {
    const dir = dirs[anchors[i]];
    if (d.f.some((x) => x === "stale" || x === "stub" || x === "isolated")) dents.push(dir);
    if (d.f.some((x) => x === "conflict" || x === "duplicate")) spikes.push(dir);
  });
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const d = dirs[i];
    let r = 1 + wobble * noise3(d.x * 1.7, d.y * 1.7, d.z * 1.7, seed % 97);
    for (const v of dents) { const a = d.angleTo(v); r -= dentAmp * Math.exp(-(a * a) / (2 * 0.28 * 0.28)); }
    for (const v of spikes) { const a = d.angleTo(v); r += spikeAmp * Math.exp(-(a * a) / (2 * 0.22 * 0.22)) * (0.55 + 0.45 * Math.abs(Math.sin(d.x * 23 + d.y * 17 + d.z * 29))); }
    r = Math.max(0.45, r) * R;
    pos[i * 3] = d.x * r; pos[i * 3 + 1] = d.y * r; pos[i * 3 + 2] = d.z * r;
    const c = restricted ? C.slate : paletteAt(ch, 0.5 + 0.5 * noise3(d.x * 1.2, d.y * 1.2, d.z * 1.2, seed % 31));
    col.set([c.r, c.g, c.b], i * 3);
  }
  const group = new THREE.Group() as Body;
  const fade = 1 - 0.8 * smooth(0.38, 0.6, ch); // the lattice dissolves into the tangle

  const lp = new Float32Array(edges.length * 6), lc = new Float32Array(edges.length * 6);
  edges.forEach(([a, b], k) => {
    lp.set(pos.subarray(a * 3, a * 3 + 3), k * 6); lp.set(pos.subarray(b * 3, b * 3 + 3), k * 6 + 3);
    lc.set(col.subarray(a * 3, a * 3 + 3), k * 6); lc.set(col.subarray(b * 3, b * 3 + 3), k * 6 + 3);
  });
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.BufferAttribute(lp, 3)); lg.setAttribute("color", new THREE.BufferAttribute(lc, 3));
  const lm = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: (restricted ? 0.18 : 0.36) * fade, blending: THREE.AdditiveBlending, depthWrite: false });
  group.add(new THREE.LineSegments(lg, lm));

  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); pg.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const pm = new THREE.PointsMaterial({ size: 0.1 * (opts.nodeScale ?? 1), map: GLOW, vertexColors: true, transparent: true, opacity: (restricted ? 0.5 : 0.95) * Math.max(0.25, fade), blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
  group.add(new THREE.Points(pg, pm));

  // document anchors (bigger nodes, coloured by flags)
  const ap = new Float32Array(docs.length * 3), ac = new Float32Array(docs.length * 3);
  docs.forEach((d, i) => {
    const j = anchors[i];
    ap.set([pos[j * 3] * 1.02, pos[j * 3 + 1] * 1.02, pos[j * 3 + 2] * 1.02], i * 3);
    const c = restricted ? C.slate : d.f.includes("conflict") || d.f.includes("duplicate") ? C.red : d.f.includes("stale") || d.f.includes("stub") ? C.amber : C.white;
    ac.set([c.r, c.g, c.b], i * 3);
  });
  const ag = new THREE.BufferGeometry();
  ag.setAttribute("position", new THREE.BufferAttribute(ap, 3)); ag.setAttribute("color", new THREE.BufferAttribute(ac, 3));
  const am = new THREE.PointsMaterial({ size: 0.34 * (opts.nodeScale ?? 1), map: GLOW, vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
  const anchorPts = new THREE.Points(ag, am);
  group.add(anchorPts);

  // tangle threads
  const strands = new THREE.Group();
  const nStr = Math.round(Math.pow(clamp((ch - 0.3) / 0.3, 0, 1), 1.1) * 70);
  const sm: THREE.Material[] = [];
  for (let s = 0; s < nStr; s++) {
    const pts: THREE.Vector3[] = [];
    const k = 6 + Math.floor(rand() * 4);
    for (let q = 0; q < k; q++) pts.push(new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize().multiplyScalar(R * (0.35 + 0.8 * rand())));
    const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal");
    const c = paletteAt(Math.max(ch, 0.5), rand());
    if (rand() < 0.12) c.copy(C.cyan);
    const mat = new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.07 + 0.22 * rand(), blending: THREE.AdditiveBlending, depthWrite: false });
    sm.push(mat);
    strands.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(90)), mat));
  }
  group.add(strands);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: restricted ? C.slate : paletteAt(ch, 0.5), transparent: true, opacity: 0.07 + 0.05 * ch, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(R * 4.2);
  group.add(halo);

  const pick = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 16, 12), new THREE.MeshBasicMaterial({ visible: false }));
  pick.userData.key = area.key;
  group.add(pick);

  const materials = [lm, pm, am, halo.material, ...sm];
  group.userData = {
    area, R, anchors, anchorPts, strands, pick, materials,
    baseOpacity: materials.map((x) => x.opacity),
    spin: (REDUCED ? 0 : 0.0012 + 0.004 * ch) * (rand() < 0.5 ? -1 : 1),
  };
  return group;
}

export function disposeObject(o: THREE.Object3D) {
  o.traverse((x) => {
    const anyX = x as THREE.Mesh;
    anyX.geometry?.dispose?.();
    const mat = anyX.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((mm) => mm.dispose()); else mat?.dispose?.();
  });
}

/* ---------------- renderer setup ---------------- */
export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}
export function makeRenderer(canvas?: HTMLCanvasElement, preserve = false) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: preserve });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r.setClearColor(0x05070d, 1);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  return r;
}
export function makeComposer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, w: number, h: number, strength: number) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), strength, 0.5, 0.12);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return { composer, bloom };
}
export function starfield(count: number, radius: number) {
  const p = new Float32Array(count * 3), c = new Float32Array(count * 3), r = rng(7);
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize().multiplyScalar(radius * (0.4 + 0.6 * r()));
    p.set([v.x, v.y, v.z], i * 3);
    const k = 0.25 + 0.5 * r();
    c.set([k * 0.8, k * 0.9, k], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 0.06, map: glowTexture(), vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
}
