// Extra CSS for Target Management. Appended to CSS in CeoDashboard.jsx (same pattern as TEAM_CSS).
// Replaces TargetManagement.scss so the page uses the app's own look (cd-* classes).
export const TARGET_CSS = `
.tm-track { height:8px; background:var(--tint); border-radius:6px; overflow:hidden; min-width:120px; }
.tm-fill { height:100%; background:var(--leaf); border-radius:6px; }
.tm-fill.done { background:var(--up); }
.tm-fill.amber { background:#d99a00; }
.tm-fill.red { background:var(--down); }
.tm-prog.tm-rev { border-top:1px dashed #d5ddd8; padding-top:6px; margin-top:4px; }
.tm-prog { display:grid; gap:4px; min-width:150px; }
.tm-prog b { font-size:.9rem; } .tm-prog small { color:var(--muted); }
.tm-cell-sub { display:block; color:var(--muted); font-size:.8rem; }
.tm-pill { padding:2px 10px; border-radius:999px; font-size:.74rem; font-weight:600; background:var(--tint); color:var(--leaf); white-space:nowrap; text-transform:capitalize; }
.tm-pill.ACHIEVED { background:#d8f0e2; color:var(--up); }
.tm-pill.IN_PROGRESS { background:#dfeaf7; color:#1d4f91; }
.tm-pill.PARTIALLY_ACHIEVED { background:#fff2cf; color:#7a5a00; }
.tm-pill.NOT_ACHIEVED, .tm-pill.CANCELLED { background:#f6dede; color:var(--down); }
.tm-pill.DRAFT { background:#eceff0; color:#55606a; }
.tm-warn { color:#6b4e00; font-size:.8rem; }
.tm-row-actions { display:flex; gap:6px; flex-wrap:wrap; }
.tm-hist { list-style:none; margin:0; padding:0; display:grid; gap:12px; max-height:360px; overflow-y:auto; font-size:.88rem; }
.tm-hist li { border-bottom:1px solid #e6ece8; padding-bottom:10px; }
.tm-hist small { display:block; color:var(--muted); }
.tm-wide-box { max-width:720px !important; }
.cd-form textarea { font:inherit; padding:8px 10px; border:1px solid var(--line); border-radius:6px; min-height:70px; resize:vertical; width:100%; }
.tm-bal { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:10px; margin:6px 0 12px; }
.tm-bal div { background:var(--tint); border-radius:8px; padding:8px 12px; }
.tm-bal span { display:block; color:var(--muted); font-size:.78rem; }
.tm-bal strong { font-size:1.1rem; }
.tm-bal .over strong { color:var(--down); }
.tm-sub-table { width:100%; border-collapse:collapse; font-size:.86rem; margin:8px 0 12px; }
.tm-sub-table th, .tm-sub-table td { text-align:left; padding:6px 8px; border-bottom:1px solid #e6ece8; }
.tm-scroll { max-height:300px; overflow:auto; }
.tm-hint { font-weight:400; color:var(--muted); font-size:.78rem; }
.tm-split input { width:110px; padding:5px 8px; border:1px solid var(--line); border-radius:6px; font:inherit; }
.tm-split tr.done td { color:var(--muted); }
.tm-split tfoot td { font-weight:600; border-bottom:0; }
.tm-one { display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin:6px 0; }
.tm-one select, .tm-one input { min-width:130px; flex:1 1 130px; }
.tm-check { display:flex; align-items:center; gap:8px; font-size:.86rem; margin:6px 0; }

/* ---- Targets views (dashboard, set targets, team targets, my target) ---- */
.tm2-head { align-items:flex-end; gap:12px; flex-wrap:wrap; }
.tm2-head-actions, .tm2-period, .tm2-filters { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
.tm2-filters { margin-bottom:12px; }
.tm2-switch { display:inline-flex; align-items:center; gap:8px; font-size:.86rem; cursor:pointer; }
.tm2-stat small { display:block; }
.tm2-stat.red strong { color:var(--down); } .tm2-stat.done strong { color:var(--up); } .tm2-stat.amber strong { color:#9a6b00; }
.tm2-stages { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:10px; }
.tm2-tile { border-radius:12px; padding:12px 14px; display:grid; gap:2px; color:#fff; }
.tm2-tile span { font-size:.82rem; opacity:.92; } .tm2-tile strong { font-size:1.25rem; } .tm2-tile small { font-size:.78rem; opacity:.9; }
.tm2-tile.discovery { background:#2f6fd6; }
.tm2-tile.proposal { background:#8cc8f4; color:#0d2c4a; }
.tm2-tile.negotiation { background:#17928a; }
.tm2-tile.won { background:var(--up); }
.tm2-tile.attain { background:var(--tint); color:inherit; border:1px dashed var(--line); }
.tm2-grid2 { display:grid; grid-template-columns:minmax(0,2fr) minmax(0,1fr); gap:14px; align-items:start; }
.tm2-chart { min-width:0; }
.tm2-lb { list-style:none; margin:0; padding:0; display:grid; gap:12px; }
.tm2-lb li { display:flex; gap:10px; align-items:center; }
.tm2-lb-main { flex:1; min-width:0; display:grid; gap:4px; }
.tm2-rank { width:18px; text-align:center; font-weight:700; color:var(--muted); }
.tm2-av { width:30px; height:30px; border-radius:50%; background:var(--tint); color:var(--leaf); display:grid; place-items:center; font-size:.74rem; font-weight:700; flex:none; }
.tm2-who { display:inline-flex; align-items:center; gap:8px; }
.tm2-indent { padding-left:26px; }
.tm2-chev { width:18px; height:18px; border:0; background:none; cursor:pointer; padding:0; color:var(--muted); font-size:.9rem; }
.tm2-bar { display:flex; align-items:center; gap:8px; min-width:140px; } .tm2-bar .tm-track { flex:1; } .tm2-bar small { width:38px; text-align:right; color:var(--muted); }
.tm2-th { background:none; border:0; font:inherit; font-weight:inherit; color:inherit; cursor:pointer; padding:0; text-align:left; white-space:nowrap; }
.tm2-click { cursor:pointer; } .tm2-click:hover, .tm2-click:focus-visible { background:var(--tint); outline:none; }
.tm2-team tfoot td, .tm2-set tfoot td { font-weight:700; border-top:2px solid var(--line); }
.tm2-sub td { background:var(--tint); font-size:.86rem; }
.tm2-sethead { display:flex; gap:14px; align-items:center; justify-content:space-between; flex-wrap:wrap; }
.tm2-sethead > div { display:grid; gap:4px; }
.tm2-big { font-size:1.6rem; } .tm2-total { font-size:1.3rem; font-weight:700; width:min(240px,100%); }
.tm2-amt { width:130px; } .tm2-cnt { width:100px; }
.tm2-badge { padding:6px 14px; border-radius:999px; font-weight:700; font-size:.86rem; background:#d8f0e2; color:var(--up); white-space:nowrap; }
.tm2-badge.over { background:#f6dede; color:var(--down); }
.tm2-foot { position:sticky; bottom:0; background:inherit; padding-top:12px; justify-content:flex-end; flex-wrap:wrap; }
.tm2-empty { text-align:center; padding:32px 16px; display:grid; gap:8px; justify-items:center; } .tm2-empty h3 { margin:0; } .tm2-empty p { margin:0; color:var(--muted); max-width:46ch; }
.tm2-skel-wrap { display:grid; gap:10px; }
.tm2-skel { border-radius:6px; background:linear-gradient(90deg,var(--tint) 25%,#fff 50%,var(--tint) 75%); background-size:200% 100%; animation:tm2-shimmer 1.3s linear infinite; }
@keyframes tm2-shimmer { to { background-position:-200% 0; } }
@media (prefers-reduced-motion:reduce) { .tm2-skel { animation:none; } }
.tm2-toasts { position:fixed; right:16px; bottom:16px; z-index:90; display:grid; gap:8px; max-width:min(360px,calc(100vw - 32px)); }
.tm2-toast { background:#1f2a24; color:#fff; border-radius:10px; padding:10px 14px; box-shadow:0 6px 20px rgba(0,0,0,.18); font-size:.88rem; cursor:pointer; }
.tm2-toast.bad { background:var(--down); }
.tm2-scrim { position:fixed; inset:0; background:rgba(15,25,20,.4); z-index:70; }
.tm2-drawer { position:fixed; top:0; right:0; bottom:0; width:min(580px,100vw); background:var(--card,#fff); z-index:71; overflow-y:auto; padding:20px; box-shadow:-8px 0 28px rgba(0,0,0,.14); display:grid; gap:14px; align-content:start; }
.tm2-drawer-head { display:flex; gap:12px; align-items:center; } .tm2-drawer-head > div { flex:1; min-width:0; } .tm2-drawer-head h2, .tm2-drawer-head p { margin:0; }
.tm2-drawer-cards { display:grid; grid-template-columns:repeat(auto-fit,minmax(120px,1fr)); gap:10px; }
.tm2-tabs { display:flex; gap:4px; border-bottom:1px solid var(--line); overflow-x:auto; }
.tm2-tabs button { background:none; border:0; border-bottom:2px solid transparent; padding:8px 12px; font:inherit; cursor:pointer; color:var(--muted); white-space:nowrap; }
.tm2-tabs button.on { color:var(--leaf); border-bottom-color:var(--leaf); font-weight:600; }
.tm2-stage { padding:2px 10px; border-radius:999px; font-size:.74rem; font-weight:600; background:var(--tint); color:var(--leaf); text-transform:capitalize; }
.tm2-stage.discovery { background:#dfeaf7; color:#1d4f91; } .tm2-stage.proposal { background:#e4f2fc; color:#1d5f8f; }
.tm2-stage.negotiation { background:#d6f0ee; color:#0e6e67; } .tm2-stage.won { background:#d8f0e2; color:var(--up); } .tm2-stage.lost { background:#f6dede; color:var(--down); }
.tm2-ring { position:relative; flex:none; } .tm2-ring-arc { stroke:var(--leaf); transition:stroke-dashoffset .6s ease; }
.tm2-ring-arc.done { stroke:var(--up); } .tm2-ring-arc.amber { stroke:#d99a00; } .tm2-ring-arc.red { stroke:var(--down); }
.tm2-ring-label { position:absolute; inset:0; display:grid; place-content:center; text-align:center; } .tm2-ring-label strong { font-size:2rem; } .tm2-ring-label span { color:var(--muted); font-size:.8rem; }
.tm2-my { display:flex; gap:24px; align-items:center; flex-wrap:wrap; } .tm2-my-side { flex:1; min-width:260px; display:grid; gap:14px; }
.tm2-my-cards { margin:0; }
.tm2-pace { display:grid; gap:6px; }
.tm2-pace-pill { justify-self:start; padding:4px 14px; border-radius:999px; font-weight:700; font-size:.86rem; background:#d8f0e2; color:var(--up); }
.tm2-pace-pill.red { background:#f6dede; color:var(--down); }
@media (max-width:900px) { .tm2-grid2 { grid-template-columns:minmax(0,1fr); } .tm2-head-actions { width:100%; } }
@media (max-width:560px) { .tm2-my { justify-content:center; } .tm2-period .cd-sel { flex:1; } }

/* ---- Yearly planner (monday-style Set target grid) ---- */
.tm3-modal { position:fixed; inset:0; z-index:80; background:var(--card,#fff); display:grid; grid-template-rows:auto 1fr auto; }
.tm3-top, .tm3-foot { display:flex; align-items:center; gap:10px; padding:14px 24px; }
.tm3-top { justify-content:space-between; border-bottom:1px solid var(--line); } .tm3-top h2 { margin:0; }
.tm3-foot { justify-content:flex-end; border-top:1px solid var(--line); } .tm3-foot .tm-hint { margin-right:auto; }
.tm3-body { overflow:auto; padding:20px 24px; display:grid; gap:14px; align-content:start; }
.tm3-bar { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
.tm3-bar-left, .tm3-bar-right { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.tm3-year { font-size:1.15rem; font-weight:700; }
.tm3-seg { display:inline-flex; border:1px solid var(--line); border-radius:8px; overflow:hidden; }
.tm3-seg button { background:none; border:0; padding:6px 12px; font:inherit; font-size:.86rem; cursor:pointer; color:var(--muted); }
.tm3-seg button + button { border-left:1px solid var(--line); }
.tm3-seg button.on { background:var(--tint); color:var(--leaf); font-weight:600; }
.tm3-scroll { overflow-x:auto; border:1px solid var(--line); border-radius:10px; }
.tm3-table { border-collapse:separate; border-spacing:0; table-layout:fixed; width:100%; font-size:.9rem; }
.tm3-table th, .tm3-table td { padding:8px 10px; border-bottom:1px solid #e6ece8; white-space:nowrap; text-align:left; }
.tm3-table thead th { background:var(--tint); color:var(--muted); font-weight:600; font-size:.8rem; }
.tm3-table tr:last-child td { border-bottom:0; }
.tm3-name { position:sticky; left:0; z-index:2; background:var(--card,#fff); min-width:270px; }
.tm3-table thead .tm3-name { background:var(--tint); }
.tm3-total { position:sticky; left:270px; z-index:2; background:var(--card,#fff); min-width:130px; box-shadow:2px 0 0 #e6ece8; }
.tm3-table thead .tm3-total { background:var(--tint); }
.tm3-total strong, .tm3-total small { display:block; } .tm3-total small { color:var(--muted); font-size:.76rem; }
.tm3-th { min-width:104px; }
.tm3-td { min-width:104px; }
.tm3-td.dirty { background:#fff8e1; }
.tm3-cell { width:96px; padding:5px 8px; border:1px solid transparent; border-radius:6px; background:transparent; font:inherit; text-align:left; }
.tm3-cell:hover:not(:disabled) { border-color:var(--line); }
.tm3-cell:focus { outline:none; border-color:var(--leaf); background:#fff; }
.tm3-cell:disabled { color:var(--muted); cursor:not-allowed; }
.tm3-cell.bad { border-color:var(--down); background:#fbeaea; }
.tm3-owner td { font-weight:600; }
.tm3-scrim { position:fixed; inset:0; z-index:89; }
.tm3-text { display:inline-block; min-width:84px; padding:5px 8px; border-radius:6px; cursor:text; }
.tm3-text:hover:not(.off) { background:var(--tint); }
.tm3-text.off { color:var(--muted); cursor:default; }
.tm3-text.bad { background:#fbeaea; color:var(--down); }
.tm3-addowner { display:inline-flex; align-items:center; gap:8px; background:none; border:0; font:inherit; cursor:pointer; padding:5px 8px; border-radius:6px; color:inherit; }
.tm3-addowner:hover { background:var(--tint); } .tm3-addowner small { color:var(--muted); font-weight:400; }
.tm3-addsub { background:none; border:0; font:inherit; color:var(--muted); cursor:pointer; padding:6px 4px; }
.tm3-addsub:hover:not(:disabled) { color:var(--leaf); }
.tm3-addrow { text-align:left; }
.tm3-info { display:inline-grid; place-items:center; width:16px; height:16px; border-radius:50%; background:var(--muted); color:#fff; font-size:.7rem; font-weight:700; cursor:help; }
.tm3-owner-sel { margin-left:8px; max-width:150px; padding:4px 8px; font-size:.84rem; }
.tm3-sec { display:grid; gap:8px; }
.tm3-sum { margin-left:auto; color:var(--muted); font-size:.86rem; }
.tm3-note { margin:-4px 0 0; } .tm3-note.over { color:var(--down); font-weight:600; }
.tm3-x { font-size:.8rem; }
.tm3-subhead { display:flex; align-items:center; gap:8px; margin-top:6px; }
.tm3-left td { font-weight:600; background:var(--tint); } .tm3-left .tm3-name, .tm3-left .tm3-total { background:var(--tint); }
.tm3-td.over { color:var(--down); background:#fbeaea; }
.tm3-none { color:var(--muted); text-align:center !important; padding:20px !important; white-space:normal !important; }
.tm3-x { border:0; background:none; cursor:pointer; color:var(--muted); font-size:.8rem; padding:0 4px; }
.tm3-pick { position:relative; padding:8px 10px; }
.tm3-pop { position:fixed; width:260px; max-height:280px; overflow:auto; background:#fff; border:1px solid var(--line); border-radius:10px; box-shadow:0 8px 24px rgba(0,0,0,.14); padding:8px; display:grid; gap:4px; z-index:90; }
.tm3-opt { display:flex; align-items:center; gap:8px; background:none; border:0; padding:6px; border-radius:6px; font:inherit; cursor:pointer; text-align:left; }
.tm3-opt:hover:not(:disabled) { background:var(--tint); }
.tm3-opt-name { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; }
.tm3-opt small { color:var(--muted); font-size:.74rem; }
.tm3-opt:disabled { opacity:.5; cursor:not-allowed; }
.tm3-modal.inline { position:static; display:block; background:none; }
.tm3-modal.inline .tm3-body { padding:0; overflow:visible; }
.tm3-modal.inline .tm3-foot { padding:14px 0 0; margin-top:14px; }
.tm3-cellbtn { display:grid; gap:1px; min-width:84px; padding:4px 8px; border:1px solid transparent; border-radius:6px; background:transparent; color:inherit; font:inherit; text-align:left; cursor:pointer; }
.tm3-cellbtn small { color:var(--muted); font-size:.74rem; }
.tm3-cellbtn:hover:not(:disabled), .tm3-cellbtn:focus-visible { border-color:var(--leaf); outline:none; }
.tm3-cellbtn:disabled { color:var(--muted); cursor:not-allowed; }
.tm3-cellbtn.bad { border-color:var(--down); background:#fbeaea; }
.tm3-pop.form { gap:12px; padding:14px; }
.tm3-field { display:grid; gap:6px; font-size:.86rem; }
.tm3-pop-actions { display:flex; justify-content:flex-end; gap:8px; }
.tm3-addrow { padding:4px 8px !important; }
.tm3-name { overflow:hidden; }
.tm3-name .tm2-who { max-width:100%; min-width:0; }
.tm3-nm { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; min-width:0; }
@media (max-width:700px) { .tm3-body { padding:14px 12px; } .tm3-name { min-width:140px; } .tm3-total { left:140px; min-width:100px; } }
.tm4 { display:grid; gap:14px; }
.tm4-bar { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; }
.tm4-bar-left { display:flex; gap:8px; flex-wrap:wrap; }
.tm4-card, .tm4-deals { border:1px solid var(--line); border-radius:12px; overflow:hidden; background:var(--card,#fff); }
.tm4-row { display:grid; grid-template-columns:minmax(240px,2.2fr) 70px 110px 110px 110px minmax(160px,3fr) 90px 150px; align-items:center; gap:12px; padding:12px 20px; border-bottom:1px solid var(--line); font-size:.9rem; }
.tm4-row:last-child, .tm4-drow:last-child { border-bottom:0; }
.tm4-head { color:var(--muted); font-size:.82rem; padding-top:14px; padding-bottom:14px; }
.tm4 .r { text-align:right; }
.tm4-owner { cursor:pointer; } .tm4-owner:hover, .tm4-owner.on { background:var(--tint); }
.tm4-who { display:inline-flex; align-items:center; gap:8px; min-width:0; flex-wrap:wrap; }
.tm4-title { margin:6px 0 0; font-size:1.15rem; }
.tm4-drow { display:grid; grid-template-columns:2fr 1fr 1.4fr 1fr 1fr; gap:12px; padding:12px 20px; border-bottom:1px solid var(--line); font-size:.9rem; align-items:center; }
.tm4-dhead { color:var(--muted); font-weight:600; font-size:.82rem; }
.tm4-empty { text-align:center; padding:18px; color:var(--muted); }
@media (max-width:900px) { .tm4-card, .tm4-deals { overflow-x:auto; } .tm4-row { min-width:940px; } .tm4-drow { min-width:820px; } }
.tm4-bar-left .cd-sel { width:auto; min-width:140px; }
.tm4-group .tm4-group .tm4-row { background:rgba(0,0,0,.015); }
.tm4-group { border-bottom:1px solid var(--line); } .tm4-group:last-child { border-bottom:0; }
.tm4-group > .tm4-row { border-bottom:0; } .tm4-group.sub > .tm4-row { border-top:1px solid var(--line); }
.tm4-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:12px; }
.tm4-kpi { border:1px solid var(--line); border-radius:12px; background:var(--card,#fff); padding:14px 16px; min-width:0; }
.tm4-kpi small { display:block; color:var(--muted); font-size:.78rem; }
.tm4-kpi strong { display:block; font-size:1.35rem; margin:4px 0 2px; white-space:nowrap; }
.tm4-kpi span { color:var(--muted); font-size:.76rem; }
.tm4-kpi.good strong { color:#00854d; } .tm4-kpi.warn strong { color:#c77700; }
.tm4-done { color:#00854d; font-weight:600; font-size:.82rem; }
.tm4-tog { width:18px; flex:none; background:none; border:0; padding:0; cursor:pointer; color:var(--muted); font-size:.85rem; }
.tm4-split { flex-basis:100%; margin-left:26px; color:var(--muted); font-size:.76rem; }
.tm3-static { display:flex; flex-direction:column; gap:2px; padding:5px 8px; } .tm3-static small { color:var(--muted); font-size:.74rem; }
.vs-bar { margin:4px 0 14px; }
.vs { position:relative; display:inline-block; }
.vs-btn { display:inline-flex; align-items:center; gap:10px; padding:8px 12px; border:1px solid #2f7f95; border-radius:8px; background:#0f4a5c; color:#fff; font:inherit; cursor:pointer; min-width:210px; }
.vs-btn:hover { background:#115468; }
.vs-btn .vs-chev { margin-left:auto; color:#cfe6ee; font-size:.8rem; }
.vs-pop { position:absolute; z-index:60; top:calc(100% + 8px); left:0; width:300px; padding:0; border:1px solid #4a4a68; border-radius:12px; background:#33334d; color:#ececf6; box-shadow:0 18px 40px rgba(10,10,30,.45); overflow:hidden; }
.vs-search { display:block; width:calc(100% - 32px); box-sizing:border-box; margin:16px 16px 10px; padding:9px 12px; border:1px solid #6a6a8a; border-radius:8px; background:transparent; color:#fff; font:inherit; }
.vs-search::placeholder { color:#b9b9d0; } .vs-search:focus { outline:none; border-color:#4cb3cf; }
.vs-list { display:grid; gap:4px; padding:0 12px 12px; }
.vs-item { display:flex; align-items:center; gap:12px; width:100%; padding:10px 12px; border:0; border-radius:6px; background:none; font:inherit; text-align:left; cursor:pointer; color:#ececf6; }
.vs-item:hover { background:#41415f; } .vs-item.on, .vs-item.on:hover { background:#0f4a5c; color:#fff; }
.vs-none { padding:10px; color:#b9b9d0; text-align:center; font-size:.88rem; }
.vs-add { display:block; width:100%; border:0; border-top:1px solid #4a4a68; background:none; padding:16px; font:inherit; color:#ececf6; cursor:pointer; text-align:center; }
.vs-add:hover { background:#3b3b57; }
/* ---- Main table: monday-style Deals board ---- */
.db { background:transparent; color:#323338; border-radius:0; padding:0; display:grid; gap:14px; font-size:.78rem; min-width:0; }
.db-bar { display:flex; align-items:center; gap:4px; flex-wrap:wrap; }
.db-new { background:#0d8fa8; color:#fff; border:0; border-radius:4px; padding:6px 14px; margin-right:6px; font:inherit; font-weight:600; cursor:pointer; }
.db-new:hover { background:#10a2bf; }
.db-tb { display:inline-flex; align-items:center; gap:6px; background:none; border:0; color:#323338; padding:6px 10px; border-radius:4px; font:inherit; cursor:pointer; }
.db-tb:hover, .db-tb.on { background:#e6e9ef; }
.db-pw { position:relative; }
.db-pop { position:absolute; top:calc(100% + 6px); left:0; z-index:60; min-width:210px; max-height:300px; overflow:auto; background:#ffffff; border:1px solid #d0d4e4; border-radius:10px; padding:8px; box-shadow:0 14px 34px rgba(50,50,93,.18); display:grid; gap:2px; }
.db-opt { display:flex; align-items:center; gap:8px; padding:6px 8px; border-radius:6px; cursor:pointer; color:#323338; white-space:nowrap; }
.db-opt:hover { background:#f0f1f6; }
.db-opt input { accent-color:#0d8fa8; }
.db-none { padding:8px; color:#676879; text-align:center; }
.db-clear { border:0; background:none; color:#0b7d96; font:inherit; padding:6px; cursor:pointer; text-align:left; }
.db-dot { width:10px; height:10px; border-radius:50%; flex:none; }
.db-searchbox { display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border:1px solid #0d8fa8; border-radius:4px; color:#676879; }
.db-searchbox input { background:none; border:0; outline:none; color:#323338; font:inherit; width:160px; }
.db-year { margin-left:auto; background:#ffffff; color:#323338; border:1px solid #d0d4e4; border-radius:4px; padding:5px 8px; font:inherit; }
.db-scroll { overflow-x:auto; padding-bottom:10px; scrollbar-width:thin; scrollbar-color:#c3c6d4 transparent; }
.db-state { padding:28px 8px; text-align:center; color:#676879; }
.db-group { --g:#579bfc; min-width:max-content; margin-bottom:26px; }
.db-ghead { display:flex; align-items:center; gap:8px; padding:0 0 8px; position:sticky; left:0; }
.db-gchev { display:grid; place-items:center; background:none; border:0; color:var(--g); cursor:pointer; padding:2px; border-radius:4px; }
.db-gchev:hover { background:#e6e9ef; }
.db-gt { font-size:1rem; font-weight:600; color:var(--g); }
.db-gcount { color:#676879; font-size:.74rem; }
.db-row { display:grid; grid-template-columns:var(--cols); align-items:stretch; min-height:30px; background:#ffffff; border-bottom:1px solid #e6e9ef; }
.db-row:not(.db-head) { box-shadow:inset 4px 0 0 var(--g); }
.db-row:not(.db-head):not(.db-sum):hover { background:#f5f6f8; }
.db-head { background:#f5f6f8; border-radius:6px 6px 0 0; color:#676879; font-weight:500; position:relative; z-index:5; box-shadow:0 1px 0 #e6e9ef; }
.db-c { display:flex; align-items:center; padding:0 8px; border-right:1px solid #e6e9ef; min-width:0; overflow:hidden; white-space:nowrap; }
.db-c:last-child { border-right:0; }
.db-c.ctr { justify-content:center; }
.db-c.fill { padding:0; }
.db-c.sel { padding-left:12px; }
.db-c.sel input { accent-color:#0d8fa8; }
.db-info { display:inline-flex; margin-left:5px; color:#9699a6; }
.db-name { overflow:hidden; text-overflow:ellipsis; color:#323338; }
.db-ico { color:#676879; display:inline-flex; }
.db-tl { display:block; width:100%; height:16px; background:repeating-linear-gradient(90deg,#d0d4e4 0 4px,transparent 4px 7px); border-radius:2px; opacity:.8; }
.db-fill { display:grid; place-items:center; width:100%; height:100%; min-height:30px; color:#fff; font-weight:500; }
.db-av { display:grid; place-items:center; width:22px; height:22px; border-radius:50%; background:#00a98f; color:#fff; font-size:.62rem; font-weight:700; flex:none; }
.db-av.none { background:none; border:1px solid #6a6f9c; color:#676879; }
.db-chip { display:inline-flex; align-items:center; gap:5px; max-width:100%; padding:2px 8px; border:1px solid #9ccfdc; border-radius:3px; background:#e3f4f8; color:#0b4a5c; overflow:hidden; text-overflow:ellipsis; }
.db-date { display:inline-flex; align-items:center; gap:6px; }
.db-date.won { text-decoration:line-through; color:#676879; }
.db-mail { color:#0073ea; overflow:hidden; text-overflow:ellipsis; }
.db-sum { background:#f5f6f8; border-bottom:0; border-radius:0 0 6px 6px; min-height:40px; }
.db-seg { display:flex; width:100%; height:18px; gap:1px; border-radius:2px; overflow:hidden; }
.db-seg i { display:block; }
.db-c.fill + .db-c, .db-sum .db-c { padding:0 8px; }
.db-total { display:grid; justify-items:center; line-height:1.15; } .db-total small { color:#676879; font-size:.66rem; }
.db-warn { display:flex; align-items:center; gap:12px; justify-content:space-between; padding:10px 14px; border-radius:8px; background:#fdecef; color:#8a1f33; }
.db-warn button { border:1px solid #e2445c; background:none; color:#8a1f33; border-radius:6px; padding:4px 10px; font:inherit; cursor:pointer; }
.db-cellbtn { background:none; border:0; border-radius:4px; color:inherit; font:inherit; padding:4px 6px; cursor:pointer; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-align:inherit; }
.db-cellbtn:hover:not(:disabled) { background:#eef0f6; outline:1px solid #c3c6d4; }
.db-cellbtn:disabled { cursor:default; color:#676879; }
.db-cellbtn.name { color:#323338; }
.db-edit { width:100%; box-sizing:border-box; background:#ffffff; color:#323338; border:1px solid #0d8fa8; border-radius:4px; padding:4px 6px; font:inherit; }
.db-icobtn { display:inline-grid; place-items:center; background:none; border:0; color:#676879; padding:4px; border-radius:4px; cursor:pointer; }
.db-icobtn:hover:not(:disabled) { background:#eef0f6; color:#323338; } .db-icobtn:disabled { opacity:.35; cursor:default; }
.db-who { overflow:hidden; text-overflow:ellipsis; margin-left:8px; }
.db-mut { color:#676879; }
.db-prog { display:grid; gap:3px; width:100%; } .db-prog small { color:#676879; font-size:.7rem; }
.db-pbar { display:block; height:6px; background:#d0d4e4; border-radius:4px; overflow:hidden; } .db-pbar i { display:block; height:100%; }
.db-act { background:none; border:1px solid #c3c6d4; color:#323338; border-radius:4px; padding:3px 9px; margin-right:6px; font:inherit; font-size:.72rem; cursor:pointer; }
.db-act:hover { background:#eef0f6; } .db-act.bad { border-color:#e2445c; color:#c4314b; } .db-act.bad:hover { background:#fdecef; }

.db-tlbtn { display:flex; align-items:center; gap:6px; width:100%; background:none; border:0; border-radius:4px; padding:3px 4px; cursor:pointer; color:#676879; font:inherit; }
.db-tlbtn:hover { background:#eef0f6; color:#323338; }
.db-tlbar { display:flex; flex:1; gap:2px; height:18px; align-items:center; min-width:0; }
.db-tlbar i { flex:1; height:16px; border-radius:3px; background:#e6e9ef; min-width:3px; }
.db-tlplus { font-size:1.05rem; line-height:1; flex:none; }
.ac-ov { position:fixed; inset:0; z-index:2000; background:rgba(50,51,56,.45); display:flex; align-items:stretch; justify-content:center; padding:24px; }
.ac-box { background:#ffffff; color:#323338; border:1px solid #d0d4e4; border-radius:12px; width:min(1100px,100%); display:flex; flex-direction:column; overflow:hidden; font-size:.82rem; }
.ac-head { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:16px 20px 10px; }
.ac-head h2 { margin:0; font-size:1.35rem; color:#323338; }
.ac-x { background:none; border:0; color:#676879; font-size:1.5rem; line-height:1; cursor:pointer; border-radius:4px; padding:2px 8px; }
.ac-x:hover { background:#eef0f6; color:#323338; }
.ac-tabs { display:flex; gap:18px; padding:0 20px; border-bottom:1px solid #d0d4e4; }
.ac-tab { padding:8px 0; border-bottom:2px solid #0d8fa8; color:#323338; font-weight:600; }
.ac-body { flex:1; min-height:0; display:grid; grid-template-columns:minmax(0,1fr) 300px; gap:16px; padding:16px 20px 20px; overflow:hidden; }
@media (max-width:820px) { .ac-body { grid-template-columns:1fr; overflow:auto; } }
.ac-main { display:flex; flex-direction:column; min-height:0; border:1px solid #d0d4e4; border-radius:10px; background:#e6e9ef; }
.ac-bar { display:flex; flex-wrap:wrap; align-items:center; gap:8px; padding:10px 12px; border-bottom:1px solid #d0d4e4; }
.ac-btn { background:#0d8fa8; color:#fff; border:0; border-radius:4px; padding:6px 12px; font:inherit; font-weight:600; cursor:pointer; }
.ac-btn:hover:not(:disabled) { background:#10a2bf; } .ac-btn:disabled { opacity:.5; cursor:default; }
.ac-ghost { background:none; color:#323338; border:1px solid #c3c6d4; border-radius:4px; padding:5px 10px; font:inherit; cursor:pointer; }
.ac-ghost:hover { background:#eef0f6; }
.ac-sel, .ac-in, .ac-ta { background:#ffffff; color:#323338; border:1px solid #c3c6d4; border-radius:4px; padding:6px 8px; font:inherit; }
.ac-form { display:grid; gap:8px; padding:12px; border-bottom:1px solid #d0d4e4; background:#f5f6f8; }
.ac-row2 { display:grid; grid-template-columns:140px 1fr; gap:8px; }
.ac-ta { min-height:70px; resize:vertical; }
.ac-err { color:#c4314b; padding:8px 12px; }
.ac-list { flex:1; overflow:auto; padding:10px 16px 18px; }
.ac-month { display:inline-block; margin:12px 0 8px 36px; padding:2px 10px; background:#ffffff; border-radius:12px; font-size:.72rem; color:#676879; }
.ac-item { position:relative; display:grid; grid-template-columns:28px 1fr; gap:10px; padding-bottom:14px; }
.ac-item::before { content:""; position:absolute; left:13px; top:28px; bottom:0; width:2px; background:#d0d4e4; }
.ac-item:last-child::before { display:none; }
.ac-dot { width:28px; height:28px; border-radius:6px; display:grid; place-items:center; color:#fff; font-size:.72rem; font-weight:700; }
.ac-meta { display:flex; justify-content:space-between; gap:10px; color:#676879; font-size:.72rem; margin-bottom:4px; }
.ac-card { background:#f5f6f8; border:1px solid #d0d4e4; border-radius:8px; padding:10px 12px; }
.ac-card b { color:#323338; } .ac-card p { margin:4px 0 0; color:#676879; white-space:pre-wrap; }
.ac-empty { padding:30px 10px; text-align:center; color:#676879; }
.ac-side { border:1px solid #d0d4e4; border-radius:10px; background:#e6e9ef; padding:12px 14px; overflow:auto; display:grid; gap:12px; align-content:start; }
.ac-side dt { color:#676879; font-size:.72rem; margin-bottom:2px; } .ac-side dd { margin:0; color:#323338; overflow-wrap:anywhere; }

.db-tlwrap { display:flex; align-items:center; gap:6px; width:100%; min-width:0; }
.db-tlscroll { flex:1; min-width:0; display:flex; gap:0; overflow-x:auto; overflow-y:hidden; padding:5px 7px; background:#eef0f5; border-radius:10px; cursor:grab; scrollbar-width:none; user-select:none; }
.db-tlscroll::-webkit-scrollbar { display:none; }
.db-tlm, .db-tldays { display:contents; }
/* exactly 10 pills fill the track at any column width; the rest are a scroll to the left */
.db-tlscroll i { flex:none; width:max(6px, calc((100% - 40px) / 10)); margin-right:4px; height:24px; border-radius:6px; background:#e6e9ef; }
.db-tlscroll i:hover { outline:1px solid #b8bccb; }
.db-tlscroll:focus-visible { outline:2px solid #579bfc; outline-radius:4px; }

.ac-bar .ac-btn, .ac-bar .ac-ghost { display:inline-flex; align-items:center; gap:6px; }
.ac-ghost.plain { border-color:transparent; }
.ac-ghost.plain:hover { border-color:#c3c6d4; }
.ac-sep { width:1px; height:22px; background:#d0d4e4; margin:0 4px; }
.ac-search { width:170px; }
.ac-who { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.ac-av { width:26px; height:26px; border-radius:50%; background:#2b4a9a; color:#fff; font-size:.66rem; font-weight:700; display:inline-grid; place-items:center; flex:none; }
.ac-act { color:#676879; }
.ac-k { color:#676879; }
.ac-more { background:none; border:0; color:#0b7d96; font:inherit; cursor:pointer; padding:4px 0 0; }
.ac-more:hover { text-decoration:underline; }
.ac-fgrid { display:grid; grid-template-columns:1fr 1fr; gap:14px 12px; }
.ac-fld { min-width:0; }
.ac-fl { color:#676879; font-size:.78rem; margin-bottom:4px; }
.ac-fv { min-height:34px; display:flex; align-items:center; padding:4px 8px; border:1px solid #d0d4e4; border-radius:4px; background:#f5f6f8; color:#323338; overflow-wrap:anywhere; }
.ac-ownr { display:inline-flex; align-items:center; gap:8px; }
.ac-fill { display:block; width:100%; text-align:center; padding:6px 4px; color:#fff; border-radius:3px; }
.ac-fld:has(.ac-fill) .ac-fv { padding:0; border:0; background:none; }

/* light theme: surfaces that share a dark colour with something else above */
.ac-main, .ac-side { background:#fff; border-color:#d0d4e4; }
.ac-card { background:#f8f9fb; }
.ac-card p { color:#323338; }
.ac-fv { background:#fff; }
.ac-fl { color:#676879; }
.db-icobtn:hover:not(:disabled), .db-tlbtn:hover { color:#323338; }
.db-total b { color:#323338; }
.db-sum .db-total small { color:#676879; }
.db-name, .db-cellbtn.name { color:#323338; }
.db-pop { box-shadow:0 8px 24px rgba(50,50,93,.18); }
.db-opt:hover { background:#f0f1f6; }
.db-chip { color:#0b4a5c; }
.ac-ov { backdrop-filter:none; }
`;