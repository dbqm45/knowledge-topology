/** Topology API payload → the compact scene model the 3D engine draws. */
import type { Topology } from "../types";
import { METRIC_KEYS, type BodyArea, type MetricKey, type SceneData } from "./core";

export function toScene(t: Topology): SceneData {
  const docsByArea = new Map<string, BodyArea["docs"]>();
  Object.entries(t.documents ?? {}).forEach(([id, d]) => {
    if (!d.domain) return;
    const list = docsByArea.get(d.domain) ?? [];
    list.push({ id, t: d.title, f: d.flags ?? [], uri: d.uri });
    docsByArea.set(d.domain, list);
  });
  const areas: BodyArea[] = t.nodes
    .filter((n) => n.level === 1 || !n.parent_key)
    .map((n) => {
      const restricted = n.visibility === "partial" || !n.metrics || n.geometry?.shape_class === "restricted";
      const m = {} as Record<MetricKey, number>;
      METRIC_KEYS.forEach((k) => { m[k] = n.metrics?.[k]?.score ?? 70; });
      const docs = (docsByArea.get(n.stable_key) ?? []).sort((a, b) => a.id.localeCompare(b.id));
      return {
        key: n.stable_key,
        id: n.id,
        label: n.label,
        docs,
        size: Math.max(docs.length, n.document_count),
        health: n.health,
        chaos: restricted ? 0 : n.geometry?.chaos ?? 0,
        m,
        pos: [n.position?.[0] ?? 0, n.position?.[1] ?? 0],
        issues: n.issue_ids.length,
        why: (n.geometry?.explanations ?? []).map((e) => e.text),
        restricted,
      };
    });
  const keys = new Set(areas.map((a) => a.key));
  const edges = t.edges.filter((e) => keys.has(e.source) && keys.has(e.target)).map((e) => [e.source, e.target, e.weight] as [string, string, number | null]);
  return { areas, edges };
}
