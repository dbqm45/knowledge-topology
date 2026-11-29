/**
 * Knowledge Universe scene: all areas as bodies, dependencies as arcs with flowing particles,
 * optional morph between two snapshots (t = 0 → before, 1 → after), fly-to on selection.
 */
import * as THREE from "three";
import { METRIC_KEYS, REDUCED, buildBody, classOf, disposeObject, glowTexture, hashStr, lerp, smooth, type Body, type BodyArea, type MetricKey, type SceneData } from "./core";
import { esc, hideTip, showTip, type StageContext, type Tick } from "./viewport";
import { CLASS_LABEL } from "../i18n";

export interface UniverseCtl {
  setT: (t: number) => void;
  setLinks: (v: boolean) => void;
  setRotate: (v: boolean) => void;
  setBloom: (v: boolean) => void;
  select: (key: string | null) => void;
}
export interface UniverseOpts {
  after: SceneData;
  before?: SceneData | null;
  t?: number;
  cam?: [number, number, number];
  scale?: number;
  autoRotate?: boolean;
  /** selection inside the scene (fly-to + dim others); the host renders the side panel */
  onSelect?: (key: string | null) => void;
  /** click goes straight to a callback instead of selecting (overview / evolution) */
  onPick?: (key: string) => void;
  ctl?: { current: UniverseCtl | null };
}

const CLASS_COLOR = { regular: "var(--coherent)", deformed: "var(--ambiguous)", tangled: "var(--chaos)", restricted: "var(--ink-faint)" };

