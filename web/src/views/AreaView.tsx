import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { areaScene } from "../engine/area";
import { REDUCED, classOf } from "../engine/core";
import { CLASS_COLOR, CLASS_LABEL, FLAG_PL, agoPL, barColor, num, whyList, whyPL } from "../i18n";
import { useData } from "../store";
import type { AreaMap, DocEdge, Issue } from "../types";
import IssueItem from "../ui/IssueItem";
import Metrics from "../ui/Metrics";
import Stage, { hasWebGL } from "../ui/Stage";

interface Related { related_documents: { document_id: string; title: string; uri: string | null; relations: string[]; weight: number }[]; entities: { name: string; type: string }[] }

const FLAG_COLOR: Record<string, string> = { conflict: "#ff4f6d", duplicate: "#ff4f6d", stale: "#ffd166", stub: "#ffd166", isolated: "#95a2bf", unowned: "#95a2bf" };
const REL_PL: Record<string, string> = { link: "link", semantic: "semantyka", entity: "encje", duplicate: "duplikat", conflict: "konflikt", similar: "podobny" };

export default function AreaView({ areaKey }: { areaKey: string }) {
  const d = useData();
  const area = d.areaByKey.get(areaKey);
  const node = d.nodeByKey.get(areaKey);
  const [map, setMap] = useState<AreaMap | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [doc, setDoc] = useState<string | null>(null);
  const [edge, setEdge] = useState<DocEdge | null>(null);
  const [related, setRelated] = useState<Related | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [mode, setMode] = useState<"3d" | "2d">(hasWebGL ? "3d" : "2d");
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());

  useEffect(() => {
    setMap(null); setErr(null); setDoc(null); setEdge(null);
    api<AreaMap>(`/api/v1/domains/${areaKey}`).then(setMap).catch((e) => setErr(e.message));
  }, [areaKey]);
  useEffect(() => {
    setIssues([]);
    if (node && node.visibility === "full") api<Issue[]>(`/api/v1/issues?domain_id=${node.id}&status=open,investigating,accepted`).then(setIssues).catch(() => setIssues([]));
  }, [node]);
  useEffect(() => {
    setRelated(null);
    if (doc) api<Related>(`/api/v1/documents/${doc}/related`).then(setRelated).catch(() => setRelated(null));
    if (doc) rowRefs.current.get(doc)?.scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" });
  }, [doc]);

  const docs = useMemo(() => map ? Object.entries(map.documents).filter(([, x]) => x.domain === areaKey || !x.domain).sort((a, b) => b[1].flags.length - a[1].flags.length || a[1].title.localeCompare(b[1].title)) : [], [map, areaKey]);
  if (!area || !node) return <div className="page"><div className="card"><h2>Nie znaleziono obszaru</h2><p className="dim">Obszar nie istnieje w bieżącym snapshocie albo nie masz do niego dostępu. <a href="#/overview">Wróć do przeglądu</a>.</p></div></div>;
  const c = classOf(area);
  const selDoc = doc && map ? map.documents[doc] : null;

  return (
    <div className="page">
      <div className="head">
        <div>
          <span className="eyebrow">Obszar wiedzy</span>
          <h1>{area.label}</h1>
          <p>{area.size} dokumentów · {area.issues} zgłoszeń · <span className="pill" style={{ color: CLASS_COLOR[c] }}>{CLASS_LABEL[c]}{!area.restricted && ` · chaos ${num(area.chaos)}`}</span></p>
        </div>
        <a className="btn head-btn" href={`#/universe/${areaKey}`}>← Universe</a>
      </div>
      <div className="area-top">
        <div className="card area3d">
          {mode === "3d" ? (
            <Stage className="stage-fill" deps={[area]} setup={areaScene(area, (i) => { setDoc(area.docs[i]?.id ?? null); setEdge(null); })} />
          ) : (
            <DocMap2D map={map} doc={doc} edge={edge} onDoc={(x) => { setDoc(x); setEdge(null); }} onEdge={(e) => { setEdge(e); setDoc(null); }} />
          )}
          <span className="hint">{mode === "3d" ? "przeciągnij · scroll = zoom · kliknij jasny węzeł = dokument" : "kliknij dokument lub połączenie, aby zobaczyć szczegóły"}</span>
          <div className="seg glass" role="group" aria-label="Widok">
            {hasWebGL && <button className="chip" aria-pressed={mode === "3d"} onClick={() => setMode("3d")}>Bryła 3D</button>}
            <button className="chip" aria-pressed={mode === "2d"} onClick={() => setMode("2d")}>Mapa dokumentów</button>
          </div>
          <div className="flags"><span><i style={{ color: "var(--conflict)" }} />konflikt / duplikat</span><span><i style={{ color: "var(--stale)" }} />nieaktualny</span><span><i style={{ color: "#fff" }} />bez uwag</span></div>
        </div>
        <div className="card">
          {selDoc && doc ? (
            <div>
              <span className="eyebrow">Dokument</span>
              <h2 className="panel-title">{selDoc.title}</h2>
              <div className="row-wrap">{selDoc.flags.map((f) => <span key={f} className={`flag ${f}`}>{FLAG_PL[f] ?? f}</span>)}{!selDoc.flags.length && <span className="dim">bez uwag</span>}</div>
              <p className="dim small">Właściciel: {selDoc.owner ?? <span className="error">brak</span>} · aktualizacja {agoPL(selDoc.updated_at)}{selDoc.membership !== undefined && <> · przynależność {selDoc.membership.toFixed(2)}</>}</p>
              {selDoc.uri && <p><a href={selDoc.uri} target="_blank" rel="noreferrer">Otwórz w źródle ↗</a></p>}
              {selDoc.entities.length > 0 && <p className="dim small">Encje: {selDoc.entities.join(", ")}</p>}
              {selDoc.issue_ids.length > 0 && <div className="actions">{selDoc.issue_ids.map((i, k) => <a key={i} className="btn" href={`#/issues/${i}`}>Zgłoszenie {k + 1} →</a>)}</div>}
              {related && related.related_documents.length > 0 && (
                <>
                  <div className="eyebrow" style={{ margin: "16px 0 8px" }}>Powiązana wiedza</div>
                  <div className="list">
                    {related.related_documents.slice(0, 6).map((r) => (
                      <button key={r.document_id} className="item" onClick={() => map?.documents[r.document_id] ? setDoc(r.document_id) : r.uri && window.open(r.uri, "_blank")}>
                        <div className="t">{r.title}</div>
                        <div className="top-row">{r.relations.map((x) => REL_PL[x] ?? x).join(", ")} · {r.weight.toFixed(2)}</div>
                      </button>
                    ))}
                  </div>
                </>
              )}
              <div className="actions"><button className="btn" onClick={() => setDoc(null)}>← Kondycja obszaru</button></div>
            </div>
          ) : edge && map ? (
            <div>
              <span className="eyebrow">Dlaczego te dokumenty są połączone</span>
              <h2 className="panel-title">{map.documents[edge.source]?.title} ↔ {map.documents[edge.target]?.title}</h2>
              <p className="dim small">W = 0,55·semantyka + 0,20·encje + 0,15·linki + 0,10·kontekst = <b>{edge.weight.toFixed(3)}</b></p>
              {(["semantic", "entity", "link", "context"] as const).map((k) => (
                <div className="metric" key={k}>
                  <span>{{ semantic: "Semantyka", entity: "Encje", link: "Linki", context: "Kontekst" }[k]}</span>
                  <span className="bar"><span style={{ width: `${edge.signals[k] * 100}%`, background: "#6aa8ff" }} /></span>
                  <output>{edge.signals[k].toFixed(2)}</output>
                </div>
              ))}
              <p className="faint small">Surowe podobieństwo cosinusowe: {edge.signals.cosine.toFixed(3)}. Sygnał semantyczny jest liczony względem tła korpusu.</p>
              <div className="actions"><button className="btn" onClick={() => setEdge(null)}>← Kondycja obszaru</button></div>
            </div>
          ) : (
            <>
              <div className="health"><b style={{ color: barColor(area.health) }}>{area.health === null ? "—" : Math.round(area.health)}</b><span>/100 health</span></div>
              <div className="faint small" style={{ marginBottom: 8 }}>Wskaźnik zbiorczy; decydują poszczególne wymiary.</div>
              <Metrics values={node.metrics} />
              <div className="eyebrow" style={{ margin: "16px 0 8px" }}>Dlaczego ma taki kształt</div>
              <ul className="why">{area.why.length ? whyList(area.why).map((w, i) => <li key={i}>{w}</li>) : <li>Regularny kształt: brak istotnych deformacji.</li>}</ul>
            </>
          )}
        </div>
      </div>
      <div className="grid2">
        <div className="card scroll-x">
          <h2>Dokumenty</h2>
          {err && <p className="error">{err}</p>}
          {!map && !err && <p className="dim">Ładowanie…</p>}
          {map && (
            <table>
              <thead><tr><th>Dokument</th><th>Flagi</th><th>Właściciel</th><th>Aktualizacja</th></tr></thead>
              <tbody>
                {docs.map(([id, x]) => (
                  <tr key={id} ref={(el) => { if (el) rowRefs.current.set(id, el); }} className={id === doc ? "hl" : undefined} onClick={() => { setDoc(id); setEdge(null); }} style={{ cursor: "pointer" }}>
                    <td>{x.title}</td>
                    <td>{x.flags.length ? x.flags.map((f) => <span key={f} className={`flag ${f}`}>{FLAG_PL[f] ?? f}</span>) : <span className="faint">—</span>}</td>
                    <td className="dim">{x.owner ?? <span className="error">brak</span>}</td>
                    <td className="dim mono">{agoPL(x.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card">
          <h2>Zgłoszenia w obszarze <a className="more" href="#/issues">Wszystkie →</a></h2>
          <div className="list">
            {issues.slice(0, 8).map((i) => <IssueItem key={i.id} issue={i} onClick={() => d.go("issues", i.id)} />)}
            {!issues.length && <div className="dim">Brak otwartych zgłoszeń.</div>}
          </div>
          {map && map.external_links.length > 0 && (
            <>
              <div className="eyebrow" style={{ margin: "18px 0 8px" }}>Połączenia z innymi obszarami</div>
              <div className="list">
                {map.external_links.slice(0, 6).map((l, i) => (
                  <a key={i} className="item" href={l.domain ? `#/area/${l.domain}` : undefined}>
                    <div className="t">{map.documents[l.from]?.title} → {l.title}</div>
                    <div className="top-row">{l.domain ? d.nodeByKey.get(l.domain)?.label ?? "inny obszar" : "bez obszaru"} · waga {l.weight.toFixed(2)}</div>
                  </a>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** 2D document map of one area: outline from the Geometry Engine, documents at their local positions. */
function DocMap2D({ map, doc, edge, onDoc, onEdge }: { map: AreaMap | null; doc: string | null; edge: DocEdge | null; onDoc: (id: string | null) => void; onEdge: (e: DocEdge) => void }) {
  const geo = map?.domain.geometry;
  const extent = useMemo(() => geo ? Math.max(geo.radius * 1.3, ...geo.islands.map((i) => Math.hypot(...i.center) + i.radius + 0.3)) : 3, [geo]);
  if (!map || !geo) return <div className="nogl">Ładowanie mapy…</div>;
  const color = { regular: "#3ee8f0", deformed: "#b46cff", tangled: "#ff7a45", restricted: "#7b88a6" }[geo.shape_class];
  const u = extent / 100;
  const path = (pts: [number, number][]) => "M" + pts.map(([x, y]) => `${x},${-y}`).join("L") + "Z";
  return (
    <svg className="docmap" viewBox={`${-extent} ${-extent} ${2 * extent} ${2 * extent}`} onClick={() => onDoc(null)} role="img" aria-label={`Mapa dokumentów obszaru ${map.domain.label}`}>
      <defs><radialGradient id="dm-fill"><stop offset="0" stopColor={color} stopOpacity=".16" /><stop offset="1" stopColor={color} stopOpacity=".02" /></radialGradient></defs>
      <path d={path(geo.outline)} fill="url(#dm-fill)" stroke={color} strokeOpacity={geo.boundary_opacity} strokeWidth={u * 0.5} />
      {geo.islands.map((is, i) => <circle key={i} cx={is.center[0]} cy={-is.center[1]} r={is.radius} fill="url(#dm-fill)" stroke={color} strokeWidth={u * 0.4} />)}
      {geo.explanations.filter((e) => e.angle !== undefined).map((e, i) => {
        const r = geo.radius * 1.08;
        return <circle key={i} cx={r * Math.cos(e.angle!)} cy={-r * Math.sin(e.angle!)} r={u * 1.5} fill={e.feature === "dent" ? "#ffd166" : "#ff4f6d"} opacity={0.9}><title>{whyPL(e.text)}</title></circle>;
      })}
      {map.edges.map((e, i) => {
        const a = map.documents[e.source]?.local, b = map.documents[e.target]?.local;
        if (!a || !b) return null;
        const sel = edge === e;
        return (
          <g key={i} style={{ cursor: "pointer" }} onClick={(ev) => { ev.stopPropagation(); onEdge(e); }}>
            <line x1={a[0]} y1={-a[1]} x2={b[0]} y2={-b[1]} stroke={e.signals.link ? "#6aa8ff" : "#95a2bf"} strokeOpacity={sel ? 1 : 0.15 + 0.6 * e.weight}
                  strokeWidth={u * (sel ? 0.7 : 0.25 + e.weight * 0.6)} strokeDasharray={e.signals.link ? undefined : `${u} ${u * 0.7}`} />
            <line x1={a[0]} y1={-a[1]} x2={b[0]} y2={-b[1]} stroke="transparent" strokeWidth={u * 2.2} />
          </g>
        );
      })}
      {Object.entries(map.documents).map(([id, info]) => {
        if (!info.local) return null;
        const flag = info.flags.find((f) => FLAG_COLOR[f]);
        const sel = id === doc;
        return (
          <g key={id} transform={`translate(${info.local[0]},${-info.local[1]})`} style={{ cursor: "pointer" }} onClick={(ev) => { ev.stopPropagation(); onDoc(id); }}>
            {flag && <circle r={u * 3.8} fill="none" stroke={FLAG_COLOR[flag]} strokeWidth={u * 0.45} strokeDasharray={flag === "stale" ? `${u} ${u * 0.6}` : undefined} />}
            <circle r={u * (sel ? 2.8 : 2.1)} fill={sel ? "#fff" : "#e8eefc"} style={{ filter: "drop-shadow(0 0 3px rgba(255,255,255,.6))" }} />
            <text y={u * 7} textAnchor="middle" fill="#c9d6f2" fontSize={u * 3.6}>{info.title.length > 30 ? info.title.slice(0, 28) + "…" : info.title}</text>
          </g>
        );
      })}
    </svg>
  );
}
