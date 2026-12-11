import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { targetService } from "./targetService";
import { ErrorState } from "./TargetComponents";
import { initials, money, num, pretty } from "./TargetsContext";

// "Main table" view: a monday.com-style Deals board.
//   toolbar (Set target / Search / Person / Filter / Group by) -> groups (Closed Won, Active Deals)
//   -> each group: header row, one row per deal, summary row (stage bar, value sum, forecast bar).
//
// Data: the won / open deals behind every live target of the chosen year (GET /targets/<id>/deals/).
// A deal is shown once: rows distributed to staff claim their deals first, so a team lead's row
// (which also counts its staff's deals) does not take them over.
// Columns the Deal model does not have (contacts, accounts, probability, ...) stay blank until the
// backend sends them (calculations.deal_rows adds them automatically when the model has such fields).

const STAGES = {
  won: { label: "Won", color: "#00c875" },
  new: { label: "New", color: "#6c6cea" },
  discovery: { label: "Discovery", color: "#4d9ff0" },
  proposal: { label: "Proposal", color: "#5fc3f0" },
  negotiation: { label: "Negotiation", color: "#2fb8a8" },
  lost: { label: "Lost", color: "#e2445c" },
};
const STAGE_ORDER = ["won", "new", "discovery", "proposal", "negotiation", "lost"];
const cap = (s) => String(s || "").replace(/^./, (ch) => ch.toUpperCase());
const stageMeta = (s) => STAGES[String(s || "").toLowerCase()] || { label: cap(pretty(s)) || "—", color: "#7c8099" };

const CATEGORIES = {
  "Commit": "#579bfc", "Best case": "#5fcfc0", "Pipeline": "#b074e0", "": "#7a7e96",
};
const PALETTE = ["#579bfc", "#a25ddc", "#00c875", "#fdab3d", "#e2445c", "#037f4c", "#66ccff", "#ff7575"];

// [key, header label, show info icon]
const COLS = [
  ["sel", "", false], ["name", "Deal", false], ["open", "", false], ["tl", "Activities timeline", true],
  ["stage", "Deal stage", false], ["owner", "Owner", true], ["value", "Deal value", false],
  ["contact", "Contacts", true], ["account", "Accounts", true], ["close", "Expected close date", true],
  ["prob", "Close probability", true], ["fc", "Forecast value", true], ["last", "Last interaction", true],
  ["quotes", "Quotes & invoices", false], ["email", "Main contact email", false], ["cat", "Forecast categories", false],
];
const WIDTHS = "30px 230px 38px 150px 120px 70px 110px 150px 130px 170px 150px 130px 150px 130px 160px 130px";

