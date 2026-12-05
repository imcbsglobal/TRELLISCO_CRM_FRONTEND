// Theme: monochrome "HR command center" look (white cards, black primary, soft grey canvas).
// Variable NAMES are unchanged (--forest, --leaf, --paper ...) so LEAD_CSS, TARGET_CSS and every
// other module that uses them restyles automatically.
export const CSS = `
@import url("https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap");
.cd-root { --forest:#0b0b0f; --leaf:#111318; --paper:#f6f7f9; --ink:#0f1115; --muted:#737982; --line:#e9ebef; --tint:#f1f2f5; --hover:#f3f4f6; --up:#16794a; --down:#b42323;
  --radius:16px; --shadow:0 1px 2px rgba(15,17,21,.04), 0 6px 20px rgba(15,17,21,.05);
  --side:300px;
  min-height:100vh; display:grid; grid-template-columns:var(--side) minmax(0,1fr); background:var(--paper); color:var(--ink);
  font-family:"Plus Jakarta Sans","Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif; transition:grid-template-columns .2s; }
.cd-root.collapsed { --side:88px; }
.cd-root *, .cd-root *::before, .cd-root *::after { box-sizing:border-box; }
.cd-center { display:grid; place-items:center; padding:24px; grid-template-columns:1fr; }
.cd-center > div { width:100%; max-width:520px; display:grid; gap:14px; }

/* ---------- sidebar ---------- */
.cd-side { position:sticky; top:0; height:100vh; overflow-y:auto; overflow-x:hidden; background:#fff; color:var(--ink); border-right:1px solid var(--line); padding:20px 20px 24px; display:flex; flex-direction:column; gap:4px; }
.cd-side-head { display:flex; align-items:center; gap:12px; padding-bottom:18px; margin-bottom:12px; border-bottom:1px solid var(--line); }
.cd-logo { flex:none; width:40px; height:40px; display:grid; place-items:center; border-radius:50%; background:var(--forest); color:#fff; font-weight:800; font-size:.85rem; }
.cd-brand { flex:1; min-width:0; }
.cd-brand strong { display:block; font-size:1.05rem; font-weight:800; letter-spacing:-.2px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cd-brand small { display:block; font-size:.74rem; color:var(--muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cd-collapse { flex:none; width:40px; height:40px; display:grid; place-items:center; color:var(--ink); background:#fff; border:1px solid var(--line); border-radius:12px; cursor:pointer; }
.cd-collapse:hover { background:var(--hover); }
.cd-collapse svg { transition:transform .2s; }
.collapsed .cd-collapse svg { transform:rotate(180deg); }

.cd-grp-btn { display:flex; align-items:center; gap:16px; width:100%; text-align:left; font:inherit; font-size:.95rem; font-weight:700; color:var(--ink); background:none; border:0; border-radius:12px; padding:13px 14px; cursor:pointer; text-decoration:none; }
.cd-grp-btn:hover { background:var(--hover); }
.cd-grp-ico { flex:none; width:22px; height:22px; display:grid; place-items:center; color:#4b5058; }
.cd-grp-txt { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cd-grp-chev { flex:none; width:8px; height:8px; border-right:2px solid #9aa0a8; border-bottom:2px solid #9aa0a8; transform:rotate(45deg); margin-right:2px; transition:transform .15s; }
.cd-grp-btn[aria-expanded="true"] .cd-grp-chev { transform:rotate(225deg); }
.cd-grp-link.on { background:var(--tint); }
.cd-grp-link.on .cd-grp-ico { color:var(--ink); }
.cd-sublist { list-style:none; margin:2px 0 8px 24px; padding:0 0 0 14px; border-left:1px solid var(--line); display:grid; gap:2px; }
.cd-nav { display:block; font:inherit; font-size:.88rem; font-weight:500; color:#4b5058; text-decoration:none; border-radius:10px; padding:9px 12px; }
.cd-nav:hover { background:var(--hover); color:var(--ink); }
.cd-nav.on { background:var(--forest); color:#fff; font-weight:600; }
.cd-nav.soon { opacity:.5; cursor:default; } .cd-nav.soon:hover { background:none; }
.cd-nav small { margin-left:6px; font-size:.7rem; opacity:.8; }
.cd-backdrop { display:none; }

/* collapsed sidebar: icons only */
.collapsed .cd-side { padding:20px 16px; }
.collapsed .cd-side-head { flex-direction:column; border-bottom:0; }
.collapsed .cd-brand, .collapsed .cd-grp-txt, .collapsed .cd-grp-chev, .collapsed .cd-sublist { display:none; }
.collapsed .cd-grp-btn { justify-content:center; padding:13px 0; }

/* ---------- header ---------- */
.cd-body { min-width:0; }
.cd-top { position:sticky; top:0; z-index:30; display:flex; align-items:center; gap:12px; padding:14px 32px; background:rgba(246,247,249,.85); backdrop-filter:blur(8px); }
.cd-crumbs { flex:1; min-width:0; }
.cd-crumbs ol { list-style:none; margin:0; padding:0; display:flex; flex-wrap:wrap; gap:6px; font-size:.86rem; color:var(--muted); }
.cd-crumbs a { color:inherit; text-decoration:none; } .cd-crumbs a:hover { color:var(--ink); }
.cd-crumbs li + li::before { content:"/"; margin-right:6px; color:#c3c7cd; }
.cd-crumbs li:last-child { color:var(--ink); font-weight:700; }
.cd-burger { display:none; }
.cd-icon-btn { position:relative; min-width:40px; min-height:40px; display:grid; place-items:center; color:var(--ink); background:#fff; border:1px solid var(--line); border-radius:12px; cursor:pointer; font:inherit; }
.cd-icon-btn:hover { background:var(--hover); }
.cd-me-btn { display:flex; align-items:center; gap:10px; padding:4px 12px 4px 4px; background:#fff; border:1px solid var(--line); border-radius:999px; cursor:pointer; font:inherit; color:var(--ink); }
.cd-me-btn:hover { background:var(--hover); }
.cd-avatar { width:32px; height:32px; display:grid; place-items:center; border-radius:50%; background:var(--forest); color:#fff; font-size:.78rem; font-weight:800; }
.cd-me-name { font-size:.88rem; font-weight:700; max-width:160px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cd-anchor { position:relative; }
.cd-pop { position:absolute; right:0; top:calc(100% + 8px); width:320px; max-width:calc(100vw - 24px); background:#fff; border:1px solid var(--line); border-radius:var(--radius); box-shadow:0 12px 32px rgba(15,17,21,.14); padding:16px; z-index:40; }
.cd-pop h3 { margin:0 0 10px; font-size:.95rem; }
.cd-pop-id { padding-bottom:10px; margin-bottom:8px; border-bottom:1px solid var(--line); font-size:.85rem; color:var(--muted); overflow-wrap:anywhere; }
.cd-pop-id strong { display:block; color:var(--ink); font-size:.95rem; }
.cd-pop button.cd-item { display:block; width:100%; text-align:left; font:inherit; font-size:.9rem; font-weight:500; color:var(--ink); background:none; border:0; border-radius:10px; padding:9px 10px; cursor:pointer; }
.cd-pop button.cd-item:hover { background:var(--hover); }

/* ---------- page ---------- */
.cd-main { max-width:1680px; padding:12px 32px 64px; }
.cd-page-head { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:24px; }
.cd-title { display:flex; align-items:center; gap:16px; min-width:0; }
.cd-badge { flex:none; width:52px; height:52px; display:grid; place-items:center; border-radius:16px; background:var(--forest); color:#fff; font-weight:800; font-size:1.05rem; box-shadow:var(--shadow); }
.cd-page-head h1 { margin:0; font-size:2rem; line-height:1.1; font-weight:800; letter-spacing:-.8px; }
.cd-sub { margin:2px 0 0; color:var(--muted); font-size:.9rem; }
.cd-card { background:#fff; border:1px solid rgba(233,235,239,.7); border-radius:var(--radius); padding:22px 24px; box-shadow:var(--shadow); }
.cd-card h2 { margin:0 0 16px; font-size:1.05rem; font-weight:800; letter-spacing:-.2px; }
.cd-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:20px; margin-bottom:20px; }
.cd-kpi { position:relative; overflow:hidden; display:flex; align-items:center; gap:16px; padding:22px 24px; }
.cd-kpi::after { content:""; position:absolute; top:-30px; right:-20px; width:120px; height:120px; border-radius:50%; background:radial-gradient(circle,rgba(15,17,21,.07),transparent 70%); pointer-events:none; }
.cd-kpi-ico { flex:none; width:52px; height:52px; display:grid; place-items:center; color:#3f444b; background:var(--tint); border-radius:14px; }
.cd-kpi strong { display:block; font-size:2rem; line-height:1; font-weight:800; letter-spacing:-1px; }
.cd-kpi span { display:block; font-size:.82rem; color:var(--muted); font-weight:500; margin-top:6px; }
.cd-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:20px; margin-bottom:20px; }
.cd-bars { display:grid; gap:14px; }
.cd-bar-row { display:grid; grid-template-columns:130px 1fr 36px; align-items:center; gap:10px; font-size:.9rem; }
.cd-bar-row span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cd-bar-track { height:10px; background:var(--tint); border-radius:6px; overflow:hidden; } .cd-bar-fill { height:100%; background:var(--forest); border-radius:6px; }
.cd-bar-row b { text-align:right; }
.cd-chart { width:100%; height:auto; display:block; }
.cd-base { stroke:var(--line); } .cd-col { fill:var(--forest); }
.cd-col-v { font-size:11px; font-weight:700; fill:var(--ink); } .cd-col-l { font-size:10.5px; fill:var(--muted); }

/* ---------- tables ---------- */
.cd-wrap { overflow-x:auto; scrollbar-width:thin; scrollbar-color:#cfd3d9 transparent; }
.cd-table { width:100%; border-collapse:collapse; font-size:.875rem; }
.cd-table th, .cd-table td { text-align:left; padding:13px 10px; border-bottom:1px solid var(--tint); white-space:nowrap; }
/* Desktop: cells may wrap at spaces only (long emails/IDs/dates stay whole), headers and pills never wrap. */
@media (min-width:1100px) {
  .cd-table th, .cd-table td { white-space:normal; overflow-wrap:break-word; vertical-align:middle; }
  .cd-table th { white-space:nowrap; }
  .cd-table td.cd-nowrap, .cd-table .cd-nowrap { white-space:nowrap; }
}
.cd-pill { white-space:nowrap; display:inline-block; }
.cd-rowact { display:flex; gap:4px; flex-wrap:nowrap; justify-content:flex-end; white-space:nowrap; }
.cd-table th { font-size:.78rem; color:var(--muted); font-weight:600; }
.cd-table tbody tr:hover { background:#fafafb; }
.cd-table tbody tr:last-child td { border-bottom:0; }
.cd-pill { padding:3px 11px; border-radius:999px; font-size:.76rem; font-weight:700; background:var(--tint); color:#3f444b; }
.cd-pill.ACTIVE { background:#dff5e8; color:var(--up); } .cd-pill.INACTIVE, .cd-pill.SUSPENDED { background:#fbe3e3; color:var(--down); }
.cd-pill.INVITED { background:#fff2cf; color:#7a5a00; }
.cd-pager { display:flex; gap:10px; align-items:center; margin-top:14px; font-size:.88rem; color:var(--muted); }
.cd-filters { display:flex; gap:10px; flex-wrap:wrap; margin-bottom:16px; }

/* ---------- controls ---------- */
.cd-btn { min-height:40px; padding:0 18px; display:inline-flex; align-items:center; justify-content:center; gap:6px; font:inherit; font-size:.9rem; font-weight:700; color:#fff; background:var(--forest); border:1px solid var(--forest); border-radius:12px; cursor:pointer; text-decoration:none; }
.cd-btn:hover { background:#2a2d34; border-color:#2a2d34; } .cd-btn:disabled { opacity:.45; cursor:default; }
.cd-btn.ghost { color:var(--ink); background:#fff; border:1px solid var(--line); } .cd-btn.ghost:hover { background:var(--hover); }
.cd-btn.danger { background:var(--down); border-color:var(--down); } .cd-btn.danger:hover { background:#8f1b1b; border-color:#8f1b1b; }
.cd-btn.sm { min-height:32px; padding:0 9px; font-size:.8rem; border-radius:10px; }
.cd-actions { display:flex; gap:10px; flex-wrap:wrap; }
.cd-in, .cd-sel { min-height:40px; padding:0 12px; font:inherit; font-size:.9rem; border:1px solid var(--line); border-radius:12px; background:#fff; color:var(--ink); width:100%; }
.cd-in:focus, .cd-sel:focus { border-color:var(--forest); }
.cd-filters .cd-in { width:280px; } .cd-filters .cd-sel { width:180px; }
.cd-form { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px 18px; }
.cd-form label, .cd-modal-box label { display:grid; gap:6px; font-size:.85rem; font-weight:600; }
.cd-form label span.err { color:var(--down); font-weight:400; }
.cd-form h3 { grid-column:1/-1; margin:10px 0 0; font-size:.95rem; font-weight:800; }
.cd-span { grid-column:1/-1; }
.cd-root button:focus-visible, .cd-root a:focus-visible, .cd-root input:focus-visible, .cd-root select:focus-visible { outline:2px solid var(--forest); outline-offset:2px; }

/* ---------- shared extras (used by the team pages too) ---------- */
.cd-page-actions { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
.cd-root input[type="checkbox"], .cd-root input[type="radio"] { accent-color:var(--forest); }
.cd-root textarea.cd-in { padding:10px 12px; line-height:1.4; resize:vertical; }
.cd-table a:not(.cd-btn), .cd-dl a, .cd-card p a { color:var(--ink); font-weight:700; text-decoration:none; border-bottom:1px solid #c9cdd3; }
.cd-table a:not(.cd-btn):hover, .cd-dl a:hover, .cd-card p a:hover { border-bottom-color:var(--ink); }
a.cd-btn:hover { color:#fff; } a.cd-btn.ghost:hover { color:var(--ink); }

/* ---------- states ---------- */
.cd-msg { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:12px 16px; border-radius:12px; margin-bottom:16px; font-size:.9rem; }
.cd-msg.ok { background:#dff5e8; color:#14573a; } .cd-msg.bad { background:#fbe3e3; color:var(--down); } .cd-msg.warn { background:#fff6dd; color:#6b4e00; }
.cd-state { margin:0; padding:24px 4px; color:var(--muted); }
.cd-empty { padding:28px 8px; text-align:center; color:var(--muted); }
.cd-empty strong { display:block; color:var(--ink); margin-bottom:4px; } .cd-empty p { margin:0 0 12px; }
.cd-feed { list-style:none; margin:0; padding:0; display:grid; gap:12px; font-size:.9rem; }
.cd-feed small { color:var(--muted); display:block; }

/* ---------- modal ---------- */
.cd-modal { position:fixed; inset:0; background:rgba(15,17,21,.45); display:grid; place-items:center; padding:16px; z-index:60; }
.cd-modal-box { width:100%; max-width:440px; display:grid; gap:14px; }
.cd-modal-box h2 { margin:0; }
.cd-modal-box.wide { max-width:780px; max-height:calc(100vh - 32px); overflow-y:auto; }
.cd-msg > span { min-width:0; }

@media (max-width:960px) {
  .cd-root, .cd-root.collapsed { grid-template-columns:1fr; --side:300px; }
  .cd-side { position:fixed; z-index:55; left:0; top:0; width:300px; transform:translateX(-100%); transition:transform .2s; }
  .cd-side.open { transform:none; }
  .cd-backdrop.open { display:block; position:fixed; inset:0; z-index:50; background:rgba(15,17,21,.45); }
  .cd-burger { display:grid; }
  .cd-collapse { display:none; }
  .cd-top { padding:10px 14px; } .cd-main { padding:12px 14px 48px; } .cd-me-name { display:none; }
  .cd-page-head h1 { font-size:1.5rem; } .cd-badge { width:44px; height:44px; }
  .cd-grid, .cd-form { grid-template-columns:1fr; }
  .collapsed .cd-brand, .collapsed .cd-grp-txt, .collapsed .cd-grp-chev { display:revert; }
  .collapsed .cd-sublist { display:grid; }
  .collapsed .cd-grp-btn { justify-content:flex-start; padding:13px 14px; }
  .collapsed .cd-side-head { flex-direction:row; }
}
@media (prefers-reduced-motion:reduce) { .cd-side, .cd-root { transition:none; } }
`;