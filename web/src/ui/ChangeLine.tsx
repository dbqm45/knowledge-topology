import { CHANGE_PL, METRIC_PL } from "../i18n";
import type { Change, MetricName } from "../types";

/** One evolution change, phrased for people ("Payments: spójność 83 → 37"). */
export default function ChangeLine({ c }: { c: Change }) {
  const deltas = Object.entries(c.metric_delta ?? {}).sort((a, b) => Math.abs(b[1].delta) - Math.abs(a[1].delta)).slice(0, 3);
  return (
    <div className="change">
      <b>{CHANGE_PL[c.type] ?? c.type}:</b> <a href={`#/area/${c.stable_key}`}>{c.label}</a>
      {c.previous_label && c.previous_label !== c.label && <span className="dim"> (wcześniej „{c.previous_label}”)</span>}
      {!!c.document_delta && <span> · dokumenty {c.document_delta > 0 ? "+" : ""}{c.document_delta}</span>}
      {c.health?.from != null && c.health?.to != null && <span> · health {Math.round(c.health.from)} → {Math.round(c.health.to)}</span>}
      {deltas.length > 0 && (
        <div className="deltas">
          {deltas.map(([m, d]) => (
            <span key={m} className={d.delta < 0 ? "down" : "up"}>{METRIC_PL[m as MetricName] ?? m} {Math.round(d.from)} → {Math.round(d.to)}</span>
          ))}
        </div>
      )}
    </div>
  );
}
