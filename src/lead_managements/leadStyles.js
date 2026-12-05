// Extra CSS for Lead Management. Append to CSS in CeoDashboard.jsx: CSS + TEAM_CSS + LEAD_CSS
export const LEAD_CSS = `
.cd-pill.p-HIGH { background:#fde9d4; color:#8a4a00; }
.cd-pill.p-CRITICAL { background:#f6dede; color:var(--down); }
.cd-tabs { display:flex; gap:4px; border-bottom:1px solid var(--line); margin:0 0 14px; overflow-x:auto; }
.cd-tab { font:inherit; font-size:.9rem; font-weight:600; color:var(--muted); background:none; border:0; border-bottom:3px solid transparent; padding:9px 14px; cursor:pointer; white-space:nowrap; }
.cd-tab.on { color:var(--leaf); border-bottom-color:var(--leaf); }
.cd-dup { margin:0 0 14px; padding:12px 14px; border-radius:8px; background:#fff6dd; color:#6b4e00; font-size:.9rem; }
.cd-dup ul { margin:6px 0 10px; padding-left:18px; }
.cd-cols { display:grid; grid-template-columns:minmax(0,2fr) minmax(0,1fr); gap:14px; }
.cd-timeline { list-style:none; margin:0; padding:0; display:grid; gap:12px; font-size:.9rem; }
.cd-timeline li { padding-left:14px; border-left:3px solid var(--tint); }
.cd-timeline small { display:block; color:var(--muted); }
.cd-check { width:auto; min-height:0; }
.cd-link-a { color:var(--leaf); font-weight:600; text-decoration:none; } .cd-link-a:hover { text-decoration:underline; }
@media (max-width:960px) { .cd-cols { grid-template-columns:1fr; } }
`;