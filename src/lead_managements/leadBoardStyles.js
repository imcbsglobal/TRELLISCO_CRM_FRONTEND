// Append in CeoDashboard.jsx: CSS + TEAM_CSS + LEAD_CSS + BOARD_CSS
export const BOARD_CSS = `
/* ---- page header and view tabs ---- */
.lh { margin:0 0 14px; }
.lh-title { margin:0 0 10px; font-size:2rem; font-weight:600; color:#323338; line-height:1.2; }
.lh-tabs { display:flex; gap:6px; border-bottom:1px solid var(--line); overflow-x:auto; }
.lh-tab { padding:8px 12px; color:#323338; text-decoration:none; font-size:.95rem; border-bottom:3px solid transparent; margin-bottom:-1px; white-space:nowrap; border-radius:4px 4px 0 0; }
.lh-tab:hover { background:#e6e9ef; }
.lh-tab.on { border-bottom-color:#0d7a86; }

/* ---- toolbar ---- */
.lb-tools { display:flex; gap:4px; align-items:center; margin:0 0 14px; flex-wrap:wrap; }
.lb-split { display:flex; margin-right:8px; }
.lb-split-main, .lb-split-caret { background:#0d7a86; color:#fff; border:0; font:inherit; cursor:pointer; height:34px; }
.lb-split-main { padding:0 12px; border-radius:4px 0 0 4px; }
.lb-split-caret { width:30px; display:grid; place-items:center; border-left:1px solid rgba(255,255,255,.35); border-radius:0 4px 4px 0; }
.lb-split-main:hover, .lb-split-caret:hover { background:#0a6670; }
.lb-tool { display:inline-flex; align-items:center; gap:6px; height:34px; padding:0 10px; background:none; border:0; border-radius:4px; font:inherit; color:#323338; cursor:pointer; }
.lb-tool:hover { background:#e6e9ef; }
.lb-tool.on { background:#dcebff; color:#0a58b6; }
.lb-badge { background:#0073ea; color:#fff; border-radius:9px; min-width:18px; height:18px; display:grid; place-items:center; font-size:.72rem; padding:0 5px; }
.lb-searchbox { display:inline-flex; align-items:center; gap:6px; height:34px; padding:0 10px; border:1px solid #0073ea; border-radius:4px; background:#fff; min-width:300px; }
.lb-searchbox input { border:0; outline:0; font:inherit; flex:1; background:transparent; }

/* ---- floating panels (menus, pickers, popovers) ---- */
.lb-float { position:fixed; transform:translateX(-50%); z-index:60; background:#fff; border-radius:8px; box-shadow:0 6px 24px rgba(0,0,0,.2); padding:12px; white-space:normal; line-height:1.4; font-size:.9rem; color:#323338; text-align:left; }
.lb-float.start { transform:none; }
.lb-list { padding:6px; min-width:200px; display:grid; gap:2px; }
.lb-list > button, .lb-list > a { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:8px 10px; border:0; border-radius:4px; background:none; font:inherit; color:#323338; text-decoration:none; cursor:pointer; text-align:left; }
.lb-list > button:hover, .lb-list > a:hover { background:#e6e9ef; }
.lb-list > .cur { color:#0a58b6; font-weight:600; }
.lb-sugg { padding:6px 0; min-width:190px; display:grid; }
.lb-sugg > button { padding:8px 16px; border:0; background:none; font:inherit; text-align:left; cursor:pointer; }
.lb-sugg > button:hover { background:#eef1fb; }
.lb-menu { width:250px; padding:16px 16px 6px; margin-top:10px; border-radius:8px; box-shadow:0 8px 28px rgba(0,0,0,.22); }
.lb-menu::before { content:""; position:absolute; top:-6px; left:50%; width:12px; height:12px; background:#fff; transform:translateX(-50%) rotate(45deg); border-radius:2px 0 0 0; }
.lb-opts { display:grid; gap:10px; max-height:min(520px,calc(var(--room,520px) - 110px)); overflow-y:auto; padding:2px; }
.lb-menu.up { margin-top:0; }
.lb-menu.up::before { top:auto; bottom:-6px; border-radius:0 0 2px 0; }
.lb-opt { height:36px; border:0; border-radius:2px; color:#fff; font:inherit; font-size:.95rem; cursor:pointer; padding:0 10px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lb-opt:hover { filter:brightness(.93); }
.lb-opt.off { opacity:.35; cursor:not-allowed; }
.lb-opt.off:hover { filter:none; }
.lb-opt.cur { box-shadow:0 0 0 2px #fff, 0 0 0 4px #c3c6d4; }
.lb-menu-foot { margin:14px -16px 0; border-top:1px solid #d0d4e4; padding:6px 10px 0; }
.lb-menu-foot a, .lb-menu-foot button { display:flex; justify-content:center; align-items:center; gap:8px; width:100%; height:42px; padding:0 8px; color:#323338; text-decoration:none; border-radius:4px; background:none; border:0; font:inherit; font-size:.95rem; cursor:pointer; }
.lb-menu-foot a:hover, .lb-menu-foot button:hover { background:#e6e9ef; }
.lb-swatches { display:flex; flex-wrap:wrap; gap:8px; }
.lb-swatch { width:30px; height:30px; border-radius:50%; border:0; cursor:pointer; padding:0; position:relative; }
.lb-swatch.on { box-shadow:0 0 0 2px #fff, 0 0 0 4px #323338; }
.lb-swatch-custom { display:grid; place-items:center; overflow:hidden; box-shadow:0 0 0 1px var(--line); }
.lb-swatch-custom input { opacity:0; position:absolute; inset:0; width:100%; height:100%; cursor:pointer; }
.lb-swatch-custom::after { content:"+"; color:#fff; mix-blend-mode:difference; font-size:1.1rem; pointer-events:none; }
.lb-preview { height:40px; border-radius:4px; display:grid; place-items:center; padding:0 12px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lb-pop { width:290px; display:grid; gap:10px; }
.lb-pop.wide { width:260px; }
.lb-pop label { display:grid; gap:6px; font-size:.85rem; }
.lb-pop-in { height:36px; padding:0 10px; border:2px solid #0073ea; border-radius:4px; font:inherit; outline:0; }

/* ---- groups ---- */
.lb-group { margin:0 0 28px; }
.lb-group-h { display:flex; align-items:center; gap:8px; background:none; border:0; padding:4px 2px; margin:0 0 6px; cursor:pointer; font:inherit; }
.lb-group-h.static { cursor:default; }
.lb-chev { display:grid; place-items:center; transition:transform .15s; }
.lb-group-h[aria-expanded="false"] .lb-chev { transform:rotate(-90deg); }
.lb-gtitle, .lb-title { font-size:1.15rem; font-weight:500; }
.lb-count { font-size:.9rem; color:var(--muted); font-weight:400; }
.lb-group.shut { border-left:6px solid var(--bar); border-radius:6px 0 0 6px; background:#fff; box-shadow:0 0 0 1px var(--line); padding:6px 10px; }
.lb-group.shut .lb-group-h { margin:0; }

/* ---- table ---- */
.lb-scroll { overflow-x:auto; border-left:6px solid var(--bar); border-radius:6px 0 0 6px; background:#fff; box-shadow:0 0 0 1px var(--line); }
.lb-table { border-collapse:separate; border-spacing:0; width:100%; table-layout:fixed; font-size:.9rem; }
.lb-table th { font-weight:400; font-size:.9rem; color:#323338; text-align:center; padding:0 10px; height:44px; border-bottom:1px solid var(--line); border-right:1px solid var(--line); background:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.lb-table td { padding:0; height:44px; border-bottom:1px solid var(--line); border-right:1px solid var(--line); position:relative; background:#fff; }
.lb-table tbody tr:hover td { background:#f5f6f8; }
.lb-table tbody tr:hover td.lb-fill { background:#fff; }
.lb-table tbody tr.lb-sel td { background:#cce5ff; }
.lb-table tbody tr.lb-sel td.lb-fill { background:#cce5ff; }
.lb-chk { position:sticky; left:0; z-index:3; text-align:center; width:40px; }
.lb-namecol { position:sticky; left:40px; z-index:3; box-shadow:1px 0 0 var(--line); }
.lb-table th.lb-namecol { text-align:left; }
.lb-table tfoot td { border-bottom:0; height:44px; background:#fff; }
.lb-table tfoot tr:hover td { background:#fff; }
.lb-sum { padding:6px 8px !important; }
.lb-dist { display:flex; height:30px; border-radius:2px; overflow:hidden; }
.lb-total { text-align:center; font-weight:600; line-height:32px; }

/* ---- cells ---- */
.lb-name { display:flex; align-items:center; height:44px; }
.lb-name .lb-cell { flex:1; text-align:left; min-width:0; }
.lb-open { flex:none; width:44px; height:44px; display:grid; place-items:center; color:#676879; border-left:1px solid var(--line); }
.lb-open:hover { color:#0d7a86; background:#eef6f7; }
.lb-cell { height:44px; line-height:44px; padding:0 10px; text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lb-cell.edit { cursor:text; }
.lb-cell.edit:hover { box-shadow:inset 0 0 0 1px #c3c6d4; }
.lb-cell.on { padding:0; overflow:visible; }
.lb-cell.link { color:#0073ea; }
.lb-input { width:100%; height:44px; box-sizing:border-box; border:0; outline:2px solid #0073ea; outline-offset:-2px; padding:0 10px; font:inherit; background:#fff; border-radius:0; }
.lb-pill, .lb-fixed { display:block; width:100%; height:44px; line-height:44px; border:0; color:#fff; font:inherit; text-align:center; border-radius:0; padding:0 8px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.lb-pill:not(.lock) { cursor:pointer; }
.lb-pill:not(.lock):hover { filter:brightness(.93); }
.lb-pill { display:flex; align-items:center; justify-content:center; text-align:center; position:relative; line-height:1.2; }
.lb-pill span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lb-pill.open { box-shadow:inset 0 0 0 2px #fff, 0 0 0 2px #0073ea; z-index:2; }
.lb-pill.open::after { content:""; position:absolute; top:0; right:0; border-style:solid; border-width:0 10px 10px 0; border-color:transparent rgba(255,255,255,.7) transparent transparent; }
.lb-act { display:flex; align-items:center; justify-content:center; gap:8px; height:44px; }
.lb-segs { display:flex; gap:3px; background:#f1f2f6; padding:4px; border-radius:6px; }
.lb-segs i { width:8px; height:22px; border-radius:4px; background:#e4e6ee; }
.lb-segs i.on { background:#579bfc; }
.lb-plus { width:24px; height:24px; border:0; background:none; font-size:1.2rem; line-height:1; color:#323338; cursor:pointer; border-radius:4px; }
.lb-plus:hover { background:#e6e9ef; }
.lb-plus:disabled { opacity:.35; cursor:not-allowed; }
.lb-plus:disabled:hover { background:none; }
.lb-acts { width:250px; padding:10px; display:grid; gap:4px; }
.lb-acts-search { height:36px; border:1px solid #c3c6d4; border-radius:4px; padding:0 10px; font:inherit; outline:0; margin:0 0 6px; }
.lb-acts-search:focus { border-color:#0073ea; box-shadow:0 0 0 1px #0073ea; }
.lb-acts-h { font-size:.8rem; color:#676879; padding:4px 6px; }
.lb-acts-item { display:flex; align-items:center; gap:10px; padding:7px 6px; border:0; border-radius:4px; background:none; font:inherit; color:#323338; cursor:pointer; text-align:left; }
.lb-acts-item:hover { background:#e6e9ef; }
.lb-acts-ic { width:30px; height:30px; border-radius:6px; display:grid; place-items:center; color:#fff; flex:none; }
.lb-acts-none { padding:8px 6px; color:#676879; font-size:.85rem; }

/* ---- add lead row ---- */
.lb-add td { border-bottom:0; }
.lb-add .lb-chk, .lb-add .lb-namecol { opacity:.95; }
.lb-add-btn { width:100%; height:44px; text-align:left; background:none; border:0; padding:0 14px; color:#676879; font:inherit; cursor:pointer; }
.lb-add-btn:hover { background:#f5f6f8; color:#323338; }
.lb-add-in { width:calc(100% - 12px); height:32px; margin:6px; box-sizing:border-box; border:1px solid #323338; border-radius:4px; padding:0 10px; font:inherit; background:#fff; outline:0; }
.lb-add-in:focus { border-color:#0073ea; box-shadow:0 0 0 1px #0073ea; }

.lb-add-section { display:inline-flex; align-items:center; gap:6px; height:36px; padding:0 14px; margin:0 0 24px; background:#fff; border:1px solid var(--line); border-radius:4px; font:inherit; color:#323338; cursor:pointer; }
.lb-add-section:hover { background:#e6e9ef; }

/* ---- selection bar ---- */
.lb-selbar { position:fixed; left:50%; bottom:24px; transform:translateX(-50%); z-index:50; display:flex; align-items:center; gap:12px; padding:10px 16px; background:#fff; border-radius:10px; box-shadow:0 6px 24px rgba(0,0,0,.22); }

/* ---- assignment page ---- */
.lb-checkcol { text-align:center; }
.lb-table tbody tr.lb-picked td { background:#cce5ff; }
.lb-table th.lb-left { text-align:left; }

/* ---- lead form (submission form tab) ---- */
.lf { max-width:760px; margin:0 auto; background:#fff; border-radius:10px; box-shadow:0 0 0 1px var(--line), 0 4px 18px rgba(0,0,0,.06); overflow:hidden; }
.lf-bar { height:8px; background:linear-gradient(90deg,#579bfc,#a25ddc,#e2445c,#fdab3d,#00c875); }
.lf-body { padding:22px 24px 24px; display:grid; gap:18px; }
.lf-more { border-top:1px solid var(--line); padding-top:14px; }
.lf-more summary { cursor:pointer; font-weight:600; color:#323338; margin:0 0 12px; }

/* ---- dashboard ---- */
.ld-tiles { display:grid; grid-template-columns:repeat(auto-fill,minmax(170px,1fr)); gap:12px; margin:0 0 16px; }
.ld-tile { background:#fff; border-radius:8px; padding:14px 16px; box-shadow:0 0 0 1px var(--line); border-top:5px solid var(--c); display:grid; gap:6px; }
.ld-tile span { color:var(--muted); font-size:.85rem; }
.ld-tile strong { font-size:1.9rem; font-weight:600; line-height:1; }
.ld-stack { display:flex; height:16px; border-radius:8px; overflow:hidden; margin:0 0 14px; }
.ld-stack span { min-width:4px; }
.ld-bars { list-style:none; margin:0; padding:0; display:grid; gap:8px; }
.ld-bars li { display:grid; grid-template-columns:130px 1fr 36px; gap:10px; align-items:center; font-size:.9rem; }
.ld-bar-track { height:14px; background:#eef0f5; border-radius:7px; overflow:hidden; }
.ld-bar-track span { display:block; height:100%; border-radius:7px; }
.ld-bar-n { text-align:right; font-weight:600; }

/* ---- activity timeline side panel ---- */
.lb-segs.click { cursor:pointer; }
.lb-segs.click:hover { background:#e6e9ef; }
.ap-back { position:fixed; inset:0; z-index:40; background:rgba(0,0,0,.35); display:flex; justify-content:flex-end; }
.ap { width:min(560px,100%); height:100%; background:#f6f7fb; display:flex; flex-direction:column; box-shadow:-6px 0 24px rgba(0,0,0,.2); }
.ap-h { display:flex; justify-content:space-between; align-items:center; padding:16px 20px; background:#fff; border-bottom:1px solid var(--line); }
.ap-h h2 { margin:0; font-size:1.5rem; font-weight:600; color:#323338; }
.ap-x { border:0; background:none; font-size:1.1rem; cursor:pointer; padding:6px 10px; border-radius:4px; }
.ap-x:hover { background:#e6e9ef; }
.ap-bar { display:flex; align-items:center; gap:12px; padding:12px 20px; background:#fff; border-bottom:1px solid var(--line); }
.ap-body { flex:1; overflow-y:auto; padding:18px 20px; }
.ap-list { list-style:none; margin:0; padding:0 0 0 18px; border-left:2px solid #dcdfe8; display:grid; gap:18px; }
.ap-list li { position:relative; }
.ap-row { display:flex; align-items:center; gap:10px; margin:0 0 8px; }
.ap-ic { width:30px; height:30px; border-radius:6px; display:grid; place-items:center; color:#fff; margin-left:-34px; flex:none; box-shadow:0 0 0 4px #f6f7fb; }
.ap-type { color:#323338; display:flex; align-items:center; gap:8px; }
.ap-tag { font-style:normal; font-size:.75rem; padding:2px 8px; border-radius:10px; background:#dcebff; color:#0a58b6; }
.ap-tag.late { background:#f6dede; color:#c0233f; }
.ap-row time { margin-left:auto; color:#676879; font-size:.85rem; }
.ap-card { background:#fff; border:1px solid var(--line); border-radius:8px; padding:12px 14px; }
.ap-card p { margin:8px 0 0; white-space:pre-wrap; color:#323338; }
.ap-out { color:#676879 !important; font-size:.9rem; }
.ap-who { display:flex; align-items:center; gap:8px; }
.ap-av { width:30px; height:30px; border-radius:50%; background:#00c875; color:#fff; display:grid; place-items:center; font-size:.75rem; font-weight:600; }

/* ---- lead page (monday-style item view) ---- */
.dt-head { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; flex-wrap:wrap; margin:0 0 14px; }
.dt-title { margin:0 0 4px; font-size:2rem; font-weight:600; color:#323338; line-height:1.2; }
.dt-path { background:#fff; border-radius:10px; box-shadow:0 0 0 1px var(--line); padding:18px 20px 22px; margin:0 0 14px; display:grid; gap:14px; }
.dt-path-top { display:flex; justify-content:space-between; align-items:flex-end; gap:12px; flex-wrap:wrap; min-height:64px; }
.dt-chips { display:flex; gap:8px; flex-wrap:wrap; }
.dt-chip { background:#d3edf0; color:#323338; border-radius:4px; padding:6px 10px; font-size:.95rem; }
.dt-path-actions { display:flex; align-items:center; gap:8px; }
.dt-win { background:#00854d; }
.sp-path { list-style:none; margin:0; padding:0; display:flex; }
.sp-path li { flex:1; min-width:0; }
.sp-path li + li { margin-left:-6px; }
.sp-step { width:100%; height:40px; border:0; color:#fff; font:inherit; cursor:pointer; padding:0 18px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
  clip-path:polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%); border-radius:4px 0 0 4px; }
.sp-step.mid { clip-path:polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%, 12px 50%); border-radius:0; }
.sp-path li:last-child .sp-step { clip-path:polygon(0 0, 100% 0, 100% 100%, 0 100%, 12px 50%); border-radius:0 4px 4px 0; }
.sp-path li:only-child .sp-step { clip-path:none; border-radius:4px; }
.sp-step:disabled { cursor:default; }
.sp-step:not(:disabled):hover { filter:brightness(.9); }
.sp-step.cur { font-weight:600; }
.dt-cols { display:grid; grid-template-columns:minmax(0,1fr) 380px; gap:14px; align-items:start; }
.dt-main { background:#fff; border-radius:10px; box-shadow:0 0 0 1px var(--line); overflow:hidden; }
.dt-tools { display:flex; align-items:center; gap:6px; flex-wrap:wrap; padding:12px 16px; border-bottom:1px solid var(--line); }
.dt-grow { flex:1; }
.dt-tool { display:inline-flex; align-items:center; gap:6px; height:34px; padding:0 10px; background:none; border:0; border-radius:4px; font:inherit; color:#323338; cursor:pointer; }
.dt-tool:hover { background:#e6e9ef; }
.dt-filter { width:auto; min-width:150px; height:34px; }
.dt-search { width:200px; height:34px; }
.dt-feed { background:#f6f7fb; padding:18px 20px 22px; min-height:300px; }
.dt-month { text-align:center; margin-left:-18px; }
.dt-month span { background:#fff; border-radius:4px; padding:6px 12px; box-shadow:0 0 0 1px var(--line); font-size:.9rem; }
.dt-side { background:#fff; border-radius:10px; box-shadow:0 0 0 1px var(--line); padding:16px; display:grid; gap:14px; }
.dt-field { display:grid; gap:6px; min-width:0; }
.dt-label { font-size:1rem; color:#323338; }
.dt-box { border:1px solid #c3c6d4; border-radius:4px; overflow:hidden; background:#fff; }
.dt-field .lb-pill, .dt-field .lb-fixed { border-radius:4px; }
@media (max-width:1100px) { .dt-cols { grid-template-columns:1fr; } }
.ap.ap-wide { width:min(1180px,96vw); }
.ap-links { display:flex; align-items:center; gap:8px; }
.ap-wide .ap-body { padding:16px 20px 28px; display:grid; gap:14px; align-content:start; }
.ap-wide .dt-cols { grid-template-columns:minmax(0,1fr) 340px; }
@media (max-width:900px) { .ap-wide .dt-cols { grid-template-columns:1fr; } }
.dt-rain { position:fixed; inset:0; z-index:90; pointer-events:none; overflow:hidden; }
.dt-rain span { position:absolute; color:#00c875; font-weight:700; line-height:1; text-shadow:0 1px 2px rgba(0,0,0,.18); animation-timing-function:ease-in-out; animation-fill-mode:forwards; opacity:0; }
.dt-rain span.down { top:-60px; animation-name:dt-down; }
.dt-rain span.up { bottom:-60px; animation-name:dt-up; }
@keyframes dt-down { 0% { opacity:0; transform:translate(0,0) rotate(0); } 8% { opacity:1; } 100% { opacity:1; transform:translate(var(--dx),115vh) rotate(var(--rot)); } }
@keyframes dt-up { 0% { opacity:0; transform:translate(0,0) rotate(0); } 8% { opacity:1; } 100% { opacity:1; transform:translate(var(--dx),-115vh) rotate(var(--rot)); } }
@media (prefers-reduced-motion:reduce) { .dt-rain { display:none; } }
.lb-ghead { display:flex; align-items:center; gap:2px; margin:0 0 6px; }
.lb-ghead .lb-group-h { margin:0; }
.lb-dots { display:grid; place-items:center; width:32px; height:32px; border:0; background:none; border-radius:4px; color:#323338; cursor:pointer; }
.lb-dots:hover { background:#e6e9ef; }
.lb-li { display:flex; align-items:center; gap:10px; }
.lb-cols { min-width:250px; max-height:min(440px, var(--room,440px)); overflow-y:auto; }
.lb-cols-h { padding:6px 10px 8px; color:#676879; font-size:.85rem; }
.lb-cols > label { display:flex; align-items:center; gap:10px; padding:7px 10px; border-radius:4px; cursor:pointer; }
.lb-cols > label:hover { background:#e6e9ef; }
.lb-cols > label.lock { opacity:.55; cursor:default; }
.lb-cols-f { display:flex; gap:6px; border-top:1px solid var(--line); margin-top:4px; padding-top:6px; }
.lb-cols-f button { flex:1; justify-content:center !important; }
.lb-table th:not(.lb-chk):not(.lb-namecol) { position:relative; }
.lb-rs { position:absolute; top:0; right:0; width:9px; height:100%; cursor:col-resize; z-index:4; }
.lb-rs:hover { background:rgba(0,115,234,.35); }
body.lb-resizing { cursor:col-resize; user-select:none; }
.lb-add-wrap { display:flex; align-items:center; gap:6px; padding-right:6px; }
.lb-add-wrap .lb-add-in { flex:1; width:auto; min-width:0; margin:6px 0 6px 6px; }
.lb-add-go { flex:none; height:32px; padding:0 12px; border:0; border-radius:4px; background:#0d7a86; color:#fff; font:inherit; cursor:pointer; }
.lb-add-go:disabled { opacity:.4; cursor:not-allowed; }
.lb-add .lb-cell.edit { cursor:text; }
.lb-cal { width:300px; display:grid; gap:10px; }
.lb-cal-top { display:flex; align-items:center; justify-content:space-between; }
.lb-cal-today { height:34px; padding:0 14px; border:1px solid #c3c6d4; border-radius:4px; background:#fff; font:inherit; cursor:pointer; }
.lb-cal-today:hover { background:#f5f6f8; }
.lb-cal-time { display:flex; align-items:center; gap:6px; color:#323338; cursor:pointer; }
.lb-cal-time input { height:32px; border:1px solid #c3c6d4; border-radius:4px; font:inherit; padding:0 6px; }
.lb-cal-nav { display:flex; align-items:center; gap:6px; }
.lb-cal-nav select, .lb-cal-type { height:34px; border:1px solid #c3c6d4; border-radius:4px; background:#fff; font:inherit; padding:0 6px; }
.lb-cal-arrows { margin-left:auto; display:flex; gap:2px; }
.lb-cal-arrows button { width:30px; height:30px; border:0; border-radius:4px; background:none; font-size:1.3rem; line-height:1; cursor:pointer; color:#323338; }
.lb-cal-arrows button:hover { background:#e6e9ef; }
.lb-cal-grid { display:grid; grid-template-columns:repeat(7,1fr); gap:2px; text-align:center; }
.lb-cal-wk { font-size:.8rem; color:#676879; padding:4px 0; }
.lb-cal-day { height:34px; border:0; border-radius:4px; background:none; font:inherit; cursor:pointer; color:#323338; }
.lb-cal-day:hover:not(:disabled):not(.on) { background:#e6e9ef; }
.lb-cal-day.out { color:#c3c6d4; }
.lb-cal-day.now:not(.on) { box-shadow:inset 0 0 0 1px #0073ea; }
.lb-cal-day.on { background:#0073ea; color:#fff; font-weight:600; }
.lb-cal-day:disabled { color:#d0d4e4; cursor:not-allowed; }
.lb-cal-err { color:#d83a52; font-size:.8rem; }
.lb-cal-actions { display:flex; gap:8px; }
.lb-owner { display:flex; align-items:center; justify-content:center; gap:8px; min-width:0; }
.lb-owner > span:last-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lb-owner-btn { border:0; background:none; padding:2px; border-radius:50%; cursor:pointer; display:inline-flex; }
.lb-owner-btn:hover, .lb-owner-btn:focus-visible { box-shadow:0 0 0 2px #0073ea; outline:0; }
.lb-owner-empty { width:28px; height:28px; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; border:1.5px dashed #c3c6d4; color:#9a9db0; }
.lb-owner-btn:hover .lb-owner-empty { border-color:#0073ea; color:#0073ea; }
.lb-own { width:320px; display:grid; gap:10px; max-height:var(--room, 520px); overflow-y:auto; }
.lb-own-field { display:flex; align-items:center; flex-wrap:wrap; gap:6px; padding:5px 8px; border:2px solid #0073ea; border-radius:6px; min-height:42px; }
.lb-own-chip { display:inline-flex; align-items:center; gap:6px; max-width:100%; padding:2px 6px 2px 3px; border-radius:16px; background:#e6f0fd; }
.lb-own-chip > span:not(:first-child) { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lb-own-chip button { border:0; background:none; cursor:pointer; color:#676879; padding:0 2px; font-size:.8rem; line-height:1; }
.lb-own-chip button:hover:not(:disabled) { color:#323338; }
.lb-own-search { flex:1; min-width:70px; height:28px; padding:0; border:0; font:inherit; outline:0; background:none; }
.lb-own-clear { border:0; background:none; cursor:pointer; color:#676879; padding:2px 4px; }
.lb-own-cur { display:flex; align-items:center; gap:10px; }
.lb-own-name { display:grid; line-height:1.2; min-width:0; }
.lb-own-name b { font-weight:600; }
.lb-own-name small { color:#676879; }
.lb-own-h { font-size:.85rem; color:#676879; padding:0 4px; }
.lb-own-list { display:grid; align-content:start; gap:2px; height:200px; overflow-y:auto; }
.lb-own-item { display:flex; align-items:center; gap:10px; padding:6px 8px; border:0; border-radius:6px; background:none; font:inherit; text-align:left; cursor:pointer; color:#323338; }
.lb-own-item:hover:not(:disabled) { background:#e6e9ef; }
.lb-own-item:disabled { opacity:.6; cursor:wait; }
.lb-own-none { color:#676879; font-size:.85rem; padding:4px 8px; }
.lb-own-err { color:#d83a52; font-size:.8rem; }
.lb-own-ic { width:32px; height:32px; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; background:#e0e7ff; color:#3730a3; flex:none; }
.lb-own-sub { color:#676879; }
.lb-own-note { display:flex; align-items:center; gap:8px; padding:8px 10px; border-radius:6px; background:#d9eef0; color:#1d4d52; font-size:.85rem; }
.lb-own-foot { border:0; border-top:1px solid #e6e9ef; background:none; font:inherit; color:#323338; padding:10px 4px 2px; cursor:pointer; text-align:center; }
.lb-own-foot:hover:not(:disabled) { color:#0073ea; }
.li { display:grid; gap:12px; min-width:min(640px, 80vw); }
.li-link { border:0; background:none; padding:0; font:inherit; color:#0073ea; cursor:pointer; text-decoration:underline; }
.li-drop { display:flex; align-items:center; gap:12px; padding:18px; border:2px dashed #c3c6d4; border-radius:8px; background:#f9fafb; flex-wrap:wrap; }
.li-scroll { overflow-x:auto; border:1px solid #e6e9ef; border-radius:6px; }
.li-table { width:100%; border-collapse:collapse; font-size:.85rem; }
.li-table th, .li-table td { padding:6px 10px; text-align:left; border-bottom:1px solid #e6e9ef; white-space:nowrap; max-width:200px; overflow:hidden; text-overflow:ellipsis; }
.li-table th { background:#f5f6f8; font-weight:600; }
.li-check { display:flex; align-items:flex-start; gap:8px; font-size:.9rem; }
.li-progress { position:relative; height:26px; border-radius:6px; background:#e6e9ef; overflow:hidden; }
.li-progress span { position:absolute; inset:0 auto 0 0; background:#9cd3d9; transition:width .2s; }
.li-progress small { position:relative; display:block; text-align:center; line-height:26px; color:#1d4d52; }
.li-summary { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; }
.li-summary > div { padding:10px 12px; border-radius:8px; background:#f5f6f8; color:#323338; }
.li-summary strong { display:block; font-size:1.4rem; }
.li-summary .ok { background:#dff5e9; color:#0b5d36; }
.li-summary .bad { background:#fde3e7; color:#9b1c31; }
.li h4 { margin:4px 0 0; font-size:.9rem; }
/* import: full-screen flow */
.li-full { position:fixed; inset:0; z-index:58; background:#fff; display:flex; flex-direction:column; overflow:auto; }
.li-bar { display:grid; grid-template-columns:1fr auto 1fr; align-items:center; padding:14px 20px; border-bottom:1px solid #e6e9ef; position:sticky; top:0; background:#fff; z-index:1; }
.li-back { justify-self:start; border:0; background:none; font:inherit; font-weight:600; color:#323338; cursor:pointer; padding:6px 8px; border-radius:6px; }
.li-back:hover { background:#f5f6f8; }
.li-x { justify-self:end; border:0; background:none; font-size:1.1rem; cursor:pointer; color:#676879; padding:6px 10px; border-radius:6px; }
.li-x:hover:not(:disabled) { background:#f5f6f8; }
.li-page { width:min(960px, 94vw); margin:0 auto; padding:28px 0 96px; min-width:0; align-content:start; }
.li-h { margin:0; text-align:center; font-size:1.5rem; }
.li-foot { position:fixed; left:0; right:0; bottom:0; display:flex; align-items:center; gap:10px; padding:12px max(20px, calc((100vw - 960px) / 2)); background:#fff; border-top:1px solid #e6e9ef; z-index:2; }
.li-grow { flex:1; }
.li-tally span.ok { color:#037f4c; }
.li-choice { display:flex; gap:12px; align-items:flex-start; padding:14px 16px; border:1px solid #d0d4e4; border-radius:8px; cursor:pointer; }
.li-choice.on { border-color:#037f4c; background:#f0faf5; }
.li-choice.off { opacity:.6; cursor:not-allowed; }
.li-choice span { display:grid; gap:2px; }
.li-choice small { color:#676879; }
.li-top { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
.li-tally { display:flex; gap:18px; align-items:center; flex-wrap:wrap; }
.li-ic { display:inline-grid; place-items:center; width:20px; height:20px; border-radius:50%; margin-right:6px; font-size:.8rem; font-weight:700; }
.li-ic.ok { color:#037f4c; border:2px solid #037f4c; } .li-ic.create { color:#037f4c; font-size:1rem; } .li-ic.skip { color:#e2445c; font-size:1rem; }
.li-badge { display:inline-grid; place-items:center; width:20px; height:20px; border-radius:4px; margin-right:8px; background:#ffcb00; color:#fff; font-size:.7rem; font-weight:700; flex:none; }
.li-badge.number { background:#fdab3d; } .li-badge.date { background:#579bfc; }
.li-pick { position:relative; display:flex; align-items:center; }
.li-pick-btn { flex:1; display:flex; align-items:center; min-height:36px; padding:0 30px 0 10px; border:1px solid #c3c6d4; border-radius:4px; background:#fff; font:inherit; text-align:left; cursor:pointer; position:relative; }
.li-pick-btn:hover:not(:disabled), .li-pick.open .li-pick-btn { border-color:#0073ea; }
.li-pick-t { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; padding-right:22px; }
.li-ph { color:#676879; } .li-caret { position:absolute; right:10px; color:#676879; }
.li-clear { position:absolute; right:28px; border:0; background:none; color:#676879; cursor:pointer; font-size:.8rem; padding:4px; }
.li-pick-list { min-width:260px; max-width:340px; }
.li-pick-scroll { max-height:260px; overflow-y:auto; display:grid; gap:2px; }
.li-opt { display:flex; align-items:center; width:100%; padding:8px 10px; border:0; border-radius:4px; background:none; font:inherit; color:#323338; text-align:left; cursor:pointer; }
.li-opt:hover { background:#e6e9ef; } .li-opt.cur { color:#0a58b6; font-weight:600; }
.li-pick-list > .li-opt:first-of-type { margin-top:4px; border-top:1px solid #e6e9ef; border-radius:0 0 4px 4px; }
.li-req td { background:#f9fafc; } .li-star { color:#e2445c; margin-left:2px; }
.li-req .cd-sel { width:100%; }
/* import: column mapping step */
.li-steps { list-style:none; display:flex; gap:18px; margin:0; padding:0; font-size:.85rem; color:#676879; }
.li-steps li { display:flex; align-items:center; gap:6px; }
.li-steps li span { display:inline-grid; place-items:center; width:22px; height:22px; border-radius:50%; background:#e6e9ef; font-weight:600; font-size:.75rem; }
.li-steps li.on { color:#323338; font-weight:600; } .li-steps li.on span { background:#037f4c; color:#fff; }
.li-steps li.past span { background:#00c875; color:#fff; }
.li-unmapped { display:flex; align-items:center; gap:8px; font-size:.85rem; }
.li-unmapped .cd-sel { width:auto; min-width:170px; }
.li-map { max-height:calc(100vh - 330px); min-height:200px; overflow:auto; }
.li-map .li-table td { white-space:normal; max-width:none; vertical-align:top; }
.li-map .li-table td:first-child { max-width:200px; word-break:break-word; }
.li-map .li-ex { color:#676879; max-width:200px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.li-off td:first-child b { color:#676879; font-weight:500; }
.li-type { width:auto; margin-left:6px; }
.li-warn { display:block; margin-top:4px; color:#8a4a00; font-size:.78rem; line-height:1.3; }
.li-tally { margin:0; font-size:.85rem; }
.li-list { list-style:none; margin:0; padding:0; display:grid; gap:4px; max-height:200px; overflow-y:auto; font-size:.85rem; }
.li-list li { padding:6px 10px; border-radius:6px; background:#f5f6f8; }
.li-list.bad li { background:#fdecef; }

/* ---- import: map columns ---- */
.lm-steps { display:flex; gap:8px; list-style:none; margin:0 0 6px; padding:0; flex-wrap:wrap; }
.lm-steps li { display:flex; align-items:center; gap:8px; font-size:.9rem; color:#676879; }
.lm-steps li + li::before { content:""; width:28px; height:1px; background:#c3c6d4; margin-right:4px; }
.lm-steps li span { display:inline-grid; place-items:center; width:26px; height:26px; border-radius:50%; border:1px solid #c3c6d4; font-size:.8rem; background:#fff; }
.lm-steps li.on { color:#323338; font-weight:600; }
.lm-steps li.on span { background:#0073ea; border-color:#0073ea; color:#fff; }
.lm-steps li.done span { background:#00854d; border-color:#00854d; color:#fff; }
.lm-h { margin:2px 0 0; font-size:1.15rem; font-weight:600; color:#323338; }
.lm-bar { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.lm-inline { display:flex; align-items:center; gap:8px; font-size:.9rem; }
.lm-inline .cd-sel { width:auto; min-width:180px; }
.lm-table { border:1px solid #e6e9ef; border-radius:8px; max-height:min(52vh,440px); overflow:auto; }
.lm-row { display:grid; grid-template-columns:minmax(0,1fr) 28px minmax(0,1.1fr); gap:10px; align-items:start; padding:10px 14px; border-bottom:1px solid #e6e9ef; }
.lm-row:last-child { border-bottom:0; }
.lm-head { position:sticky; top:0; z-index:1; background:#f5f6f8; font-weight:600; align-items:center; padding:8px 14px; }
.lm-src { display:grid; gap:2px; min-width:0; padding-top:6px; }
.lm-src b { font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lm-src small { color:#676879; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lm-arrow { text-align:center; color:#676879; padding-top:7px; }
.lm-dst { display:grid; gap:6px; min-width:0; }
.lm-off { color:#676879; }
.lm-new { display:grid; grid-template-columns:minmax(0,1fr) 110px; gap:6px; }
.lm-new .err { grid-column:1 / -1; }
.lm-warn { margin:0; padding:8px 12px; border-radius:6px; background:#fff6dd; color:#6b4e00; font-size:.9rem; }
.lm-counts { display:flex; gap:18px; flex-wrap:wrap; font-size:.9rem; }
.lm-counts .ok { color:#00854d; } .lm-counts .plus { color:#0073ea; } .lm-counts .off { color:#c4314b; }
@media (max-width:640px) { .lm-row { grid-template-columns:1fr; } .lm-arrow { display:none; } .lm-head span:nth-child(2) { display:none; } }

/* ---- "+" column at the end of the header row ---- */
.lb-table th.lb-plus { padding:0; text-align:center; }
.lb-plus-btn { width:100%; height:100%; border:0; background:none; font-size:1.4rem; line-height:1; color:#676879; cursor:pointer; }
.lb-plus-btn:hover { background:#f5f6f8; color:#0073ea; }
.lb-table td.lb-plus-cell { padding:0; }

/* ---- keep the checkbox and Lead name columns in place while the table scrolls sideways ----
   ".lb-table td { position:relative }" above is more specific than ".lb-chk" / ".lb-namecol", so the body cells never stuck;
   these rules are specific enough to win. Cells keep their own (opaque) backgrounds, so nothing shows through. */
.lb-table th.lb-chk, .lb-table td.lb-chk { position:sticky; left:0; z-index:3; }
.lb-table th.lb-namecol, .lb-table td.lb-namecol { position:sticky; left:40px; z-index:3; box-shadow:1px 0 0 var(--line), 3px 0 6px -3px rgba(0,0,0,.18); }

/* ---- Group by panel (monday-style: Group by + Sort by + Show empty groups) ---- */
.lb-gp { width:min(440px, 92vw); padding:16px; display:grid; gap:14px; }
.lb-gp-h { display:flex; justify-content:space-between; align-items:center; }
.lb-gp-h strong { font-size:1rem; font-weight:600; }
.lb-gp-clear { background:none; border:0; font:inherit; color:#0a58b6; cursor:pointer; padding:2px 6px; border-radius:4px; }
.lb-gp-clear:hover:not(:disabled) { background:#e6e9ef; }
.lb-gp-clear:disabled { color:#9aa0a6; cursor:default; }
.lb-gp-row { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.lb-gp-col { display:grid; gap:6px; font-size:.85rem; color:#676879; align-content:start; }
.lb-ps { position:relative; }
.lb-ps-btn { width:100%; height:38px; display:flex; align-items:center; gap:8px; padding:0 10px; background:#fff; border:1px solid #c3c6d4; border-radius:4px; font:inherit; color:#323338; cursor:pointer; text-align:left; }
.lb-ps-btn:hover:not(:disabled), .lb-ps-btn.open { border-color:#0a58b6; }
.lb-ps-btn:disabled { background:#f5f6f8; color:#9aa0a6; cursor:default; }
.lb-ps-txt { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lb-ps-txt.ph { color:#9aa0a6; }
.lb-ps-ico { display:inline-grid; place-items:center; width:22px; height:22px; flex:none; border-radius:4px; background:#ffcb00; color:#323338; }
.lb-ps-list { position:absolute; left:0; right:0; top:calc(100% + 4px); z-index:5; background:#fff; border-radius:8px; box-shadow:0 6px 24px rgba(0,0,0,.2); padding:6px; display:grid; gap:2px; max-height:260px; overflow-y:auto; }
.lb-ps-list > button { display:flex; align-items:center; gap:8px; padding:8px; border:0; border-radius:4px; background:none; font:inherit; color:#323338; cursor:pointer; text-align:left; }
.lb-ps-list > button:hover { background:#e6e9ef; }
.lb-ps-list > .cur { background:#dcebff; color:#0a58b6; }
.lb-ps-find { height:34px; margin-bottom:4px; padding:0 8px; border:1px solid #0a58b6; border-radius:4px; font:inherit; outline:0; }
.lb-ps-head { padding:6px 8px; font-size:.85rem; color:#676879; }
.lb-gp-check { display:flex; align-items:center; gap:8px; font-size:.9rem; color:#323338; cursor:pointer; }
.lb-gp-check input { margin:0; }
.lb-gp-check:has(input:disabled) { color:#9aa0a6; cursor:default; }

/* ---- Manage statuses dialog ---- */
/* The dialog is narrow, so each status is two lines: swatch + name + Delete, then type + Default under the name. */
.ms { display:grid; gap:10px; width:100%; min-width:0; max-width:100%; box-sizing:border-box; }
.ms-row { display:grid; grid-template-columns:34px minmax(0,1fr) auto; grid-template-areas:"color name del" ". kind def"; gap:8px 10px; align-items:center; box-sizing:border-box; max-width:100%; padding:10px; border:1px solid #e6e9ef; border-radius:8px; background:#fff; }
.ms-row:hover { border-color:#c3c6d4; }
.ms .ms-color { grid-area:color; width:34px; height:34px; min-height:0; padding:2px; border:1px solid #c3c6d4; border-radius:6px; background:#fff; cursor:pointer; }
.ms .ms-name { grid-area:name; width:100%; min-width:0; box-sizing:border-box; }
.ms .ms-del { grid-area:del; }
.ms .ms-kind { grid-area:kind; width:100%; min-width:0; box-sizing:border-box; }
.ms .ms-row label.ms-def { grid-area:def; display:inline-flex; flex-direction:row; align-items:center; gap:6px; width:auto; font-size:.85rem; color:#676879; cursor:pointer; white-space:nowrap; }
.ms .ms-def input { width:auto; min-height:0; margin:0; }
.ms-foot { margin-top:4px; }

/* ---- Project / Team cells that open a picker ---- */
.lb-choice { padding:0; }
.lb-choice-btn { display:block; width:100%; height:100%; min-height:34px; padding:0 8px; background:none; border:0; font:inherit; color:inherit; text-align:inherit; cursor:pointer; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lb-choice-btn:hover { background:rgba(0,0,0,.04); }
.lb-choice-btn.empty::after { content:"+"; color:#c3c6d4; opacity:0; font-size:1.1rem; }
.lb-choice-btn.empty:hover::after, .lb-choice-btn.empty:focus-visible::after { opacity:1; }
.lb-own-item[aria-current="true"] { background:#dcebff; color:#0a58b6; }

.lb-table th.lb-addcol { padding:0; text-align:center; }
.lb-table th.lb-addcol button { display:block; width:100%; height:100%; min-height:44px; background:none; border:0; font:inherit; font-size:1.5rem; line-height:1; color:#676879; cursor:pointer; }
.lb-table th.lb-addcol button:hover { background:#e6e9ef; color:#0a58b6; }
.lb-table td.lb-addcol { padding:0; }
.lb-table th.lb-draft { padding:4px 6px; background:#fff; box-shadow:inset 0 -2px 0 #0a58b6; }
.lb-draft-in { width:100%; box-sizing:border-box; height:34px; padding:0 8px; border:1px solid #0a58b6; border-radius:4px; font:inherit; text-align:center; outline:0; background:#fff; }
.lb-draft-in.bad { border-color:#e2445c; }
.lb-draft-err { display:block; margin-top:2px; font-size:.75rem; font-weight:400; color:#e2445c; white-space:normal; }
.lb-more { padding:18px 0 28px; text-align:center; color:#676879; font-size:.85rem; min-height:24px; }
`;