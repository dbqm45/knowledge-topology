import { useMemo } from "react";
import { classOf } from "../engine/core";
import { CLASS_LABEL, METRIC_HELP_PL, METRIC_PL, barColor, cellBg } from "../i18n";
import { useData } from "../store";
import { METRICS } from "../types";

export default function HealthView() {
  const d = useData();
  const rows = useMemo(() => [...d.scene.areas].sort((a, b) => (a.health ?? 101) - (b.health ?? 101)), [d.scene]);
  return (
    <div className="page">
      <div className="head"><div><span className="eyebrow">Kondycja wiedzy</span><h1>Osiem wymiarów, bez jednej ukrytej oceny</h1>
        <p>Kursywa oznacza wartość szacowaną (heurystyka albo brak wzorca oczekiwanej wiedzy). Najedź na nagłówek, żeby zobaczyć, jak liczony jest wymiar. Kliknij wiersz, aby otworzyć obszar.</p></div></div>
      <div className="card scroll-x">
        <table className="matrix">
          <thead><tr><th>Obszar</th>{METRICS.map((m) => <th key={m} title={METRIC_HELP_PL[m]}>{METRIC_PL[m]}</th>)}<th>Health</th></tr></thead>
          <tbody>
            {rows.map((a) => {
              const n = d.nodeByKey.get(a.key);
              return (
                <tr key={a.key} onClick={() => d.go("area", a.key)} style={{ cursor: "pointer" }}>
                  <td><div className="ar">{d.thumbs[a.key] ? <img src={d.thumbs[a.key]} alt="" /> : <span className="ph" />}<div><b>{a.label}</b><br /><span className="faint small">{a.size} dok. · {CLASS_LABEL[classOf(a)]}</span></div></div></td>
                  {METRICS.map((m) => {
                    const v = n?.metrics?.[m];
                    const s = v?.score ?? null;
                    return <td key={m} className="c" title={v ? `pewność ${v.confidence.toFixed(2)} · próbka ${v.sample_size}` : "ukryte"}
                               style={{ background: cellBg(s), color: barColor(s), fontStyle: v && !v.measured ? "italic" : undefined }}>{s === null ? "—" : Math.round(s)}</td>;
                  })}
                  <td className="c" style={{ color: barColor(a.health) }}>{a.health === null ? "—" : Math.round(a.health)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
