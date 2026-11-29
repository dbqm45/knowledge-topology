import { useEffect, useState } from "react";
import { api } from "../api";
import { fmtDate } from "../i18n";
import { useData } from "../store";

interface Source { id: string; name: string; connector_type: string; status: string; last_synced_at: string | null; last_error: string | null; documents: number; config: Record<string, unknown> }
const CONN_PL: Record<string, string> = { filesystem: "Folder Markdown / HTML", confluence: "Confluence Cloud" };

export default function SourcesView({ isAdmin }: { isAdmin: boolean }) {
  const d = useData();
  const [sources, setSources] = useState<Source[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [path, setPath] = useState("");
  const [name, setName] = useState("");
  const load = () => api<Source[]>("/api/v1/sources").then(setSources).catch((e) => setErr(e.message));
  useEffect(() => { if (isAdmin) load(); }, [isAdmin]);
  const head = (
    <div className="head"><div><span className="eyebrow">Źródła</span><h1>Skąd pochodzi wiedza</h1>
      <p>Konektory sprowadzają każde źródło do tego samego modelu dokumentu (struktura, wersje, uprawnienia). Synchronizacja jest przyrostowa, a okresowe pełne uzgodnienie wykrywa usunięte strony.</p></div></div>
  );
  if (!isAdmin) return <div className="page">{head}<div className="card dim">Zarządzanie źródłami wymaga roli administratora. Przełącz tożsamość w lewym dolnym rogu.</div></div>;
  const sync = async (id: string, full: boolean) => {
    await api(`/api/v1/sources/${id}/sync?full=${full}`, { method: "POST" });
    setMsg("Synchronizacja działa w tle. Topologia przebuduje się sama, jeśli treść się zmieniła.");
    setTimeout(() => { load(); d.reload(); }, 2500);
  };
  const rebuild = async () => {
    setMsg("Przebudowa topologii…");
    await api("/api/v1/topology/rebuild", { method: "POST" });
    setMsg("Zbudowano nowy snapshot."); d.reload();
  };
  const add = async () => {
    try {
      await api("/api/v1/sources", { method: "POST", body: JSON.stringify({ connector_type: "filesystem", name: name || path, config: { path } }) });
      setMsg("Dodano źródło; trwa pierwsza synchronizacja."); setPath(""); setName(""); setTimeout(load, 2000);
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <div className="page">
      {head}
      {err && <p className="error">{err}</p>}{msg && <p className="note">{msg}</p>}
      <div className="card scroll-x">
        <table>
          <thead><tr><th>Źródło</th><th>Typ</th><th>Dokumenty</th><th>Stan</th><th>Ostatnia synchronizacja</th><th /></tr></thead>
          <tbody>
            {sources.map((s) => (
              <tr key={s.id}>
                <td><b>{s.name}</b><br /><span className="faint mono small">{String(s.config.base_url ?? s.config.path ?? "")}</span></td>
                <td>{CONN_PL[s.connector_type] ?? s.connector_type}</td>
                <td className="mono">{s.documents}</td>
                <td><span className="pill" style={{ color: s.status === "ok" ? "var(--coherent)" : "var(--stale)" }}>{s.status === "ok" ? "OK" : s.status}</span>{s.last_error && <div className="error small">{s.last_error}</div>}</td>
                <td className="mono dim">{fmtDate(s.last_synced_at, true)}</td>
                <td><div className="row-wrap"><button className="btn" onClick={() => sync(s.id, false)}>Synchronizuj</button><button className="btn" onClick={() => sync(s.id, true)}>Pełna</button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="actions"><button className="btn" onClick={rebuild}>Przebuduj topologię teraz</button></div>
      </div>
      <div className="card">
        <h2>Dodaj folder (Markdown / HTML)</h2>
        <div className="row-wrap">
          <input placeholder="Nazwa" value={name} onChange={(e) => setName(e.target.value)} />
          <input placeholder="Ścieżka na serwerze, np. C:\docs\wiki" value={path} onChange={(e) => setPath(e.target.value)} style={{ flex: "1 1 320px" }} />
          <button className="btn primary" onClick={add} disabled={!path}>Dodaj i synchronizuj</button>
        </div>
        <p className="faint small">Źródła Confluence Cloud dodaje się z CLI (poświadczenia zostają w zmiennych środowiskowych): <span className="mono">kt source add confluence --name ENG --base-url https://twoja-firma.atlassian.net --email bot@firma.pl --spaces ENG</span></p>
      </div>
    </div>
  );
}