export function universeScene(opts: UniverseOpts) {
  return ({ scene, camera, controls, labels, host, canvas, bloom, on }: StageContext): Tick => {
    const SCALE = opts.scale ?? 2.35;
    const before = new Map((opts.before ?? opts.after).areas.map((a) => [a.key, a]));
    const after = new Map(opts.after.areas.map((a) => [a.key, a]));
    const keys = [...new Set([...before.keys(), ...after.keys()])];
    const bodies = new Map<string, Body>(), lab = new Map<string, HTMLDivElement & { _h?: string }>();
    let T = opts.t ?? 1, selected: string | null = null, hovered: string | null = null, showLinks = true;
    let rotateOn = !REDUCED && opts.autoRotate !== false;
    let flight: null | { fromPos: THREE.Vector3; fromT: THREE.Vector3; toPos: THREE.Vector3; toT: THREE.Vector3; t0: number; dur: number } = null;
    const home = new THREE.Vector3(...(opts.cam ?? [0, 12, 24]));
    const aspect = host.clientWidth / Math.max(1, host.clientHeight);
    if (aspect < 1.3) home.multiplyScalar(Math.min(2.1, Math.pow(1.3 / aspect, 0.85)));
    camera.position.copy(home);
    controls.minDistance = 3; controls.maxDistance = 60; controls.autoRotate = rotateOn; controls.autoRotateSpeed = 0.35;
    keys.forEach((k) => { const d = document.createElement("div"); labels.appendChild(d); lab.set(k, d); });
    const linkGroup = new THREE.Group();
    scene.add(linkGroup);
    let flows: { curve: THREE.QuadraticBezierCurve3; pts: THREE.Points; n: number; off: number }[] = [];

    type Shown = BodyArea & { grow: number };
    const areaAt = (k: string, t: number): Shown => {
      const a = before.get(k), b = after.get(k);
      if (a && b) {
        if (a === b) return { ...b, grow: 1 };
        const m = {} as Record<MetricKey, number>;
        METRIC_KEYS.forEach((x) => { m[x] = lerp(a.m[x], b.m[x], t); });
        return {
          ...b, m, chaos: lerp(a.chaos, b.chaos, t),
          health: a.health === null || b.health === null ? b.health : lerp(a.health, b.health, t),
          pos: [lerp(a.pos[0], b.pos[0], t), lerp(a.pos[1], b.pos[1], t)],
          docs: t < 0.5 ? a.docs : b.docs, size: t < 0.5 ? a.size : b.size, grow: 1,
        };
      }
      if (b) return { ...b, grow: smooth(0.15, 0.85, t) };
      return { ...a!, grow: 1 - smooth(0.15, 0.85, t) };
    };
    const elev = (k: string) => ((hashStr(k) % 1000) / 1000 - 0.5) * 3.2;

    function rebuild() {
      keys.forEach((k) => {
        const a = areaAt(k, T), old = bodies.get(k);
        const keepRot = old?.rotation.y ?? 0;
        if (old) { scene.remove(old); disposeObject(old); }
        const g = buildBody(a);
        g.position.set(a.pos[0] * SCALE, elev(k), -a.pos[1] * SCALE);
        g.rotation.y = keepRot;
        g.scale.setScalar(Math.max(0.001, a.grow));
        g.visible = a.grow > 0.01;
        scene.add(g);
        bodies.set(k, g);
      });
      buildLinks();
      applyFocus();
    }
    function buildLinks() {
      linkGroup.children.slice().forEach((o) => { linkGroup.remove(o); disposeObject(o); });
      flows = [];
      const edges = T > 0.5 || !opts.before ? opts.after.edges : opts.before.edges;
      edges.forEach(([s, t, w]) => {
        const A = bodies.get(s), B = bodies.get(t);
        if (!A || !B || !A.visible || !B.visible) return;
        const p0 = A.position.clone(), p2 = B.position.clone(), mid = p0.clone().add(p2).multiplyScalar(0.5);
        mid.y += p0.distanceTo(p2) * 0.35;
        const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2), wt = w ?? 0.3;
        linkGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(64)),
          new THREE.LineBasicMaterial({ color: 0x6aa8ff, transparent: true, opacity: 0.18 + 0.5 * wt, blending: THREE.AdditiveBlending, depthWrite: false })));
        const np = REDUCED ? 0 : Math.round(6 + 14 * wt);
        const fg = new THREE.BufferGeometry();
        fg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(np * 3), 3));
        const pts = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.22, map: glowTexture(), color: 0x9fd8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        linkGroup.add(pts);
        flows.push({ curve, pts, n: np, off: (hashStr(s + t) % 1000) / 1000 });
      });
      linkGroup.visible = showLinks;
    }
    function applyFocus() {
      bodies.forEach((g, k) => {
        const dim = selected && selected !== k ? 0.12 : 1, hl = hovered === k && !selected ? 1.4 : 1;
        g.userData.materials.forEach((m, i) => { m.opacity = g.userData.baseOpacity[i] * dim * hl; });
      });
    }
    function flyTo(target: THREE.Vector3, dist: number) {
      const dir = camera.position.clone().sub(controls.target).normalize();
      if (dir.y < 0.15) dir.y = 0.25;
      dir.normalize();
      const toPos = target.clone().add(dir.multiplyScalar(dist));
      if (REDUCED) { camera.position.copy(toPos); controls.target.copy(target); return; }
      flight = { fromPos: camera.position.clone(), fromT: controls.target.clone(), toPos, toT: target.clone(), t0: performance.now(), dur: 1300 };
    }
    function select(k: string | null) {
      if (k && bodies.get(k)) {
        selected = k; controls.autoRotate = false;
        const g = bodies.get(k)!;
        flyTo(g.position.clone(), g.userData.R * 4.6);
      } else {
        if (!selected) return;
        selected = null;
        flyTo(new THREE.Vector3(0, 0, 0), home.length());
        controls.autoRotate = rotateOn;
      }
      applyFocus();
      opts.onSelect?.(selected);
    }

    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
    ray.params.Points!.threshold = 0.18;
    const pick = (ev: PointerEvent): { key: string | null; doc?: BodyArea["docs"][number] } => {
      const r = canvas.getBoundingClientRect();
      mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      if (selected) {
        const g = bodies.get(selected)!, h = ray.intersectObject(g.userData.anchorPts)[0];
        if (h && h.index !== undefined && g.userData.area.docs[h.index]) return { key: selected, doc: g.userData.area.docs[h.index] };
      }
      const hits = ray.intersectObjects([...bodies.values()].filter((g) => g.visible).map((g) => g.userData.pick));
      return { key: (hits[0]?.object.userData.key as string) ?? null };
    };
    on(canvas, "pointermove", (ev: PointerEvent) => {
      const p = pick(ev);
      if (p.doc) {
        showTip(ev, `<b>${esc(p.doc.t)}</b>${p.doc.f.length ? ` · <span style="color:var(--stale)">${esc(p.doc.f.join(", "))}</span>` : " · bez uwag"}`);
        canvas.style.cursor = "pointer";
        return;
      }
      if (p.key !== hovered) { hovered = p.key; applyFocus(); }
      canvas.style.cursor = p.key ? "pointer" : "grab";
      if (p.key && !selected) {
        const a = areaAt(p.key, T), c = classOf(a);
        showTip(ev, `<b>${esc(a.label)}</b><br><span style="color:${CLASS_COLOR[c]}">${CLASS_LABEL[c]}</span> · ${a.health === null ? "dostęp ograniczony" : "health " + Math.round(a.health)} · ${a.size} dok.`);
      } else hideTip();
    });
    on(canvas, "pointerleave", () => { hideTip(); hovered = null; applyFocus(); });
    let down: [number, number] | null = null;
    on(canvas, "pointerdown", (ev: PointerEvent) => { down = [ev.clientX, ev.clientY]; });
    on(canvas, "pointerup", (ev: PointerEvent) => {
      if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 5) return;
      const p = pick(ev);
      if (p.doc) return;
      if (opts.onPick) { if (p.key) opts.onPick(p.key); return; }
      if (p.key && p.key !== selected) select(p.key);
      else if (!p.key && selected) select(null);
    });
    on(window, "keydown", (ev: KeyboardEvent) => { if (ev.key === "Escape" && selected && !document.querySelector(".palette")) select(null); });

    let pending = false;
    if (opts.ctl) opts.ctl.current = {
      setT: (v) => {
        T = v;
        if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; rebuild(); }); }
      },
      setLinks: (v) => { showLinks = v; linkGroup.visible = v; },
      setRotate: (v) => { rotateOn = v && !REDUCED; controls.autoRotate = rotateOn && !selected; },
      setBloom: (v) => { bloom.strength = v ? 0.95 : 0; },
      select,
    };
    rebuild();

    const v = new THREE.Vector3();
    return (ts) => {
      if (flight) {
        const t = Math.min(1, (ts - flight.t0) / flight.dur), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        camera.position.lerpVectors(flight.fromPos, flight.toPos, e);
        controls.target.lerpVectors(flight.fromT, flight.toT, e);
        if (t >= 1) flight = null;
      }
      bodies.forEach((g) => { g.rotation.y += g.userData.spin; g.userData.strands.rotation.x += g.userData.spin * 0.6; });
      flows.forEach((f) => {
        const arr = f.pts.geometry.attributes.position.array as Float32Array;
        for (let i = 0; i < f.n; i++) { f.curve.getPoint((ts / 6000 + f.off + i / f.n) % 1, v); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; }
        f.pts.geometry.attributes.position.needsUpdate = true;
      });
      const w = host.clientWidth, h = host.clientHeight;
      keys.forEach((k) => {
        const g = bodies.get(k), el = lab.get(k)!;
        if (!g || !g.visible) { el.style.opacity = "0"; return; }
        const a = areaAt(k, T);
        v.copy(g.position); v.y -= g.userData.R * g.scale.x * 1.35; v.project(camera);
        el.style.left = ((v.x + 1) / 2) * w + "px";
        el.style.top = ((1 - v.y) / 2) * h + "px";
        el.style.opacity = v.z > 1 || (selected && selected !== k) ? "0" : "1";
        const html = `${esc(a.label)}<small>${a.size} dok. · ${a.health === null ? "dostęp ograniczony" : "health " + Math.round(a.health)}</small>`;
        if (el._h !== html) { el.innerHTML = html; el._h = html; }
      });
    };
  };
}
