import { useEffect, useMemo, useRef, useState } from "react";
import { targetService } from "./targetService";
import { ErrorState, Skeleton } from "./TargetComponents";
import { fmtDate, money, num, pretty } from "./TargetsContext";

// Pipeline view (monday.com style): the leads of the Main table, one column per TARGET STATUS.
//   - Columns are the statuses of the "Target status" column (Won, Lost, Negotiation, Proposal, ...), plus a first
//     "No status" column for leads that have none yet.
//   - Drag a card to another column to change that lead's target status (it is saved in Target Management only and
//     never changes the lead's status in Lead Management). Drop on "No status" to clear it.
//   - Columns can be added, renamed, recoloured and deleted here: they are the same statuses as in the table.
//   - The Target filter limits the board to the leads of one target (its people / project, and its period for won leads).

const NONE = { id: null, name: "No status", color: "#7a7e96" };
const SWATCHES = ["#579bfc", "#00c875", "#fdab3d", "#e2445c", "#a25ddc", "#ff642e", "#037f4c", "#7a7e96"];
const PAGE = "#ffffff", COL = "#f5f6f8", CARD = "#ffffff", LINE = "#e0e3ea", MUTED = "#676879", INK = "#323338";
const ghost = { background: "none", border: 0, color: "inherit", cursor: "pointer", font: "inherit" };
const field = { background: "#fff", color: INK, border: `1px solid ${LINE}`, borderRadius: 4, padding: "5px 8px", font: "inherit", fontSize: ".8rem", width: "100%" };
const arrow = (first) => `polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%${first ? "" : ", 14px 50%"})`;
// readable header text on any status colour
const inkOn = (hex) => {
  const n = parseInt(String(hex).replace("#", "").slice(0, 6), 16);
  if (Number.isNaN(n)) return "#fff";
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.62 ? "#323338" : "#fff";
};

const Clip = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12l-8.5 8.5a5 5 0 0 1-7-7L14 5a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 8" />
  </svg>
);

