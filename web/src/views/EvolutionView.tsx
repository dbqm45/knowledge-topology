import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { toScene } from "../engine/adapt";
import { thumbnails } from "../engine/area";
import type { SceneData } from "../engine/core";
import { universeScene, type UniverseCtl } from "../engine/universe";
import { fmtDate } from "../i18n";
import { useData } from "../store";
import type { Change, Topology } from "../types";
import ChangeLine from "../ui/ChangeLine";
import { Icon } from "../ui/Icons";
import Stage from "../ui/Stage";

interface Pair { from: Topology; to: Topology; a: SceneData; b: SceneData; ta: Record<string, string>; tb: Record<string, string> }

export default function EvolutionView() {
  const d = useData();
  const snaps = d.snapshots;
  const [from, setFrom] = useState(snaps[1]?.snapshot_id ?? snaps[0]?.snapshot_id ?? "");
  const [to, setTo] = useState(snaps[0]?.snapshot_id ?? "");
  const [pair, setPair] = useState<Pair | null>(null);
  const [changes, setChanges] = useState<Change[]>([]);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const ctl = useRef<UniverseCtl | null>(null);

  useEffect(() => {
    if (!from || !to) return;
    let alive = true;
    api<{ changes: Change[] }>(`/api/v1/evolution/compare?from_snapshot_id=${from}&to_snapshot_id=${to}`).then((c) => alive && setChanges(c.changes)).catch(() => alive && setChanges([]));
    Promise.all([from, to].map((id) => api<Topology>(`/api/v1/topology?snapshot_id=${id}&include_documents=true`))).then(([x, y]) => {
      if (!alive) return;
      const a = toScene(x), b = toScene(y);
      setPair({ from: x, to: y, a, b, ta: thumbnails(a.areas), tb: thumbnails(b.areas) });
      setT(0);
    });
    return () => { alive = false; };
  }, [from, to]);
  useEffect(() => { ctl.current?.setT(t); }, [t]);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const start = performance.now();
    const step = (ts: number) => { const v = Math.min(1, (ts - start) / 4200); setT(v); if (v < 1) raf = requestAnimationFrame(step); else setPlaying(false); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const label = (id: string) => { const s = snaps.find((x) => x.snapshot_id === id); return s ? fmtDate(s.created_at, true) : ""; };
  const top = changes.find((c) => c.type === "area_changed" && c.metric_delta && Object.values(c.metric_delta).some((m) => m.delta < -15));
  const added = changes.filter((c) => c.type === "area_added");
  return (
    <div className="page">
      <div className="head">
        <div><span className="eyebrow">Ewolucja</span><h1>Jak zmienia się wiedza</h1>
          <p>{snaps.length < 2 ? "Jest tylko jeden snapshot. Zmiany pojawią się po kolejnej synchronizacji." :
            <>Obszary zachowują tożsamość między snapshotami, więc widać, jak powstają, dzielą się, łączą, słabną albo się poprawiają.
              {added.length > 0 && <> Pojawiło się {added.length === 1 ? "nowy obszar" : `${added.length} nowe obszary`}: {added.map((c) => c.label).join(", ")}.</>}
              {top && <> Obszar {top.label} stracił na kondycji.</>}</>}</p></div>
        {snaps.length > 1 && (
          <div className="snap-pick">
            <label>Od <select value={from} onChange={(e) => setFrom(e.target.value)}>{snaps.map((s) => <option key={s.snapshot_id} value={s.snapshot_id}>{fmtDate(s.created_at, true)}</option>)}</select></label>
            <label>do <select value={to} onChange={(e) => setTo(e.target.value)}>{snaps.map((s) => <option key={s.snapshot_id} value={s.snapshot_id}>{fmtDate(s.created_at, true)}</option>)}</select></label>
          </div>
        )}
      </div>
      <div className="card evo3d">
        {pair && (
          <Stage className="stage-fill" deps={[pair]} setup={universeScene({ before: pair.a, after: pair.b, t: 0, cam: [0, 12, 24], ctl, onPick: (k) => d.areaByKey.has(k) && d.go("area", k) })} />
        )}
        <div className="timeline glass">
          <button className="play" onClick={() => { if (!playing) setT(0); setPlaying(!playing); }} aria-label={playing ? "Zatrzymaj" : "Odtwórz ewolucję"}>{playing ? <Icon.pause /> : <Icon.play />}</button>
          <div><label htmlFor="tE">Przesuń, aby zobaczyć morfing</label><input type="range" id="tE" min={0} max={1000} value={Math.round(t * 1000)} onChange={(e) => { setPlaying(false); setT(+e.target.value / 1000); }} /></div>
          <span className="stamp">{t < 0.02 ? label(from) : t > 0.98 ? label(to) : `morfing ${Math.round(t * 100)}%`}</span>
        </div>
      </div>
      <div className="grid2">
        <div className="card"><h2>Zmiany</h2><div className="list">{changes.map((c, i) => <ChangeLine key={i} c={c} />)}{!changes.length && <div className="dim">Brak różnic.</div>}</div></div>
        <div className="card">
          <h2>Przed i po</h2>
          {pair && ([["Przed", pair.a, pair.ta, pair.from], ["Po", pair.b, pair.tb, pair.to]] as const).map(([name, sc, th, top_]) => (
            <div key={name}>
              <div className="eyebrow" style={{ margin: "6px 0 8px" }}>{name} · {fmtDate(top_.created_at, true)}</div>
              <div className="thumbs">
                {sc.areas.map((a) => <figure key={a.key}>{th[a.key] ? <img src={th[a.key]} alt="" /> : <span className="ph" />}{a.label}<br /><span className="faint">{a.health === null ? "—" : Math.round(a.health)}</span></figure>)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
