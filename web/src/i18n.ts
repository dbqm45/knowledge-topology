/**
 * Polish UI strings. The backend produces English titles/explanations (stable, testable identifiers);
 * the UI translates the known patterns and falls back to the original text.
 */
import type { MetricName } from "./types";

export const METRIC_PL: Record<MetricName, string> = {
  cohesion: "Spójność", connectivity: "Powiązania", coverage: "Pokrycie", consistency: "Zgodność",
  clarity: "Czytelność", freshness: "Aktualność", duplication: "Bez duplikatów", traceability: "Śledzalność",
};
export const METRIC_HELP_PL: Record<MetricName, string> = {
  cohesion: "Czy dokumenty opisują jeden spójny temat (podobieństwo wewnątrz vs. do najbliższego obszaru).",
  connectivity: "Czy dokumenty łączą się ze sobą i z innymi obszarami (fragmenty, izolowane strony).",
  coverage: "Czy kluczowe pojęcia są wyjaśnione. Bez wzorca oczekiwanej wiedzy to szacunek.",
  consistency: "Czy dokumenty się zgadzają: sprzeczne wartości liczbowe dla tego samego tematu.",
  clarity: "Struktura, długość zdań, zalążki stron (heurystyka).",
  freshness: "Wykładniczy spadek z wiekiem, z okresem półtrwania zależnym od typu dokumentu.",
  duplication: "Odsetek dokumentów, które są prawie kopią innego dokumentu.",
  traceability: "Właściciel, link do źródła, wersja i data modyfikacji.",
};

export const CLASS_LABEL = { regular: "Spójny", deformed: "Luki i niejasności", tangled: "Chaotyczny", restricted: "Widoczny częściowo" } as const;
export const CLASS_COLOR = { regular: "var(--coherent)", deformed: "var(--ambiguous)", tangled: "var(--chaos)", restricted: "var(--ink-faint)" } as const;

export const TYPE_PL: Record<string, string> = {
  conflict: "konflikt", duplicate: "duplikat", stale: "nieaktualny", isolated: "izolowany", orphan: "sierota",
  unowned: "bez właściciela", ambiguous_terminology: "niejednoznaczne nazwy", stub: "zalążek", gap: "luka",
};
export const SEV_PL: Record<string, string> = { high: "wysoki", medium: "średni", low: "niski" };
export const STATUS_PL: Record<string, string> = {
  open: "otwarte", investigating: "w trakcie", accepted: "zaakceptowane", resolved: "rozwiązane", dismissed: "odrzucone",
};
export const FLAG_PL: Record<string, string> = {
  stale: "nieaktualny", stub: "zalążek", conflict: "konflikt", duplicate: "duplikat", isolated: "izolowany", unowned: "bez właściciela", orphan: "sierota",
};
export const CHANGE_PL: Record<string, string> = {
  area_added: "Nowy obszar", area_removed: "Obszar zniknął", area_split: "Podział obszaru", area_merged: "Scalenie obszarów", area_changed: "Zmiana",
};

export function titlePL(t: string): string {
  return t
    .replace(/^Cross-area conflict/, "Konflikt między obszarami").replace(/^Conflicting values/, "Sprzeczne wartości")
    .replace(/ count\)/, " razy)").replace(/ about “/, " dla „").replace(/^Stale document: /, "Nieaktualny dokument: ")
    .replace(/^Near-duplicate documents: /, "Prawie identyczne dokumenty: ").replace(/ and “/, " i „")
    .replace(/^Orphan document: /, "Dokument-sierota: ").replace(/^Isolated document: /, "Izolowany dokument: ")
    .replace(/^Ambiguous naming in /, "Niejednoznaczne nazwy w ")
    .replace(/(\d+) documents? in (.*) have no owner/, "$1 dok. w „$2” bez właściciela").replace(/“/g, "„");
}

