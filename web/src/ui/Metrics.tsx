import { METRICS, type MetricName } from "../types";
import { METRIC_HELP_PL, METRIC_PL, barColor } from "../i18n";

export interface MetricValue { score: number | null; measured?: boolean; confidence?: number }

/** Eight metric bars; estimated (not measured) values are marked "szac.". */
export default function Metrics({ values }: { values: Partial<Record<MetricName, MetricValue>> | null }) {
  if (!values) return <p className="dim">Metryki ukryte: obszar widoczny częściowo.</p>;
  return (
    <div>
      {METRICS.map((k) => {
        const v = values[k], s = v?.score ?? null;
        return (
          <div className="metric" key={k} title={METRIC_HELP_PL[k] + (v?.confidence !== undefined ? ` Pewność ${v.confidence.toFixed(2)}.` : "")}>
            <span>{METRIC_PL[k]}{v && v.measured === false && <em> szac.</em>}</span>
            <span className="bar"><span style={{ width: `${s ?? 0}%`, background: barColor(s), boxShadow: `0 0 10px ${barColor(s)}` }} /></span>
            <output>{s === null ? "—" : Math.round(s)}</output>
          </div>
        );
      })}
    </div>
  );
}