function ColumnHead({ col, first, count, sum, editable, onRename, onRecolor, onDelete }) {
  const [menu, setMenu] = useState(false);
  const [name, setName] = useState(col.name);
  const [err, setErr] = useState("");
  useEffect(() => setName(col.name), [col.name]);
  const guard = async (fn) => { setErr(""); try { await fn(); } catch (e) { setErr(e.message || "Could not save."); } };
  return (
    <div style={{ position: "relative" }}>
      <div style={{ background: col.color, color: inkOn(col.color), clipPath: arrow(first), height: 40, display: "flex", alignItems: "center", gap: 8,
        padding: first ? "0 22px 0 16px" : "0 22px 0 26px", borderRadius: first ? "6px 0 0 0" : 0 }}>
        <strong style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: ".92rem" }}>{col.name}</strong>
        <span style={{ opacity: 0.8 }}>{count}</span>
        {editable && (
          <button type="button" aria-label={`Edit ${col.name}`} aria-expanded={menu} title="Edit status"
            style={{ ...ghost, marginLeft: "auto", padding: "0 2px", fontWeight: 700 }} onClick={() => setMenu((m) => !m)}>⋯</button>
        )}
      </div>
      <div style={{ background: COL, borderBottom: `1px solid ${LINE}`, padding: "6px 14px", lineHeight: 1.15 }}>
        <div style={{ fontSize: ".95rem", fontWeight: 500, color: INK }}>{money(sum)}</div>
        <small style={{ color: MUTED, fontSize: ".65rem" }}>sum</small>
      </div>
      {menu && (
        <div role="menu" style={{ position: "absolute", top: 42, right: 4, zIndex: 20, width: 220, background: "#fff", color: INK, border: "1px solid #d0d4e4", borderRadius: 10, padding: 10, display: "grid", gap: 8, boxShadow: "0 14px 34px rgba(50,50,93,.18)" }}>
          <input style={field} value={name} maxLength={40} aria-label="Status name" onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name.trim() !== col.name && guard(() => onRename(col, name.trim()))}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {SWATCHES.map((c) => (
              <button type="button" key={c} aria-label={`Colour ${c}`} onClick={() => guard(() => onRecolor(col, c))}
                style={{ width: 18, height: 18, borderRadius: "50%", background: c, cursor: "pointer", padding: 0, border: col.color === c ? `2px solid ${INK}` : "2px solid transparent" }} />
            ))}
          </div>
          {err && <small style={{ color: "#d83a52", whiteSpace: "normal" }}>{err}</small>}
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button type="button" style={{ ...ghost, color: "#d83a52" }}
              onClick={() => window.confirm(`Delete the status "${col.name}"? Leads that have it go back to no status.`) && guard(() => onDelete(col))}>Delete status</button>
            <button type="button" style={ghost} onClick={() => setMenu(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ lead, canDrag, dragging, onDragStart, onDragEnd }) {
  const docs = (lead.documents || []).length;
  const chip = { display: "inline-flex", alignItems: "center", gap: 6, borderRadius: 4, padding: "3px 8px", fontSize: ".78rem", maxWidth: "100%" };
  return (
    <div draggable={canDrag} onDragStart={onDragStart} onDragEnd={onDragEnd} title={canDrag ? "Drag to another status" : lead.name}
      style={{ background: CARD, color: INK, border: `1px solid ${LINE}`, borderRadius: 8, padding: "10px 12px", display: "grid", gap: 8, boxShadow: "0 1px 2px rgba(0,0,0,.06)",
        cursor: canDrag ? "grab" : "default", opacity: dragging ? 0.4 : 1, userSelect: "none", WebkitUserDrag: canDrag ? "element" : undefined }}>
      <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lead.name}</div>
      {lead.company && <div style={{ color: MUTED, fontSize: ".72rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lead.company}</div>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <span style={{ ...chip, background: COL, border: `1px solid ${LINE}` }}>{lead.value == null || lead.value === "" ? "—" : money(lead.value)}</span>
        {lead.owner_name && (
          <span style={{ ...chip, background: "#e3f4f8", color: "#0b4a5c", border: "1px solid #9ccfdc" }} title={lead.owner_name}>
            <span aria-hidden="true">↗</span><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lead.owner_name}</span>
          </span>
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, color: MUTED, minHeight: 18, fontSize: ".7rem" }}>
        <span title="Status in Lead Management">{lead.kind === "won" ? "Closed won" : lead.status || ""}</span>
        {docs > 0 && <span title={`${docs} quote / invoice file(s)`} style={{ display: "inline-flex", alignItems: "center", gap: 3 }}><Clip />{docs}</span>}
      </div>
    </div>
  );
}

// canEdit defaults to true on purpose: like the table's Target status cell, anyone who can see the board may move
// cards; the server decides (and answers with a message that is shown here) if an action is not allowed.
export default function PipelineBoard({ canEdit = true, reloadKey = 0 }) {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState("all");
  const [q, setQ] = useState("");
  const [person, setPerson] = useState("");
  const [target, setTarget] = useState("");          // "" = all targets, otherwise a target id
  const [targets, setTargets] = useState([]);
  const [tick, setTick] = useState(0);
  const [s, setS] = useState({ loading: true, error: "", statuses: [], leads: [] });
  const [note, setNote] = useState("");
  const [drag, setDrag] = useState(0);
  const [over, setOver] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState(SWATCHES[0]);
  const [busy, setBusy] = useState(false);
  const [addErr, setAddErr] = useState("");
  const dragged = useRef(0);
  const scroller = useRef(null);
  // Dragging near the left / right edge of the board scrolls it, so a card can be dropped on a column that is off screen.
  const autoScroll = (e) => {
    const el = scroller.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (e.clientX < r.left + 90) el.scrollLeft -= 26;
    else if (e.clientX > r.right - 90) el.scrollLeft += 26;
  };

  useEffect(() => {
    let alive = true;
    setS((o) => ({ ...o, loading: true, error: "" }));
    // A target brings its own period, so the year filter only applies to "All targets".
    targetService.pipeline(target ? { target } : year === "all" ? {} : { date_from: `${year}-01-01`, date_to: `${year}-12-31` })
      .then((d) => {
        if (!alive) return;
        if (d && !("leads" in d)) setNote("The server is running an older pipeline endpoint. Replace views.py with the latest version and restart Django.");
        setTargets(d?.targets || []);
        setS({ loading: false, error: "", statuses: d?.statuses || [], leads: d?.leads || [] });
      })
      .catch((e) => { if (alive) setS((o) => ({ ...o, loading: false, error: e.message })); });
    return () => { alive = false; };
  }, [year, target, tick, reloadKey]);

  const targetGroups = useMemo(() => {
    const g = new Map();
    targets.forEach((t) => g.set(t.target_type, [...(g.get(t.target_type) || []), t]));
    return [...g.entries()];
  }, [targets]);
  const picked = targets.find((t) => String(t.id) === String(target));
  const people = useMemo(() => [...new Set(s.leads.map((l) => l.owner_name).filter(Boolean))].sort(), [s.leads]);
  const keep = (l) => (!person || l.owner_name === person)
    && (!q.trim() || `${l.name} ${l.company || ""} ${l.owner_name || ""}`.toLowerCase().includes(q.trim().toLowerCase()));

  const columns = useMemo(() => {
    const known = new Set(s.statuses.map((x) => x.name));
    const shown = s.leads.filter(keep);
    return [NONE, ...s.statuses].map((st, i) => ({
      ...st, key: String(st.id ?? "none"), first: i === 0, editable: canEdit && st.id != null,
      leads: shown.filter((l) => (st.id == null ? !l.target_status || !known.has(l.target_status) : l.target_status === st.name)),
    }));
  }, [s.statuses, s.leads, canEdit, q, person]); // eslint-disable-line

  const setStatusLocal = (leadId, value) =>
    setS((o) => ({ ...o, leads: o.leads.map((l) => (l.id === leadId ? { ...l, target_status: value } : l)) }));

  const drop = async (col) => {
    const id = dragged.current;
    dragged.current = 0; setDrag(0); setOver("");
    const lead = s.leads.find((l) => l.id === id);
    if (!lead || !canEdit) return;
    const before = lead.target_status || "";
    const next = col.id == null ? "" : col.name;
    if (before === next) return;
    setStatusLocal(id, next);                                   // optimistic
    try {
      const res = await targetService.setLeadTargetStatus(id, next);
      setStatusLocal(id, res?.target_status ?? next);
      setNote("");
    } catch (e) { setStatusLocal(id, before); setNote(`${lead.name}: ${e.message}`); }
  };

  const addStatus = async () => {
    if (!name.trim() || busy) return;
    setBusy(true); setAddErr("");
    try {
      const st = await targetService.addTargetStatus({ name: name.trim(), color });
      setS((o) => ({ ...o, statuses: [...o.statuses, st] }));
      setName(""); setAdding(false);
    } catch (e) { setAddErr(e.message || "Could not add the status."); }
    setBusy(false);
  };
  const patchStatus = async (st, patch) => {
    const n = await targetService.updateTargetStatus({ id: st.id, ...patch });
    setS((o) => ({
      ...o, statuses: o.statuses.map((x) => (x.id === st.id ? n : x)),
      leads: n.name !== st.name ? o.leads.map((l) => (l.target_status === st.name ? { ...l, target_status: n.name } : l)) : o.leads,   // leads follow the new name
    }));
  };
  const removeStatus = async (st) => {
    await targetService.deleteTargetStatus(st.id);
    setS((o) => ({ ...o, statuses: o.statuses.filter((x) => x.id !== st.id), leads: o.leads.map((l) => (l.target_status === st.name ? { ...l, target_status: "" } : l)) }));
  };

  const bar = { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" };
  const sel = { width: 170, minWidth: 0, flex: "0 0 auto", display: "inline-block" };   // the global .cd-sel would stretch to 100%
  return (
    <div style={{ background: PAGE, color: INK, border: `1px solid ${LINE}`, borderRadius: 12, padding: "14px 16px", display: "grid", gap: 14, fontSize: ".8rem", minWidth: 0 }}>
      <div style={bar}>
        <input style={{ ...field, width: 190, flex: "0 0 auto" }} type="search" placeholder="Search" aria-label="Search leads" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="cd-sel" style={sel} aria-label="Person" value={person} onChange={(e) => setPerson(e.target.value)}>
          <option value="">Person</option>
          {people.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select className="cd-sel" style={{ ...sel, width: 260 }} aria-label="Target" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">All targets</option>
          {targetGroups.map(([type, list]) => (
            <optgroup key={type} label={type}>
              {list.map((t) => <option key={t.id} value={t.id}>{t.owner} · {fmtDate(t.start_date)} – {fmtDate(t.end_date)}</option>)}
            </optgroup>
          ))}
        </select>
        <select className="cd-sel" style={sel} aria-label="Year" disabled={!!target} title={target ? "The selected target sets the period" : ""}
          value={year} onChange={(e) => setYear(e.target.value === "all" ? "all" : Number(e.target.value))}>
          <option value="all">All years</option>
          {[-2, -1, 0, 1].map((d) => <option key={d} value={thisYear + d}>{thisYear + d}</option>)}
        </select>
        {canEdit && <span style={{ color: MUTED, marginLeft: "auto" }}>Drag a card to change its target status</span>}
      </div>

      {picked && (
        <div style={{ color: MUTED }}>
          Showing leads for <strong style={{ color: INK }}>{picked.name}</strong> ({picked.owner}, {pretty(picked.level)} level):
          open leads of its {picked.level === "ORGANIZATION" ? "organization" : "people"}, and leads won {fmtDate(picked.start_date)} – {fmtDate(picked.end_date)}.
          {" "}<button type="button" style={{ ...ghost, color: "#0073ea", textDecoration: "underline" }} onClick={() => setTarget("")}>Clear</button>
        </div>
      )}
      {note && <div className="cd-msg warn" role="status"><span>{note}</span><button type="button" className="cd-btn ghost sm" onClick={() => setNote("")}>Dismiss</button></div>}
      {s.error && <ErrorState message={s.error} onRetry={() => setTick((t) => t + 1)} />}
      {s.loading ? <Skeleton rows={4} h={26} /> : (
        <div ref={scroller} onDragOver={drag ? autoScroll : undefined}
          style={{ display: "flex", gap: 10, overflowX: "auto", alignItems: "flex-start", paddingBottom: 10 }}>
          {columns.map((col) => (
            <section key={col.key} aria-label={`${col.name} status`}
              onDragOver={(e) => { if (drag && canEdit) { e.preventDefault(); if (over !== col.key) setOver(col.key); } }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget) && over === col.key) setOver(""); }}
              onDrop={(e) => { e.preventDefault(); drop(col); }}
              style={{ flex: "0 0 262px", background: COL, border: `1px solid ${LINE}`, borderRadius: "6px 6px 0 0", minHeight: 360,
                outline: over === col.key ? `2px dashed ${col.color}` : "none", outlineOffset: -2 }}>
              <ColumnHead col={col} first={col.first} count={col.leads.length} sum={col.leads.reduce((t, l) => t + num(l.value), 0)}
                editable={col.editable} onRename={(st, n) => patchStatus(st, { name: n })} onRecolor={(st, c) => patchStatus(st, { color: c })} onDelete={removeStatus} />
              <div style={{ display: "grid", gap: 10, padding: 10 }}>
                {col.leads.length === 0 && <div style={{ color: MUTED, textAlign: "center", padding: "16px 0" }}>{canEdit ? "Drop leads here" : "No leads"}</div>}
                {col.leads.map((l) => (
                  <Card key={l.id} lead={l} canDrag={canEdit} dragging={drag === l.id}
                    onDragStart={(e) => { dragged.current = l.id; setDrag(l.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(l.id)); }}
                    onDragEnd={() => { dragged.current = 0; setDrag(0); setOver(""); }} />
                ))}
              </div>
            </section>
          ))}

          {canEdit && (
            <div style={{ flex: "0 0 220px" }}>
              {!adding ? (
                <button type="button" className="cd-btn ghost" onClick={() => setAdding(true)}>+ Add status</button>
              ) : (
                <div style={{ background: COL, borderRadius: 8, padding: 10, display: "grid", gap: 8 }}>
                  <input autoFocus style={field} placeholder="Status name" maxLength={40} value={name}
                    onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addStatus()} />
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {SWATCHES.map((c) => (
                      <button type="button" key={c} aria-label={`Colour ${c}`} onClick={() => setColor(c)}
                        style={{ width: 18, height: 18, borderRadius: "50%", background: c, cursor: "pointer", padding: 0, border: color === c ? `2px solid ${INK}` : "2px solid transparent" }} />
                    ))}
                  </div>
                  {addErr && <small style={{ color: "#d83a52", whiteSpace: "normal" }}>{addErr}</small>}
                  <div style={{ display: "flex", gap: 6 }}>
                    <button type="button" className="cd-btn sm" disabled={!name.trim() || busy} onClick={addStatus}>{busy ? "Adding…" : "Add status"}</button>
                    <button type="button" className="cd-btn ghost sm" onClick={() => { setAdding(false); setName(""); setAddErr(""); }}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}