/**
 * Knowledge Topology logo — "Trzy stany" (triada bez kropki, kłębek z 8 nici w jednym kolorze).
 *
 * Three states of knowledge on the corners of a triangle:
 *   circle (coherent) · deformed membrane (gaps) · tangle (chaos, same lobed outline as the membrane).
 * Fully deterministic (fixed seed), so the same SVG is produced in the app and by `npm run brand`.
 * Pure string generation, no DOM — also imported by scripts/gen-brand.ts.
 */

export type LogoTheme = "dark" | "light" | "mono" | "monoDark";
/** full: hero/marketing (8 threads, glow) · icon: app icon, 48 px, next to the wordmark (4 threads) · mini: 16–32 px (3 threads) */
export type LogoSize = "full" | "icon" | "mini";

const PAL: Record<LogoTheme, { c: string; v: string; e: string }> = {
  dark: { c: "#3ee8f0", v: "#b46cff", e: "#ff7a45" },
  light: { c: "#0b8f9c", v: "#7a3fe0", e: "#e0531f" },
  mono: { c: "#111827", v: "#111827", e: "#111827" },
  monoDark: { c: "#e8eefc", v: "#e8eefc", e: "#e8eefc" },
};

const f = (n: number) => +n.toFixed(2);

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function circle(cx: number, cy: number, r: number, col: string, sw: number) {
  return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="none" stroke="${col}" stroke-width="${sw}"/>`;
}

function blobPath(cx: number, cy: number, R: number, a: number, k: number, ph: number) {
  let d = "";
  for (let s = 0; s <= 90; s++) {
    const th = (s / 90) * Math.PI * 2;
    const rr = R * (1 + a * Math.sin(k * th + ph) + a * 0.5 * Math.sin((k + 3) * th));
    d += (s ? "L" : "M") + f(cx + rr * Math.cos(th)) + " " + f(cy + rr * Math.sin(th));
  }
  return d + "Z";
}

/** Tangle: smooth Catmull-Rom threads through random points inside a membrane-like outline. */
function tangle(cx: number, cy: number, r: number, col: string, sw: number, n: number, seed: number, pts: number, mono: boolean) {
  const rnd = rng(seed);
  const env = (phi: number) => 1 + 0.16 * Math.sin(3 * phi + 2.5) + 0.08 * Math.sin(6 * phi + 0.4);
  let out = "";
  for (let i = 0; i < n; i++) {
    let ang = rnd() * Math.PI * 2;
    const P: [number, number][] = [];
    for (let k = 0; k < pts; k++) {
      ang += (rnd() < 0.5 ? -1 : 1) * (0.9 + rnd() * 1.9);
      const rr = r * (0.58 + 0.42 * Math.sqrt(rnd())) * env(ang);
      P.push([cx + rr * Math.cos(ang), cy + rr * Math.sin(ang)]);
    }
    let d = `M${f(P[0][0])} ${f(P[0][1])}`;
    for (let k = 0; k < P.length - 1; k++) {
      const p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(P.length - 1, k + 2)];
      d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
    }
    const opacity = mono ? 1 : 0.7 + 0.3 * rnd();
    out += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f(sw * (i % 3 === 0 ? 1 : 0.75))}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${f(opacity)}"/>`;
  }
  return out;
}

let uid = 0;

/** Returns a standalone SVG string (viewBox 0 0 64 64). */
export function logoSvg(theme: LogoTheme = "dark", size: LogoSize = "full", idPrefix = "kt"): string {
  const p = PAL[theme];
  const mono = theme.startsWith("mono");
  const glow = size === "full" && !mono;
  const sw = size === "mini" ? 3 : size === "icon" ? 2.4 : 2;
  const a = 13, r = 10.6, cx = 32, cy = 31.5;
  const top = [cx, cy - a], left = [cx - a * 0.866, cy + a * 0.5], right = [cx + a * 0.866 + 0.6, cy + a * 0.5 + 0.4];
  const knot =
    size === "icon" ? tangle(right[0], right[1], r * 1.12, p.e, 1.05, 4, 7, 7, mono)
    : size === "mini" ? tangle(right[0], right[1], r * 1.12, p.e, 1.5, 3, 7, 6, mono)
    : tangle(right[0], right[1], r * 1.12, p.e, sw * 0.34, 8, 7, 6, mono);
  const body = circle(top[0], top[1], r, p.c, sw) + `<path d="${blobPath(left[0], left[1], r, 0.16, 3, 1.3)}" fill="none" stroke="${p.v}" stroke-width="${sw}" stroke-linejoin="round"/>` + knot;
  const fid = `${idPrefix}-glow-${++uid}`;
  const defs = glow ? `<defs><filter id="${fid}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="0.9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${defs}${glow ? `<g filter="url(#${fid})">${body}</g>` : body}</svg>`;
}

/** App icon: the "icon" mark on the dark rounded tile used in the product. */
export function appIconSvg(): string {
  const inner = logoSvg("dark", "icon", "kt-app").replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="kt-tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d1a36"/><stop offset=".7" stop-color="#05070d"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="url(#kt-tile)"/><g transform="translate(6.4 6.4) scale(.8)">${inner}</g></svg>`;
}
