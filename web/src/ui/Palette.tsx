import { useEffect, useMemo, useRef, useState } from "react";
import { TITLES, titlePL } from "../i18n";
import { useData } from "../store";

interface Entry { label: string; kind: string; run: () => void }

/** ⌘K command palette: views, areas, documents, issues; free text runs a knowledge search. */
export default function Palette({ onClose }: { onClose: () => void }) {
  const data = useData();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const nav = (h: string) => { window.location.hash = h; onClose(); };
  const all = useMemo<Entry[]>(() => {
    const out: Entry[] = ["overview", "universe", "health", "issues", "evolution", "sources", "agent"].map((v) => ({ label: TITLES[v], kind: "widok", run: () => nav("/" + v) }));
    if (!data) return out;
    data.scene.areas.forEach((a) => out.push({ label: a.label, kind: "obszar", run: () => nav("/area/" + a.key) }));
    data.scene.areas.forEach((a) => a.docs.forEach((d) => out.push({ label: d.t, kind: "dokument · " + a.label, run: () => nav(`/area/${a.key}`) })));
    data.issues.forEach((i) => out.push({ label: titlePL(i.title), kind: "zgłoszenie", run: () => nav("/issues/" + i.id) }));
    return out;
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    const hits = all.filter((p) => !s || p.label.toLowerCase().includes(s) || p.kind.includes(s)).slice(0, 11);
    if (s) hits.push({ label: `Szukaj w wiedzy: „${q.trim()}”`, kind: "wyszukiwanie", run: () => nav("/search/" + encodeURIComponent(q.trim())) });
    return hits;
  }, [q, all]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setIdx(0), [q]);
  return (
    <div className="palette" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="box glass" role="dialog" aria-label="Szukaj">
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Szukaj obszaru, dokumentu, zgłoszenia lub zadaj pytanie…" autoComplete="off"
               role="combobox" aria-expanded="true" aria-controls="pal-list"
               onKeyDown={(e) => {
                 if (e.key === "ArrowDown") { setIdx((i) => Math.min(items.length - 1, i + 1)); e.preventDefault(); }
                 else if (e.key === "ArrowUp") { setIdx((i) => Math.max(0, i - 1)); e.preventDefault(); }
                 else if (e.key === "Enter") items[idx]?.run();
                 else if (e.key === "Escape") onClose();
               }} />
        <ul id="pal-list" role="listbox">
          {items.map((p, i) => (
            <li key={i}><button role="option" aria-selected={i === idx} onMouseEnter={() => setIdx(i)} onClick={p.run}>{p.label}<small>{p.kind}</small></button></li>
          ))}
          {!items.length && <li className="dim" style={{ padding: 10 }}>Brak wyników</li>}
        </ul>
      </div>
    </div>
  );
}
