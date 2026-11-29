import { useEffect, useRef, useState } from "react";
import { REDUCED, classOf } from "../engine/core";
import { universeScene, type UniverseCtl } from "../engine/universe";
import { CLASS_COLOR, CLASS_LABEL, fmtDate, num, whyList } from "../i18n";
import { useData } from "../store";
import Graph2D from "../ui/Graph2D";
import { Icon } from "../ui/Icons";
import Metrics from "../ui/Metrics";
import Stage, { hasWebGL } from "../ui/Stage";

export default function UniverseView({ focus }: { focus: string | null }) {
  const d = useData();
  const ctl = useRef<UniverseCtl | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [mode, setMode] = useState<"3d" | "2d">(hasWebGL ? "3d" : "2d");
  const [links, setLinks] = useState(true);
  const [rotate, setRotate] = useState(!REDUCED);
  const [bloom, setBloom] = useState(true);
  const [t, setT] = useState(1);
  const [playing, setPlaying] = useState(false);
  const prev = d.prev;

  useEffect(() => { if (focus && mode === "3d") ctl.current?.select(focus); }, [focus, mode, d.scene]);
  useEffect(() => { ctl.current?.setT(t); }, [t]);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const start = performance.now();
    const step = (ts: number) => {
      const v = Math.min(1, (ts - start) / 4200);
      setT(v);
      if (v < 1) raf = requestAnimationFrame(step); else setPlaying(false);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const area = sel ? d.areaByKey.get(sel) ?? prev?.scene.areas.find((a) => a.key === sel) : null;
  const node = sel ? d.nodeByKey.get(sel) : null;
  const c = area ? classOf(area) : "regular";
  const toggle = (label: string, v: boolean, set: (b: boolean) => void, apply?: (b: boolean) => void) => (
    <button className="chip" aria-pressed={v} onClick={() => { set(!v); apply?.(!v); }}>{label}</button>
  );

  return (
    <div className="full">
      {mode === "3d" ? (
        <Stage className="stage3d" deps={[d.scene, prev]} setup={universeScene({ after: d.scene, before: prev?.scene, t, ctl, onSelect: setSel, autoRotate: rotate })}>
          {null}
        </Stage>
      ) : (
        <div className="stage3d map2d-stage"><Graph2D selectedKey={sel} onSelect={setSel} onOpen={(k) => d.go("area", k)} /></div>
      )}
      <div className="hud-tl glass"><span className="eyebrow">Universe {mode === "3d" ? "3D" : "2D"}</span><h1>{d.scene.areas.length} obszarów · {d.topology.summary.documents} dokumentów</h1></div>
      <div className="hud-tr glass" role="group" aria-label="Warstwy">
        {mode === "3d" && <>
          {toggle("Połączenia", links, setLinks, (v) => ctl.current?.setLinks(v))}
          {toggle("Auto-obrót", rotate, setRotate, (v) => ctl.current?.setRotate(v))}
          {toggle("Poświata", bloom, setBloom, (v) => ctl.current?.setBloom(v))}
        </>}
        {hasWebGL && <button className="chip" aria-pressed={mode === "2d"} onClick={() => { setSel(null); setMode(mode === "3d" ? "2d" : "3d"); }}>Widok 2D</button>}
      </div>
      <aside className={`u-panel glass${area ? " open" : ""}`} aria-live="polite">
        {area && (
          <>
            <span className="eyebrow">Obszar · {area.size} dokumentów</span>
            <h2 className="panel-title">{area.label}</h2>
            <span className="pill" style={{ color: CLASS_COLOR[c] }}>{CLASS_LABEL[c]}{!area.restricted && ` · chaos ${num(area.chaos)}`}</span>
            <div className="health" style={{ margin: "14px 0 4px" }}><b>{area.health === null ? "—" : Math.round(area.health)}</b><span>/100 health</span></div>
            <Metrics values={node?.metrics ?? null} />
            {area.why.length > 0 && <ul className="why" style={{ marginTop: 12 }}>{whyList(area.why).slice(0, 3).map((w, i) => <li key={i}>{w}</li>)}</ul>}
            <div className="actions">
              {d.areaByKey.has(area.key) && <a className="btn primary" href={`#/area/${area.key}`}>Otwórz obszar →</a>}
              <button className="btn" onClick={() => (mode === "3d" ? ctl.current?.select(null) : setSel(null))}>Wróć <span className="kbd">Esc</span></button>
            </div>
          </>
        )}
      </aside>
      <div className="legend glass" aria-hidden="true">
        <span><i style={{ color: "var(--coherent)" }} />Sfera: spójna wiedza</span>
        <span><i style={{ color: "var(--ambiguous)" }} />Deformacja: luki, konflikty</span>
        <span><i style={{ color: "var(--chaos)" }} />Kłębek: chaos, duplikaty</span>
      </div>
      {prev && mode === "3d" && (
        <div className="timeline glass">
          <button className="play" onClick={() => { if (!playing) setT(0); setPlaying(!playing); }} aria-label={playing ? "Zatrzymaj" : "Odtwórz ewolucję"}>{playing ? <Icon.pause /> : <Icon.play />}</button>
          <div>
            <label htmlFor="tU">Ewolucja · poprzedni → bieżący snapshot</label>
            <input type="range" id="tU" min={0} max={1000} value={Math.round(t * 1000)} onChange={(e) => { setPlaying(false); setT(+e.target.value / 1000); }} />
          </div>
          <span className="stamp">{t < 0.02 ? fmtDate(prev.topology.created_at, true) : t > 0.98 ? fmtDate(d.topology.created_at) : `morfing ${Math.round(t * 100)}%`}</span>
        </div>
      )}
    </div>
  );
}