const I = ({ n }) => {
  const p = { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  const d = {
    search: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4-4" /></>,
    person: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>,
    filter: <path d="M3 5h18l-7 8v6l-4-2v-4z" />,
    group: <><rect x="3" y="4" width="18" height="6" rx="1" /><rect x="3" y="14" width="18" height="6" rx="1" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
    doc: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></>,
    building: <><rect x="5" y="3" width="14" height="18" rx="1" /><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2" /></>,
    check: <path d="M5 12l5 5 9-10" />,
    circle: <circle cx="12" cy="12" r="7" />,
    chev: <path d="M6 9l6 6 6-6" />,
    edit: <><path d="M4 20h4l10-10-4-4L4 16z" /><path d="M13 7l4 4" /></>,
    phone: <path d="M6 3h4l2 5-2.5 1.5a11 11 0 005 5L16 12l5 2v4a2 2 0 01-2 2A16 16 0 014 5a2 2 0 012-2z" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
    cal: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
    note: <><path d="M5 4h14v12l-4 4H5z" /><path d="M15 20v-4h4" /></>,
    task: <><circle cx="12" cy="12" r="8" /><path d="M8.5 12.5l2.5 2.5 4.5-5" /></>,
    chat: <path d="M4 5h16v11H9l-5 4z" />,
    pin: <><path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
    monitor: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
  };
  return <svg {...p}>{d[n]}</svg>;
};

// ---- formatting ----
const shortDate = (s) => {
  if (!s) return "";
  const d = new Date(`${String(s).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) });
};
const stamp = (s) => {
  if (!s) return "";
  if (!String(s).includes("T")) return shortDate(s);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};
const probOf = (d) => {
  if (d.probability !== null && d.probability !== undefined && d.probability !== "") {
    const n = Number(d.probability);
    if (Number.isFinite(n)) return n > 0 && n <= 1 ? n * 100 : n;
  }
  return d.kind === "won" ? 100 : null;
};
const categoryOf = (d) => {
  if (d.kind === "won") return "Commit";
  if (d.p === null || d.p <= 0) return "";
  return d.p >= 70 ? "Best case" : "Pipeline";
};
const ownerLabel = (r) => {
  if (r.level === "EMPLOYEE") return r.employee || "";
  if (r.level === "TEAM") return r.team || "";
  return "";
};

// ---- small popover used by the toolbar ----
function Pop({ icon, label, active, children }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div className="db-pw" ref={box}>
      <button type="button" className={`db-tb${active || open ? " on" : ""}`} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <I n={icon} />{label}
      </button>
      {open && <div className="db-pop">{children}</div>}
    </div>
  );
}

const Avatar = ({ name }) => (name
  ? <span className="db-av" title={name}>{initials(name)}</span>
  : <span className="db-av none" title="Unassigned"><I n="person" /></span>);

// ---- targets (listed and edited from the board) ----
const TCOLS = [
  ["sel", ""], ["name", "Target"], ["edit", ""], ["who", "Assigned to"], ["type", "Type"], ["period", "Period"],
  ["status", "Status"], ["count", "Target (count)"], ["amount", "Target amount"], ["prog", "Progress"],
  ["rev", "Closed leads won"], ["act", ""],
];
const TWIDTHS = "30px 250px 38px 200px 130px 200px 120px 130px 150px 190px 200px 210px";
const TSTATUS = {
  DRAFT: ["Draft", "#7a7e96"], ACTIVE: ["Live", "#579bfc"], IN_PROGRESS: ["In progress", "#4d9ff0"],
  ACHIEVED: ["Achieved", "#00c875"], PARTIALLY_ACHIEVED: ["Partly achieved", "#fdab3d"],
  NOT_ACHIEVED: ["Not achieved", "#e2445c"], CANCELLED: ["Cancelled", "#8a3a4a"],
};
const assigneeOf = (r) => r.employee_name || r.team_name || r.project_name || (r.department_id ? `Department #${r.department_id}` : "Organization");
const fmtN = (v) => String(Math.round((Number(v) || 0) * 100) / 100);
const toneOf = (p) => (p >= 100 ? "#00c875" : p >= 50 ? "#fdab3d" : "#e2445c");

// every page of the target list (the API paginates)
async function loadAllTargets(params) {
  const out = [];
  for (let page = 1; page <= 50; page += 1) {
    const d = await targetService.list({ ...params, page });
    const items = Array.isArray(d) ? d : d?.results || [];
    out.push(...items);
    if (Array.isArray(d) || !items.length || out.length >= (d.count ?? 0)) break;
  }
  return out;
}

// One lead list (leads or closed leads); a failure comes back as { error } so it never hides the targets.
const loadLeadList = (fn, params) => fn(params)
  .then((d) => ({ rows: d?.results || [], total: d?.count ?? 0, error: "", debug: d?.debug }))
  .catch((e) => ({ rows: [], total: 0, error: e.message }));

// Click-to-edit cell: Enter or leaving the box saves, Esc cancels.
// 1500000 -> "15,00,000" (Indian grouping); keeps a typed decimal part such as "1,500.5".
const groupIN = (raw) => {
  const [i, d] = String(raw ?? "").split(".");
  const g = i.replace(/\B(?=(\d\d)+\d(?!\d))/g, ",");
  return d === undefined ? g : `${g}.${d}`;
};
// keep digits and one decimal point (max 2 decimals)
const cleanNum = (t) => {
  const x = String(t).replace(/[^\d.]/g, "");
  const dot = x.indexOf(".");
  return dot < 0 ? x : `${x.slice(0, dot)}.${x.slice(dot + 1).replace(/\./g, "").slice(0, 2)}`;
};

function EditCell({ text, init, type = "text", disabled, onSave, className = "" }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState("");
  const skip = useRef(false);
  const saving = useRef(false);
  const inp = useRef(null);
  const caret = useRef(null);       // digits to the left of the cursor, so it stays put after the commas change
  const isNum = type === "number";
  useLayoutEffect(() => {
    if (caret.current == null || !inp.current) return;
    const el = inp.current; const shown = el.value; let seen = 0; let pos = 0;
    while (pos < shown.length && seen < caret.current) { if (/[\d.]/.test(shown[pos])) seen += 1; pos += 1; }
    el.setSelectionRange(pos, pos);
    caret.current = null;
  }, [v]);
  const done = async (save) => {
    if (saving.current) return;
    if (!save || String(v) === String(init ?? "")) { setEdit(false); return; }
    saving.current = true;
    await onSave(v);
    saving.current = false;
    setEdit(false);
  };
  if (edit) {
    return (
      <input className="db-edit" autoFocus ref={inp}
        type={isNum ? "text" : type} inputMode={isNum ? "decimal" : undefined}
        value={isNum ? groupIN(v) : v}
        onChange={(e) => {
          if (!isNum) { setV(e.target.value); return; }
          const el = e.target;
          caret.current = el.value.slice(0, el.selectionStart).replace(/[^\d.]/g, "").length;
          setV(cleanNum(el.value));
        }}
        onBlur={() => { if (skip.current) { skip.current = false; return; } done(true); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") done(true);
          if (e.key === "Escape") { skip.current = true; setEdit(false); }
        }} />
    );
  }
  return (
    <button type="button" className={`db-cellbtn ${className}`} disabled={disabled} title={disabled ? undefined : "Click to edit"}
      onClick={() => { setV(init ?? ""); setEdit(true); }}>{text}</button>
  );
}

function TargetsGroup({ rows, closed, onToggle, canEdit, canCancel, onPatch, onEdit, onActivate, onCancel, won }) {
  const n = rows.length;
  const sumAmount = rows.reduce((t, r) => t + (r.status === "CANCELLED" ? 0 : num(r.target_amount)), 0);
  const style = { gridTemplateColumns: TWIDTHS };
  const bar = (p) => (
    <span className="db-pbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p)}>
      <i style={{ width: `${Math.min(100, p)}%`, background: toneOf(p) }} />
    </span>
  );
  return (
    <section className="db-group" style={{ "--g": "#a25ddc" }}>
      <div className="db-ghead">
        <button type="button" className="db-gchev" aria-expanded={!closed} aria-label={closed ? "Expand group" : "Collapse group"} onClick={onToggle}>
          <span style={{ display: "inline-block", transform: closed ? "rotate(-90deg)" : "none" }}><I n="chev" /></span>
        </button>
        <span className="db-gt">Targets</span>
        <span className="db-gcount">{n} {n === 1 ? "Target" : "Targets"}</span>
      </div>
      {!closed && (
        <div className="db-table">
          <div className="db-row db-head" style={style}>
            {TCOLS.map(([k, label]) => <span key={k} className="db-c ctr h">{label}</span>)}
          </div>
          {n === 0 && <div className="db-row" style={{ gridTemplateColumns: "1fr" }}><span className="db-c" style={{ padding: "8px 14px", color: "#676879" }}>No targets match.</span></div>}
          {rows.map((r) => {
            const editable = canEdit && r.status !== "CANCELLED";
            const status = r.calculated_status || r.status;
            const [sLabel, sColor] = TSTATUS[r.status === "CANCELLED" || r.status === "DRAFT" ? r.status : status] || [cap(pretty(status)), "#7a7e96"];
            const tracked = r.status !== "DRAFT" && r.status !== "CANCELLED";
            const pct = Number(r.achievement_percentage || 0);
            const apct = Number(r.amount_attainment_percentage || 0);
            const who = assigneeOf(r);
            return (
              <div className="db-row" style={style} key={r.id}>
                <span className="db-c sel"><input type="checkbox" aria-label={`Select ${r.name}`} /></span>
                <span className="db-c">
                  <EditCell text={r.name} init={r.name} disabled={!editable} className="name" onSave={(v) => onPatch(r, { name: v.trim() })} />
                </span>
                <span className="db-c ctr">
                  {onEdit && <button type="button" className="db-icobtn" disabled={!editable} aria-label={`Edit ${r.name}`} title="Edit all fields" onClick={() => onEdit(r)}><I n="edit" /></button>}
                </span>
                <span className="db-c" title={`${cap(pretty(r.level))} target`}><Avatar name={who} /><span className="db-who">{who}</span></span>
                <span className="db-c">{r.target_type_name}</span>
                <span className="db-c" title={`${r.start_date} → ${r.end_date}`}>{cap(pretty(r.period))} · {shortDate(r.start_date)} – {shortDate(r.end_date)}</span>
                <span className="db-c fill"><b className="db-fill" style={{ background: sColor }}>{sLabel}</b></span>
                <span className="db-c ctr">
                  <EditCell text={`${fmtN(r.target_value)} ${r.unit || ""}`} init={r.target_value} type="number" disabled={!editable} onSave={(v) => onPatch(r, { target_value: v })} />
                </span>
                <span className="db-c ctr">
                  <EditCell text={r.target_amount == null ? "—" : money(r.target_amount)} init={r.target_amount ?? ""} type="number" disabled={!editable}
                    onSave={(v) => onPatch(r, { target_amount: v === "" ? null : v })} />
                </span>
                <span className="db-c">
                  {r.calculation_error ? <span className="db-mut" title={r.calculation_error}>Cannot calculate</span>
                    : !tracked ? <span className="db-mut">Not tracked</span>
                      : <span className="db-prog">{bar(pct)}<small>{fmtN(r.actual)} / {fmtN(r.target_value)} · {Math.round(pct)}%</small></span>}
                </span>
                <span className="db-c">
                  {(() => {
                    const w = won && tracked ? won(r) : null;
                    if (!w) return null;
                    const wp = num(r.target_amount) > 0 ? (w.value / num(r.target_amount)) * 100 : 0;
                    return (
                      <span className="db-prog" title="Closed leads inside this target's period">
                        {bar(wp)}<small>{w.count} closed · {money(w.value)}{r.target_amount == null ? "" : ` · ${Math.round(wp)}%`}</small>
                      </span>
                    );
                  })() || (r.target_amount == null ? <span className="db-mut">—</span>
                    : r.amount_error ? <span className="db-mut" title={r.amount_error}>Not tracked</span>
                      : r.amount_actual == null ? <span className="db-mut">—</span>
                        : <span className="db-prog">{bar(apct)}<small>{money(r.amount_actual)} · {Math.round(apct)}%</small></span>)}
                </span>
                <span className="db-c">
                  {canEdit && r.status === "DRAFT" && <button type="button" className="db-act" onClick={() => onActivate(r)}>Activate</button>}
                  {canCancel && r.status !== "CANCELLED" && <button type="button" className="db-act bad" onClick={() => onCancel(r)}>Cancel</button>}
                </span>
              </div>
            );
          })}
          <div className="db-row db-sum" style={style}>
            {TCOLS.map(([k]) => (
              <span key={k} className={`db-c${k === "amount" ? " ctr" : ""}`}>
                {k === "amount" && <span className="db-total"><b>{money(sumAmount)}</b><small>sum</small></span>}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// ---- lead tables (Qualified / Closed won): columns can be sorted, hidden, shown and added, like the Leads page ----
const LCOL = {
  company: ["Company", 190], lstatus: ["Lead status", 130], status: ["Target status", 130], owner: ["Owner", 80], value: ["Deal value", 140],
  email: ["Email", 230], phone: ["Phone", 150], source: ["Source", 140], date: ["Date", 130],
  docs: ["Quotes & invoices", 240], tl: ["Activities timeline", 190],
};
const LCOL_ORDER = ["tl", "company", "lstatus", "status", "owner", "value", "docs", "email", "phone", "source", "date"];
// built-in columns that can be typed into: [Lead API field, key on the row]
const EDITABLE = { name: ["name", "name"], company: ["company_name", "company"], email: ["email", "email"], phone: ["phone", "phone"], value: ["expected_value", "value"] };
// "Target status": a per-lead status for target tracking, kept in Target Management only (never changes the lead status).
const STATUS_SWATCHES = ["#579bfc", "#00c875", "#fdab3d", "#e2445c", "#a25ddc", "#ff642e", "#037f4c", "#7a7e96"];
const isStatusField = (f) => String(f?.label || "").trim().toLowerCase() === "target status";
// An extra column named "Lead Status" is not typed into: it always shows the lead's real status from Lead Management.
const isLeadStatusField = (f) => String(f?.label || "").trim().toLowerCase() === "lead status";
const NO_STATUS = "#c3c6d4";
const sortKey = (r, key, fieldMap) => {
  if (fieldMap[key]) return String(r.custom_data?.[key] ?? "");
  const v = { company: r.company, lstatus: r.status, status: r.target_status, owner: r.owner_name, value: num(r.value), docs: (r.documents || []).length, email: r.email,
    phone: r.phone, source: r.source, date: r.closed_at || r.created_at, name: r.name }[key];
  return typeof v === "number" ? v : String(v ?? "").toLowerCase();
};

// Menu that floats above the table (fixed position, inside the board root), so cell and table
// overflow can never clip it.
function FloatPop({ anchorRef, onClose, align = "left", z = 1000, children }) {
  const [pos, setPos] = useState({ top: -9999, left: -9999 });
  const box = useRef(null);
  useLayoutEffect(() => {
    const a = anchorRef.current;
    if (!a) return;
    const rect = a.getBoundingClientRect();
    const w = box.current ? box.current.offsetWidth : 250;
    const left = align === "right" ? rect.right - w : rect.left;
    setPos({ top: Math.min(rect.bottom + 4, window.innerHeight - 120), left: Math.max(8, Math.min(left, window.innerWidth - w - 8)) });
  }, [anchorRef, align]);
  useEffect(() => {
    const down = (e) => {
      if (box.current && box.current.contains(e.target)) return;
      if (anchorRef.current && anchorRef.current.contains(e.target)) return;
      onClose();
    };
    const key = (e) => { if (e.key === "Escape") onClose(); };
    const away = (e) => { if (!(box.current && box.current.contains(e.target))) onClose(); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", away, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", away, true); window.removeEventListener("resize", onClose);
    };
  }, [anchorRef, onClose]);
  const root = (anchorRef.current && anchorRef.current.closest(".db")) || document.body;
  return createPortal(
    <div ref={box} className="db-pop" role="menu"
      style={{ position: "fixed", top: pos.top, left: pos.left, right: "auto", bottom: "auto", zIndex: z, minWidth: 240, maxHeight: `min(70vh, ${Math.max(160, window.innerHeight - pos.top - 16)}px)`, overflowY: "auto" }}>
      {children}
    </div>, root);
}

function HeadMenu({ label, children }) {
  const [open, setOpen] = useState(false);
  const btn = useRef(null);
  const close = () => setOpen(false);
  return (
    <span className="db-pw" style={{ width: "100%" }}>
      <button type="button" ref={btn} className="db-cellbtn" style={{ width: "100%", textAlign: "center" }} aria-haspopup="true" aria-expanded={open}
        title="Click for column options" onClick={() => setOpen((o) => !o)}>{label}</button>
      {open && <FloatPop anchorRef={btn} onClose={close}><div onClick={close}>{children(close)}</div></FloatPop>}
    </span>
  );
}

const inputStyle = { background: "#fff", color: "#323338", border: "1px solid #c3c6d4", borderRadius: 4, padding: "5px 8px", font: "inherit", fontSize: ".8rem", width: "100%" };

// Three-dot table settings. The dots open a small menu; "Edit columns" in it opens the list of every column
// of the table: ticked = shown, unticked = hidden.
function ColumnsMenu({ items, hidden, onHide, onShow }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("menu");          // "menu" | "columns"
  const btn = useRef(null);
  const close = () => { setOpen(false); setView("menu"); };
  const plain = { width: "100%", background: "none", border: 0, color: "inherit", textAlign: "left", cursor: "pointer" };
  return (
    <span className="db-pw">
      <button type="button" ref={btn} className={`db-tb${open ? " on" : ""}`} aria-haspopup="true" aria-expanded={open}
        title="Table settings" aria-label="Table settings" style={{ padding: "2px 7px", fontWeight: 700, fontSize: "1rem", lineHeight: 1 }}
        onClick={() => { setView("menu"); setOpen((o) => !o); }}>⋮</button>
      {open && (
        <FloatPop anchorRef={btn} onClose={close}>
          {view === "menu" ? (
            <button type="button" className="db-opt" style={plain} onClick={() => setView("columns")}>Edit columns</button>
          ) : (
            <>
              <button type="button" className="db-opt" style={{ ...plain, fontWeight: 600 }} onClick={() => setView("menu")} title="Back">← Edit columns</button>
              <label className="db-opt" style={{ opacity: 0.6 }} title="The lead name is always shown">
                <input type="checkbox" checked disabled readOnly /><span>Lead</span>
              </label>
              {items.map(([key, label]) => (
                <label key={key} className="db-opt">
                  <input type="checkbox" checked={!hidden.has(key)} onChange={(e) => (e.target.checked ? onShow(key) : onHide(key))} />
                  <span>{label}</span>
                </label>
              ))}
            </>
          )}
        </FloatPop>
      )}
    </span>
  );
}

function AddColumn({ hidden, onShow, canCreate, onCreate, compact = false, hasStatus = false }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("TEXT");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const btn = useRef(null);
  const close = () => setOpen(false);
  const create = async () => {
    if (!name.trim() || busy) return;
    setBusy(true); setErr("");
    try { await onCreate(name.trim(), type); setName(""); setOpen(false); }
    catch (e) { setErr(e.message || "Could not add the column."); }
    setBusy(false);
  };
  return (
    <span className="db-pw">
      <button type="button" ref={btn} className="db-tb" aria-haspopup="true" aria-expanded={open} title="Add or show a column"
        onClick={() => { setErr(""); setOpen((o) => !o); }}>{compact ? "+" : "+ Add column"}</button>
      {open && (
        <FloatPop anchorRef={btn} onClose={close} align={compact ? "right" : "left"}>
          {hidden.length > 0 && <div className="db-none" style={{ paddingBottom: 4 }}>Show a column</div>}
          {hidden.map(([key, label]) => (
            <button type="button" key={key} className="db-opt" style={{ width: "100%", background: "none", border: 0, color: "inherit", textAlign: "left", cursor: "pointer" }}
              onClick={() => { onShow(key); close(); }}>{label}</button>
          ))}
          {canCreate ? (
            <div style={{ display: "grid", gap: 6, paddingTop: hidden.length ? 8 : 0 }}>
              <div className="db-none" style={{ padding: 0 }}>New column</div>
              <input style={inputStyle} autoFocus placeholder="Column name" aria-label="Column name" value={name} maxLength={60}
                onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} />
              <select style={inputStyle} aria-label="Column type" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="TEXT">Text</option><option value="NUMBER">Number</option><option value="DATE">Date</option>
              </select>
              {err && <small style={{ color: "#c4314b", whiteSpace: "normal" }}>{err}</small>}
              <button type="button" className="db-new" disabled={!name.trim() || busy} onClick={create}>{busy ? "Adding…" : "Add column"}</button>
            </div>
          ) : <div className="db-none" style={{ whiteSpace: "normal" }}>Your role cannot create columns here. It needs lead edit permission in Lead Management.</div>}
        </FloatPop>
      )}
    </span>
  );
}

// Lead status: read-only. It is the status set in Lead Management, so it follows that page by itself.
function LeadStatus({ lead, statuses, fallback }) {
  const cur = statuses.find((x) => x.key === lead.status_key);
  return (
    <b className="db-fill" style={{ background: cur ? cur.color : fallback }} title="Lead status (change it in Lead Management)">
      {lead.status || "—"}
    </b>
  );
}

// Target status: its own status for target tracking. Picked here and stored in the lead's "Target status" extra column.
function TargetStatusCell({ value, options, onChange, onAdd, onUpdate, onDelete }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);   // "Edit labels": rename, recolour, delete, add
  const [adding, setAdding] = useState(false);     // the add form stays hidden until "+ Add status" is clicked
  const [name, setName] = useState("");
  const [color, setColor] = useState(STATUS_SWATCHES[0]);
  const [colorFor, setColorFor] = useState(0);     // id of the label whose colours are open
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const btn = useRef(null);
  const close = () => { setOpen(false); setEditing(false); setAdding(false); setColorFor(0); setErr(""); };
  const colorOf = (n) => (options.find((o) => o.name === n) || {}).color || NO_STATUS;
  const chip = { border: 0, borderRadius: 4, padding: "8px 6px", color: "#fff", font: "inherit", fontWeight: 500, cursor: "pointer",
    width: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
  const plain = { background: "none", border: 0, color: "inherit", cursor: "pointer" };
  const guard = async (fn, fallback) => {
    setErr("");
    try { await fn(); return true; } catch (e) { setErr(e.message || fallback); return false; }
  };
  const add = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    if (await guard(() => onAdd(name.trim(), color), "Could not add the status.")) { setName(""); setAdding(false); }
    setBusy(false);
  };
  const rename = (o, v) => {
    const next = v.trim();
    if (!next || next === o.name) return Promise.resolve(next ? true : false);
    return guard(() => onUpdate(o, { name: next }), "Could not rename the status.");
  };
  const recolor = (o, c) => { setColorFor(0); return guard(() => onUpdate(o, { color: c }), "Could not change the colour."); };
  const remove = (o) => {
    if (!window.confirm(`Delete the status "${o.name}"? Leads that have it will go back to no status.`)) return;
    guard(() => onDelete(o), "Could not delete the status.");
  };
  const swatches = (pick, current) => (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {STATUS_SWATCHES.map((c) => (
        <button type="button" key={c} aria-label={`Colour ${c}`} onClick={() => pick(c)}
          style={{ width: 18, height: 18, borderRadius: "50%", background: c, cursor: "pointer", padding: 0,
            border: current === c ? "2px solid #323338" : "2px solid transparent" }} />
      ))}
    </div>
  );
  return (
    <>
      <button type="button" ref={btn} className="db-fill" aria-haspopup="true" aria-expanded={open}
        style={{ background: value ? colorOf(value) : NO_STATUS, border: 0, width: "100%", cursor: "pointer", font: "inherit", color: "inherit" }}
        title="Click to set the target status" onClick={() => setOpen((o) => !o)}>
        {value || "Set status"}
      </button>
      {open && (
        <FloatPop anchorRef={btn} onClose={close}>
          <div style={{ minWidth: 300 }}>
            {!editing ? (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: "10px 12px 12px", alignItems: "start" }}>
                  <div style={{ display: "grid", gap: 8 }}>
                    {options.length === 0 && <div className="db-none">No statuses yet</div>}
                    {options.map((o) => (
                      <button type="button" key={o.id} title={o.name}
                        style={{ ...chip, background: o.color, outline: o.name === value ? "2px solid #323338" : "none", outlineOffset: 1 }}
                        onClick={() => { close(); onChange(o.name); }}>{o.name}</button>
                    ))}
                  </div>
                  <button type="button" aria-label="No status" title="No status"
                    style={{ ...chip, background: "#7a7e96", minHeight: 34 }} onClick={() => { close(); if (value) onChange(""); }}>&nbsp;</button>
                </div>
                <div style={{ borderTop: "1px solid #c3c6d4", padding: "8px 0 4px", textAlign: "center" }}>
                  <button type="button" className="db-opt" style={plain} onClick={() => setEditing(true)}>✎ Edit labels</button>
                </div>
              </>
            ) : (
              <div style={{ display: "grid", gap: 8, padding: "10px 12px 12px" }}>
                {options.length === 0 && <div className="db-none">No statuses yet</div>}
                {options.map((o) => (
                  <div key={o.id} style={{ display: "grid", gap: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <button type="button" aria-label={`Colour of ${o.name}`} title="Change colour"
                        onClick={() => setColorFor(colorFor === o.id ? 0 : o.id)}
                        style={{ width: 24, height: 24, borderRadius: 4, background: o.color, border: "2px solid rgba(0,0,0,.18)", cursor: "pointer", padding: 0, flex: "none" }} />
                      <input key={`${o.id}-${o.name}`} style={{ ...inputStyle, flex: 1 }} defaultValue={o.name} maxLength={40} aria-label="Status name"
                        onBlur={(e) => { const el = e.target; rename(o, el.value).then((ok) => { if (!ok) el.value = o.name; }); }}
                        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
                      <button type="button" aria-label={`Delete ${o.name}`} title="Delete this status" style={{ ...plain, color: "#676879", padding: "0 6px" }}
                        onClick={() => remove(o)}>×</button>
                    </div>
                    {colorFor === o.id && swatches((c) => recolor(o, c), o.color)}
                  </div>
                ))}
                {!adding ? (
                  <button type="button" className="db-opt" style={{ ...plain, textAlign: "left" }} onClick={() => setAdding(true)}>+ Add status</button>
                ) : (
                  <div style={{ display: "grid", gap: 6 }}>
                    <input autoFocus style={inputStyle} placeholder="Status name" maxLength={40} value={name}
                      onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
                    {swatches(setColor, color)}
                    <div style={{ display: "flex", gap: 6 }}>
                      <button type="button" className="cd-btn sm" disabled={!name.trim() || busy} onClick={add}>{busy ? "Adding…" : "Add status"}</button>
                      <button type="button" className="cd-btn ghost sm" onClick={() => { setAdding(false); setName(""); setErr(""); }}>Cancel</button>
                    </div>
                  </div>
                )}
                {err && <div style={{ color: "#c4314b", fontSize: ".75rem" }}>{err}</div>}
                <button type="button" className="cd-btn sm" onClick={() => { setEditing(false); setAdding(false); setColorFor(0); setErr(""); }}>Done</button>
              </div>
            )}
          </div>
        </FloatPop>
      )}
    </>
  );
}

// ---- Activities timeline: the lead's real activities from Lead Management (GET/POST /lead-management/leads/<id>/activities/) ----
// Body the Lead API takes: { activity_type, activity_at, notes, outcome, next_follow_up_at }.
const ACT_LOOK = [   // [match, colour, icon]: styling only, the labels and the saved values come from the API
  [/call|phone/, "#00c875", "phone"], [/meet|visit|demo/, "#a25ddc", "cal"], [/mail/, "#579bfc", "mail"],
  [/whats|sms|chat|message/, "#2fb8a8", "mail"], [/task|follow/, "#e2445c", "task"], [/note|other/, "#fdab3d", "note"],
];
const ACT_FALLBACK = ["CALL", "MEETING", "EMAIL", "WHATSAPP", "NOTE"].map((v) => ({ value: v, label: cap(v.toLowerCase()) }));
const typeOf = (a) => (typeof a === "string" ? a : a?.activity_type || a?.type || a?.kind || "");
const actLook = (t) => { const k = String(t || "").toLowerCase(); const m = ACT_LOOK.find(([re]) => re.test(k)); return m ? [m[1], m[2]] : ["#7c8099", "note"]; };
const actWhen = (a) => a.activity_at || a.activity_date || a.occurred_at || a.date || a.created_at || "";
const actDate = (v) => { const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d; };
const actFull = (v) => { const d = actDate(v); return d ? d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : ""; };
const actMonth = (v) => { const d = actDate(v); return d ? d.toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "Undated"; };
const listOf = (d) => (Array.isArray(d) ? d : d?.results || d?.activities || []);
const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const whoOf = (a) => {
  const c = a.created_by_name || a.logged_by_name || a.employee_name || a.user_name || a.owner_name || a.created_by || a.logged_by;
  return typeof c === "string" ? c : c?.name || [c?.first_name, c?.last_name].filter(Boolean).join(" ") || "";
};
// Activity types the organization's Lead Management offers (from /leads/options/); falls back to a basic list.
function typesFromOptions(o) {
  const hit = Object.entries(o || {}).find(([k, v]) => /activit/i.test(k) && /type/i.test(k) && v);
  const raw = hit ? (Array.isArray(hit[1]) ? hit[1] : Object.entries(hit[1]).map(([value, label]) => ({ value, label }))) : [];
  const out = raw.map((x) => (Array.isArray(x) ? { value: x[0], label: x[1] }
    : x && typeof x === "object" ? { value: x.value ?? x.key ?? x.id ?? x.code, label: x.label ?? x.name ?? x.value }
      : { value: x, label: cap(pretty(x)) })).filter((x) => x.value != null && x.value !== "");
  return out.length ? out.map((x) => ({ value: String(x.value), label: String(x.label ?? x.value) })) : ACT_FALLBACK;
}

// The target endpoints do not send activity data, so each lead's activities are fetched from Lead Management
// (4 requests at a time) and cached; the panel refreshes a lead's entry after it logs something.
const actCache = new Map();      // lead id -> { count, all }
const actQueued = new Set();
const actListeners = new Set();
const actQueue = [];
let actBusy = 0;
function pumpActs() {
  while (actBusy < 4 && actQueue.length) {
    const id = actQueue.shift();
    actBusy += 1;
    targetService.leadActivities(id)
      .then((d) => {
        const all = listOf(d).sort((x, y) => String(actWhen(y)).localeCompare(String(actWhen(x))));
        actCache.set(id, { count: Array.isArray(d) ? all.length : Number(d?.count ?? all.length) || all.length, all: all.slice(0, 500) });
      })
      .catch(() => actCache.set(id, { count: 0, all: [] }))
      .finally(() => { actBusy -= 1; actQueued.delete(id); actListeners.forEach((f) => f()); pumpActs(); });
  }
}
function loadActs(id, force) {
  if (!force && actCache.has(id)) return;
  if (actQueued.has(id)) return;
  actQueued.add(id); actQueue.push(id); pumpActs();
}
const refreshActs = (id) => loadActs(id, true);

// The "+" menu: the same activity shortcuts as the Leads board. Picking one opens the log form with that type selected.
const ACT_MENU = [
  { key: "meeting", label: "Log meeting", re: /meet/i, color: "#a25ddc", icon: "cal" },
  { key: "call", label: "Call summary", re: /call|phone/i, color: "#fdab3d", icon: "phone" },
  { key: "note", label: "Note", re: /note/i, color: "#ff7575", icon: "note" },
  { key: "email", label: "Email", re: /e-?mail/i, color: "#579bfc", icon: "mail" },
  { key: "whatsapp", label: "WhatsApp message", re: /whats/i, color: "#00c875", icon: "chat" },
  { key: "site_visit", label: "Site visit", re: /site|visit/i, color: "#037f4c", icon: "pin" },
  { key: "demo", label: "Demo", re: /demo/i, color: "#7c4dff", icon: "monitor" },
  { key: "proposal", label: "Proposal discussion", re: /propos/i, color: "#ff642e", icon: "doc" },
];
function ActivityMenu({ anchorRef, onPick, onClose, z }) {
  const [q, setQ] = useState("");
  const items = ACT_MENU.filter((m) => m.label.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <FloatPop anchorRef={anchorRef} onClose={onClose} z={z}>
      <div style={{ width: 250, display: "grid", gap: 4 }}>
        <input autoFocus className="ac-in" placeholder="Search activities" aria-label="Search activities" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="db-none" style={{ padding: "6px 4px 2px" }}>Essentials</div>
        {items.length === 0 && <div className="db-none">No matching activity</div>}
        {items.map((m) => (
          <button key={m.key} type="button" className="db-opt" style={{ display: "flex", alignItems: "center", gap: 10, background: "none", border: 0, color: "inherit", font: "inherit", cursor: "pointer", textAlign: "left" }}
            onClick={() => { onClose(); onPick(m.key); }}>
            <span style={{ width: 28, height: 28, borderRadius: 6, background: m.color, color: "#fff", display: "grid", placeItems: "center", flex: "none" }}><I n={m.icon} /></span>
            <span>{m.label}</span>
          </button>
        ))}
      </div>
    </FloatPop>
  );
}

// One rounded pill per day, from the start of the month the lead was created up to today, inside a light rounded track.
// The strip scrolls sideways (drag it, mouse wheel or trackpad) and opens on today. An activity lights the pill of its day.
const TL_MIN = 10;       // the track always holds at least this many days
const TL_CAP = 731;      // never draw more than two years of pills
const DAY = 86400000;
const dayStart = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const dayDiff = (a, b) => Math.round((dayStart(b) - dayStart(a)) / DAY);
const dayLabel = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) });

function ActivityCell({ lead, onOpen, onLog }) {
  const [, redraw] = useState(0);
  const [menu, setMenu] = useState(false);
  const plus = useRef(null);
  const box = useRef(null);
  const drag = useRef(null);
  useEffect(() => {
    const f = () => redraw((n) => n + 1);
    actListeners.add(f);
    loadActs(lead.id, false);
    return () => { actListeners.delete(f); };
  }, [lead.id]);
  const own = Array.isArray(lead.recent_activities) ? lead.recent_activities : Array.isArray(lead.activities) ? lead.activities : [];
  const cached = actCache.get(lead.id);
  const all = cached ? cached.all : own;
  const count = cached ? cached.count : Number(lead.activity_count ?? lead.activities_count ?? own.length) || 0;

  const pills = useMemo(() => {
    const today = dayStart(new Date());
    const dated = all.filter((a) => typeof a === "object").map((a) => [a, actDate(actWhen(a))]).filter(([, d]) => d);
    let start = lead.created_at ? actDate(lead.created_at) : null;
    dated.forEach(([, d]) => { if (!start || d < start) start = d; });          // an activity logged before the created date still fits
    start = dayStart(start || today);
    const earliest = new Date(today); earliest.setDate(today.getDate() - (TL_MIN - 1));
    if (start > earliest) start = earliest;                                           // a young lead still shows a full track of 10 days
    const floor = new Date(today); floor.setDate(today.getDate() - (TL_CAP - 1));
    if (start < floor) start = floor;
        const total = dayDiff(start, today) + 1;                                          // ...and end today
    const out = Array.from({ length: total }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return { d, list: [] }; });
    dated.forEach(([a, d]) => { const i = dayDiff(start, d); if (i >= 0 && i < total) out[i].list.push(a); });
    out.forEach((x) => x.list.sort((p, q) => String(actWhen(q)).localeCompare(String(actWhen(p)))));
    const groups = [];
    out.forEach((x) => {
      const k = x.d.getFullYear() * 12 + x.d.getMonth();
      if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, label: x.d.toLocaleDateString("en-US", { month: "short", year: "numeric" }), days: [] });
      groups[groups.length - 1].days.push(x);
    });
    return groups;
  }, [all, lead.created_at]);

  // open on today (the right end)
  useLayoutEffect(() => { const el = box.current; if (el) el.scrollLeft = el.scrollWidth; }, [pills.length, lead.id]);   // open on the current month (the last block)

  const down = (e) => { if (e.button === 0 && box.current) drag.current = { x: e.clientX, left: box.current.scrollLeft, moved: false }; };
  const move = (e) => {
    const d = drag.current;
    if (!d || !box.current) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 3) d.moved = true;
    if (d.moved) box.current.scrollLeft = d.left - dx;
  };
  const up = () => { setTimeout(() => { drag.current = null; }, 0); };
  // mouse wheel scrolls the strip sideways while it can still move that way (otherwise the page scrolls as usual)
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const wheel = (e) => {
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0 || (e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  const todayKey = +dayStart(new Date());

  return (
    <div className="db-tlwrap">
      <div ref={box} className="db-tlscroll" role="group" tabIndex={0} aria-label={`Activities timeline of ${lead.name}: scroll sideways to see earlier days`}
        title={count ? `${count} ${count === 1 ? "activity" : "activities"}` : "No activities yet"}
        onMouseDown={down} onMouseMove={move} onMouseUp={up} onMouseLeave={up}
        onClick={(e) => { if (drag.current?.moved) return; if (e.target.tagName === "I") onOpen(); }}>
        {pills.map((g) => (
          <div key={g.k} className="db-tlm">
            <div className="db-tldays">
              {g.days.map(({ d, list }) => (
                <i key={+d} className={+d === todayKey ? "today" : +d > todayKey ? "fut" : undefined}
                  title={list.length ? `${dayLabel(d)} · ${list.length} ${list.length === 1 ? "activity" : "activities"}` : dayLabel(d)}
                  style={list.length ? { background: actLook(typeOf(list[0]))[0] } : undefined} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <button type="button" ref={plus} className="db-icobtn" aria-haspopup="true" aria-expanded={menu} aria-label={`Add an activity to ${lead.name}`} title="Add an activity" onClick={() => setMenu((m) => !m)}>+</button>
      {menu && <ActivityMenu anchorRef={plus} onClose={() => setMenu(false)} onPick={onLog} />}
    </div>
  );
}

const LONG_NOTE = 180;
function ActivityPanel({ lead, onClose, onChanged, initialKind, leadColor, targetColor }) {
  const [st, setSt] = useState({ loading: true, error: "", items: [] });
  const [types, setTypes] = useState(ACT_FALLBACK);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [adding, setAdding] = useState(!!initialKind);
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState({});
  const menuBtn = useRef(null);
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [f, setF] = useState({ type: "", when: nowLocal(), notes: "", outcome: "", next: "" });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    const kind = ACT_MENU.find((m) => m.key === initialKind);
    const withKind = (t) => (kind && !t.some((x) => kind.re.test(`${x.value} ${x.label}`)) ? [...t, { value: kind.key.toUpperCase(), label: kind.label }] : t);
    const pickFrom = (t) => { const m = kind && t.find((x) => kind.re.test(`${x.value} ${x.label}`)); return m ? m.value : t[0]?.value || ""; };
    targetService.leadOptions().then((o) => { if (alive) { const t = withKind(typesFromOptions(o)); setTypes(t); setF((x) => (x.type ? x : { ...x, type: pickFrom(t) })); } })
      .catch(() => { if (alive) { const t = withKind(ACT_FALLBACK); setTypes(t); setF((x) => (x.type ? x : { ...x, type: pickFrom(t) })); } });
    return () => { alive = false; };
  }, []);  // eslint-disable-line
  useEffect(() => {
    let alive = true;
    setSt((o) => ({ ...o, loading: true, error: "" }));
    targetService.leadActivities(lead.id)
      .then((d) => { if (alive) setSt({ loading: false, error: "", items: listOf(d) }); })
      .catch((e) => { if (alive) setSt({ loading: false, error: e.message, items: [] }); });
    return () => { alive = false; };
  }, [lead.id, tick]);
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape" && !menu) onClose(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose, menu]);

  // "+ Add activity", "New email" and "Call" all open the same form with the matching type selected
  const startLog = (kindKey) => {
    const kind = ACT_MENU.find((m) => m.key === kindKey);
    const m = kind && types.find((x) => kind.re.test(`${x.value} ${x.label}`));
    if (kind && !m) setTypes((t) => [...t, { value: kind.key.toUpperCase(), label: kind.label }]);
    setF((x) => ({ ...x, type: m ? m.value : kind ? kind.key.toUpperCase() : x.type || types[0]?.value || "" }));
    setAdding(true);
  };
  const labelOf = (t) => (types.find((x) => x.value === String(t)) || {}).label || cap(pretty(t)) || "Activity";
  const save = async () => {
    if (!f.type || !f.when || busy) return;
    setBusy(true); setFormErr("");
    try {
      await targetService.addLeadActivity(lead.id, {
        activity_type: f.type, activity_at: new Date(f.when).toISOString(),
        ...(f.notes.trim() && { notes: f.notes.trim() }), ...(f.outcome.trim() && { outcome: f.outcome.trim() }),
        ...(f.next && { next_follow_up_at: new Date(f.next).toISOString() }),
      });
      setF((x) => ({ ...x, when: nowLocal(), notes: "", outcome: "", next: "" }));
      setAdding(false);
      setTick((t) => t + 1);
      onChanged?.();
    } catch (e) { setFormErr(e.message || "Could not save the activity."); }
    setBusy(false);
  };

  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const all = [...st.items];
    if (lead.created_at) all.push({ id: "created", system: true, activity_at: lead.created_at, created_by: lead.owner_name });
    return all
      .filter((a) => a.system || filter === "all" || String(typeOf(a)) === filter)
      .filter((a) => !needle || [labelOf(typeOf(a)), a.notes, a.description, a.outcome, whoOf(a), a.system ? "item created" : ""].join(" ").toLowerCase().includes(needle))
      .sort((a, b) => String(actWhen(b)).localeCompare(String(actWhen(a))));
  }, [st.items, filter, q, lead.created_at, lead.owner_name, types]);  // eslint-disable-line

  let lastMonth = "";
  const fld = (label, node) => (node ? <div className="ac-fld" key={label}><div className="ac-fl">{label}</div><div className="ac-fv">{node}</div></div> : null);
  const fill = (text, color) => (text ? <span className="ac-fill" style={{ background: color || "#c3c6d4" }}>{text}</span> : null);

  return createPortal(
    <div className="ac-ov" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ac-box" role="dialog" aria-modal="true" aria-label={`Activities of ${lead.name}`}>
        <div className="ac-head"><h2>{lead.name}</h2><button type="button" className="ac-x" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="ac-tabs"><span className="ac-tab">Activities</span></div>
        <div className="ac-body">
          <div className="ac-main">
            <div className="ac-bar">
              <button type="button" className="ac-btn" onClick={() => startLog("email")}><I n="mail" /> New email</button>
              <button type="button" className="ac-ghost" onClick={() => startLog("call")}><I n="phone" /> Call</button>
              <span className="ac-sep" aria-hidden="true" />
              <button type="button" ref={menuBtn} className="ac-ghost plain" aria-haspopup="true" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>+ Add activity</button>
              {menu && <ActivityMenu anchorRef={menuBtn} z={2100} onClose={() => setMenu(false)} onPick={startLog} />}
              <span style={{ flex: 1 }} />
              {showSearch ? (
                <input className="ac-in ac-search" autoFocus placeholder="Search" aria-label="Search activities" value={q} onChange={(e) => setQ(e.target.value)}
                  onBlur={() => { if (!q.trim()) setShowSearch(false); }} />
              ) : (
                <button type="button" className="ac-ghost plain" onClick={() => setShowSearch(true)}><I n="search" /> Search</button>
              )}
              <select className="ac-sel" aria-label="Filter activities" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="all">Filters: all</option>
                {types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              <button type="button" className="ac-ghost plain" onClick={() => setTick((t) => t + 1)}>Refresh</button>
            </div>
            {adding && (
              <div className="ac-form">
                <div className="ac-row2">
                  <select className="ac-sel" aria-label="Activity type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
                    {types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                  <input className="ac-in" type="datetime-local" aria-label="Date and time" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} />
                </div>
                <textarea className="ac-ta" placeholder="Notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
                <input className="ac-in" placeholder="Outcome (optional)" value={f.outcome} onChange={(e) => setF({ ...f, outcome: e.target.value })} />
                <label style={{ display: "grid", gap: 4, color: "#676879", fontSize: ".72rem" }}>Next follow-up (optional)
                  <input className="ac-in" type="datetime-local" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
                </label>
                {formErr && <div style={{ color: "#c4314b" }}>{formErr}</div>}
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" className="ac-btn" disabled={!f.type || !f.when || busy} onClick={save}>{busy ? "Saving…" : "Save activity"}</button>
                  <button type="button" className="ac-ghost" onClick={() => { setAdding(false); setFormErr(""); }}>Cancel</button>
                </div>
              </div>
            )}
            {st.error && <div className="ac-err" role="alert">{st.error}</div>}
            <div className="ac-list">
              {st.loading && <div className="ac-empty" role="status">Loading activities…</div>}
              {!st.loading && st.items.length === 0 && !st.error && !q && <div className="ac-empty">No activities logged for this lead yet. Use “Add activity” to log one.</div>}
              {!st.loading && items.map((a) => {
                const month = actMonth(actWhen(a));
                const head = month !== lastMonth ? <div className="ac-month">{month}</div> : null;
                lastMonth = month;
                const [color, icon] = a.system ? ["#2fb8a8", "check"] : actLook(typeOf(a));
                const label = a.system ? "Item created" : labelOf(typeOf(a));
                const who = whoOf(a);
                const notes = String(a.notes || a.description || a.note || "");
                const key = `${a.system ? "c" : ""}${a.id}`;
                const long = notes.length > LONG_NOTE;
                const shown = long && !more[key] ? `${notes.slice(0, LONG_NOTE).trimEnd()}…` : notes;
                return (
                  <div key={key}>
                    {head}
                    <div className="ac-item">
                      <span className="ac-dot" style={{ background: color }}><I n={icon} /></span>
                      <div>
                        <div className="ac-meta"><span>{label}</span><span>{actFull(actWhen(a))}</span></div>
                        <div className="ac-card">
                          <div className="ac-who">
                            <span className="ac-av">{initials(who || "?")}</span>
                            <b>{who || "Unknown"}</b>
                            <span className="ac-act">{a.system ? `added ${lead.name}` : `logged ${/^[aeiou]/i.test(label) ? "an" : "a"} ${label.toLowerCase()}`}</span>
                          </div>
                          {!a.system && (
                            <>
                              {notes && <p>{shown}</p>}
                              {long && <button type="button" className="ac-more" onClick={() => setMore((m) => ({ ...m, [key]: !m[key] }))}>{more[key] ? "Show less" : "Show more"}</button>}
                              {a.outcome && <p><span className="ac-k">Outcome: </span>{a.outcome}</p>}
                              {a.next_follow_up_at && <p><span className="ac-k">Next follow-up: </span>{actFull(a.next_follow_up_at)}</p>}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              {!st.loading && items.length === 0 && st.items.length > 0 && <div className="ac-empty">No activities match.</div>}
            </div>
          </div>
          <aside className="ac-side" aria-label="Lead details">
            <div className="ac-fgrid">
              {fld("Name", lead.name)}
              {fld("Owner", lead.owner_name && <span className="ac-ownr"><span className="ac-av">{initials(lead.owner_name)}</span>{lead.owner_name}</span>)}
              {fld("Lead status", fill(lead.status, leadColor))}
              {fld("Target status", fill(lead.target_status, targetColor))}
              {fld("Deal value", lead.value == null || lead.value === "" ? "" : money(lead.value))}
              {fld("Company", lead.company && <span className="db-chip"><I n="building" />{String(lead.company)}</span>)}
              {fld("Email", lead.email && <a className="db-mail" href={`mailto:${lead.email}`}>{lead.email}</a>)}
              {fld("Phone", lead.phone)}
              {fld("Created", lead.created_at ? actFull(lead.created_at) : "")}
            </div>
          </aside>
        </div>
      </div>
    </div>,
    document.body);
}

// Quotes & invoices: drag files onto the cell or click "+ Add file". Each file is a chip (click to open, x to remove).
const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
function DocsCell({ lead, canEdit, onUpload, onDelete }) {
  const docs = lead.documents || [];
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [kind, setKind] = useState("QUOTATION");
  const pick = useRef(null);
  const send = async (list) => {
    const files = [...list];
    if (!files.length || busy) return;
    setBusy(true); setErr("");
    try { await onUpload(lead, files, kind); } catch (e) { setErr(e.message || "Upload failed."); }
    setBusy(false);
  };
  const chip = { display: "inline-flex", alignItems: "center", gap: 4, maxWidth: 150, padding: "2px 6px", borderRadius: 4,
    background: "#e6e9ef", color: "#323338", fontSize: ".72rem" };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap", width: "100%", minHeight: 28, padding: "2px 4px", borderRadius: 4,
        outline: over ? "2px dashed #00c875" : "none", background: over ? "rgba(0,200,117,.12)" : "transparent" }}
      onDragOver={(e) => { if (canEdit && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (canEdit) send(e.dataTransfer.files); }}>
      {docs.map((d) => (
        <span key={d.id} style={chip} title={`${d.name} · ${fmtSize(d.size)}`}>
          <a href={d.url} target="_blank" rel="noreferrer" style={{ color: "inherit", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {d.kind === "INVOICE" ? "INV · " : d.kind === "QUOTATION" ? "QUO · " : ""}{d.name}
          </a>
          {canEdit && <button type="button" aria-label={`Remove ${d.name}`} title="Remove" style={{ background: "none", border: 0, color: "#c4314b", cursor: "pointer", padding: 0 }}
            onClick={() => window.confirm(`Remove "${d.name}"?`) && onDelete(lead, d).catch((e) => setErr(e.message))}>×</button>}
        </span>
      ))}
      {canEdit && (
        <>
          <input ref={pick} type="file" multiple hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.webp,.txt"
            onChange={(e) => { send(e.target.files); e.target.value = ""; }} />
          <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Document type" title="Type of the next file"
            style={{ background: "#fff", color: "#323338", border: "1px solid #c3c6d4", borderRadius: 4, fontSize: ".68rem", padding: "1px 2px" }}>
            <option value="QUOTATION">Quote</option><option value="INVOICE">Invoice</option><option value="OTHER">Other</option>
          </select>
          <button type="button" disabled={busy} title="Click to choose files, or drag them here"
            style={{ background: "none", border: "1px dashed #c3c6d4", borderRadius: 4, color: "inherit", cursor: "pointer", padding: "1px 8px" }}
            onClick={() => pick.current && pick.current.click()}>{busy ? "Uploading…" : docs.length ? "+" : "+ Add file"}</button>
        </>
      )}
      {err && <small style={{ color: "#c4314b", whiteSpace: "normal", width: "100%" }}>{err}</small>}
    </div>
  );
}

function LeadTable({ title, color, noun, rows, total, error, debug, closed, onToggle, statusColor, statusText, dateLabel, valueLabel,
  cols }) {
  const { fields: allFields, hidden, sort, setSort, hide, show, canEdit, canCreate, onCreate, onSaveCell, onSaveField, statuses, onSetTargetStatus, order, onReorder, targetStatuses, onAddTargetStatus, onUpdateTargetStatus, onDeleteTargetStatus, onUploadDocs, onDeleteDoc, widths, onResize } = cols;
  // Older extra columns named "Target status" / "Lead Status" are replaced by the built-in ones below.
  const fields = allFields.filter((f) => !isStatusField(f) && !isLeadStatusField(f));
  const fieldMap = Object.fromEntries(fields.map((f) => [f.key, f]));
  // Column order: the saved (drag and drop) order first, then any column that is not in it yet.
  const base = [...LCOL_ORDER, ...fields.map((f) => f.key)];
  const ordered = [...order.filter((k) => base.includes(k)), ...base.filter((k) => !order.includes(k))];
  const shown = ordered.filter((k) => !hidden.has(k));
  const [drag, setDrag] = useState("");
  const [over, setOver] = useState("");
  const dropOn = (to) => {
    const from = drag;
    setDrag(""); setOver("");
    if (!from || from === to) return;
    const next = ordered.filter((k) => k !== from);
    next.splice(next.indexOf(to) + (ordered.indexOf(from) < ordered.indexOf(to) ? 1 : 0), 0, from);
    onReorder(next);
  };
  // Drag the right edge of a header cell to resize; double-click it to restore the default width.
  const startResize = (e, k, from) => {
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX;
    const move = (ev) => onResize(k, from + ev.clientX - x0);
    const up = () => { document.removeEventListener("mousemove", move); document.removeEventListener("mouseup", up); document.body.style.cursor = ""; };
    document.body.style.cursor = "col-resize";
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  };
  const grip = (k, w) => (
    <span role="separator" aria-orientation="vertical" aria-label="Resize column" title="Drag to resize, double-click to reset"
      draggable={false} onMouseDown={(e) => startResize(e, k, w)} onDoubleClick={() => onResize(k, null)}
      onClick={(e) => e.stopPropagation()}
      style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 7, cursor: "col-resize", zIndex: 3 }} />
  );
  const labelOf = (k) => (fieldMap[k] ? fieldMap[k].label : k === "date" ? dateLabel : k === "value" ? valueLabel : LCOL[k][0]);
  const widthOf = (k) => widths[k] ?? (fieldMap[k] ? 150 : LCOL[k][1]);
  const nameW = widths.name ?? 240;
  const colItems = ordered.map((k) => [k, labelOf(k)]);   // every column, in table order (for "Edit columns")
  const style = { gridTemplateColumns: `30px ${nameW}px 38px ${shown.map((k) => `${widthOf(k)}px`).join(" ")} 46px` };
  const hiddenList = [...LCOL_ORDER.filter((k) => hidden.has(k)).map((k) => [k, labelOf(k)]),
    ...fields.filter((f) => hidden.has(f.key)).map((f) => [f.key, f.label])];
  const sorted = useMemo(() => {
    if (!sort.key) return rows;
    const dir = sort.dir === "desc" ? -1 : 1;
    return [...rows].sort((a, b) => {
      const x = sortKey(a, sort.key, fieldMap); const y = sortKey(b, sort.key, fieldMap);
      return (x < y ? -1 : x > y ? 1 : 0) * dir;
    });
  }, [rows, sort, fields]); // eslint-disable-line
  const n = rows.length;
  const sum = rows.reduce((t, r) => t + num(r.value), 0);
  const mix = (colorOf) => [...rows.reduce((m, r) => { const col = colorOf(r); return m.set(col, (m.get(col) || 0) + 1); }, new Map())];
  const statusMix = mix((r) => (statuses.find((x) => x.key === r.status_key) || {}).color || statusColor);
  const targetMix = mix((r) => (targetStatuses.find((o) => o.name === r.target_status) || {}).color || NO_STATUS);

  const [actLead, setActLead] = useState(null);
  const [actKind, setActKind] = useState("");
  const cell = (r, k) => {
    const f = fieldMap[k];
    if (f) {
      const raw = r.custom_data?.[k];
      const text = raw == null || raw === "" ? "" : f.field_type === "DATE" ? shortDate(raw) : f.field_type === "NUMBER" ? fmtN(raw) : String(raw);
      return (
        <EditCell text={text || (canEdit ? "·" : "")} init={raw ?? ""} type={f.field_type === "DATE" ? "date" : f.field_type === "NUMBER" ? "number" : "text"}
          disabled={!canEdit} onSave={(v) => onSaveCell(r, k, v)} />
      );
    }
    switch (k) {
      case "tl": return <ActivityCell lead={r} onOpen={() => { setActKind(""); setActLead(r); }} onLog={(kind) => { setActKind(kind); setActLead(r); }} />;
      case "company": return canEdit
        ? <EditCell text={r.company ? <span className="db-chip"><I n="building" />{String(r.company)}</span> : "·"} init={r.company ?? ""} onSave={(v) => onSaveField(r, ...EDITABLE.company, v)} />
        : (r.company ? <span className="db-chip" title={r.company}><I n="building" />{String(r.company)}</span> : null);
      case "lstatus": return <LeadStatus lead={r} statuses={statuses} fallback={statusColor} />;
      case "status": return <TargetStatusCell value={r.target_status || ""} options={targetStatuses} onChange={(v) => onSetTargetStatus(r, v)} onAdd={onAddTargetStatus} onUpdate={onUpdateTargetStatus} onDelete={onDeleteTargetStatus} />;
      case "owner": return <Avatar name={r.owner_name} />;
      case "docs": return <DocsCell lead={r} canEdit={canEdit} onUpload={onUploadDocs} onDelete={onDeleteDoc} />;
      case "value": return canEdit
        ? <EditCell text={r.value == null || r.value === "" ? "·" : money(r.value)} init={r.value ?? ""} type="number" onSave={(v) => onSaveField(r, ...EDITABLE.value, v === "" ? null : v)} />
        : (r.value == null || r.value === "" ? "" : money(r.value));
      case "email": return canEdit
        ? <EditCell text={r.email || "·"} init={r.email ?? ""} onSave={(v) => onSaveField(r, ...EDITABLE.email, v.trim())} />
        : (r.email ? <a className="db-mail" href={`mailto:${r.email}`}>{r.email}</a> : null);
      case "phone": return canEdit
        ? <EditCell text={r.phone || "·"} init={r.phone ?? ""} onSave={(v) => onSaveField(r, ...EDITABLE.phone, v.trim())} />
        : r.phone;
      case "source": return r.source ? cap(pretty(r.source)) : "";
      case "date": return <span className="db-date won"><I n="check" />{shortDate(r.closed_at || r.created_at)}</span>;
      default: return null;
    }
  };
  const klass = (k) => `db-c${k === "status" || k === "lstatus" ? " fill" : ""}${["owner", "value", "date"].includes(k) || fieldMap[k] ? " ctr" : ""}`;
  const arrow = (k) => (sort.key === k ? (sort.dir === "desc" ? " ↓" : " ↑") : "");

  return (
    <section className="db-group" style={{ "--g": color }}>
      {actLead && <ActivityPanel key={`${actLead.id}-${actKind}`} lead={actLead} initialKind={actKind}
        leadColor={(statuses.find((x) => x.key === actLead.status_key) || {}).color || statusColor}
        targetColor={(targetStatuses.find((o) => o.name === actLead.target_status) || {}).color} onClose={() => setActLead(null)} onChanged={() => refreshActs(actLead.id)} />}
      <div className="db-ghead" style={{ position: "sticky", left: 0, zIndex: 6, width: "max-content", maxWidth: "100%" }}>
        <button type="button" className="db-gchev" aria-expanded={!closed} aria-label={closed ? "Expand group" : "Collapse group"} onClick={onToggle}>
          <span style={{ display: "inline-block", transform: closed ? "rotate(-90deg)" : "none" }}><I n="chev" /></span>
        </button>
        <ColumnsMenu items={colItems} hidden={hidden} onHide={hide} onShow={show} />
        <span className="db-gt">{title}</span>
        <span className="db-gcount">{n} {n === 1 ? "Lead" : "Leads"}{total > n ? ` of ${total}` : ""}</span>
        <AddColumn hasStatus={fields.some(isStatusField)} hidden={hiddenList} onShow={show} canCreate={canCreate} onCreate={onCreate} />
      </div>
      {!closed && (
        <div className="db-table">
          <div className="db-row db-head" style={style}>
            <span className="db-c ctr h" />
            <span className="db-c ctr h" style={{ position: "relative" }}>
              {grip("name", nameW)}
              <HeadMenu label={`Lead${arrow("name")}`}>{() => (<>
                <button type="button" className="db-opt" onClick={() => setSort({ key: "name", dir: "asc" })}>Sort A → Z</button>
                <button type="button" className="db-opt" onClick={() => setSort({ key: "name", dir: "desc" })}>Sort Z → A</button>
                {sort.key === "name" && <button type="button" className="db-clear" onClick={() => setSort({ key: "", dir: "asc" })}>Clear sort</button>}
              </>)}</HeadMenu>
            </span>
            <span className="db-c ctr h" />
            {shown.map((k) => (
              <span key={k} className="db-c ctr h" draggable
                title="Drag to move this column"
                onDragStart={(e) => { setDrag(k); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", k); }}
                onDragOver={(e) => { if (drag) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (over !== k) setOver(k); } }}
                onDrop={(e) => { e.preventDefault(); dropOn(k); }}
                onDragEnd={() => { setDrag(""); setOver(""); }}
                style={{
                  position: "relative", cursor: "grab", opacity: drag === k ? 0.45 : 1,
                  boxShadow: drag && over === k && drag !== k
                    ? `inset ${ordered.indexOf(drag) < ordered.indexOf(k) ? "-" : ""}3px 0 0 #00c875` : undefined,
                }}>
                {grip(k, widthOf(k))}
                <span aria-hidden="true" style={{ position: "absolute", left: 4, top: 0, bottom: 0, display: "flex", alignItems: "center", opacity: 0.4, fontSize: 11, letterSpacing: -2, pointerEvents: "auto" }}>⋮⋮</span>
                <HeadMenu label={`${labelOf(k)}${arrow(k)}`}>{() => (<>
                  <button type="button" className="db-opt" onClick={() => setSort({ key: k, dir: "asc" })}>Sort ascending</button>
                  <button type="button" className="db-opt" onClick={() => setSort({ key: k, dir: "desc" })}>Sort descending</button>
                  {sort.key === k && <button type="button" className="db-clear" onClick={() => setSort({ key: "", dir: "asc" })}>Clear sort</button>}
                  <button type="button" className="db-opt" onClick={() => hide(k)}>Hide column</button>
                </>)}</HeadMenu>
              </span>
            ))}
            <span className="db-c ctr h" style={{ position: "sticky", right: 0, zIndex: 5, background: "#f5f6f8" }}>
              <AddColumn compact hasStatus={fields.some(isStatusField)} hidden={hiddenList} onShow={show} canCreate={canCreate} onCreate={onCreate} />
            </span>
          </div>
          {error && <div className="db-row" style={{ gridTemplateColumns: "1fr" }}><span className="db-c" style={{ padding: "8px 14px", color: "#c4314b", whiteSpace: "normal" }}>{noun} could not be loaded: {error}</span></div>}
          {!error && n === 0 && <div className="db-row" style={{ gridTemplateColumns: "1fr" }}><span className="db-c" style={{ padding: "8px 14px", color: "#676879", whiteSpace: "normal" }}>No {noun.toLowerCase()} for this period.
            {debug && <small style={{ display: "block", marginTop: 4, whiteSpace: "normal" }}>{debug.total_leads} leads in total. Statuses: {Object.entries(debug.labels || {}).map(([key, v]) => `${key}=${v}`).join(", ") || "none found"}</small>}</span></div>}
          {sorted.map((r) => (
            <div className="db-row" style={style} key={r.id}>
              <span className="db-c sel"><input type="checkbox" aria-label={`Select ${r.name}`} /></span>
              <span className="db-c">{canEdit
                ? <EditCell text={r.name} init={r.name} className="name" onSave={(v) => (v.trim() ? onSaveField(r, ...EDITABLE.name, v.trim()) : false)} />
                : <span className="db-name" title={r.name}>{r.name}</span>}</span>
              <span className="db-c ctr"><span className="db-ico"><I n="doc" /></span></span>
              {shown.map((k) => <span key={k} className={klass(k)}>{cell(r, k)}</span>)}
              <span className="db-c" />
            </div>
          ))}
          <div className="db-row db-sum" style={style}>
            <span className="db-c" /><span className="db-c" /><span className="db-c" />
            {shown.map((k) => (
              <span key={k} className={`db-c${k === "value" ? " ctr" : ""}`}>
                {(k === "status" || k === "lstatus") && (
                  <span className="db-seg">
                    {(k === "status" ? targetMix : statusMix).length === 0 ? <i style={{ flex: 1, background: "#c3c6d4" }} />
                      : (k === "status" ? targetMix : statusMix).map(([col, count]) => <i key={col} style={{ flex: count, background: col }} title={`${count}`} />)}
                  </span>
                )}
                {k === "value" && sum > 0 && <span className="db-total"><b>{money(sum)}</b><small>sum</small></span>}
              </span>
            ))}
            <span className="db-c" />
          </div>
        </div>
      )}
    </section>
  );
}

const LeadsGroup = (props) => (
  <LeadTable {...props} title="Qualified & confirmed leads" color="#2fb8a8" noun="Qualified or confirmed leads" statusColor="#579bfc"
    statusText={(r) => r.status || "—"} dateLabel="Created" valueLabel="Expected value" />
);
const ClosedLeadsGroup = (props) => (
  <LeadTable {...props} title="Closed won" color="#00c875" noun="Closed leads" statusColor="#00c875"
    statusText={(r) => r.status || "Closed"} dateLabel="Closed on" valueLabel="Deal value" />
);

function Group({ g, closed, onToggle }) {
  const n = g.deals.length;
  const stats = useMemo(() => {
    const byStage = new Map();
    const byCat = new Map();
    let sum = 0;
    g.deals.forEach((d) => {
      sum += num(d.value);
      byStage.set(d.stage, (byStage.get(d.stage) || 0) + 1);
      byCat.set(d.cat, (byCat.get(d.cat) || 0) + 1);
    });
    const order = (a, b) => STAGE_ORDER.indexOf(String(a[0]).toLowerCase()) - STAGE_ORDER.indexOf(String(b[0]).toLowerCase());
    return { sum, stages: [...byStage].sort(order), cats: [...byCat] };
  }, [g.deals]);

  const cell = (d, k) => {
    switch (k) {
      case "sel": return <input type="checkbox" aria-label={`Select ${d.name}`} />;
      case "name": return <span className="db-name" title={d.name}>{d.name}</span>;
      case "open": return <span className="db-ico"><I n="doc" /></span>;
      case "tl": return <i className="db-tl" aria-hidden="true" />;
      case "stage": return <b className="db-fill" style={{ background: stageMeta(d.stage).color }}>{stageMeta(d.stage).label}</b>;
      case "owner": return <Avatar name={d.ownerName} />;
      case "value": return <span>{money(d.value)}</span>;
      case "contact": return d.contact ? <span className="db-chip"><I n="person" />{String(d.contact)}</span> : null;
      case "account": return d.account ? <span className="db-chip"><I n="building" />{String(d.account)}</span> : null;
      case "close": return (
        <span className={`db-date${d.kind === "won" ? " won" : ""}`}>
          <I n={d.kind === "won" ? "check" : "circle"} />{shortDate(d.close_date)}
        </span>
      );
      case "prob": return <span>{d.p === null ? "" : `${Math.round(d.p)}%`}</span>;
      case "fc": return <span>{d.p === null ? "" : money(num(d.value) * d.p / 100)}</span>;
      case "last": return <span>{stamp(d.last_interaction)}</span>;
      case "email": return d.contact_email ? <a className="db-mail" href={`mailto:${d.contact_email}`}>{d.contact_email}</a> : null;
      case "cat": return <b className="db-fill" style={{ background: CATEGORIES[d.cat] }}>{d.cat}</b>;
      default: return null;
    }
  };
  const fillCol = (k) => k === "stage" || k === "cat";
  const ctrCol = (k) => ["owner", "value", "prob", "fc", "close", "last"].includes(k);
  const cls = (k) => `db-c${fillCol(k) ? " fill" : ""}${ctrCol(k) ? " ctr" : ""}${k === "sel" ? " sel" : ""}`;

  const bar = (parts, colorOf) => (
    <span className="db-seg">
      {parts.length === 0 ? <i style={{ flex: 1, background: "#c3c6d4" }} /> : parts.map(([key, c]) => (
        <i key={String(key)} style={{ flex: c, background: colorOf(key) }} title={`${c}`} />
      ))}
    </span>
  );

  return (
    <section className="db-group" style={{ "--g": g.color }}>
      <div className="db-ghead">
        <button type="button" className="db-gchev" aria-expanded={!closed} aria-label={closed ? "Expand group" : "Collapse group"} onClick={onToggle}>
          <span style={{ display: "inline-block", transform: closed ? "rotate(-90deg)" : "none" }}><I n="chev" /></span>
        </button>
        <span className="db-gt">{g.title}</span>
        <span className="db-gcount">{n} {n === 1 ? "Deal" : "Deals"}</span>
      </div>
      {!closed && (
        <div className="db-table">
          <div className="db-row db-head">
            {COLS.map(([k, label, info]) => (
              <span key={k} className={`db-c ctr h`}>{label}{info && <span className="db-info"><I n="info" /></span>}</span>
            ))}
          </div>
          {g.deals.map((d) => (
            <div className="db-row" key={`${d.kind}${d.id}`}>
              {COLS.map(([k]) => <span key={k} className={cls(k)}>{cell(d, k)}</span>)}
            </div>
          ))}
          <div className="db-row db-sum">
            {COLS.map(([k]) => (
              <span key={k} className={`db-c${k === "value" ? " ctr" : ""}`}>
                {k === "stage" && bar(stats.stages, (s) => stageMeta(s).color)}
                {k === "value" && <span className="db-total"><b>{money(stats.sum)}</b><small>sum</small></span>}
                {k === "cat" && bar(stats.cats, (c) => CATEGORIES[c])}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// Keeps each table's column header in view while the page scrolls. The board scrolls sideways inside .db-scroll,
// and that stops CSS "position: sticky" from following the page, so the header row is moved by script instead.
// It stays inside its own table, stops above the summary row, and sits below any fixed top bar.
function useStickyHeads(ref, deps) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    let scroller = root.parentElement;
    while (scroller && scroller !== document.documentElement) {
      if (!scroller.classList.contains("db-scroll") && /(auto|scroll|overlay)/.test(getComputedStyle(scroller).overflowY)) break;
      scroller = scroller.parentElement;
    }
    const target = !scroller || scroller === document.documentElement || scroller === document.body ? window : scroller;
    const overlay = (top) => {
      const x = Math.min(Math.max(root.getBoundingClientRect().left + 30, 1), window.innerWidth - 1);
      const el = document.elementFromPoint(x, Math.max(top, 0) + 2);
      if (!el || root.contains(el)) return 0;
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        const pos = getComputedStyle(n).position;
        if (pos === "sticky" || pos === "fixed") return Math.min(Math.max(n.getBoundingClientRect().bottom - top, 0), 160);
      }
      return 0;
    };
    let raf = 0;
    const apply = () => {
      raf = 0;
      const top = target === window ? 0 : target.getBoundingClientRect().top;
      const edge = top + overlay(top);
      root.querySelectorAll(".db-table").forEach((table) => {
        const head = table.querySelector(":scope > .db-head");
        if (!head) return;
        const sum = table.lastElementChild && table.lastElementChild.classList.contains("db-sum") ? table.lastElementChild.offsetHeight : 0;
        const room = table.offsetHeight - head.offsetHeight - sum;
        const y = Math.min(Math.max(edge - table.getBoundingClientRect().top, 0), Math.max(room, 0));
        head.style.transform = y > 0 ? `translateY(${y}px)` : "";
      });
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(apply); };
    target.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    apply();
    return () => {
      target.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      if (raf) cancelAnimationFrame(raf);
      root.querySelectorAll(".db-head").forEach((h) => { h.style.transform = ""; });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export default function DealsBoard({ canEdit = false, canEditTargets = false, canCancel = false, onEditTarget, onNew, reloadKey = 0 }) {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [tick, setTick] = useState(0);
  const [s, setS] = useState({ loading: true, error: "", warn: "", deals: [], targets: [], leads: [], leadsTotal: 0, leadsError: "", leadsDebug: null, won: [], wonTotal: 0, wonError: "", wonDebug: null });
  const [q, setQ] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [people, setPeople] = useState(() => new Set());
  const [stages, setStages] = useState(() => new Set());
  const [groupBy, setGroupBy] = useState("status");
  const [closed, setClosed] = useState({});
  const [note, setNote] = useState("");
  const [fields, setFields] = useState([]);                 // the Lead table's extra columns (custom fields)
  const [statuses, setStatuses] = useState([]);
  const [leadCan, setLeadCan] = useState({ edit: false, fields: false });
  const [hidden, setHidden] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem("tm-board-hidden-cols") || "[]")); } catch { return new Set(); }
  });
  const [sort, setSort] = useState({ key: "", dir: "asc" });
  const [tstatuses, setTstatuses] = useState([]);          // statuses defined for the Target status column
  const [order, setOrder] = useState(() => {
    try { const v = JSON.parse(localStorage.getItem("tm-board-col-order") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
  });
  // Column widths the user dragged (px), keyed by column key; saved in this browser.
  const [widths, setWidths] = useState(() => {
    try { const v = JSON.parse(localStorage.getItem("tm-board-col-widths") || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
  });
  const resizeCol = (key, w) => setWidths((cur) => {
    const next = { ...cur };
    if (w == null) delete next[key]; else next[key] = Math.round(Math.min(600, Math.max(60, w)));
    try { localStorage.setItem("tm-board-col-widths", JSON.stringify(next)); } catch { /* storage unavailable */ }
    return next;
  });
  const reorderCols = (next) => {
    setOrder(next);
    try { localStorage.setItem("tm-board-col-order", JSON.stringify(next)); } catch { /* storage unavailable */ }
  };

  useEffect(() => {
    let alive = true;
    targetService.leadOptions()
      .then((o) => { if (alive) { setFields(o?.custom_fields || []); setStatuses(o?.custom_statuses || []); setLeadCan({ edit: !!o?.can?.edit, fields: !!o?.can?.manage_fields }); } })
      .catch(() => {});   // without Lead Management access the board still works, just without extra columns
    return () => { alive = false; };
  }, [reloadKey]);
  useEffect(() => {
    let alive = true;
    targetService.targetStatuses().then((l) => { if (alive) setTstatuses(Array.isArray(l) ? l : []); }).catch(() => {});
    return () => { alive = false; };
  }, [reloadKey]);
  const addTargetStatus = async (name, color) => {
    const o = await targetService.addTargetStatus({ name, color });
    setTstatuses((l) => [...l, o]);
    return o;
  };
  const updateTargetStatus = async (o, patch) => {
    const n = await targetService.updateTargetStatus({ id: o.id, ...patch });
    setTstatuses((l) => l.map((x) => (x.id === o.id ? n : x)));
    if (n.name !== o.name) {   // leads that had the old name follow the new one
      const ren = (list) => list.map((l) => (l.target_status === o.name ? { ...l, target_status: n.name } : l));
      setS((x) => ({ ...x, leads: ren(x.leads), won: ren(x.won) }));
    }
    return n;
  };
  const deleteTargetStatus = async (o) => {
    await targetService.deleteTargetStatus(o.id);
    setTstatuses((l) => l.filter((x) => x.id !== o.id));
    const clear = (list) => list.map((l) => (l.target_status === o.name ? { ...l, target_status: "" } : l));
    setS((x) => ({ ...x, leads: clear(x.leads), won: clear(x.won) }));
  };
  const saveHidden = (next) => {
    setHidden(next);
    try { localStorage.setItem("tm-board-hidden-cols", JSON.stringify([...next])); } catch { /* storage unavailable */ }
  };
  const hideCol = (k) => saveHidden(new Set([...hidden, k]));
  const showCol = (k) => { const next = new Set(hidden); next.delete(k); saveHidden(next); };
  const createCol = async (label, field_type) => {
    const f = await targetService.addLeadField({ label, field_type });
    setFields((o) => [...o, f]);
  };
  const saveCell = async (lead, key, value) => {
    try {
      await targetService.updateLead(lead.id, { custom_data: { [key]: value } });
      const merge = (list) => list.map((l) => (l.id === lead.id ? { ...l, custom_data: { ...(l.custom_data || {}), [key]: value } } : l));
      setS((o) => ({ ...o, leads: merge(o.leads), won: merge(o.won) }));
      setNote("");
      return true;
    } catch (e) { setNote(`${lead.name}: ${e.message}`); return false; }
  };
  const saveField = async (lead, apiField, localKey, value) => {
    try {
      await targetService.updateLead(lead.id, { [apiField]: value });
      const merge = (list) => list.map((l) => (l.id === lead.id ? { ...l, [localKey]: value } : l));
      setS((o) => ({ ...o, leads: merge(o.leads), won: merge(o.won) }));
      setNote("");
      return true;
    } catch (e) { setNote(`${lead.name}: ${e.message}`); return false; }
  };
  const setTargetStatus = async (lead, value) => {
    try {
      const res = await targetService.setLeadTargetStatus(lead.id, value);
      const next = res?.target_status ?? value;
      const merge = (list) => list.map((l) => (l.id === lead.id ? { ...l, target_status: next } : l));
      setS((o) => ({ ...o, leads: merge(o.leads), won: merge(o.won) }));
      setNote("");
    } catch (e) { setNote(`${lead.name}: ${e.message}`); }
  };
  const uploadDocs = async (lead, files, kind) => {
    const res = await targetService.uploadLeadDocuments(lead.id, files, kind);
    const add = (list) => list.map((l) => (l.id === lead.id ? { ...l, documents: [...(l.documents || []), ...(res?.documents || [])] } : l));
    setS((o) => ({ ...o, leads: add(o.leads), won: add(o.won) }));
  };
  const deleteDoc = async (lead, doc) => {
    await targetService.deleteLeadDocument(doc.id);
    const drop = (list) => list.map((l) => (l.id === lead.id ? { ...l, documents: (l.documents || []).filter((x) => x.id !== doc.id) } : l));
    setS((o) => ({ ...o, leads: drop(o.leads), won: drop(o.won) }));
  };
  const cols = { onUploadDocs: uploadDocs, onDeleteDoc: deleteDoc, statuses, targetStatuses: tstatuses, onAddTargetStatus: addTargetStatus, onUpdateTargetStatus: updateTargetStatus, onDeleteTargetStatus: deleteTargetStatus, order, onReorder: reorderCols, widths, onResize: resizeCol, onSetTargetStatus: setTargetStatus, onSaveField: saveField, fields, hidden, sort, setSort, hide: hideCol, show: showCol, canEdit: leadCan.edit, canCreate: leadCan.fields, onCreate: createCol, onSaveCell: saveCell };

  useEffect(() => {
    let alive = true;
    setS((o) => ({ ...o, loading: true, error: "" }));
    (async () => {
      try {
        const range = { date_from: `${year}-01-01`, date_to: `${year}-12-31` };
        const leadsReq = loadLeadList(targetService.qualifiedLeads, range);   // qualified / confirmed leads only
        const wonReq = loadLeadList(targetService.closedLeads, range);
        const [dash, all, leadsRes, wonRes] = await Promise.all([targetService.dashboard(range), loadAllTargets(range), leadsReq, wonReq]);
        const targets = dash?.targets || [];
        const names = new Map(targets.filter((r) => r.employee_id != null).map((r) => [r.employee_id, r.employee]));
        const rows = targets
          .filter((r) => r.status !== "DRAFT" && r.target_amount != null)
          .sort((a, b) => (b.parent ? 1 : 0) - (a.parent ? 1 : 0));   // staff rows claim their deals first
        const pairs = await Promise.all(rows.map((r) => targetService.deals(r.id).then((d) => [r, d]).catch((e) => [r, null, e.message])));
        const failed = pairs.filter(([, d]) => !d);
        const warn = failed.length
          ? `Deals could not be loaded for ${failed.length} of ${pairs.length} targets${failed[0][2] ? `: ${failed[0][2]}` : "."}`
          : "";
        const seen = new Set();
        const deals = [];
        pairs.forEach(([r, d]) => {
          if (!d) return;
          [["won", d.won], ["open", d.open]].forEach(([kind, arr]) => (arr || []).forEach((x) => {
            if (seen.has(x.id)) return;
            seen.add(x.id);
            const ownerName = x.owner_name || (x.owner_id != null ? names.get(x.owner_id) : ownerLabel(r)) || "";
            const deal = { ...x, kind, ownerName };
            deal.p = probOf(deal);
            deal.cat = categoryOf(deal);
            deals.push(deal);
          }));
        });
        deals.sort((a, b) => String(a.close_date).localeCompare(String(b.close_date)));
        if (alive) setS({ loading: false, error: "", warn, deals, targets: all, leads: leadsRes.rows, leadsTotal: leadsRes.total, leadsError: leadsRes.error, leadsDebug: leadsRes.debug, won: wonRes.rows, wonTotal: wonRes.total, wonError: wonRes.error, wonDebug: wonRes.debug });
      } catch (e) {
        if (alive) setS((o) => ({ ...o, loading: false, error: e.message }));
      }
    })();
    return () => { alive = false; };
  }, [year, tick, reloadKey]);

  // Keep the lead lists in step with Lead Management: re-read them when this tab is shown again and every 30 s while it is open.
  useEffect(() => {
    let alive = true;
    const range = { date_from: `${year}-01-01`, date_to: `${year}-12-31` };
    const sync = async () => {
      if (document.hidden) return;
      const [leadsRes, wonRes] = await Promise.all([loadLeadList(targetService.qualifiedLeads, range), loadLeadList(targetService.closedLeads, range)]);
      if (!alive) return;
      setS((o) => (o.loading ? o : {
        ...o,
        ...(leadsRes.error ? {} : { leads: leadsRes.rows, leadsTotal: leadsRes.total, leadsError: "", leadsDebug: leadsRes.debug }),
        ...(wonRes.error ? {} : { won: wonRes.rows, wonTotal: wonRes.total, wonError: "", wonDebug: wonRes.debug }),
      }));
    };
    const timer = setInterval(sync, 30000);
    document.addEventListener("visibilitychange", sync);
    return () => { alive = false; clearInterval(timer); document.removeEventListener("visibilitychange", sync); };
  }, [year]);

  const owners = useMemo(() => [...new Set([...s.deals.map((d) => d.ownerName), ...s.targets.map(assigneeOf), ...s.leads.map((l) => l.owner_name || ""), ...s.won.map((l) => l.owner_name || "")])].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b))), [s.deals, s.targets, s.leads, s.won]);
  const stageOptions = useMemo(() => [...new Set(s.deals.map((d) => d.stage))]
    .sort((a, b) => STAGE_ORDER.indexOf(String(a).toLowerCase()) - STAGE_ORDER.indexOf(String(b).toLowerCase())), [s.deals]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return s.deals.filter((d) => (!people.size || people.has(d.ownerName))
      && (!stages.size || stages.has(d.stage))
      && (!needle || [d.name, d.ownerName, d.contact, d.account].some((x) => String(x || "").toLowerCase().includes(needle))));
  }, [s.deals, q, people, stages]);

  const visibleTargets = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return s.targets.filter((t) => (!people.size || people.has(assigneeOf(t)))
      && (!needle || [t.name, assigneeOf(t), t.target_type_name].some((x) => String(x || "").toLowerCase().includes(needle))))
      .sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)) || assigneeOf(a).localeCompare(assigneeOf(b)));
  }, [s.targets, q, people]);

  const visibleLeads = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return s.leads.filter((l) => (!people.size || people.has(l.owner_name || ""))
      && (!needle || [l.name, l.company, l.owner_name, l.email, l.phone].some((x) => String(x || "").toLowerCase().includes(needle))));
  }, [s.leads, q, people]);

  const visibleWon = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return s.won.filter((l) => (!people.size || people.has(l.owner_name || ""))
      && (!needle || [l.name, l.company, l.owner_name, l.email, l.phone].some((x) => String(x || "").toLowerCase().includes(needle))));
  }, [s.won, q, people]);

  // Closed leads that count toward a target: its owner's, plus the staff it was distributed to, closed inside its period.
  const wonOf = (t) => {
    if (t.level !== "EMPLOYEE" || !t.employee) return null;
    const ids = new Set([t.employee, ...s.targets.filter((x) => x.parent === t.id && x.employee && x.status !== "CANCELLED").map((x) => x.employee)]);
    const hit = s.won.filter((l) => ids.has(l.owner_id) && String(l.closed_at || l.created_at).slice(0, 10) >= t.start_date
      && String(l.closed_at || l.created_at).slice(0, 10) <= t.end_date);
    return { count: hit.length, value: hit.reduce((a, l) => a + num(l.value), 0) };
  };

  const patch = async (row, body) => {
    try {
      const upd = await targetService.update(row.id, body);
      setS((o) => ({ ...o, targets: o.targets.map((t) => (t.id === row.id ? { ...t, ...upd } : t)) }));
      setNote("");
      return true;
    } catch (e) { setNote(`${row.name}: ${e.message}`); return false; }
  };
  const activate = async (row) => {
    try { await targetService.activate(row.id); setNote(""); setTick((t) => t + 1); }
    catch (e) { setNote(`${row.name}: ${e.message}`); }
  };
  const cancelTarget = async (row) => {
    if (!window.confirm(`Cancel "${row.name}"? Cancelled targets stop being tracked and cannot be reactivated.`)) return;
    try { await targetService.cancel(row.id); setNote(""); setTick((t) => t + 1); }
    catch (e) { setNote(`${row.name}: ${e.message}`); }
  };

  const groups = useMemo(() => {
    if (groupBy === "stage") {
      const keys = [...new Set(visible.map((d) => d.stage))]
        .sort((a, b) => STAGE_ORDER.indexOf(String(a).toLowerCase()) - STAGE_ORDER.indexOf(String(b).toLowerCase()));
      return keys.map((k) => ({ key: `stage:${k}`, title: stageMeta(k).label, color: stageMeta(k).color, deals: visible.filter((d) => d.stage === k) }));
    }
    if (groupBy === "owner") {
      const keys = [...new Set(visible.map((d) => d.ownerName))].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)));
      return keys.map((k, i) => ({ key: `owner:${k}`, title: k || "Unassigned", color: PALETTE[i % PALETTE.length], deals: visible.filter((d) => d.ownerName === k) }));
    }
    return [];   // default: no Closed Won / Active Deals sections
  }, [visible, groupBy]);

  const toggle = (set, setter, v) => { const next = new Set(set); if (next.has(v)) next.delete(v); else next.add(v); setter(next); };
  const filtered = people.size > 0 || stages.size > 0 || q.trim() !== "";
  const boardRef = useRef(null);
  useStickyHeads(boardRef, [s.loading, s.leads, s.won, s.deals, groupBy, closed, q, people, stages]);

  return (
    <div className="db" ref={boardRef} style={{ "--cols": WIDTHS }}>
      <div className="db-bar">
        {canEdit && <button type="button" className="db-new" onClick={onNew}>Set target</button>}
        {showSearch ? (
          <span className="db-searchbox">
            <I n="search" />
            <input autoFocus aria-label="Search deals" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)}
              onBlur={() => { if (!q.trim()) setShowSearch(false); }} />
          </span>
        ) : (
          <button type="button" className={`db-tb${q.trim() ? " on" : ""}`} onClick={() => setShowSearch(true)}><I n="search" />Search</button>
        )}
        <Pop icon="person" label={`Person${people.size ? ` / ${people.size}` : ""}`} active={people.size > 0}>
          {owners.length === 0 && <div className="db-none">No owners yet</div>}
          {owners.map((o) => (
            <label key={o || "none"} className="db-opt">
              <input type="checkbox" checked={people.has(o)} onChange={() => toggle(people, setPeople, o)} />
              <Avatar name={o} /><span>{o || "Unassigned"}</span>
            </label>
          ))}
          {people.size > 0 && <button type="button" className="db-clear" onClick={() => setPeople(new Set())}>Clear</button>}
        </Pop>
        <Pop icon="filter" label={`Filter${stages.size ? ` / ${stages.size}` : ""}`} active={stages.size > 0}>
          {stageOptions.length === 0 && <div className="db-none">No stages yet</div>}
          {stageOptions.map((st) => (
            <label key={st} className="db-opt">
              <input type="checkbox" checked={stages.has(st)} onChange={() => toggle(stages, setStages, st)} />
              <span className="db-dot" style={{ background: stageMeta(st).color }} /><span>{stageMeta(st).label}</span>
            </label>
          ))}
          {stages.size > 0 && <button type="button" className="db-clear" onClick={() => setStages(new Set())}>Clear</button>}
        </Pop>
        <Pop icon="group" label={groupBy === "status" ? "Group by" : `Group by / ${cap(groupBy)}`} active={groupBy !== "status"}>
          {[["status", "None"], ["stage", "Deal stage"], ["owner", "Owner"]].map(([k, l]) => (
            <label key={k} className="db-opt">
              <input type="radio" name="db-group" checked={groupBy === k} onChange={() => { setGroupBy(k); setClosed({}); }} /><span>{l}</span>
            </label>
          ))}
        </Pop>
        <select className="db-year" aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {[-2, -1, 0, 1, 2].map((d) => <option key={d} value={thisYear + d}>{thisYear + d}</option>)}
        </select>
      </div>

      {s.error && <ErrorState message={s.error} onRetry={() => setTick((t) => t + 1)} />}
      {note && <div className="db-warn" role="alert"><span>{note}</span><button type="button" onClick={() => setNote("")}>Dismiss</button></div>}
      {s.warn && !s.loading && <div className="db-warn" role="alert"><span>{s.warn}</span><button type="button" onClick={() => setTick((t) => t + 1)}>Retry</button></div>}

      {s.loading ? <div className="db-state" role="status">Loading deals…</div> : (
        <div className="db-scroll">
          {/* No closed leads at all this year (and no load error): show nothing instead of an empty table. */}
          {(s.won.length > 0 || s.wonError) && (
            <ClosedLeadsGroup cols={cols} rows={visibleWon} total={s.wonTotal} error={s.wonError} debug={s.wonDebug} closed={!!closed.won}
              onToggle={() => setClosed((c) => ({ ...c, won: !c.won }))} />
          )}
          <LeadsGroup cols={cols} rows={visibleLeads} total={s.leadsTotal} error={s.leadsError} debug={s.leadsDebug} closed={!!closed.leads}
            onToggle={() => setClosed((c) => ({ ...c, leads: !c.leads }))} />
          {s.deals.length === 0 && !s.error && (
            <div className="db-state">No deals for {year} yet. Deals show here once a target with an amount is live and deals close inside its period.</div>
          )}
          {s.deals.length > 0 && visible.length === 0 && filtered && <div className="db-state">No deals match the current search or filters.</div>}
          {s.deals.length > 0 && groups.map((g) => (
            <Group key={g.key} g={g} closed={!!closed[g.key]} onToggle={() => setClosed((c) => ({ ...c, [g.key]: !c[g.key] }))} />
          ))}
        </div>
      )}
    </div>
  );
}