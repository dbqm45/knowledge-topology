import { useEffect, useState } from "react";
import { api } from "../api";
import { barColor, reasonPL, titlePL } from "../i18n";
import { useData } from "../store";
import type { SearchResult } from "../types";

export default function SearchView({ query }: { query: string }) {
  const d = useData();
  const [res, setRes] = useState<SearchResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState(query);
  useEffect(() => {
    setRes(null); setErr(null); setQ(query);
    if (query) api<SearchResult>("/api/v1/search", { method: "POST", body: JSON.stringify({ query, retrieval: { top_k: 10 } }) }).then(setRes).catch((e) => setErr(e.message));
  }, [query]);
  return (
    <div className="page">
      <div className="head"><div><span className="eyebrow">Wyszukiwanie</span><h1>{query ? `„${query}”` : "Zadaj pytanie wiedzy"}</h1>
        <p>Wyszukiwanie hybrydowe (semantyka + słowa kluczowe + encje) z cytowanymi fragmentami. Widzisz tylko to, do czego masz dostęp.</p></div></div>
      <form className="row-wrap" onSubmit={(e) => { e.preventDefault(); if (q.trim()) d.go("search", q.trim()); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Np. ile razy ponawiamy nieudane płatności kartą?" style={{ flex: "1 1 360px" }} aria-label="Zapytanie" />
        <button className="btn primary">Szukaj</button>
      </form>
      {err && <p className="error">{err}</p>}
      {query && !res && !err && <p className="dim">Szukam…</p>}
      {res && (
        <div className="grid2">
          <div className="card">
            <h2>Wyniki <span className="hint-inline">{res.results.length} dokumentów · ~{res.usage.estimated_tokens} tokenów</span></h2>
            {res.warnings.map((w) => <div key={w.issue_id} className="quote"><span className={`sev ${w.severity}`}>ostrzeżenie</span> {titlePL(w.message)} <a href={`#/issues/${w.issue_id}`}>zgłoszenie →</a></div>)}
            {res.results.map((r) => (
              <div key={r.document_id} className="quote ok">
                {r.uri ? <a href={r.uri} target="_blank" rel="noreferrer"><b>{r.title}</b> ↗</a> : <b>{r.title}</b>} <span className="faint mono small">· {r.retrieval_reasons.map(reasonPL).join(", ")} · {r.score}</span>
                {r.evidence.map((e) => <div key={e.chunk_id} className="dim" style={{ marginTop: 4 }}>{e.section && <span className="faint">{e.section}: </span>}{e.quote}</div>)}
              </div>
            ))}
            {!res.results.length && <div className="dim">Brak wyników.</div>}
          </div>
          <div className="card">
            <h2>Powiązane obszary</h2>
            <div className="list">
              {res.related_areas.map((a) => (
                <a key={a.domain_id} className="item" href={`#/area/${a.stable_key}`}>
                  <div className="t">{a.label ?? a.stable_key}</div>
                  <div className="top-row">health <span style={{ color: barColor(a.health) }}>{a.health === null ? "—" : Math.round(a.health)}</span></div>
                </a>
              ))}
            </div>
            {res.related_entities.length > 0 && <>
              <div className="eyebrow" style={{ margin: "16px 0 8px" }}>Encje</div>
              <div className="row-wrap">{res.related_entities.map((e) => <span key={e.id} className="pill" style={{ color: "var(--ink-dim)" }}>{e.name} · {e.mentions}</span>)}</div>
            </>}
          </div>
        </div>
      )}
    </div>
  );
}
