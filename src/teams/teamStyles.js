// Extra CSS for Team Management. Appended to CSS in CeoDashboard.jsx. (Monochrome theme.)
export const TEAM_CSS = `
.cd-root .cd-pick { border:1px solid var(--line); border-radius:12px; max-height:260px; overflow-y:auto; background:#fff; }
.cd-root .cd-pick-row { display:flex; align-items:center; gap:10px; padding:9px 12px; border-bottom:1px solid var(--tint); font-weight:400; cursor:pointer; }
.cd-root .cd-pick-row:last-child { border-bottom:0; } .cd-root .cd-pick-row:hover { background:var(--hover); }
.cd-root .cd-pick-row input { width:auto; min-height:0; accent-color:var(--forest); }
.cd-root .cd-pick-row small { color:var(--muted); }
.cd-toolbar { display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-bottom:14px; }
.cd-toast { position:fixed; right:20px; bottom:20px; z-index:80; max-width:360px; box-shadow:0 12px 32px rgba(15,17,21,.18); margin:0; }
.cd-tree, .cd-tree ul { list-style:none; margin:0; padding:0; }
.cd-tree ul { margin-left:13px; padding-left:14px; border-left:1px dashed var(--line); }
.cd-node { display:flex; align-items:center; gap:8px; flex-wrap:wrap; padding:7px 10px; border-radius:10px; }
.cd-node:hover, .cd-node.sel { background:var(--tint); }
.cd-dim { opacity:.55; }
.cd-tog { width:24px; height:24px; display:grid; place-items:center; font:inherit; font-weight:700; color:var(--ink); background:#fff; border:1px solid var(--line); border-radius:7px; cursor:pointer; }
.cd-tog-sp { width:24px; }
.cd-link { font:inherit; font-weight:700; color:var(--ink); background:none; border:0; padding:0; cursor:pointer; text-align:left; }
.cd-link:hover { text-decoration:underline; }
.cd-chip { padding:2px 9px; border-radius:999px; font-size:.74rem; font-weight:600; background:var(--tint); color:#3f444b; }
.cd-chip.lead { background:#fff2cf; color:#7a5a00; }
.cd-dl { display:grid; grid-template-columns:140px 1fr; gap:8px 12px; margin:0; font-size:.9rem; }
.cd-dl dt { color:var(--muted); } .cd-dl dd { margin:0; overflow-wrap:anywhere; }
.cd-cur { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; padding:14px 16px; border:1px solid var(--line); border-radius:12px; background:var(--paper); margin-bottom:14px; }
`;