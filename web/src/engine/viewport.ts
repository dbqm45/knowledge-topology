/**
 * One shared live WebGL viewport. Browsers limit the number of WebGL contexts, so a single renderer
 * and canvas are re-parented into whichever view is showing a 3D stage.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import type { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { disposeObject, makeComposer, makeRenderer, starfield } from "./core";

export interface StageContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  labels: HTMLDivElement;
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  bloom: UnrealBloomPass;
  /** add a listener that is removed automatically when the stage unmounts */
  on: <K extends keyof HTMLElementEventMap>(el: EventTarget, ev: K | string, fn: (e: any) => void, opts?: AddEventListenerOptions) => void;
}
export type Tick = (ts: number) => void;

const VP: {
  canvas: HTMLCanvasElement | null; renderer: THREE.WebGLRenderer | null; composer: EffectComposer | null; bloom: UnrealBloomPass | null;
  scene: THREE.Scene | null; camera: THREE.PerspectiveCamera | null; controls: OrbitControls | null; tick: Tick | null;
  cleanup: (() => void)[]; ro: ResizeObserver | null; token: number; looping: boolean;
} = { canvas: null, renderer: null, composer: null, bloom: null, scene: null, camera: null, controls: null, tick: null, cleanup: [], ro: null, token: 0, looping: false };

function loop(ts: number) {
  requestAnimationFrame(loop);
  if (!VP.scene || !VP.composer || !VP.controls) return;
  VP.tick?.(ts);
  VP.controls.update();
  VP.composer.render();
}

/** Mounts the shared viewport into `host` and returns an unmount function. */
export function mountStage(host: HTMLElement, setup: (ctx: StageContext) => Tick | void, bloomStrength = 0.95): () => void {
  unmount();
  if (!VP.canvas) {
    VP.canvas = document.createElement("canvas");
    VP.canvas.className = "vp-canvas";
    VP.canvas.setAttribute("aria-label", "Interaktywna scena 3D. Przeciągnij, aby obrócić, przewiń, aby przybliżyć.");
    VP.renderer = makeRenderer(VP.canvas);
  }
  const canvas = VP.canvas, renderer = VP.renderer!;
  host.prepend(canvas);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x05070d, 0.016);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 400);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  const { composer, bloom } = makeComposer(renderer, scene, camera, 10, 10, bloomStrength);
  scene.add(starfield(1600, 120));
  const labels = document.createElement("div");
  labels.className = "labels";
  host.appendChild(labels);
  Object.assign(VP, { scene, camera, controls, composer, bloom });
  VP.cleanup.push(() => labels.remove());
  const on: StageContext["on"] = (el, ev, fn, opts) => { el.addEventListener(ev as string, fn, opts); VP.cleanup.push(() => el.removeEventListener(ev as string, fn, opts)); };
  VP.tick = setup({ scene, camera, controls, labels, host, canvas, bloom, on }) || null;
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  VP.ro = new ResizeObserver(resize);
  VP.ro.observe(host);
  resize();
  if (!VP.looping) { VP.looping = true; requestAnimationFrame(loop); }
  const token = ++VP.token;
  return () => { if (VP.token === token) unmount(); };
}

function unmount() {
  VP.cleanup.forEach((f) => f());
  VP.cleanup = [];
  VP.ro?.disconnect();
  VP.controls?.dispose();
  if (VP.scene) disposeObject(VP.scene);
  VP.composer?.dispose();
  Object.assign(VP, { scene: null, tick: null, controls: null, composer: null, bloom: null, camera: null });
  hideTip();
  VP.canvas?.remove();
}

/* ---------------- floating tooltip shared by the 3D stages ---------------- */
let tipEl: HTMLDivElement | null = null;
export function showTip(ev: { clientX: number; clientY: number }, html: string) {
  if (!tipEl) {
    tipEl = document.createElement("div");
    tipEl.className = "tip glass";
    document.body.appendChild(tipEl);
  }
  tipEl.hidden = false;
  tipEl.style.left = ev.clientX + "px";
  tipEl.style.top = ev.clientY + "px";
  tipEl.innerHTML = html;
}
export function hideTip() { if (tipEl) tipEl.hidden = true; }

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
