import type { Issue } from "../types";
import { SEV_PL, TYPE_PL, num, titlePL } from "../i18n";

export default function IssueItem({ issue, area, selected, onClick }: { issue: Issue; area?: string; selected?: boolean; onClick: () => void }) {
  return (
    <button className={`item${selected ? " sel" : ""}`} onClick={onClick}>
      <div className="top-row">
        <span className={`sev ${issue.severity}`}>{SEV_PL[issue.severity] ?? issue.severity}</span>
        <span>{TYPE_PL[issue.issue_type] ?? issue.issue_type}</span>
        <span>· pewność {num(issue.confidence)}</span>
        {area && <span className="ar-name">{area}</span>}
      </div>
      <div className="t">{titlePL(issue.title)}</div>
    </button>
  );
}
