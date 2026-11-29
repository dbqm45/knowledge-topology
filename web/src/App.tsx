import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, DEV_IDENTITIES, api, getApiKey, setApiKey } from "./api";
import { toScene } from "./engine/adapt";
import { thumbnails } from "./engine/area";
import { classOf } from "./engine/core";
import { CLASS_COLOR, TITLES, fmtDate } from "./i18n";
import { DataCtx, type AppData, type Me } from "./store";
import type { Change, Issue, Snapshot, Topology } from "./types";
import { Icon } from "./ui/Icons";
import Logo from "./ui/Logo";
import Palette from "./ui/Palette";
import AgentView from "./views/AgentView";
import AreaView from "./views/AreaView";
import EvolutionView from "./views/EvolutionView";
import HealthView from "./views/HealthView";
import IssuesView from "./views/IssuesView";
import OverviewView from "./views/OverviewView";
import SearchView from "./views/SearchView";
import SourcesView from "./views/SourcesView";
import UniverseView from "./views/UniverseView";

type Route = { view: string; arg: string | null };
const parse = (): Route => {
  const [view, ...rest] = window.location.hash.replace(/^#\/?/, "").split("/");
  return { view: view || "overview", arg: rest.length ? decodeURIComponent(rest.join("/")) : null };
};

const EXPLORE = ["overview", "universe", "health", "issues", "evolution"] as const;
const PLATFORM = ["sources", "agent"] as const;

const initials = (id: string) => id.replace(/^[a-z]+:/, "").split(/[-_.\s]/).map((s) => s[0]?.toUpperCase() ?? "").join("").slice(0, 2) || "?";

export default function App() {
  const [route, setRoute] = useState<Route>(parse);
  const [key, setKey] = useState(getApiKey());
  const [me, setMe] = useState<Me | null>(null);
  const [topology, setTopology] = useState<Topology | null>(null);
  const [prevTop, setPrevTop] = useState<Topology | null>(null);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [changes, setChanges] = useState<Change[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const on = () => { setRoute(parse()); setMenu(false); document.querySelector("main")?.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  useEffect(() => {
    const on = (ev: KeyboardEvent) => { if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") { ev.preventDefault(); setPalette((p) => !p); } };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  const go = useCallback((view: string, arg?: string | null) => {
    window.location.hash = "/" + view + (arg ? "/" + encodeURIComponent(arg) : "");
  }, []);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let alive = true;
    setError(null);
    api<Me>("/api/v1/me").then((m) => alive && setMe(m)).catch(() => alive && setMe(null));
    api<Topology>("/api/v1/topology?include_documents=true")
      .then((t) => { if (alive) setTopology(t); })
      .catch((e: ApiError) => {
        if (!alive) return;
        setTopology(null);
        setError(e.status === 404 ? "Brak snapshotu topologii. Uruchom najpierw `kt demo` albo `kt sync`." : `${e.message}${e.traceId ? ` (trace ${e.traceId})` : ""}`);
      });
    api<Issue[]>("/api/v1/issues?status=open,investigating,accepted").then((i) => alive && setIssues(i)).catch(() => alive && setIssues([]));
    api<Snapshot[]>("/api/v1/snapshots?limit=10").then((s) => {
      if (!alive) return;
      setSnapshots(s);
      if (s.length > 1) {
        api<Topology>(`/api/v1/topology?snapshot_id=${s[1].snapshot_id}&include_documents=true`).then((t) => alive && setPrevTop(t)).catch(() => alive && setPrevTop(null));
        api<{ changes: Change[] }>(`/api/v1/evolution/compare?from_snapshot_id=${s[1].snapshot_id}&to_snapshot_id=${s[0].snapshot_id}`)
          .then((c) => alive && setChanges(c.changes)).catch(() => alive && setChanges([]));
      } else { setPrevTop(null); setChanges([]); }
    }).catch(() => alive && setSnapshots([]));
    return () => { alive = false; };
  }, [key, tick]);

  const data = useMemo<AppData | null>(() => {
    if (!topology) return null;
    const scene = toScene(topology);
    const prev = prevTop ? { topology: prevTop, scene: toScene(prevTop) } : null;
    const nodeByKey = new Map(topology.nodes.map((n) => [n.stable_key, n]));
    const nodeById = new Map(topology.nodes.map((n) => [n.id, n]));
    return {
      me, topology, scene, prev, snapshots, changes, issues,
      thumbs: thumbnails(scene.areas),
      prevThumbs: prev ? thumbnails(prev.scene.areas) : {},
      areaByKey: new Map(scene.areas.map((a) => [a.key, a])),
      nodeByKey,
      areaOfIssue: (i) => (i.domain_id ? nodeById.get(i.domain_id) : undefined) ?? topology.nodes.find((n) => n.issue_ids.includes(i.id)),
      go, reload,
    };
  }, [topology, prevTop, me, snapshots, changes, issues, go, reload]);

  const switchKey = (k: string) => { setApiKey(k); setKey(k); setTopology(null); setPrevTop(null); };
  const identity = DEV_IDENTITIES.find((d) => d.key === key);
  const areaNav = data ? [...data.scene.areas].sort((a, b) => (a.health ?? 101) - (b.health ?? 101)) : [];
  const high = issues.filter((i) => i.severity === "high").length;
  const current = route.view === "area" ? "area/" + route.arg : route.view === "universe" ? "universe" : route.view;
  const areaLabel = route.view === "area" && route.arg ? data?.nodeByKey.get(route.arg)?.label : null;

  let body: JSX.Element;
  if (error) body = <div className="page"><div className="card"><h2>Knowledge Topology</h2><p className="error">{error}</p></div></div>;
  else if (!data) body = <div className="loading"><Logo size={56} variant="full" /><span>Ładowanie topologii wiedzy…</span></div>;
  else switch (route.view) {
    case "universe": body = <UniverseView focus={route.arg} />; break;
    case "area": body = route.arg ? <AreaView areaKey={route.arg} /> : <OverviewView />; break;
    case "health": body = <HealthView />; break;
    case "issues": body = <IssuesView focusId={route.arg} />; break;
    case "evolution": body = <EvolutionView />; break;
    case "sources": body = <SourcesView isAdmin={!!me?.roles.includes("admin")} />; break;
    case "agent": body = <AgentView />; break;
    case "search": body = <SearchView query={route.arg ?? ""} />; break;
    default: body = <OverviewView />;
  }

  return (
    <DataCtx.Provider value={data}>
      <div className="app">
        <aside className={`side${menu ? " open" : ""}`}>
          <a className="logo" href="#/overview" aria-label="Knowledge Topology, przegląd">
            <Logo size={34} variant="icon" />
            <div><b>Knowledge Topology</b><small>Observatory</small></div>
          </a>
          <nav className="nav" aria-label="Główne">
            <div className="grp">Eksploruj</div>
            {EXPLORE.map((v) => {
              const I = Icon[v];
              return <a key={v} href={`#/${v}`} aria-current={current === v ? "page" : undefined}><I />{TITLES[v]}{v === "issues" && high > 0 && <span className="count">{high}</span>}</a>;
            })}
            {areaNav.length > 0 && <div className="grp">Obszary wiedzy</div>}
            {areaNav.map((a) => (
              <a key={a.key} className="area" href={`#/area/${a.key}`} aria-current={current === "area/" + a.key ? "page" : undefined}>
                <i style={{ color: CLASS_COLOR[classOf(a)] }} /><span>{a.label}</span>
              </a>
            ))}
            <div className="grp">Platforma</div>
            {PLATFORM.map((v) => { const I = Icon[v]; return <a key={v} href={`#/${v}`} aria-current={current === v ? "page" : undefined}><I />{TITLES[v]}</a>; })}
          </nav>
          <div className="me">
            <div className="avatar">{initials(me?.id ?? identity?.label ?? "?")}</div>
            <div className="who">
              <span>{me?.id ?? "niezalogowany"}</span>
              <select aria-label="Przeglądaj jako" value={identity ? key : "custom"}
                      onChange={(e) => e.target.value === "custom" ? switchKey(prompt("Klucz API") || key) : switchKey(e.target.value)}>
                {DEV_IDENTITIES.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
                <option value="custom">Własny klucz API…</option>
              </select>
            </div>
          </div>
        </aside>
        {menu && <div className="scrim" onClick={() => setMenu(false)} />}
        <header className="top">
          <button className="menu-btn" onClick={() => setMenu((m) => !m)} aria-label="Menu"><Icon.menu /></button>
          <div className="crumb">{areaLabel ? <>Obszary wiedzy / <b>{areaLabel}</b></> : <>Knowledge Topology / <b>{TITLES[route.view] ?? TITLES.overview}</b></>}</div>
          <button className="search" onClick={() => setPalette(true)} aria-label="Szukaj">
            <Icon.search /><span className="txt">Szukaj obszaru, dokumentu, zgłoszenia…</span><span className="kbd">⌘K</span>
          </button>
          {topology && <span className="snap" title={`Algorytm ${topology.algorithm_version} · ${topology.embedding_model}`}>Snapshot {fmtDate(topology.created_at)}</span>}
        </header>
        <main className={route.view === "universe" ? "full-main" : undefined}>{body}</main>
      </div>
      {palette && <Palette onClose={() => setPalette(false)} />}
    </DataCtx.Provider>
  );
}
