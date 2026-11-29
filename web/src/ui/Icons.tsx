const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, viewBox: "0 0 24 24" } as const;
export const Icon = {
  overview: () => <svg {...P}><rect x="3" y="3" width="7" height="9" rx="2" /><rect x="14" y="3" width="7" height="5" rx="2" /><rect x="14" y="12" width="7" height="9" rx="2" /><rect x="3" y="16" width="7" height="5" rx="2" /></svg>,
  universe: () => <svg {...P}><circle cx="12" cy="12" r="8.5" /><ellipse cx="12" cy="12" rx="8.5" ry="3.4" /><ellipse cx="12" cy="12" rx="3.4" ry="8.5" /></svg>,
  health: () => <svg {...P}><path d="M3 12h4l2-5 4 10 2-5h6" /></svg>,
  issues: () => <svg {...P}><path d="M12 3l9 16H3z" /><path d="M12 10v4M12 17v.5" /></svg>,
  evolution: () => <svg {...P}><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></svg>,
  sources: () => <svg {...P}><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></svg>,
  agent: () => <svg {...P}><rect x="4" y="7" width="16" height="12" rx="3" /><path d="M12 3v4M9 13h.01M15 13h.01" /></svg>,
  search: () => <svg {...P} strokeWidth={2}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>,
  menu: () => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M2 4h12M2 8h12M2 12h12" /></svg>,
  play: () => <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>,
  pause: () => <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z" fill="currentColor" /></svg>,
};
