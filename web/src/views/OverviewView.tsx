import { useMemo } from "react";
import { classOf } from "../engine/core";
import { universeScene } from "../engine/universe";
import { CLASS_COLOR, CLASS_LABEL, barColor } from "../i18n";
import { useData } from "../store";
import ChangeLine from "../ui/ChangeLine";
import IssueItem from "../ui/IssueItem";
import Stage from "../ui/Stage";

const greeting = () => { const h = new Date().getHours(); return h < 5 || h >= 18 ? "Dobry wieczór" : "Dzień dobry"; };

export default function OverviewView() {
  const d = useData();
  const { scene, topology, issues, changes } = d;
  const sorted = useMemo(() => [...scene.areas].sort((a, b) => (a.health ?? 101) - (b.health ?? 101)), [scene]);
  const high = issues.filter((i) => i.severity === "high").length, med = issues.filter((i) => i.severity === "medium").length, low = issues.length - high - med;
  const measured = scene.areas.filter((a) => a.health !== null);
  const docsM = measured.reduce((s, a) => s + a.size, 0);
  const avg = docsM ? measured.reduce((s, a) => s + (a.health ?? 0) * a.size, 0) / docsM : null;
  const worst = sorted.find((a) => a.health !== null);
  const name = d.me?.id.replace(/^[a-z]+:/, "");
  const top = [...issues].sort((a, b) => ["high", "medium", "low"].indexOf(a.severity) - ["high", "medium", "low"].indexOf(b.severity) || b.confidence - a.confidence).slice(0, 5);

  return (
    <div className="page">
      <div className="head">
        <div>
          <span className="eyebrow">Przegląd</span>
          <h1>{greeting()}{name ? `, ${name}` : ""}</h1>
          <p>Mapa wiedzy organizacji po ostatniej synchronizacji.{worst && worst.health! < 80 && <> Najwięcej uwagi wymaga obszar <a href={`#/area/${worst.key}`}>{worst.label}</a>.</>}</p>
        </div>
      </div>
      <div className="ov-top">
        <Stage className="card hero3d" deps={[scene]} setup={universeScene({ after: scene, cam: [0, 11, 22], onPick: (k) => d.go("area", k) })}>
          <div className="over"><div><h2>Knowledge Universe</h2><p>Kliknij bryłę, żeby wejść w obszar. Przeciągnij, aby obrócić.</p></div><a className="btn primary" href="#/universe">Pełny ekran →</a></div>
        </Stage>
        <div className="kpis">
          <div className="card kpi"><div className="v">{topology.summary.documents}</div><div className="l">dokumentów w mapie</div></div>
          <div className="card kpi"><div className="v">{scene.areas.length}</div><div className="l">obszarów{topology.summary.unassigned ? ` · ${topology.summary.unassigned} bez obszaru` : ""}</div></div>
          <div className="card kpi"><div className="v" style={{ color: barColor(avg) }}>{avg === null ? "—" : Math.round(avg)}</div><div className="l">health ważone dokumentami</div></div>
          <div className="card kpi"><div className="v">{topology.edges.length}</div><div className="l">zależności między obszarami</div></div>
          <div className="card kpi wide">
            <div className="v">{issues.length} <span className="unit">otwartych zgłoszeń</span></div>
            <div className="sevbar"><span style={{ flex: high, background: "var(--conflict)" }} /><span style={{ flex: med, background: "var(--stale)" }} /><span style={{ flex: low, background: "#8fb4ff" }} /></div>
            <div className="l"><span className="sev high">{high} wysokie</span> · <span className="sev medium">{med} średnie</span> · <span className="sev low">{low} niskie</span></div>
          </div>
        </div>
      </div>
      <div className="card">
        <h2>Obszary wiedzy <span className="hint-inline">sortowane od najsłabszej kondycji</span></h2>
        <div className="areas">
          {sorted.map((a) => {
            const c = classOf(a);
            return (
              <a key={a.key} className="card area-card" href={`#/area/${a.key}`}>
                {d.thumbs[a.key] ? <img className="thumb" src={d.thumbs[a.key]} alt={`Bryła obszaru ${a.label}: ${CLASS_LABEL[c]}`} /> : <div className="thumb" />}
                <div className="meta">
                  <b>{a.label}</b>
                  <div className="row"><span className="pill" style={{ color: CLASS_COLOR[c] }}>{CLASS_LABEL[c]}</span><span className="h" style={{ color: barColor(a.health) }}>{a.health === null ? "—" : Math.round(a.health)}</span></div>
                  <div className="row">{a.size} dokumentów · {a.issues} zgłoszeń</div>
                </div>
              </a>
            );
          })}
        </div>
      </div>
      <div className="grid2">
        <div className="card">
          <h2>Najważniejsze zgłoszenia <a className="more" href="#/issues">Wszystkie →</a></h2>
          <div className="list">
            {top.map((i) => <IssueItem key={i.id} issue={i} area={d.areaOfIssue(i)?.label} onClick={() => d.go("issues", i.id)} />)}
            {!top.length && <div className="dim">Brak otwartych zgłoszeń.</div>}
          </div>
        </div>
        <div className="card">
          <h2>Ostatnia ewolucja <a className="more" href="#/evolution">Odtwórz →</a></h2>
          <div className="list">
            {changes.slice(0, 6).map((c, i) => <ChangeLine key={i} c={c} />)}
            {!changes.length && <div className="dim">{d.snapshots.length > 1 ? "Brak zmian między dwoma ostatnimi snapshotami." : "Jeden snapshot. Zmiany pojawią się po kolejnej synchronizacji."}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
