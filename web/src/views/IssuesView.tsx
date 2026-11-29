import { useEffect, useMemo, useState } from "react";
import { api, qs } from "../api";
import { STATUS_PL, SEV_PL, TYPE_PL, agoPL, num, recPL, titlePL } from "../i18n";
import { useData } from "../store";
import type { Issue } from "../types";
import IssueItem from "../ui/IssueItem";

const STATUSES = ["open", "investigating", "accepted", "resolved", "dismissed"];
const ACTIONS: [string, string][] = [["investigating", "W trakcie"], ["accepted", "Zaakceptuj"], ["resolved", "Rozwiązane"], ["dismissed", "Odrzuć"], ["open", "Otwórz ponownie"]];

export default function IssuesView({ focusId }: { focusId: string | null }) {
  const d = useData();
  const [issues, setIssues] = useState<Issue[]>([]);
  const [detail, setDetail] = useState<Issue | null>(null);
  const [status, setStatus] = useState("open,investigating,accepted");
  const [severity, setSeverity] = useState("");
  const [type, setType] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const load = () => api<Issue[]>("/api/v1/issues" + qs({ status, severity })).then(setIssues).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [status, severity]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => issues.filter((i) => !type || i.issue_type === type), [issues, type]);
  const sel = focusId ?? list[0]?.id ?? null;
  useEffect(() => {
    setDetail(null);
    if (sel) api<Issue>(`/api/v1/issues/${sel}`).then(setDetail).catch((e) => setErr(e.message));
  }, [sel]);
  const patch = async (s: string, assign?: boolean) => {
    if (!detail) return;
    try {
      await api(`/api/v1/issues/${detail.id}`, { method: "PATCH", body: JSON.stringify(assign ? { assigned_to: d.me?.id } : { status: s }) });
      setDetail(await api<Issue>(`/api/v1/issues/${detail.id}`));
      load(); d.reload();
    } catch (e) { setErr((e as Error).message); }
  };
  const types = Array.from(new Set(issues.map((i) => i.issue_type))).sort();
  const area = detail ? d.areaOfIssue(detail) : undefined;
  return (
    <div className="page">
      <div className="head"><div><span className="eyebrow">Zgłoszenia</span><h1>Problemy z dowodami i rekomendacją</h1>
        <p>Platforma nie zmienia dokumentacji sama. Właściciele decydują, a każda zmiana statusu trafia do audytu. Pewność dotyczy wykrycia, nie prawdy.</p></div></div>
      {err && <p className="error">{err}</p>}
      <div className="filters">
        <button className="chip" aria-pressed={!type} onClick={() => setType("")}>Wszystkie · {issues.length}</button>
        {types.map((t) => <button key={t} className="chip" aria-pressed={type === t} onClick={() => setType(t)}>{TYPE_PL[t] ?? t} · {issues.filter((i) => i.issue_type === t).length}</button>)}
        <span className="spacer" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="open,investigating,accepted">Aktywne</option>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_PL[s]}</option>)}
          <option value="">Wszystkie statusy</option>
        </select>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label="Waga">
          <option value="">Każda waga</option>{["high", "medium", "low"].map((s) => <option key={s} value={s}>{SEV_PL[s]}</option>)}
        </select>
      </div>
      <div className="issues">
        <div className="list">
          {list.map((i) => <IssueItem key={i.id} issue={i} area={d.areaOfIssue(i)?.label} selected={i.id === sel} onClick={() => d.go("issues", i.id)} />)}
          {!list.length && <div className="card dim">Brak zgłoszeń dla tych filtrów.</div>}
        </div>
        <div className="card sticky">
          {detail ? (
            <>
              <div className="row-wrap">
                <span className={`sev ${detail.severity}`}>{SEV_PL[detail.severity]}</span>
                <span className="pill" style={{ color: "var(--ink-dim)" }}>{TYPE_PL[detail.issue_type] ?? detail.issue_type}</span>
                <span className="pill" style={{ color: detail.status === "resolved" ? "var(--coherent)" : detail.status === "dismissed" ? "var(--ink-faint)" : "var(--stale)" }}>{STATUS_PL[detail.status] ?? detail.status}</span>
              </div>
              <h2 className="panel-title">{titlePL(detail.title)}</h2>
              <div className="dim small">{area && <>Obszar: <a href={`#/area/${area.stable_key}`}>{area.label}</a> · </>}pewność detekcji {num(detail.confidence)}{detail.assigned_to && <> · przypisane: {detail.assigned_to}</>}</div>
              {detail.evidence.quotes && detail.evidence.quotes.length > 0 ? (
                <>
                  <div className="eyebrow" style={{ marginTop: 16 }}>Dowody</div>
                  {detail.evidence.quotes.map((q, k) => {
                    const doc = detail.documents?.find((x) => x.document_id === q.document_id);
                    return <div key={k} className="quote">„{q.quote}”<small>{doc?.uri ? <a href={doc.uri} target="_blank" rel="noreferrer">{doc.title} ↗</a> : doc?.title} · aktualizacja {agoPL(doc?.updated_at)} · właściciel {doc?.owner ?? "brak"}</small></div>;
                  })}
                </>
              ) : (
                <>
                  <div className="eyebrow" style={{ marginTop: 16 }}>Dokumenty</div>
                  <ul className="why" style={{ marginTop: 8 }}>
                    {detail.documents?.map((x) => <li key={x.document_id}>{x.uri ? <a href={x.uri} target="_blank" rel="noreferrer"><b>{x.title}</b> ↗</a> : <b>{x.title}</b>} · właściciel {x.owner ?? "brak"} · aktualizacja {agoPL(x.updated_at)}</li>)}
                  </ul>
                </>
              )}
              <div className="eyebrow" style={{ marginTop: 14 }}>Rekomendacja</div>
              <p className="dim" style={{ margin: "6px 0 0" }}>{recPL(detail.recommendation)}</p>
              <div className="actions">
                {d.me && detail.assigned_to !== d.me.id && <button className="btn primary" onClick={() => patch("", true)}>Przypisz do mnie</button>}
                {ACTIONS.filter(([s]) => s !== detail.status).map(([s, l]) => <button key={s} className="btn" onClick={() => patch(s)}>{l}</button>)}
              </div>
            </>
          ) : <div className="dim">Wybierz zgłoszenie.</div>}
        </div>
      </div>
    </div>
  );
}
