/** Single-area scene (one body, documents are clickable anchor nodes) and offscreen thumbnails. */
import * as THREE from "three";
import { REDUCED, buildBody, disposeObject, hashStr, makeComposer, makeRenderer, webglAvailable, type BodyArea } from "./core";
import { esc, hideTip, showTip, type StageContext, type Tick } from "./viewport";

export function areaScene(area: BodyArea, onDoc: (index: number) => void) {
  return ({ scene, camera, controls, canvas, on }: StageContext): Tick => {
    const body = buildBody(area, { nodeScale: 1.15 });
    scene.add(body);
    const R = body.userData.R;
    camera.position.set(0, R * 0.7, R * 3.9);
    controls.minDistance = R * 1.6; controls.maxDistance = R * 9;
    controls.autoRotate = !REDUCED; controls.autoRotateSpeed = 0.8;
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
    ray.params.Points!.threshold = 0.2;
    const ap = body.userData.anchorPts;
    const pick = (ev: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      const h = ray.intersectObject(ap)[0];
      return h && h.index !== undefined && area.docs[h.index] ? h.index : null;
    };
    on(canvas, "pointermove", (ev: PointerEvent) => {
      const i = pick(ev);
      canvas.style.cursor = i !== null ? "pointer" : "grab";
      if (i !== null) {
        const d = area.docs[i];
        controls.autoRotate = false;
        showTip(ev, `<b>${esc(d.t)}</b>${d.f.length ? ` · <span style="color:var(--stale)">${esc(d.f.join(", "))}</span>` : " · bez uwag"}<br><span style="color:var(--ink-faint)">kliknij, aby zaznaczyć w tabeli</span>`);
      } else { hideTip(); controls.autoRotate = !REDUCED; }
    });
    on(canvas, "pointerleave", hideTip);
    on(canvas, "click", (ev: PointerEvent) => { const i = pick(ev); if (i !== null) onDoc(i); });
    return () => { body.rotation.y += body.userData.spin * 0.5; body.userData.strands.rotation.x += body.userData.spin * 0.4; };
  };
}

/* ---------------- thumbnails: rendered once per area state with an offscreen renderer ---------------- */
const cache = new Map<string, string>();
const sig = (a: BodyArea) => hashStr(JSON.stringify([a.key, a.m, a.chaos, a.size, a.restricted, a.docs.map((d) => d.f.join())])).toString(36);

export function thumbnails(areas: BodyArea[]): Record<string, string> {
  const out: Record<string, string> = {};
  const todo = areas.filter((a) => { const s = cache.get(sig(a)); if (s) out[a.key] = s; return !s; });
  if (!todo.length || !webglAvailable()) return out;
  const size = 360, cv = document.createElement("canvas");
  cv.width = cv.height = size;
  let r: THREE.WebGLRenderer | null = null;
  try {
    r = makeRenderer(cv, true);
    r.setPixelRatio(1);
    r.setSize(size, size, false);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    const { composer } = makeComposer(r, scene, cam, size, size, 0.9);
    todo.forEach((a) => {
      const b = buildBody(a, { nodeScale: 1.25 });
      b.rotation.set(0.35, 0.6, 0);
      scene.add(b);
      const R = b.userData.R;
      cam.position.set(0, R * 0.55, R * 4.1);
      cam.lookAt(0, 0, 0);
      composer.render();
      const url = cv.toDataURL("image/jpeg", 0.86);
      cache.set(sig(a), url);
      out[a.key] = url;
      scene.remove(b);
      disposeObject(b);
    });
    composer.dispose();
  } catch (e) {
    console.warn("thumbnail rendering failed", e);
  } finally {
    r?.dispose();
    r?.forceContextLoss();
  }
  return out;
}
