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

/* ---------- WhatsApp panel ---------- */
.cd-btn.wa-btn { background:#25d366; border-color:#25d366; color:#fff; }
.cd-btn.wa-btn:hover:not(:disabled) { background:#1ebe5b; border-color:#1ebe5b; }
.cd-btn.wa-btn:disabled { opacity:.5; cursor:default; }

/* Everything inside the panel uses border-box so widths never exceed the modal */
.wa, .wa *, .wa *::before, .wa *::after { box-sizing:border-box; }
.wa { display:flex; flex-direction:column; gap:10px; width:100%; min-width:0; max-width:100%; }
.wa-top { display:flex; align-items:center; gap:10px; }
.wa-avatar { flex:none; width:40px; height:40px; border-radius:50%; background:#25d366; color:#fff; display:grid; place-items:center; font-weight:700; font-size:.9rem; }
.wa-who { flex:1; min-width:0; display:grid; line-height:1.25; }
.wa-who strong { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.wa-sub { margin:0; color:var(--muted); font-size:.82rem; display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.wa-chip { font-size:.7rem; font-weight:600; padding:2px 8px; border-radius:999px; }
.wa-chip.on { background:#e7f8ee; color:#067647; }
.wa-chip.off { background:#fef0c7; color:#93370d; }

/* Chat feed */
.wa-feed { position:relative; width:100%; height:min(52vh,420px); overflow-y:auto; overflow-x:hidden; padding:12px 14px; border-radius:12px; background-color:#efeae2; background-image:radial-gradient(rgba(0,0,0,.04) 1px, transparent 1px); background-size:18px 18px; display:flex; flex-direction:column; gap:4px; scrollbar-width:thin; }
.wa-feed > :first-child { margin-top:auto; }
.wa-empty { margin:auto; text-align:center; color:#667781; font-size:.88rem; max-width:270px; }
.wa-day { align-self:center; margin:10px 0 6px; padding:3px 11px; font-size:.72rem; color:#54656f; background:rgba(255,255,255,.92); border-radius:8px; box-shadow:0 1px 1px rgba(0,0,0,.08); }

/* Bubbles */
.wa-msg { max-width:78%; min-width:64px; padding:6px 10px 4px; border-radius:10px; background:#fff; box-shadow:0 1px 1px rgba(0,0,0,.13); font-size:.92rem; line-height:1.38; white-space:pre-wrap; overflow-wrap:anywhere; }
.wa-msg::after { content:""; display:block; clear:both; }
.wa-msg.first { margin-top:8px; }
.wa-msg.in { align-self:flex-start; border-top-left-radius:3px; }
.wa-msg.out { align-self:flex-end; background:#d9fdd3; border-top-right-radius:3px; }
.wa-msg a { color:#0a58b6; }
/* timestamp + delivery line used by WhatsAppPanel.jsx */
.wa-msg small { display:block; margin-top:2px; font-size:.68rem; line-height:1.2; color:#667781; text-align:right; white-space:nowrap; }
.wa-msg small.wa-delivery { margin-top:0; white-space:normal; }
.wa-meta { float:right; margin:6px 0 -2px 12px; display:inline-flex; align-items:center; gap:4px; font-size:.68rem; color:#667781; white-space:nowrap; }
.wa-tick { color:#8696a0; letter-spacing:-2px; font-size:.78rem; }
.wa-tick.read { color:#53bdeb; }
.wa-tick.failed { color:#b42318; font-weight:700; letter-spacing:0; }
.wa-err { clear:both; margin-top:2px; font-size:.72rem; color:#b42318; }
.wa-doc { display:flex; align-items:center; gap:8px; padding:8px 10px; margin-bottom:4px; border-radius:8px; background:rgba(0,0,0,.05); color:#0a58b6 !important; font-weight:600; text-decoration:none; overflow-wrap:anywhere; }
.wa-doc:hover { background:rgba(0,0,0,.08); }
.wa-doc-t { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.wa-jump { position:sticky; bottom:4px; align-self:center; margin-top:6px; border:0; border-radius:999px; padding:6px 14px; background:#25d366; color:#fff; font-size:.78rem; font-weight:600; box-shadow:0 2px 6px rgba(0,0,0,.25); cursor:pointer; }
.wa-banner { padding:8px 10px; border-radius:8px; border:1px solid #fedf89; background:#fffaeb; color:#93370d; font-size:.82rem; }
.wa-hint { color:var(--muted); font-size:.75rem; margin:0; }

/* Attached file chip */
.wa-file { display:flex; align-items:center; gap:8px; padding:6px 10px; border:1px solid var(--line); border-radius:8px; background:#f9fafb; font-size:.82rem; min-width:0; }
.wa-file-n { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }

/* Compose row: [attach] [textarea .......] [Send]
                 [      Open in WhatsApp      ]  */
.wa-compose { display:flex; flex-wrap:wrap; align-items:flex-end; gap:8px; width:100%; }
.wa-compose > * { flex:none; margin:0; }
.wa-compose textarea { order:1; flex:1 1 0; width:auto; min-width:0; min-height:42px; max-height:120px; resize:none; padding:10px 14px; font:inherit; line-height:1.3; border:1px solid var(--line); border-radius:21px; overflow-y:auto; scrollbar-width:none; }
.wa-compose textarea::placeholder { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.wa-compose textarea:focus { outline:none; border-color:#25d366; box-shadow:0 0 0 3px rgba(37,211,102,.18); }
.wa-attach { order:0; width:42px; height:42px; border:1px solid var(--line); border-radius:50%; background:#fff; font-size:1.05rem; cursor:pointer; display:grid; place-items:center; padding:0; }
.wa-attach:hover { background:#f3f4f6; }
.wa-compose .cd-btn { width:auto; white-space:nowrap; border-radius:21px; }
.wa-compose .cd-btn.wa-btn { order:2; height:42px; padding:0 22px; }
.wa-compose .cd-btn.ghost { order:3; flex:0 0 100%; height:34px; padding:0 14px; font-size:.82rem; }
.wa-send { width:42px; height:42px; border:0; border-radius:50%; background:#25d366; color:#fff; display:grid; place-items:center; cursor:pointer; }
.wa-send:hover:not(:disabled) { background:#1ebe5b; }
.wa-send:disabled { opacity:.45; cursor:default; }
`;