export function whyPL(t: string): string {
  return t
    .replace(/^Dent: (.*) document weakens this side of the area\./, (_m, r: string) =>
      "Wklęśnięcie: dokument " + r.split(", ").map((x) => FLAG_PL[x] ?? x).join(", ") + " osłabia tę stronę obszaru.")
    .replace(/^Jagged zone: conflicting or duplicated content\./, "Kolce: treść sprzeczna albo zduplikowana.")
    .replace(/^Irregular outline: cohesion (\d+)\/100.*$/, "Falowanie: spójność $1/100, dokumenty dotyczą luźno powiązanych tematów.")
    .replace(/^(\d+) internal strands: chaos index (\d+)\/100.*$/, "$1 nici kłębka: chaos $2/100 (konflikty, duplikaty, brak właścicieli).")
    .replace(/^(\d+) detached fragments?.*$/, "$1 oderwane fragmenty: część obszaru nie łączy się z resztą.");
}

const REC: [RegExp, string][] = [
  [/^Confirm the valid value with the owner(.*?), fix the outdated document and mark it as superseded\./, "Potwierdź obowiązującą wartość z właścicielem$1, popraw nieaktualny dokument i oznacz go jako zastąpiony."],
  [/^Merge them or keep one as the source of truth.*/, "Scal dokumenty albo zostaw jeden jako źródło prawdy, a drugi zamień na odnośnik."],
  [/^Ask the owner to review it.*/, "Poproś właściciela o przegląd albo zarchiwizuj dokument, jeśli już nie obowiązuje."],
  [/^Assign an owning team.*/, "Przypisz zespół lub osobę odpowiedzialną za każdy dokument."],
  [/^Link it from the area it belongs to.*/, "Podlinkuj dokument z właściwego obszaru, rozbuduj go albo zarchiwizuj."],
  [/^Link it from the relevant overview page.*/, "Podlinkuj dokument ze strony przeglądowej albo przenieś go do właściwego obszaru."],
  [/^Confirm whether they are the same component.*/, "Ustal, czy to ten sam komponent. Jeśli tak, uzgodnij jedną nazwę i dodaj aliasy."],
];
export function recPL(r: string | null | undefined): string {
  const s = r ?? "";
  for (const [re, pl] of REC) if (re.test(s)) return s.replace(re, pl);
  return s;
}

export const reasonPL = (r: string) => ({ semantic_match: "semantyka", lexical_match: "słowa kluczowe", entity_match: "encje", scope_match: "zakres", reranked: "reranker" } as Record<string, string>)[r] ?? r;

/** Polish decimal formatting (0,95). */
export const num = (v: number, digits = 2) => v.toLocaleString("pl-PL", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Translated shape explanations with identical lines folded ("… (×3)"). */
export function whyList(items: string[]): string[] {
  const out: [string, number][] = [];
  items.map(whyPL).forEach((w) => { const hit = out.find((o) => o[0] === w); if (hit) hit[1]++; else out.push([w, 1]); });
  return out.map(([w, n]) => (n > 1 ? `${w} (×${n})` : w));
}

export function fmtDate(iso: string | null | undefined, time = false) {
  if (!iso) return "—";
  const d = new Date(iso);
  return time ? d.toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" }) : d.toLocaleDateString("pl-PL");
}
export function agoPL(iso: string | null | undefined) {
  if (!iso) return "nieznana";
  const days = Math.round((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days < 1) return "dziś";
  if (days < 60) return `${days} dni temu`;
  if (days < 730) return `${Math.round(days / 30)} mies. temu`;
  return `${(days / 365).toFixed(1)} lat temu`;
}

/** Score → bar colour in the Observatory palette. */
export const barColor = (v: number | null | undefined) => v === null || v === undefined ? "var(--ink-faint)" : v >= 80 ? "#3ee8f0" : v >= 55 ? "#b46cff" : "#ff7a45";
export const cellBg = (v: number | null | undefined) => v === null || v === undefined ? "rgba(148,180,255,.05)" : v >= 80 ? "rgba(62,232,240,.13)" : v >= 55 ? "rgba(180,108,255,.15)" : "rgba(255,122,69,.17)";

export const TITLES: Record<string, string> = {
  overview: "Przegląd", universe: "Universe 3D", health: "Kondycja wiedzy", issues: "Zgłoszenia", evolution: "Ewolucja",
  sources: "Źródła", agent: "Dostęp agentów", search: "Wyszukiwanie", area: "Obszar",
};
