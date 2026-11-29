import { useEffect, useState } from "react";
import { api } from "../api";
import { reasonPL, titlePL } from "../i18n";
import type { SearchResult } from "../types";

const TOOLS: [string, string][] = [
  ["search_knowledge", "wyszukiwanie hybrydowe + reranker, dowody, źródła i ostrzeżenia w limicie tokenów"],
  ["get_document_context", "rozszerzenie trafienia o sąsiednie fragmenty (taniej niż cała strona)"],
  ["get_document", "cała strona (przycięta), awaryjnie"],
  ["get_related_knowledge", "linki, podobne dokumenty, duplikaty, konflikty"],
  ["list_knowledge_domains / get_knowledge_area", "zawężenie wyszukiwania do obszaru"],
  ["check_knowledge_conflicts", "podejrzewane sprzeczności dla pytania"],
  ["get_knowledge_health / get_knowledge_gaps", "profil jakości i luki obszaru"],
  ["get_knowledge_changes / compare_knowledge_snapshots", "co się zmieniło"],
];

export default function AgentView() {
  const [q, setQ] = useState("How many times are failed card payments retried?");
  const [budget, setBudget] = useState(1200);
  const [res, setRes] = useState<SearchResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async () => {
    setBusy(true); setErr(null);
    try { setRes(await api<SearchResult>("/api/v1/search", { method: "POST", body: JSON.stringify({ query: q, retrieval: { top_k: 5, max_tokens: budget } }) })); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  useEffect(() => { run(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const config = { mcpServers: { "knowledge-topology": { command: "kt", args: ["mcp"], env: { KT_MCP_API_KEY: "<klucz agenta>" } } } };
  return (
    <div className="page">
      <div className="head"><div><span className="eyebrow">Dostęp agentów</span><h1>Ta sama wiedza dla Twojego agenta, przez MCP</h1>
        <p>Agent dostaje kilka cytowanych fragmentów zamiast całych stron, w limicie tokenów, z ostrzeżeniami o konfliktach. Tożsamość pochodzi z klucza API połączenia, nigdy z argumentów narzędzi.</p></div></div>
      <div className="grid2">
        <div className="card">
          <h2>Sprawdź, co dostaje agent</h2>
          <form className="row-wrap" onSubmit={(e) => { e.preventDefault(); run(); }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: "1 1 100%" }} aria-label="Pytanie" />
            <label className="dim small">limit tokenów <input type="number" value={budget} min={200} step={100} onChange={(e) => setBudget(+e.target.value)} style={{ width: 90 }} /></label>
            <button className="btn primary" disabled={busy} style={{ marginLeft: "auto" }}>{busy ? "Szukam…" : "search_knowledge"}</button>
          </form>
          {err && <p className="error">{err}</p>}
          {res && (
            <>
              <div className="tok">
                <div><b>{res.usage.estimated_tokens}</b>tokenów kontekstu</div><div><b>{res.usage.returned_chunks}</b>fragmenty</div>
                <div><b>{res.results.length}</b>dokumenty</div><div><b>{res.usage.candidates}</b>kandydatów</div>
                <div><b>{res.usage.reranker ? `${res.usage.rerank_ms} ms` : "—"}</b>{res.usage.reranker ? `reranker · ${res.usage.reranked}` : "bez rerankera"}</div>
              </div>
              {res.warnings.map((w) => <div key={w.issue_id} className="quote"><span className={`sev ${w.severity}`}>ostrzeżenie</span> {titlePL(w.message)}</div>)}
              {res.results.map((r) => (
                <div key={r.document_id} className="quote ok">
                  <b>{r.title}</b> <span className="faint mono small">· {r.retrieval_reasons.map(reasonPL).join(", ")} · {r.score}</span>
                  {r.evidence.map((e) => <div key={e.chunk_id} className="dim" style={{ marginTop: 4 }}>{e.section && <span className="faint">{e.section}: </span>}{e.quote}</div>)}
                </div>
              ))}
            </>
          )}
        </div>
        <div className="card">
          <h2>Konfiguracja MCP (stdio)</h2>
          <pre className="code">{JSON.stringify(config, null, 2)}</pre>
          <div className="list" style={{ marginTop: 14 }}>{TOOLS.map(([n, t]) => <div key={n} className="change"><b className="mono">{n}</b> · {t}</div>)}</div>
          <p className="faint small">Zdalnie: <span className="mono">kt mcp --http</span> (Streamable HTTP, klucz w nagłówku <span className="mono">X-API-Key</span>).</p>
        </div>
      </div>
    </div>
  );
}
