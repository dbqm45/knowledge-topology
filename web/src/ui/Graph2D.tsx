import { useMemo, useState } from "react";
import { classOf } from "../engine/core";
import { CLASS_COLOR } from "../i18n";
import { useData } from "../store";

const HEX = { regular: "#3ee8f0", deformed: "#b46cff", tangled: "#ff7a45", restricted: "#7b88a6" } as const;

/** Analytical 2D view of the same areas: circles sized by documents, edges weighted, same selection. */
export default function Graph2D({ selectedKey, onSelect, onOpen }: { selectedKey: string | null; onSelect: (k: string | null) => void; onOpen: (k: string) => void }) {
  const { scene, topology } = useData();
  const [hoverEdge, setHoverEdge] = useState<number | null>(null);
  const areas = scene.areas;
  const rOf = (n: number) => 0.35 + Math.sqrt(n) * 0.35;
  const box = useMemo(() => {
    const xs = areas.flatMap((a) => [a.pos[0] - rOf(a.size) * 2, a.pos[0] + rOf(a.size) * 2]);
    const ys = areas.flatMap((a) => [-a.pos[1] - rOf(a.size) * 2, -a.pos[1] + rOf(a.size) * 2.6]);
    const pad = 1;
    return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + 2 * pad, h: Math.max(...ys) - Math.min(...ys) + 2 * pad };
  }, [areas]);
  const byKey = new Map(areas.map((a) => [a.key, a]));
  const u = Math.max(box.w, box.h) / 100;
  return (
    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="graph2d" onClick={() => onSelect(null)} role="img" aria-label="Graf obszarów wiedzy i zależności między nimi">
      <defs>
        {areas.map((a) => (
          <radialGradient key={a.key} id={`g2-${a.key}`}><stop offset="0" stopColor={HEX[classOf(a)]} stopOpacity=".35" /><stop offset="1" stopColor={HEX[classOf(a)]} stopOpacity=".04" /></radialGradient>
        ))}
      </defs>
      {topology.edges.map((e, i) => {
        const a = byKey.get(e.source), b = byKey.get(e.target);
        if (!a || !b) return null;
        const dx = b.pos[0] - a.pos[0], dy = -b.pos[1] + a.pos[1], len = Math.hypot(dx, dy) || 1;
        const ra = rOf(a.size) * 1.05, rb = rOf(b.size) * 1.05;
        const [x1, y1, x2, y2] = [a.pos[0] + (dx / len) * ra, -a.pos[1] + (dy / len) * ra, b.pos[0] - (dx / len) * rb, -b.pos[1] - (dy / len) * rb];
        return (
          <g key={i} onMouseEnter={() => setHoverEdge(i)} onMouseLeave={() => setHoverEdge(null)}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#6aa8ff" strokeOpacity={0.2 + 0.6 * (e.weight ?? 0.3)} strokeWidth={u * (0.15 + 0.45 * (e.weight ?? 0.3))} strokeLinecap="round" />
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={u * 3} />
            {hoverEdge === i && <text x={(x1 + x2) / 2} y={(y1 + y2) / 2} fill="#e8eefc" fontSize={u * 1.6} textAnchor="middle">{e.edge_count !== null ? `${e.edge_count} powiązań dokumentów · waga ${(e.weight ?? 0).toFixed(2)}` : "powiązane"}</text>}
          </g>
        );
      })}
      {areas.map((a) => {
        const r = rOf(a.size), sel = a.key === selectedKey, c = classOf(a);
        return (
          <g key={a.key} transform={`translate(${a.pos[0]},${-a.pos[1]})`} style={{ cursor: "pointer" }}
             onClick={(ev) => { ev.stopPropagation(); onSelect(a.key); }} onDoubleClick={() => onOpen(a.key)}>
            <circle r={r * 1.5} fill={`url(#g2-${a.key})`} />
            <circle r={r} fill="none" stroke={HEX[c]} strokeWidth={u * (sel ? 0.7 : 0.35)} strokeDasharray={a.restricted ? `${u} ${u}` : undefined} />
            <text y={r + u * 3} textAnchor="middle" fill="#e8eefc" fontSize={u * 1.7} fontWeight={600} fontFamily="Space Grotesk, sans-serif">{a.label}</text>
            <text y={r + u * 5} textAnchor="middle" fill={CLASS_COLOR[c].startsWith("var") ? "#95a2bf" : CLASS_COLOR[c]} fontSize={u * 1.35} fontFamily="JetBrains Mono, monospace">
              {a.size} dok. · {a.health === null ? "dostęp ograniczony" : `health ${Math.round(a.health)}`} · {a.issues} zgł.
            </text>
          </g>
        );
      })}
    </svg>
  );
}
