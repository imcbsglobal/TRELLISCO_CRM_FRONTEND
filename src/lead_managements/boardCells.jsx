import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ACTIVITY_TYPE, ink } from "./leadConstants";

const ICONS = {
  search: <><circle cx="9" cy="9" r="5.5" /><path d="M13.5 13.5 17 17" /></>,
  filter: <path d="M3 4h14l-5.5 6.5V16l-3-1.5v-4z" />,
  group: <><rect x="3" y="4" width="14" height="12" rx="2" /><path d="M8 4v12" /></>,
  item: <><rect x="3" y="3" width="14" height="14" rx="2.5" /><path d="M7 8h6M7 12h6" /></>,
  caret: <path d="M5 8l5 5 5-5" />,
  check: <path d="M4 10.5l4 4 8-9" />,
  calendar: <><rect x="3" y="4.5" width="14" height="12" rx="2" /><path d="M3 8.5h14M7 3v3M13 3v3" /></>,
  phone: <path d="M5 3h3l1.5 4-2 1.2a8 8 0 0 0 4.3 4.3L13 10.5l4 1.5v3a2 2 0 0 1-2 2A12 12 0 0 1 3 5a2 2 0 0 1 2-2z" />,
  mail: <><rect x="3" y="5" width="14" height="11" rx="2" /><path d="M3.5 6l6.5 5 6.5-5" /></>,
  dots: <><circle cx="4.5" cy="10" r="1.7" fill="currentColor" stroke="none" /><circle cx="10" cy="10" r="1.7" fill="currentColor" stroke="none" /><circle cx="15.5" cy="10" r="1.7" fill="currentColor" stroke="none" /></>,
  pencil: <><path d="M4 16l1-4 8.5-8.5a1.6 1.6 0 0 1 2.3 0l.7.7a1.6 1.6 0 0 1 0 2.3L8 15z" /><path d="M11.5 5.5l3 3" /></>,
  note: <><path d="M5 3h7l3 3v11H5z" /><path d="M8 10h4M8 13h4" /></>,
  chat: <path d="M4 4h12v9H9l-3.5 3v-3H4z" />,
  pin: <><path d="M10 17s5-4.6 5-8.5A5 5 0 0 0 5 8.5C5 12.4 10 17 10 17z" /><circle cx="10" cy="8.5" r="1.8" /></>,
  clock: <><circle cx="10" cy="10" r="7" /><path d="M10 6v4.5l3 1.5" /></>,
  person: <><circle cx="10" cy="7" r="3.2" /><path d="M3.5 17c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" /></>,
  screen: <><rect x="3" y="4" width="14" height="9" rx="1.5" /><path d="M7 17h6M10 13v4" /></>,
};
export const Icon = ({ name, size = 16 }) => (
  <svg viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
);

// A panel that floats under `anchor` (a ref). Fixed positioning, so the table's scroll box never clips it.
// Closes on outside click, Esc and scroll (not scroll when `stay` is set).
export function Float({ anchor, onClose = () => {}, className = "", align = "center", stay = false, children }) {
  const box = useRef(null);
  const [pos, setPos] = useState(null);

  useLayoutEffect(() => {
    const r = anchor.current.getBoundingClientRect();
    const left = align === "start" ? r.left : Math.min(Math.max(r.left + r.width / 2, 140), window.innerWidth - 140);
    setPos({ top: r.bottom + 6, left });
  }, [anchor, align]);

  // Second pass, before paint: if the panel does not fit under the anchor, open it upward (or shrink it to fit).
  useLayoutEffect(() => {
    if (!pos || pos.fit || !box.current) return;
    const r = anchor.current.getBoundingClientRect();
    const h = box.current.offsetHeight;
    const below = window.innerHeight - r.bottom - 16;
    const above = r.top - 16;
    if (h > below && above > below) {
      const room = Math.min(h, above);
      setPos({ ...pos, top: Math.max(8, r.top - 10 - room), room, up: true, fit: true });
    } else {
      setPos({ ...pos, room: Math.min(h, below), fit: true });
    }
  }, [pos, anchor]);

  useEffect(() => {
    const away = (e) => { if (!box.current?.contains(e.target) && !anchor.current?.contains(e.target)) onClose(); };
    const key = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    // `stay` panels (e.g. the column chooser) ignore scrolling: changing the table makes its scroll box fire scroll events.
    const scrolled = (e) => { if (!stay && !box.current?.contains(e.target)) onClose(); };
    window.addEventListener("scroll", scrolled, true);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", scrolled, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!pos) return null;
  return (
    <div ref={box} className={`lb-float ${align === "start" ? "start" : ""} ${pos.up ? "up" : ""} ${className}`}
      style={{ top: pos.top, left: pos.left, ...(pos.room && { "--room": `${pos.room}px` }) }}>
      {children}
    </div>
  );
}

// Click to edit. Enter saves, Esc cancels. `popLabel` edits in a popover ("Add email address");
// otherwise the cell itself becomes the input, with an optional suggestion list.
export function TextCell({ value, onSave, type = "text", suggestions = [], disabled = false, display, popLabel = "", tone = "" }) {
  const cell = useRef(null);
  const cancelled = useRef(false);
  const done = useRef(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const latest = useRef({});
  latest.current = { draft, value, onSave };

  const start = () => { if (!disabled) { done.current = false; cancelled.current = false; setDraft(value ?? ""); setEditing(true); } };
  const finish = () => {
    if (done.current) return;
    done.current = true;
    const { draft: d, value: v, onSave: save } = latest.current;
    setEditing(false);
    const next = String(d).trim();
    if (!cancelled.current && next !== String(v ?? "")) save(next);
  };
  const keys = (e) => {
    if (e.key === "Enter") finish();
    if (e.key === "Escape") { cancelled.current = true; finish(); }
  };

  const shown = display ? display(value) : value;
  const q = draft.trim().toLowerCase();
  const hits = suggestions.filter((s) => s.toLowerCase().includes(q) && s.toLowerCase() !== q).slice(0, 6);
  const inline = editing && !popLabel;

  return (
    <div
      ref={cell} title={typeof shown === "string" ? shown : undefined}
      className={`lb-cell${disabled ? "" : " edit"}${tone ? ` ${tone}` : ""}${inline ? " on" : ""}`}
      onClick={editing ? undefined : start}
    >
      {inline ? (
        <input autoFocus className="lb-input" type={type} value={draft} onChange={(e) => setDraft(e.target.value)}
          onBlur={finish} onKeyDown={keys} />
      ) : (shown || "")}
      {inline && hits.length > 0 && (
        <Float anchor={cell} align="start" className="lb-sugg">
          {hits.map((s) => (
            <button type="button" key={s} onMouseDown={(e) => { e.preventDefault(); done.current = true; setEditing(false); onSave(s); }}>{s}</button>
          ))}
        </Float>
      )}
      {editing && popLabel && (
        <Float anchor={cell} onClose={finish} className="lb-pop">
          <label>{popLabel}
            <input autoFocus className="lb-pop-in" type={type} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={keys} />
          </label>
        </Float>
      )}
    </div>
  );
}

// Round picture of a lead's owner: their profile image, or the initials of their name when there is none
// (or the image fails to load). Same look as the avatars on the All Users page.
export function OwnerAvatar({ name = "", src = null, size = 26 }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  const initials = ((words[0]?.[0] || "") + (words.length > 1 ? words[words.length - 1][0] : "") || "?").toUpperCase();
  return (
    <span aria-hidden="true" style={{
      width: size, height: size, borderRadius: "50%", flex: "none", overflow: "hidden", display: "inline-flex",
      alignItems: "center", justifyContent: "center", background: "#e0e7ff", color: "#3730a3",
      fontWeight: 600, fontSize: size * 0.4, userSelect: "none",
    }}>
      {src && !broken
        ? <img src={src} alt="" onError={() => setBroken(true)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : initials}
    </span>
  );
}

// Owner column: just the avatar (hover = full name). Clicking it opens the owner card. With `canChange` it is a
// monday-style picker: the current owner as a chip (with an x to remove them), then "Suggested people" to pick from.
//   people  [{ id, name, image, employee_id }]  and  teams [{ id, name, lead_name }]  are loaded by the board once,
//           so the card opens at its final size (it is positioned when it opens).
//   onPick(personId) assigns or transfers the lead.   onAuto(teamId) hands it to the next person in that team's
//   rotation.   onRemove() unassigns it.   Each may throw: the message is shown in the card, which stays open.
// Enter picks the first match. "Auto-assign from a team" swaps the list for the teams (same size, nothing jumps).
export function OwnerCell({ name = "", src = null, code = "", empty = "", canChange = false, people = null, teams = null, onPick, onAuto, onRemove }) {
  const btn = useRef(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [mode, setMode] = useState("people");   // people | teams
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!name && !canChange) return <div className="lb-cell">{empty}</div>;

  const toggle = () => { if (busy) return; setQ(""); setMode("people"); setError(""); setOpen((o) => !o); };
  async function run(fn) {
    setBusy(true); setError("");
    try { await fn(); setOpen(false); } catch (x) { setError(x.message || "Could not save."); }
    setBusy(false);
  }
  const needle = q.trim().toLowerCase();
  const shown = (people || []).filter((p) => p.name !== name && p.name.toLowerCase().includes(needle));
  const teamsShown = (teams || []).filter((t) => t.name.toLowerCase().includes(needle));
  const canAuto = !!onAuto && !!(teams && teams.length);
  const enter = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (mode === "people" && shown[0]) run(() => onPick(shown[0].id));
    if (mode === "teams" && teamsShown[0]) run(() => onAuto(teamsShown[0].id));
  };

  return (
    <div className="lb-cell lb-owner">
      <button type="button" ref={btn} className="lb-owner-btn" title={name || "Unassigned. Click to assign"}
        aria-label={name ? `Owner: ${name}` : "Unassigned. Assign an owner"} aria-haspopup="dialog" aria-expanded={open} onClick={toggle}>
        {name ? <OwnerAvatar name={name} src={src} size={28} />
          : <span className="lb-owner-empty"><Icon name="person" size={16} /></span>}
      </button>
      {open && (
        <Float anchor={btn} onClose={() => !busy && setOpen(false)} className="lb-own">
          {canChange ? (
            <div className="lb-own-field">
              {name && (
                <span className="lb-own-chip" title={code ? `${name} · ${code}` : name}>
                  <OwnerAvatar name={name} src={src} size={22} />
                  <span>{name}</span>
                  {onRemove && (
                    <button type="button" disabled={busy} title="Remove owner" aria-label={`Remove ${name} as owner`}
                      onClick={() => run(onRemove)}>✕</button>
                  )}
                </span>
              )}
              <input autoFocus className="lb-own-search" aria-label={mode === "teams" ? "Search teams" : "Search people"}
                placeholder={name ? "" : mode === "teams" ? "Search teams" : "Search people"}
                value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={enter} />
              {q && <button type="button" className="lb-own-clear" aria-label="Clear search" onClick={() => setQ("")}>✕</button>}
            </div>
          ) : (
            <div className="lb-own-cur">
              <OwnerAvatar name={name} src={src} size={36} />
              <span className="lb-own-name"><b>{name}</b>{code && <small>{code}</small>}</span>
            </div>
          )}
          {canChange && (
            <>
              <div className="lb-own-h">{mode === "teams" ? "Pick a team: the next person in its rotation gets the lead" : "Suggested people"}</div>
              <div className="lb-own-list">
                {mode === "people" && (
                  <>
                    {!people && <div className="lb-own-none">Loading…</div>}
                    {people && !shown.length && <div className="lb-own-none">{people.length ? "No matching people." : "No one available to assign."}</div>}
                    {shown.map((p) => (
                      <button type="button" key={p.id} className="lb-own-item" disabled={busy} onClick={() => run(() => onPick(p.id))}>
                        <OwnerAvatar name={p.name} src={p.image || null} size={32} />
                        <span>{p.name}</span>
                      </button>
                    ))}
                  </>
                )}
                {mode === "teams" && (
                  <>
                    {!teamsShown.length && <div className="lb-own-none">No matching teams.</div>}
                    {teamsShown.map((t) => (
                      <button type="button" key={t.id} className="lb-own-item" disabled={busy} onClick={() => run(() => onAuto(t.id))}>
                        <span className="lb-own-ic"><Icon name="group" size={18} /></span>
                        <span>{t.name}{t.lead_name && <small className="lb-own-sub"> · lead: {t.lead_name}</small>}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
              <div className="lb-own-note"><Icon name="mail" size={16} />The new owner will be notified.</div>
              {canAuto && (
                <button type="button" className="lb-own-foot" disabled={busy} onClick={() => { setMode((m) => (m === "teams" ? "people" : "teams")); setQ(""); }}>
                  {mode === "teams" ? "← Back to people" : "Auto-assign from a team"}
                </button>
              )}
            </>
          )}
          {error && <div className="lb-own-err">{error}</div>}
        </Float>
      )}
    </div>
  );
}

// "Last interaction" cell. Click it to open a calendar (monday style) and set the date and time of the lead's latest
// contact. Saving logs an activity (so the timeline bar, the activity count and this cell all update together).
// `onSave({ activity_type, activity_at })` may throw: the message is shown in the popover, which stays open.
const pad = (n) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const fmtDay = (d) => `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`;
// "11/30/2026" -> Date (or null while it is not a real date yet).
const parseDay = (t) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t.trim());
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2]));
  return d.getMonth() === Number(m[1]) - 1 && d.getDate() === Number(m[2]) ? d : null;
};

export function InteractionCell({ value, display = "", onSave, disabled = false }) {
  const cell = useRef(null);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(() => day0(new Date()));
  const [text, setText] = useState("");
  const [view, setView] = useState({ y: 0, m: 0 });
  const [time, setTime] = useState("00:00");
  const [type, setType] = useState("CALL");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const today = day0(new Date());
  const start = () => {
    if (disabled || open) return;
    const now = new Date();
    setSel(today); setText(fmtDay(today)); setView({ y: now.getFullYear(), m: now.getMonth() });
    setTime(`${pad(now.getHours())}:${pad(now.getMinutes())}`); setType("CALL"); setError(""); setOpen(true);
  };
  const close = () => { if (!busy) setOpen(false); };
  const choose = (d) => { setSel(d); setText(fmtDay(d)); setView({ y: d.getFullYear(), m: d.getMonth() }); setError(""); };
  const typed = (t) => {
    setText(t);
    const d = parseDay(t);
    if (d) { setSel(d); setView({ y: d.getFullYear(), m: d.getMonth() }); }
  };
  const step = (n) => setView(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });

  async function save() {
    const d = parseDay(text);
    if (!d) return setError("Enter the date as MM/DD/YYYY.");
    if (!/^\d{2}:\d{2}$/.test(time)) return setError("Choose a time.");
    const [hh, mm] = time.split(":").map(Number);
    const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm);
    if (at.getTime() > Date.now() + 5 * 60 * 1000) return setError("An interaction cannot be in the future. Schedule a follow-up instead.");
    setBusy(true); setError("");
    try {
      await onSave({ activity_type: type, activity_at: at.toISOString() });
      setOpen(false);
    } catch (x) { setError(x.message || "Could not save."); }
    setBusy(false);
  }
  const keys = (e) => {
    if (e.key === "Enter") { e.preventDefault(); save(); }
    if (e.key === "Escape") close();
  };

  // 6 weeks, Monday first, starting from the Monday on or before the 1st of the viewed month.
  const first = new Date(view.y, view.m, 1);
  const grid = Array.from({ length: 42 }, (_, i) => new Date(view.y, view.m, 1 - ((first.getDay() + 6) % 7) + i));
  const years = Array.from({ length: 12 }, (_, i) => today.getFullYear() - 10 + i).concat(today.getFullYear() + 1);
  const yearList = years.includes(view.y) ? years : [view.y, ...years].sort((a, b) => a - b);

  return (
    <div ref={cell} className={`lb-cell${disabled ? "" : " edit"}${open ? " on" : ""}`} onClick={start}
      title={disabled ? undefined : "Click to set the interaction date"}>
      {display || (!disabled && <span style={{ opacity: 0.45, display: "inline-flex" }}><Icon name="calendar" size={16} /></span>) || ""}
      {open && (
        <Float anchor={cell} onClose={close} className="lb-cal">
          <div className="lb-cal-top">
            <button type="button" className="lb-cal-today" onClick={() => choose(today)}>Today</button>
            <label className="lb-cal-time" title="Time of the interaction">
              <Icon name="clock" size={18} />
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} onKeyDown={keys} aria-label="Time" />
            </label>
          </div>
          <input autoFocus className="lb-pop-in lb-cal-date" value={text} placeholder="MM/DD/YYYY"
            onChange={(e) => typed(e.target.value)} onKeyDown={keys} aria-label="Date" />
          <div className="lb-cal-nav">
            <select value={view.m} onChange={(e) => setView({ ...view, m: Number(e.target.value) })} aria-label="Month">
              {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
            </select>
            <select value={view.y} onChange={(e) => setView({ ...view, y: Number(e.target.value) })} aria-label="Year">
              {yearList.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <span className="lb-cal-arrows">
              <button type="button" onClick={() => step(-1)} aria-label="Previous month">‹</button>
              <button type="button" onClick={() => step(1)} aria-label="Next month">›</button>
            </span>
          </div>
          <div className="lb-cal-grid" role="grid">
            {WEEK.map((w) => <span key={w} className="lb-cal-wk">{w}</span>)}
            {grid.map((d) => {
              const other = d.getMonth() !== view.m;
              const future = d > today;
              const on = d.getTime() === sel.getTime();
              return (
                <button type="button" key={d.getTime()} disabled={future} aria-label={fmtDay(d)} aria-pressed={on}
                  className={`lb-cal-day${other ? " out" : ""}${on ? " on" : ""}${d.getTime() === today.getTime() ? " now" : ""}`}
                  onClick={() => choose(d)}>{d.getDate()}</button>
              );
            })}
          </div>
          <select className="lb-cal-type" value={type} onChange={(e) => setType(e.target.value)} onKeyDown={keys} aria-label="Type of interaction">
            {Object.entries(ACTIVITY_TYPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {error && <span className="lb-cal-err">{error}</span>}
          <div className="lb-cal-actions">
            <button type="button" className="cd-btn sm" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
            <button type="button" className="cd-btn ghost sm" disabled={busy} onClick={close}>Cancel</button>
          </div>
        </Float>
      )}
    </div>
  );
}

// Solid colour cell. Click opens the label picker: a card of colour blocks with a pointer arrow (monday style).
// `allowed` (optional) lists the values reachable from the current one. Every label is listed (like monday);
// the ones that cannot be reached are dimmed and disabled.
// `footer(close)` (optional) renders a link row under a divider.
// `text` (optional) replaces the label shown on the pill itself (e.g. "Direct · Phone call"); the menu still lists the labels.
export function LabelCell({ value, labels, colors, allowed, onPick, disabled, footer, text }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const keys = Object.keys(labels);
  const reach = (k) => !allowed || k === value || allowed.includes(k);
  // With a footer (e.g. "+ Add status") the menu is always worth opening, even when no other label is reachable
  // or there are no labels at all yet. Otherwise a board with no statuses could never get its first one.
  const locked = disabled || (!footer && !keys.some((k) => k !== value && reach(k)));
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" ref={ref} className={`lb-pill${locked ? " lock" : ""}${open ? " open" : ""}`}
        style={{ background: colors[value] || "#c4c4c4", color: ink(colors[value]) }} aria-haspopup="listbox" aria-expanded={open}
        title={locked && !disabled ? "Use the lead's page to change this status." : undefined}
        onClick={() => !locked && setOpen((o) => !o)}>
        <span>{text ?? (labels[value] || value || "No status")}</span>
      </button>
      {open && (
        <Float anchor={ref} onClose={close} className="lb-menu">
          <div className="lb-opts" role="listbox">
            {!keys.length && <span style={{ fontSize: ".85rem", color: "#676879", padding: "0 2px" }}>No statuses yet.</span>}
            {keys.map((k) => (
              <button type="button" key={k} role="option" aria-selected={k === value}
                className={`lb-opt${k === value ? " cur" : ""}${reach(k) ? "" : " off"}`} style={{ background: colors[k], color: ink(colors[k]) }}
                disabled={!reach(k)} title={reach(k) ? undefined : "Not available from this status"}
                onClick={() => { close(); if (k !== value) onPick(k); }}>
                {labels[k]}
              </button>
            ))}
          </div>
          {footer && <div className="lb-menu-foot">{footer(close)}</div>}
        </Float>
      )}
    </>
  );
}

// Segmented activity meter + "+". With `types` ([[type, label, icon, colour]...]) and `onPick(type)` the "+" opens a
// searchable menu of activity kinds (monday style); without them it just calls onAdd.
//
// The 10 segments are the last 10 days, today on the right. With `marks` ([{ at, type }]: the lead's recent
// activities) a segment turns blue on every day something was logged, and hovering it names the activity.
// Without `marks` the first `count` segments are filled instead.
const SEGMENTS = 10;
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function ActivityBar({ count = 0, marks, onAdd, types, onPick, onOpen, disabled = false, hint = "" }) {
  const n = Math.max(0, Math.min(SEGMENTS, Number(count) || 0));
  const now = new Date();
  const days = Array.from({ length: SEGMENTS }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (SEGMENTS - 1 - i)));
  const hits = days.map((d) => (marks || []).filter((m) => m.at && dayKey(new Date(m.at)) === dayKey(d)));
  const btn = useRef(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const hasMenu = !!(types && onPick);
  const shown = (types || []).filter(([, label]) => label.toLowerCase().includes(q.trim().toLowerCase()));
  const close = () => { setOpen(false); setQ(""); };
  return (
    <div className="lb-act">
      <span className={`lb-segs${onOpen ? " click" : ""}`} title={onOpen ? "Open activity timeline" : `${Number(count) || 0} activities`}
        role={onOpen ? "button" : undefined} tabIndex={onOpen ? 0 : undefined} onClick={onOpen}
        onKeyDown={onOpen ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } } : undefined}>
        {days.map((d, i) => {
          const on = marks ? hits[i].length > 0 : i < n;
          const tip = marks
            ? `${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })}${hits[i].length ? `: ${hits[i].map((m) => ACTIVITY_TYPE[m.type] || m.type).join(", ")}` : ""}`
            : undefined;
          return <i key={i} className={on ? "on" : ""} title={tip} />;
        })}
      </span>
      {(onAdd || hasMenu) && (
        <button type="button" ref={btn} className="lb-plus" aria-label="Log activity" title={hint || undefined}
          aria-haspopup={hasMenu ? "menu" : undefined} aria-expanded={hasMenu ? open : undefined} disabled={disabled}
          onClick={hasMenu ? () => setOpen((o) => !o) : onAdd}>+</button>
      )}
      {open && hasMenu && (
        <Float anchor={btn} onClose={close} className="lb-acts">
          <input autoFocus className="lb-acts-search" placeholder="Search activities" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="lb-acts-h">Essentials</div>
          {shown.map(([key, label, icon, color]) => (
            <button type="button" key={key} className="lb-acts-item" onClick={() => { close(); onPick(key, label); }}>
              <span className="lb-acts-ic" style={{ background: color }}><Icon name={icon} size={16} /></span>{label}
            </button>
          ))}
          {!shown.length && <div className="lb-acts-none">No matching activity.</div>}
        </Float>
      )}
    </div>
  );
}